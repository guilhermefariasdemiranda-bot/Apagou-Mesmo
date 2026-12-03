let labWorker;
let requestNumber = 0;
const waiting = new Map();
function labRequest(path, options = {}) {
  if (!labWorker) {
    labWorker = new Worker("/lab-worker.js");
    labWorker.onmessage = ({data}) => {
      const finish = waiting.get(data.id);
      waiting.delete(data.id);
      finish?.(Response.json(data.body, {status:data.status}));
    };
    labWorker.onerror = () => {
      for (const finish of waiting.values()) finish(Response.json({detail:"Falha ao iniciar o laboratório neste navegador."},{status:503}));
      waiting.clear();
      labWorker.terminate(); labWorker = null;
    };
  }
  const id = ++requestNumber;
  let visitor = sessionStorage.getItem("lab-session");
  if (!visitor) { visitor = crypto.randomUUID(); sessionStorage.setItem("lab-session", visitor); }
  return new Promise(resolve => {
    waiting.set(id, resolve);
    labWorker.postMessage({id, path, visitor, body:options.body || "{}"});
  });
}
