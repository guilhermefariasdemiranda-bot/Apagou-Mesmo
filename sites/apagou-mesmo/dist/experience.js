(() => {
  const doc=document.documentElement;
  const en=doc.lang==="en", reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const nav=document.querySelector("header nav");
  if(nav){
    const compact=matchMedia("(max-width: 700px)");
    const toggle=document.createElement("button");
    toggle.type="button";toggle.className="nav-toggle";toggle.textContent="Menu";
    nav.id="platform-navigation";toggle.setAttribute("aria-controls",nav.id);
    nav.before(toggle);
    function expand(open){
      toggle.setAttribute("aria-expanded",String(open));
      nav.hidden=compact.matches && !open;
    }
    function resize(){toggle.hidden=!compact.matches;expand(false);}
    toggle.onclick=()=>expand(nav.hidden);
    document.addEventListener("keydown",event=>{
      if(event.key==="Escape" && compact.matches && !nav.hidden){expand(false);toggle.focus();}
    });
    compact.addEventListener("change",resize);resize();
  }
  function update(){
    doc.dataset.motion=reduced.matches || document.hidden?"off":"on";
    document.dispatchEvent(new Event("effects-change"));
  }
  update();reduced.addEventListener("change",update);document.addEventListener("visibilitychange",update);
  const groups=document.querySelectorAll(".work-intro,.flow-copy,.tool-list,.tool-primer,.film,.tour-heading,.outcome-grid,.tour-stop,.admin-summary");
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      [...entry.target.children].slice(0,5).forEach((node,i)=>{node.style.setProperty("--step",i);node.classList.add("reveal-step");});
      observer.unobserve(entry.target);
    }
  });
  groups.forEach(node=>observer.observe(node));
  document.querySelectorAll(".work-hero,.flow-panel").forEach(el=>new IntersectionObserver(([entry])=>el.classList.toggle("in-light",entry.isIntersecting)).observe(el));
  const mascot=document.querySelector(".lume");
  if(mascot){
    new IntersectionObserver(([entry])=>mascot.classList.toggle("in-view",entry.isIntersecting)).observe(mascot);
    let timer;
    const react=state=>{clearTimeout(timer);mascot.dataset.state=state;timer=setTimeout(()=>mascot.dataset.state="idle",1500);};
    mascot.onclick=()=>{react("hello");const hint=document.getElementById("lume-tip");hint.hidden=!hint.hidden;mascot.setAttribute("aria-expanded",String(!hint.hidden));};
    document.addEventListener("work-success",()=>react("done"));
  }
const backupFilm = document.querySelector("video[data-backup]");
if (backupFilm && document.documentElement.lang === "en") {
  backupFilm.poster = "/conhecer/backup-en.jpg";
  backupFilm.src = "/conhecer/backup-en.mp4";
}
})();
