"""Conferência efêmera de um lote contra uma lista de IDs excluídos."""
import csv
from collections import Counter
from io import StringIO

LIMIT = 1024 * 1024


def parse(text, column, delimiter, label):
    if len(text.encode("utf-8")) > LIMIT:
        raise ValueError(f"{label}: limite de 1 MiB excedido.")
    if "\x00" in text:
        raise ValueError(f"{label}: use CSV de texto em UTF-8.")
    reader = csv.reader(StringIO(text.removeprefix("\ufeff"), newline=""),
                        delimiter=delimiter, strict=True)
    try:
        header = next(reader, [])
        names = [name.strip() for name in header]
        if not header or "" in names or len(names) != len(set(names)):
            raise ValueError(f"{label}: cabeçalho vazio ou com nomes repetidos.")
        if column.strip() not in names:
            raise ValueError(f"{label}: coluna '{column}' não encontrada. Confira o nome e o separador.")
        key = names.index(column.strip())
        rows = []
        for values in reader:
            if not values:
                continue
            if len(values) != len(header):
                raise ValueError(f"{label}: confira a quantidade de campos na linha {reader.line_num}.")
            rows.append((reader.line_num, values[key].strip(), values))
    except csv.Error as exc:
        raise ValueError(f"{label}: CSV inválido perto da linha {reader.line_num}.") from exc
    if not rows:
        raise ValueError(f"{label}: inclua pelo menos um registro além do cabeçalho.")
    return header, rows


def check_batch(batch, exclusions, batch_key="id", exclusion_key="id",
                batch_separator=",", exclusion_separator=","):
    header, rows = parse(batch, batch_key, batch_separator, "Lote")
    _, reference = parse(exclusions, exclusion_key, exclusion_separator, "Exclusões")
    excluded = set()
    for line, key, _ in reference:
        if not key:
            raise ValueError(f"Exclusões: ID vazio na linha {line}. Corrija a referência antes de continuar.")
        excluded.add(key)
    frequency = Counter(key for _, key, _ in rows)
    conflicts, review, kept = [], [], []
    for line, key, values in rows:
        if key in excluded:
            conflicts.append(dict(linha=line, id=key))
        elif not key or frequency[key] > 1:
            reason = "ID duplicado no lote" if key else "ID vazio"
            review.append(dict(linha=line, id=key, motivo=reason))
        else:
            kept.append(values)
    filtered = None
    if not review and kept:
        stream = StringIO(newline="")
        writer = csv.writer(stream, delimiter=batch_separator)
        writer.writerow(header)
        writer.writerows(kept)
        filtered = stream.getvalue()
    return dict(total=len(rows), bloqueados=len(conflicts), revisar=len(review),
                sem_conflito=len(kept), conflitos=conflicts, pendencias=review, csv=filtered)
