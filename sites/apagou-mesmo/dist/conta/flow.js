// Project a layered processor, its circuit board and the moving signal above it.
(() => {
  const canvas = document.querySelector("#data-core, #flow");
  const ctx = canvas?.getContext("2d");
  if (!ctx) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = Math.PI * 2;
  let width, height, scale, yaw, frame, last = 0, time = 0, visible = false;
  let targetX=0, targetY=0, viewX=0, viewY=0, pitchSin=.51, pitchCos=.86;
  let touchRelease;
  function aim(event) {
    clearTimeout(touchRelease);
    if (motion.matches) return;
    const bounds=canvas.getBoundingClientRect();
    targetX=Math.max(-1,Math.min(1,2*(event.clientX-bounds.left)/bounds.width-1));
    targetY=Math.max(-1,Math.min(1,2*(event.clientY-bounds.top)/bounds.height-1));
  }
  function center(){targetX=0;targetY=0;}
  canvas.addEventListener("pointermove",aim);
  canvas.addEventListener("pointerdown",aim);
  canvas.addEventListener("pointerleave",event=>{if(event.pointerType==="mouse")center();});
  canvas.addEventListener("pointercancel",center);
  canvas.addEventListener("pointerup",event=>{if(event.pointerType!=="mouse")touchRelease=setTimeout(center,420);});
  function project([x,y,z]) {
    const along = x*Math.sin(yaw)+z*Math.cos(yaw);
    const depth = along*pitchCos+y*pitchSin;
    const factor = scale*8/(8-depth);
    return [width*.5+(x*Math.cos(yaw)-z*Math.sin(yaw))*factor,
      height*.55+(along*pitchSin-y*pitchCos)*factor,depth];
  }
  function path(vertices,fill,stroke,weight=1) {
    ctx.beginPath();
    vertices.map(project).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke();}
  }
  const loop=(r,y,n,phase=0)=>Array.from({length:n},(_,i)=>{
    const angle=phase+i*tau/n;return [r*Math.cos(angle),y,r*Math.sin(angle)];
  });
  function slab(r,y,thickness,phase,top) {
    const upper=loop(r,y,8,phase),lower=loop(r,y-thickness,8,phase);
    const faces=upper.map((v,i)=>{
      const j=(i+1)%8;return [v,upper[j],lower[j],lower[i]];
    }).sort((a,b)=>project(a[0])[2]+project(a[1])[2]-project(b[0])[2]-project(b[1])[2]);
    for(const face of faces)path(face,"#0b2c42","#36868f");
    path(upper,top,"#68dfc6",1.3);
    const rim=loop(r*.93,y+.005,8,phase);path([...rim,rim[0]],null,"#439daa");
  }
  function signal(point,r){
    const [x,y]=project(point);ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle="#aaffdf";ctx.fill();
  }
  function paint(){
    ctx.clearRect(0,0,width,height);
    viewX+=(targetX-viewX)*.18;
    viewY+=(targetY-viewY)*.18;
    yaw=.56+.21*Math.sin(time*.22)+viewX*.67;
    const pitch=.535+viewY*.21;
    pitchSin=Math.sin(pitch);pitchCos=Math.cos(pitch);
    for(let side=0;side<4;side++){
      const a=side*Math.PI/2;
      const turn=(x,z)=>[x*Math.cos(a)-z*Math.sin(a),-.68,x*Math.sin(a)+z*Math.cos(a)];
      for(let i=0;i<7;i++){
        const z=(i-3)*.15;
        const end=2.25-.14*Math.abs(i-3);
        const route=[turn(.68,z),turn(1.08,z),turn(1.32,z*1.45),turn(end,z*1.45)];
        path(route,null,i%2?"#38758b":"#327e77",1);
        const progress=(time*.48+i*.27+side*.33)%3, segment=Math.floor(progress);
        signal(route[segment].map((v,k)=>v+(route[segment+1][k]-v)*(progress-segment)),1.7);
      }
    }
    const phase=Math.PI/8;
    for(let i=0;i<3;i++)slab(1.23-i*.13,-.49+i*.23,.10,phase,["#183948","#184650","#205866"][i]);
    // Four banks of gold contacts, etched traces and a recessed signal socket.
    for(let bank=0;bank<4;bank++){
      const a=bank*Math.PI/2;
      const pin=(r,z,h)=>[r*Math.cos(a)-z*Math.sin(a),h,r*Math.sin(a)+z*Math.cos(a)];
      for(let i=-4;i<=4;i++){
        const z=i*.068;
        path([pin(.77,z,-.023),pin(.84,z,-.023)],null,"#dde2a7",1.8);
        path([pin(.72,z,-.023),pin(.62,z,-.023),pin(.55,z*.78,-.023)],null,"#59aaae",.8);
      }
      for(const v of [-1,1]){
        const z=v*.22;
        path([pin(.64,z,-.020),pin(.68,z,-.020),pin(.68,z+.043,-.020),pin(.64,z+.043,-.020)],"#a9cfbd");
      }
    }
    for(const radius of [.48,.39,.30]){
      const rim=loop(radius,-.018,32);
      path(rim,"#0c2635","#5ca7a9");
    }
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      signal([.43*Math.cos(t),-.015,.43*Math.sin(t)],i%3===0?1.8:1);
    }
    const lift=.62+.09*Math.sin(time*1.2),angle=time*.27;
    const waist=loop(.51,lift,6,angle);
    const facets=[];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      facets.push([[waist[i],waist[j],[0,lift+.58,0]],["#53d7b2","#228aa7","#6ee9d2"][i%3]],
        [[waist[j],waist[i],[0,lift-.47,0]],["#176789","#185c70","#319f98"][i%3]]);
    }
    facets.sort(([a],[b])=>a.reduce((n,v)=>n+project(v)[2],0)-b.reduce((n,v)=>n+project(v)[2],0));
    for(const [face,color] of facets)path(face,color,"#8ee9d4");
    for(let i=0;i<5;i++){
      const arc=Array.from({length:24},(_,j)=>{const t=time*.36+i*tau/5+j*.039;
        return [Math.cos(t)*.89,lift+.20*Math.cos(t),Math.sin(t)*.89];});
      path(arc,null,"#71d8ea",1.4);signal(arc[23],2);
    }
  }
  function tick(now){
    if(now-last>=32){time+=Math.min(.05,(now-last)/1000);last=now;paint();}
    frame=requestAnimationFrame(tick);
  }
  function update(){
    cancelAnimationFrame(frame);paint();
    if(visible&&!document.hidden&&!motion.matches){last=performance.now();frame=requestAnimationFrame(tick);}
  }
  new ResizeObserver(()=>{
    width=canvas.clientWidth;height=canvas.clientHeight;
    const density=Math.min(devicePixelRatio||1,1.6);
    canvas.width=Math.round(width*density);canvas.height=Math.round(height*density);
    ctx.setTransform(density,0,0,density,0,0);scale=Math.min(width/5.1,height/3.35);update();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(width)update();}).observe(canvas);
  motion.addEventListener("change",update);document.addEventListener("visibilitychange",update);
})();
