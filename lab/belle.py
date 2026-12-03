"""Chat local, sem acesso a arquivos ou ações do laboratório."""
import atexit
import json
import secrets
import socket
import subprocess
import time
from threading import Lock
from urllib.error import URLError
from urllib.request import ProxyHandler, Request, build_opener

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Literal

from .install_belle import MODEL, ROOT

router = APIRouter(prefix="/api/belle")
EXECUTABLE = ROOT / "runtime" / "llama-server.exe"
PAGES = Literal["Início", "Conferir CSV", "Investigar", "Evidências", "Guia"]
SYSTEM = """Você é Belle, assistente do Apagou Mesmo?. Responda em português brasileiro, de forma curta e direta. Use o contexto abaixo. Você explica e orienta. Você não vê os arquivos, as leituras da tela ou dados pessoais e não executa operações. Nunca invente resultados.
Início mostra o replay real de Ana no cenário ativo.
Conferir CSV: selecione o lote e a lista de exclusões em CSV UTF-8 de até 1 MiB cada. Escolha a coluna de ID e o separador de cada arquivo. Clique em Conferir lote. IDs que coincidem com a lista são bloqueados. ID vazio ou duplicado entre os restantes exige revisão antes do download. O exemplo de Ana conserva Bruno e Carla. Se todos forem bloqueados, não há arquivo para baixar.
Investigar: preparar cenário, exclusão incompleta (Ana fica no cache JSON), exclusão completa, restaurar sem proteção (Ana volta nas três fontes), restaurar com proteção (aplica o registro de exclusão antes de publicar), reimportar CSV e auditar. SQLite, CSV e JSON são as três fontes ativas. Bruno e Carla devem manter seus campos.
Evidências: abra uma célula da matriz para comparar antes/depois ou exporte o relatório JSON. Sem leitura significa que não se pode concluir se a pessoa está presente. O Guia contém explicações e um exercício."""
engine_lock = Lock()
engine = None
port = None
token = secrets.token_urlsafe(32)
local_http = build_opener(ProxyHandler({}))


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class Chat(BaseModel):
    page: PAGES = "Início"
    messages: list[Message] = Field(min_length=1, max_length=5)


def configured():
    return EXECUTABLE.is_file() and MODEL.is_file()


def request_engine(path, data=None, timeout=2):
    req = Request(f"http://127.0.0.1:{port}/{path}",
                  data=json.dumps(data).encode() if data is not None else None,
                  headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    with local_http.open(req, timeout=timeout) as response:
        return json.load(response)


def stop_engine():
    global engine
    if engine is not None and engine.poll() is None:
        engine.terminate()
        engine.wait(timeout=10)
    engine = None


atexit.register(stop_engine)


def start_engine():
    global engine, port
    if engine is not None and engine.poll() is None:
        return
    with socket.socket() as available:
        available.bind(("127.0.0.1", 0))
        port = available.getsockname()[1]
    engine = subprocess.Popen([
        str(EXECUTABLE), "-m", str(MODEL), "--host", "127.0.0.1", "--port", str(port),
        "--api-key", token, "-c", "4096", "-t", "2", "-np", "1",
    ], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
       creationflags=subprocess.CREATE_NO_WINDOW)
    for _ in range(120):
        if engine.poll() is not None:
            break
        try:
            if request_engine("health").get("status") == "ok":
                return
        except (OSError, URLError):
            pass
        time.sleep(.5)
    stop_engine()
    raise RuntimeError("Motor indisponível")


@router.get("/status")
def status():
    return {"installed": configured()}


@router.post("/chat")
def chat(payload: Chat):
    if payload.messages[-1].role != "user" or not payload.messages[-1].content.strip():
        raise HTTPException(400, "Escreva uma pergunta para Belle.")
    if not configured():
        raise HTTPException(503, "Instale o modelo local com python -m lab.install_belle.")
    if not engine_lock.acquire(blocking=False):
        raise HTTPException(429, "Belle está respondendo a outra pergunta. Tente novamente em instantes.")
    try:
        start_engine()
        messages = [m.model_dump() for m in payload.messages]
        while sum(len(m["content"]) for m in messages) > 5000:
            messages.pop(0)
        if messages[0]["role"] == "assistant":
            messages.pop(0)
        messages.insert(0, {"role": "system", "content": SYSTEM + "\nPágina aberta: " + payload.page})
        result = request_engine("v1/chat/completions", {"messages": messages, "temperature": .2,
                               "max_tokens": 220, "stream": False}, timeout=180)
        answer = result["choices"][0]["message"]["content"].strip()
        if not answer:
            raise ValueError("Resposta vazia")
        return {"answer": answer}
    except (OSError, RuntimeError, ValueError, KeyError, IndexError, TypeError) as error:
        stop_engine()
        raise HTTPException(503, "O modelo local não concluiu a resposta. Tente novamente.") from error
    finally:
        engine_lock.release()
