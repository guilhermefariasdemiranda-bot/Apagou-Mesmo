importScripts("/vendor/py/pyodide.js");
let ready;
async function prepare(){
  const py=await loadPyodide({indexURL:"/vendor/py/"});
  const response=await fetch("/lab/preflight.py");
  if(!response.ok)throw Error();
  py.runPython(await response.text());
  return py;
}
self.onmessage=async({data:id})=>{
  try{
    if(!["P-001","P-002","P-003"].includes(id))throw Error();
    const py=await (ready ||= prepare().catch(e=>{ready=null;throw e;}));
    py.globals.set("excluded",id);
    const report=py.runPython('import json\njson.dumps(check_batch("id,nome\\nP-001,Ana\\nP-002,Bruno\\nP-003,Carla","id\\n"+excluded))');
    self.postMessage(JSON.parse(report));
  }catch{self.postMessage({error:true});}
};
