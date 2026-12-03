"""Instalador local da Belle para Windows x64: python -m lab.install_belle."""
import hashlib
import shutil
import sys
import tempfile
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1] / ".belle"
MODEL = ROOT / "qwen.gguf"
RUNTIME = "https://github.com/ggml-org/llama.cpp/releases/download/b12815/llama-b12815-bin-win-cpu-x64.zip"
WEIGHTS = "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf"
MODEL_HASH = "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e"
RUNTIME_HASH = "8167d30d05420295ade9b9db3e73d0325aca75b72ced25c030d5dd3d7b0fde5a"


def download(url, destination, expected):
    with urlopen(url, timeout=120) as response, destination.open("wb") as output:
        shutil.copyfileobj(response, output, 1024 * 1024)
    with destination.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError("Conteúdo baixado falhou na verificação SHA-256.")


def install():
    if sys.platform != "win32":
        raise SystemExit("O instalador incluído atende Windows x64.")
    ROOT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT) as folder:
        stage = Path(folder)
        if not (ROOT / "runtime").exists():
            print("Baixando o motor de inferência…", flush=True)
            package = stage / "runtime.zip"
            download(RUNTIME, package, RUNTIME_HASH)
            with ZipFile(package) as bundle:
                bundle.extractall(stage / "unpacked")
            exe = next((stage / "unpacked").rglob("llama-server.exe"))
            exe.parent.rename(ROOT / "runtime")
        if not MODEL.exists():
            print("Baixando o modelo Qwen (1,12 GB)…", flush=True)
            weights = stage / "model.part"
            download(WEIGHTS, weights, MODEL_HASH)
            weights.replace(MODEL)
    print("Belle instalada.")


if __name__ == "__main__":
    install()
