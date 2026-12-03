import csv
from io import StringIO

import pytest

from lab.preflight import check_batch


def test_filter_preserves_order_content_and_identifiers():
    batch = '\ufeffcodigo;nome\r\n001;"Ana; Silva"\r\n01;"Dois\nnomes"\r\n1;Carla\r\n'
    result = check_batch(batch, "bloqueio\n 001 \n001", "codigo", "bloqueio", ";")
    assert result["total"] == 3 and result["bloqueados"] == 1
    assert result["conflitos"] == [{"linha": 2, "id": "001"}]
    assert list(csv.reader(StringIO(result["csv"]), delimiter=";")) == [
        ["codigo", "nome"], ["01", "Dois\nnomes"], ["1", "Carla"]]


def test_ambiguous_rows_stop_export():
    result = check_batch("id,n\nA,x\nB,x\nB,y\n,z\nC,k", "id\n A ")
    assert (result["bloqueados"], result["revisar"], result["sem_conflito"]) == (1, 3, 1)
    assert result["csv"] is None


@pytest.mark.parametrize("batch,reference", [
    ("id\nA", "id"), ("id\nA", 'id\n""'), ("id,id\nA,B", "id\nA"),
    ("id,n\nA", "id\nA"), ('id\n"A', "id\nA"), ("outro\nA", "id\nA")
])
def test_invalid_input_requires_correction(batch, reference):
    with pytest.raises(ValueError):
        check_batch(batch, reference)


def test_all_blocked_and_case_sensitive():
    assert check_batch("id\nA\nA", "id\nA")["csv"] is None
    assert check_batch("id\na", "id\nA")["bloqueados"] == 0
