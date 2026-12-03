export function profile(input, format, byteLimit=1048576) {
  if (new TextEncoder().encode(input).length > byteLimit) throw Error("limit");
  const rows = [];
  if (format === "jsonl") {
    for (const [index, line] of input.split(/\r?\n/).entries()) {
      if (!line.trim()) continue;
      try { rows.push(JSON.parse(line)); }
      catch { throw Error("line:" + (index + 1)); }
    }
  } else {
    let parsed;
    try { parsed = JSON.parse(input); } catch { throw Error("json"); }
    if (Array.isArray(parsed)) {
      for (const row of parsed) rows.push(row);
    } else rows.push(parsed);
  }
  if (!rows.length) throw Error("empty");
  const fields = new Map();
  for (const [index, row] of rows.entries()) {
    if (!row || Array.isArray(row) || typeof row !== "object") throw Error("object:" + (index + 1));
    for (const [key, value] of Object.entries(row)) {
      const field = fields.get(key) || {name:key, present:0, nulls:0, types:new Set()};
      field.present++;
      if (value === null) field.nulls++;
      else field.types.add(Array.isArray(value) ? "array" : typeof value);
      fields.set(key, field);
    }
  }
  const columns = Array.from(fields.values(), f => ({
    name:f.name, types:[...f.types].sort(), nulls:f.nulls, missing:rows.length-f.present
  }));
  return {records:rows.length, fields:columns};
}
