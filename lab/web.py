from pathlib import Path
from threading import Lock
from typing import Literal

from pydantic import BaseModel, Field

from .preflight import LIMIT, check_batch

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from .engine import Lab
from .belle import router as belle_router

ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="Apagou Mesmo?")
lock = Lock()
lab = Lab(ROOT / ".lab")


@app.get("/api/state")
def state():
    with lock:
        return lab.state()


@app.post("/api/run/{action}")
def run(action: str):
    if not lock.acquire(blocking=False):
        raise HTTPException(409, "Há uma operação em andamento")
    try:
        return lab.run(action)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error
    finally:
        lock.release()


class BatchCheck(BaseModel):
    batch: str = Field(max_length=LIMIT)
    exclusions: str = Field(max_length=LIMIT)
    batch_key: str = Field(default="id", min_length=1, max_length=256)
    exclusion_key: str = Field(default="id", min_length=1, max_length=256)
    batch_separator: Literal[",", ";"] = ","
    exclusion_separator: Literal[",", ";"] = ","


@app.post("/api/conferir")
def preflight(payload: BatchCheck):
    try:
        return check_batch(**payload.model_dump())
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


app.include_router(belle_router)

app.mount("/", StaticFiles(directory=ROOT / "static", html=True), name="interface")

