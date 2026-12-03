(() => {
  const canvas = document.getElementById("flow");
  const ctx = canvas?.getContext("2d");
  if (!ctx) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame, width, height, inView = true, phase = 0, last = 0;
  function draw(time) {
    if (last) phase += Math.min(50,time-last) / 1800;
    last = time;
    ctx.clearRect(0,0,width,height);
    const ink = ctx.createLinearGradient(0,0,width,0);
    ink.addColorStop(0,"#358cff"); ink.addColorStop(.41,"#65d2ff");
    ink.addColorStop(.74,"#69ffbe"); ink.addColorStop(1,"#28cfa5");
    for (let lane = 0; lane < 48; lane++) {
      const angle = lane * Math.PI / 24;
      ctx.beginPath();
      for (let step = 0; step <= 145; step++) {
        const x = step / 145, twist = angle + x*7 + phase*.38;
        const y = .52 + .17*Math.sin(x*6.8-phase*.27) - .18*x
          + Math.sin(twist)*(.095+.095*Math.sin(x*4+.6)**2)
          + .032*Math.cos(2*twist+x*6);
        const px = width*(x*1.14-.07), py = height*y;
        if (!step) ctx.moveTo(px,py); else ctx.lineTo(px,py);
      }
      ctx.strokeStyle=ink;
      ctx.lineWidth=.65 + .55*(1+Math.cos(angle));
      ctx.globalAlpha=.22+.29*(1+Math.sin(angle)); ctx.stroke();
    }
    ctx.globalAlpha=1;
    if (!reduced.matches && document.documentElement.dataset.motion!=="off" && !document.hidden && inView) frame=requestAnimationFrame(draw);
  }
  function restart() {
    cancelAnimationFrame(frame); last=0;
    if (!document.hidden && inView) draw(performance.now());
  }
  new ResizeObserver(() => {
    const rect=canvas.getBoundingClientRect(), scale=Math.min(devicePixelRatio || 1,2);
    width=rect.width; height=rect.height;
    canvas.width=Math.round(width*scale); canvas.height=Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0); restart();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting; if(width) restart();}).observe(canvas);
  document.addEventListener("effects-change",restart); reduced.addEventListener("change",restart); document.addEventListener("visibilitychange",restart);
})();
