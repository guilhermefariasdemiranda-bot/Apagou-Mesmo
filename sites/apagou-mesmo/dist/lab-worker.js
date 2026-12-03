importScripts("/vendor/py/pyodide.js");
let ready;
async function start(visitor) {
  const py = await loadPyodide({indexURL:"/vendor/py/"});
  await py.loadPackage("sqlite3");
  const fs = py.FS;
  fs.mkdir("/app"); fs.mkdir("/app/lab");
  await Promise.all(["__init__","engine","storage","audit","preflight"].map(async name => {
    const response = await fetch("/lab/"+name+".py");
    if (!response.ok) throw Error("Não foi possível carregar o laboratório.");
    fs.writeFile("/app/lab/"+name+".py", await response.text());
  }));
  const root = "/session-"+visitor;
  fs.mkdir(root); fs.mount(fs.filesystems.IDBFS, {}, root);
  const sync = populate => new Promise((resolve,reject)=>fs.syncfs(populate,error=>error?reject(error):resolve()));
  await sync(true);
  py.globals.set("session_dir",root);
  py.runPython(`
import sys,json
from pathlib import Path
sys.path.insert(0,"/app")
from lab.engine import Lab
from lab.preflight import check_batch
lab=Lab(Path(session_dir))
def dispatch(path, payload):
    if path == "/api/state":
        return lab.state()
    if path == "/api/conferir":
        return check_batch(**json.loads(payload))
    if path.startswith("/api/run/"):
        return lab.run(path.split("/")[-1])
    raise ValueError("Ação desconhecida")
`);
  return {py,sync};
}
let queue = Promise.resolve();
self.onmessage = ({data}) => {
  queue = queue.then(async () => {
    try {
      ready ||= start(data.visitor).catch(error=>{ready=null;throw error;});
      const {py,sync} = await ready;
      py.globals.set("endpoint",data.path); py.globals.set("payload",data.body);
      const body = JSON.parse(py.runPython("json.dumps(dispatch(endpoint,payload))"));
      if (data.path.startsWith("/api/run/")) await sync(false);
      self.postMessage({id:data.id,status:200,body});
    } catch(error) {
      const lines=String(error.message).trim().split("\n");
      self.postMessage({id:data.id,status:400,body:{detail:lines.at(-1).replace(/^ValueError: /,"")}});
    }
  });
};
