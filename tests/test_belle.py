import pytest
from fastapi import HTTPException

from lab import belle


def question():
    return belle.Chat(page="Guia", messages=[belle.Message(role="user", content="Como começo?")])


def test_missing_installation(monkeypatch):
    monkeypatch.setattr(belle, "configured", lambda: False)
    with pytest.raises(HTTPException) as failure:
        belle.chat(question())
    assert failure.value.status_code == 503


def test_busy_request_does_not_mix_conversations(monkeypatch):
    monkeypatch.setattr(belle, "configured", lambda: True)
    with belle.engine_lock, pytest.raises(HTTPException) as failure:
        belle.chat(question())
    assert failure.value.status_code == 429


def test_chat_sends_page_and_question_only(monkeypatch):
    monkeypatch.setattr(belle, "configured", lambda: True)
    monkeypatch.setattr(belle, "start_engine", lambda: None)
    def complete(path, data, timeout):
        assert path == "v1/chat/completions"
        assert len(data["messages"]) == 2
        assert data["messages"][0]["content"].endswith("Página aberta: Guia")
        assert data["messages"][1] == {"role": "user", "content": "Como começo?"}
        return {"choices": [{"message": {"content": "Comece pelo cenário."}}]}
    monkeypatch.setattr(belle, "request_engine", complete)
    assert belle.chat(question())["answer"] == "Comece pelo cenário."
