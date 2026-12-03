(() => {
  const section=location.pathname.split("/")[1].replace(/^index\.html$/,"") || "inicio";
  const en=document.documentElement.lang==="en";
  const post=(action,data)=>fetch("/api/workspace?action="+action,{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({section,...data})
  });
  let visited=false, sending=false;
  async function heartbeat(){
    if(document.hidden || sending)return;
    sending=true;
    try{
      const response=await post("presence",{visit:!visited});
      if(!response.ok)return;
      visited=true;
    }catch{}finally{sending=false;}
  }
  heartbeat();setInterval(heartbeat,60000);
  document.addEventListener("visibilitychange",heartbeat);
  const form=document.querySelector(".share-result");
  if(!form)return;
  form.onsubmit=async event=>{
    event.preventDefault();
    const file=form.querySelector("input").files[0], status=form.querySelector("[role=status]"), button=form.querySelector("button");
    if(!file)return;
    button.disabled=true;
    try {
      if(file.size>65536)throw Error(en?"Maximum size is 64 KiB.":"O limite é de 64 KiB.");
      const content=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
      const response=await post("share",{name:file.name,content});
      if(!response.ok)throw Error(en?"Could not send the file. Check the format and your session.":"Falha no envio. Confira o formato e a sessão.");
      form.reset();status.textContent=en?"Sent to the owner.":"Enviado ao proprietário.";
      document.dispatchEvent(new Event("work-success"));
    }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  };
})();
