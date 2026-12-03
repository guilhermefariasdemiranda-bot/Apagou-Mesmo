// Run after wrangler deploy --dry-run --outdir <bundle>. Uses only an in-memory D1 database.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const {Miniflare} = require(process.env.MINIFLARE_MODULE || "miniflare");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = path.resolve(__dirname, "..");
const mime = {".css":"text/css",".html":"text/html;charset=utf-8",".js":"text/javascript",".svg":"image/svg+xml",".woff2":"font/woff2",".jpg":"image/jpeg",".mp4":"video/mp4"};
const screens = ["painel","conferir","oficina","investigar","evidencias","guia","noticias","conta","assinar"];
const publicScreens = ["", "conhecer", "precos"];
const origin = "https://layout.test";
function geometry() {
  const bounds = selector => {
    const el = document.querySelector(selector);
    if (!el || !el.getClientRects().length) return null;
    const {x,width,height} = el.getBoundingClientRect();
    return [Math.round(x),Math.round(width),Math.round(height)];
  };
  return { header:bounds("body>header"), rail:bounds("#workspace-navigation"),
    main:bounds("main")?.slice(0,2),background:getComputedStyle(document.body).backgroundColor,
    legacy:!!document.querySelector("header .tool-menu"),theme:document.documentElement.dataset.theme };
}
(async()=>{
  const mf = new Miniflare({workers:[{name:"layout",modules:true, script:fs.readFileSync(process.argv[2],"utf8"),compatibilityDate:"2025-06-01",compatibilityFlags:["nodejs_compat"],
    d1Databases:["ACCOUNTS"],serviceBindings:{ASSETS:req=>{
      const file=path.join(root,"dist",new URL(req.url).pathname);
      if(!file.startsWith(path.join(root,"dist")+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return new Response(null,{status:404});
      return new Response(fs.readFileSync(file),{headers:{"content-type":mime[path.extname(file)]||"application/octet-stream"}});
    }}}]});
  let browser;
  try{
    const db=await mf.getD1Database("ACCOUNTS");
    for(const name of ["staging","accounts","google","login_events","plan_grants","plan_revocations","billing","project_checks","billing_events"]){
      const sql=fs.readFileSync(path.join(root,"cloudflare/migration",name+".sql"),"utf8").replace(/^\uFEFF/,"").replace(/^\s*--[^\n]*/gm,"").replace(/\s+/g," ").trim();
      await db.exec(sql);
    }
    const token=crypto.randomBytes(32).toString("hex");
    await db.prepare("INSERT INTO members(id,email,confirmed_at) VALUES('layout-fixture',?,CURRENT_TIMESTAMP)").bind(process.env.LAYOUT_OWNER_EMAIL||"layout@example.invalid").run();
    await db.prepare("INSERT INTO sessions VALUES(?,'layout-fixture',0,?)").bind(crypto.createHash("sha256").update(token).digest("hex"),Math.floor(Date.now()/1000)+3600).run();
    browser=await chromium.launch(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{});
    for(const width of [1366,390]){
      const ctx=await browser.newContext({viewport:{width,height:850},colorScheme:width===390?"dark":"light",reducedMotion:width===390?"reduce":"no-preference"});
      const page=await ctx.newPage();let gate;
      await page.route("**/*",async route=>{
        const request=route.request(),url=new URL(request.url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname==="/system.js"&&gate)await gate;
        const res=await mf.dispatchFetch(url.href,{method:request.method(),headers:await request.allHeaders(),body:request.postDataBuffer()||undefined,redirect:"manual"});
        await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers.entries()),body:Buffer.from(await res.arrayBuffer())});
      });
      async function check(slug,workspace,viaLink=false,hash=""){
        let release;gate=new Promise(r=>release=r);
        const target=origin+"/"+(slug?slug+"/":"")+hash;
        try{
          if(viaLink){
            if(width===390)await page.locator("#shell-menu").click();
            const changed=page.waitForURL(target,{waitUntil:"commit"});
            await page.locator('.sidenav a[href="/'+slug+'/"]').evaluate(a=>a.click());
            await changed;
          }else await page.goto(target,{waitUntil:"commit"});
          await page.locator("main").waitFor();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          const before=await page.evaluate(geometry);
          assert.equal(before.theme,width===390?"dark":"light");
          assert.equal(before.legacy,false);
          assert.equal(await page.locator("#workspace-navigation").count(),workspace?1:0);
          if(workspace){assert.equal(before.header[2],58);assert.equal(!!before.rail,width>960);}
          release();await page.waitForLoadState("domcontentloaded");await page.evaluate(()=>document.fonts.ready);
          assert.deepEqual(await page.evaluate(geometry),before,slug+" chrome shifted at "+width);
          if(slug==="conta"&&workspace)await page.locator(hash?"#limit-settings":"#panel-perfil").waitFor({state:"attached"});
        }finally{release();}
      }
      for(const slug of [...publicScreens,"conta"])await check(slug,false);
      await ctx.addCookies([{name:"__Host-am-session",value:token,url:origin,secure:true,httpOnly:true}]);
      for(const [index,slug] of screens.entries())await check(slug,true,index>0);
      if(process.env.LAYOUT_OWNER_EMAIL)await check("conta",true,false,"#administrador");
      const admin=await mf.dispatchFetch(origin+"/administrador/",{headers:{cookie:"__Host-am-session="+token},redirect:"manual"});
      assert.equal(admin.status,process.env.LAYOUT_OWNER_EMAIL?302:403);
      console.log(width+"px: stable first paint and navigation across public and protected pages");
      await ctx.close();
    }
  }finally{await browser?.close();await mf.dispose();}
})().catch(error=>{console.error(error);process.exitCode=1;});
