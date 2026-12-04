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
const origin="https://layout.test";
const workerOrigin="https://apagoumesmo.pages.dev";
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
  const mailbox=[];
  const mf = new Miniflare({workers:[{name:"layout",modules:true, script:fs.readFileSync(process.argv[2],"utf8"),compatibilityDate:"2025-06-01",compatibilityFlags:["nodejs_compat"],
    outboundService:async req=>{
      if(req.url!=="https://api.brevo.com/v3/smtp/email"||req.method!=="POST")return new Response(null,{status:503});
      mailbox.push(await req.json());return Response.json({messageId:"fixture"});
    },bindings:{REFERENCE_SECRET:"local-test-reference-key-only".repeat(2)},d1Databases:["ACCOUNTS"],serviceBindings:{ASSETS:req=>{
      const file=path.join(root,"dist",new URL(req.url).pathname);
      if(!file.startsWith(path.join(root,"dist")+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return new Response(null,{status:404});
      return new Response(fs.readFileSync(file),{headers:{"content-type":mime[path.extname(file)]||"application/octet-stream"}});
    }}}]});
  let browser,closing=false;
  try{
    const db=await mf.getD1Database("ACCOUNTS");
    for(const name of ["staging","accounts","project_references","google","login_events","plan_grants","plan_revocations","billing","project_checks","billing_events"]){
      const sql=fs.readFileSync(path.join(root,"cloudflare/migration",name+".sql"),"utf8").replace(/^\uFEFF/,"").replace(/^\s*--[^\n]*/gm,"").replace(/\s+/g," ").trim();
      await db.exec(sql);
    }
    const authPost=(action,data)=>mf.dispatchFetch(workerOrigin+"/api/account/"+action,{method:"POST",headers:{Origin:workerOrigin,"Content-Type":"application/json"},body:JSON.stringify(data)});
    const email="registration@example.invalid";
    for(const action of ["signup","recover"]){
      const start=await authPost(action,{email});assert.equal(start.status,200);
      const mail=mailbox.shift();assert.equal(mail.to[0].email,email);
      const link=mail.textContent.match(/am_reset=([a-f0-9]+)/)[1],password=crypto.randomBytes(16).toString("hex");
      assert.equal((await authPost("redeem",{token:link,password})).status,200);
      assert.equal((await authPost("redeem",{token:link,password})).status,400);
      assert.equal((await authPost("login",{email,password})).status,200);
    }
    const password=crypto.randomBytes(18).toString("hex"),salt=crypto.randomBytes(24);
    const passwordHash=salt.toString("hex")+":"+crypto.pbkdf2Sync(password,salt,100000,32,"sha512").toString("hex");
    const token=crypto.randomBytes(32).toString("hex");
    await db.prepare("INSERT INTO members(id,email,confirmed_at) VALUES('layout-fixture',?,CURRENT_TIMESTAMP)").bind(process.env.LAYOUT_OWNER_EMAIL||"layout@example.invalid").run();
    await db.prepare("UPDATE members SET password_hash=? WHERE id='layout-fixture'").bind(passwordHash).run();
    await db.prepare("INSERT INTO sessions VALUES(?,'layout-fixture',0,?)").bind(crypto.createHash("sha256").update(token).digest("hex"),Math.floor(Date.now()/1000)+3600).run();
    browser=await chromium.launch(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{});
    for(const width of (process.env.LAYOUT_WIDTHS||"1366,390").split(",").map(Number)){
      const ctx=await browser.newContext({viewport:{width,height:850},colorScheme:width===390?"dark":"light",reducedMotion:width===390?"reduce":"no-preference"});
      const page=await ctx.newPage();let gate;
      await page.route("**/*",async route=>{
        const request=route.request(),url=new URL(request.url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname==="/system.js"&&gate)await gate;
        try{
          // Exercise the allowlisted application origin entirely within local D1.
          const headers=await request.allHeaders();
          if(headers.origin===origin)headers.origin=workerOrigin;
          const res=await mf.dispatchFetch(workerOrigin+url.pathname+url.search,{method:request.method(),headers,body:request.postDataBuffer()||undefined,redirect:"manual"});
          const responseHeaders=Object.fromEntries(res.headers.entries());
          if(responseHeaders.location?.startsWith(workerOrigin))responseHeaders.location=origin+responseHeaders.location.slice(workerOrigin.length);
          await route.fulfill({status:res.status,headers:responseHeaders,body:Buffer.from(await res.arrayBuffer())});
        }catch(error){
          if(!closing && !page.isClosed())throw error;
        }
      });
      async function check(slug,workspace,viaLink=false,hash=""){
        let release;gate=new Promise(r=>release=r);
        const target=origin+"/"+(slug?slug+"/":"")+hash;
        try{
          if(viaLink){
            if(width<=960)await page.locator("#shell-menu").click();
            const changed=page.waitForURL(target,{waitUntil:"commit"});
            await page.locator('.sidenav a[href="/'+slug+'/"]').evaluate(a=>a.click());
            await changed;
          }else await page.goto(target,{waitUntil:"commit"});
          await page.locator("main").waitFor();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          const before=await page.evaluate(geometry);
          assert.equal(before.theme,width===390?"dark":"light");
          assert.equal(before.legacy,false);
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          if(overflow>1)throw Error(slug+" overflows at "+width+" by "+overflow+" px");
          assert.equal(await page.locator("#workspace-navigation").count(),workspace?1:0);
          if(workspace){assert.equal(before.header[2],58);assert.equal(!!before.rail,width>960);}
          release();await page.waitForLoadState("domcontentloaded");await page.evaluate(()=>document.fonts.ready);
          assert.deepEqual(await page.evaluate(geometry),before,slug+" chrome shifted at "+width);
          if(process.env.LAYOUT_SHOTS){
            const dir=path.resolve(process.env.LAYOUT_SHOTS,String(width));fs.mkdirSync(dir,{recursive:true});
            await page.screenshot({path:path.join(dir,(slug||"home")+(hash?"-admin":workspace?"-member":"")+".png"),animations:"disabled"});
          }
          if(slug==="conta"&&workspace)await page.locator(hash?"#limit-settings":"#panel-perfil").waitFor({state:"attached"});
        }finally{release();}
      }
      for(const slug of [...publicScreens,"conta"])await check(slug,false);
      await ctx.addCookies([{name:"__Host-am-session",value:token,url:origin,secure:true,httpOnly:true}]);
      for(const [index,slug] of screens.entries())await check(slug,true,index>0);
      if(width===390){
        await page.goto(origin+"/conferir/");
        await page.locator("#client-name").fill("CRM");
        await page.locator("#client-save").click();
        await page.locator("#reference-tools").waitFor();
        await page.locator("#reference-tools summary").click();
        const file=content=>({name:"fixture.csv",mimeType:"text/csv",buffer:Buffer.from(content)});
        await page.locator("#exclusions").setInputFiles(file("id\n001\n001"));
        await page.locator("#reference-origin").fill("CRM");
        await page.locator("#reference-preview").click();await page.locator("#reference-save").click();
        await page.locator("#reference-choice").waitFor();
        await page.reload();
        await page.locator("#project-picker").selectOption("CRM");
        await page.waitForFunction(()=>document.querySelector("#use-reference").checked);
        await page.locator("#batch").setInputFiles(file("id\n001\n1"));
        await page.locator("#controls .primary").click();await page.locator("#result").waitFor();
        assert.match(await page.locator("#totals").textContent(),/1 bloqueado/);
        assert.ok(await page.locator("#download").isVisible());
        const receipt=await page.evaluate(async()=>await (await fetch(document.querySelector("#receipt").href)).json());
        assert.equal(receipt.records,2);assert.equal(receipt.conflicts,1);
        page.on("dialog",d=>d.accept(d.type()==="prompt"?"Operações":undefined));
        await page.locator("#project-rename").click();await page.waitForFunction(()=>document.querySelector("#project-picker").textContent.includes("Operações"));
        await page.locator("#project-archive").click();await page.locator("#project-archive").filter({hasText:"Restaurar"}).waitFor();
        await page.locator("#project-archive").click();await page.locator("#project-archive").filter({hasText:"Arquivar"}).waitFor();
        await page.locator("#project-delete").click();await page.waitForFunction(()=>document.querySelector("#client-name").value==="");
        assert.equal((await mf.dispatchFetch(origin+"/nenhuma-pagina/",{headers:{accept:"text/html",cookie:"__Host-am-session="+token}})).status,404);
      }
      if(process.env.LAYOUT_OWNER_EMAIL)await check("conta",true,false,"#administrador");
      const admin=await mf.dispatchFetch(origin+"/administrador/",{headers:{cookie:"__Host-am-session="+token},redirect:"manual"});
      assert.equal(admin.status,process.env.LAYOUT_OWNER_EMAIL?302:403);
      if(width===390){
        await ctx.clearCookies(); await page.goto(origin+"/conta/?next=%2Fpainel%2F");
        await page.locator("#email").fill(process.env.LAYOUT_OWNER_EMAIL||"layout@example.invalid");
        await page.locator("#password").fill(password);await page.locator("#submit").click();
        await page.waitForURL(origin+"/painel/");
        await page.goto(origin+"/conta/");assert.ok(await page.locator("body.member-account").count());
        await page.reload();assert.ok(await page.locator("body.member-account").count());
        await page.goBack();await page.goForward();assert.ok(await page.locator("body.member-account").count());
        const status=await page.evaluate(async()=>(await fetch("/api/account/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"})).status);
        assert.equal(status,200);
        assert.ok(!(await ctx.cookies()).some(c=>c.name==="__Host-am-session"));
        const denied=await mf.dispatchFetch(workerOrigin+"/painel/",{redirect:"manual"});
        assert.equal(denied.status,302);const target=new URL(denied.headers.get("location"));
        assert.equal(target.pathname,"/conta/");await page.goto(origin+target.pathname+target.search);
        assert.ok(await page.locator("#email").isEnabled());
      }
      console.log(width+"px: stable first paint and navigation across public and protected pages");
      await ctx.close();
    }
  }finally{closing=true;await browser?.close();await mf.dispose();}
})().catch(error=>{console.error(error);process.exitCode=1;});
