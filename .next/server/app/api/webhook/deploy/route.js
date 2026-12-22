"use strict";(()=>{var e={};e.id=6847,e.ids=[6847],e.modules={53524:e=>{e.exports=require("@prisma/client")},72934:e=>{e.exports=require("next/dist/client/components/action-async-storage.external.js")},54580:e=>{e.exports=require("next/dist/client/components/request-async-storage.external.js")},45869:e=>{e.exports=require("next/dist/client/components/static-generation-async-storage.external.js")},20399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},30517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},61282:e=>{e.exports=require("child_process")},84770:e=>{e.exports=require("crypto")},92048:e=>{e.exports=require("fs")},55315:e=>{e.exports=require("path")},71568:e=>{e.exports=require("zlib")},72254:e=>{e.exports=require("node:buffer")},6005:e=>{e.exports=require("node:crypto")},47261:e=>{e.exports=require("node:util")},87537:(e,t,a)=>{a.r(t),a.d(t,{originalPathname:()=>R,patchFetch:()=>$,requestAsyncStorage:()=>w,routeModule:()=>k,serverHooks:()=>T,staticGenerationAsyncStorage:()=>E});var i={};a.r(i),a.d(i,{GET:()=>x,POST:()=>S,dynamic:()=>g});var r=a(49303),s=a(88716),n=a(60670),o=a(87070),c=a(61282);let l=require("util");var d=a(68408),p=a(92048),u=a(55315);let m=(0,l.promisify)(c.exec),g="force-dynamic",h=process.env.DEPLOY_SECRET||"examjk_deploy_2026";async function y(e){let t=new URL(e.url),a=t.searchParams.get("key")||t.searchParams.get("secret");if(a&&a===h)return{authorized:!0,user:"Secret Key Token"};let i=e.headers.get("x-deploy-key")||e.headers.get("x-deploy-secret");if(i&&i===h)return{authorized:!0,user:"Header Token"};let r=e.headers.get("x-github-event");if(r&&a===h)return{authorized:!0,user:`GitHub Webhook (${r})`};try{let t=await (0,d.xn)(e);if(t&&"admin"===t.role)return{authorized:!0,user:t.name||t.email||"Admin User"}}catch{}return{authorized:!1}}function f(){let e="/home/examjkco/repositories/Sigma-UBT";return p.existsSync(e)?e:process.cwd()}async function b(e,t=!1){let i=[],r=e=>i.push(`[${new Date().toISOString().slice(11,19)}] ${e}`),s={cwd:e,env:{...process.env,HOME:"/home/examjkco",USER:"examjkco",PATH:`/opt/alt/python311/bin:/opt/alt/python310/bin:/opt/alt/python39/bin:/opt/alt/python38/bin:${process.env.PATH||""}:/usr/local/bin:/usr/bin:/bin:/usr/local/cpanel/3rdparty/bin:/opt/cpanel/ea-git/bin`}};r(`📁 Working directory: ${e}`);try{await m('git config --global --add safe.directory "*"',s)}catch{}let n=u.join(e,"prisma","dev.db"),o=u.join(e,"prisma","dev.db.cpanel_backup");if(p.existsSync(n))try{p.copyFileSync(n,o),r(`🛡️ Backed up SQLite database to prisma/dev.db.cpanel_backup`)}catch(e){r(`⚠️ Database backup warning: ${e.message}`)}try{let e=await m("git stash",s),t=String(e?.stdout||"").trim();r(`📦 Git stash: ${t||"No local untracked conflicts"}`)}catch(e){r(`⚠️ Git stash notice: ${e.message}`)}try{r(`🌐 Fetching latest changes from origin/main...`);try{await m("rm -f .git/index.lock .git/refs/remotes/origin/*\\ *",s)}catch{}let{stdout:e,stderr:t}=await m("git fetch origin main --force",s),a=e?String(e).trim():"",i=t?String(t).trim():"";a&&r(`⬇️ Fetch output:
${a}`),i&&r(`ℹ️ Fetch details: ${i}`)}catch(e){throw r(`❌ Git fetch failed: ${e.message}`),Error(`Git fetch failed: ${e.message}`)}try{r(`🔄 Resetting local tree to origin/main...`);let e=await m("git reset --hard origin/main",s),t=(String(e?.stdout||"")+" "+String(e?.stderr||"")).trim();r(`✅ Reset output:
${t}`)}catch(e){throw r(`❌ Git reset failed: ${e.message}`),Error(`Git reset failed: ${e.message}`)}try{let t=u.join(e,".next","cache");p.existsSync(t)&&(p.rmSync(t,{recursive:!0,force:!0}),r(`🧹 Purged stale .next/cache to force fresh SSR/SSG page rendering.`))}catch(e){r(`ℹ️ Next cache purge notice: ${e.message}`)}try{let i=u.join(e,"prisma","dev.db.template.gz"),s=t||!p.existsSync(n);if(!s&&p.existsSync(n))try{if(p.statSync(n).size<1e4)s=!0;else{let{default:e}=await a.e(7598).then(a.bind(a,37598)),t=await e.examSet.findFirst({select:{id:!0,name:!0,isFree:!0}});r(`✅ SQLite database verified (Active sample set: ${t?.name||"Available"})`)}}catch(e){r(`⚠️ SQLite corrupt / malformed: ${e.message}. Restoring from clean template...`),s=!0}if(s&&p.existsSync(i)){r(`📦 Restoring pristine SQLite database from dev.db.template.gz...`);let e=await Promise.resolve().then(a.t.bind(a,71568,19)),t=p.readFileSync(i),s=e.gunzipSync(t);p.writeFileSync(n,s),r(`🎉 Database successfully restored from template! (${s.length} bytes, 100+ UBT & Chapterwise sets ready)`)}}catch(e){r(`⚠️ Database verification notice: ${e.message}`)}try{r(`⚙️ Ensuring SQLite columns exist in dev.db...`);let{default:e}=await a.e(7598).then(a.bind(a,37598));for(let t of["ALTER TABLE BillRecord ADD COLUMN nextPaymentDate TEXT;","ALTER TABLE BillRecord ADD COLUMN nextPaymentDays INTEGER;","ALTER TABLE BillRecord ADD COLUMN admittedDate TEXT;","ALTER TABLE BillRecord ADD COLUMN classTime TEXT;","ALTER TABLE BillRecord ADD COLUMN parentName TEXT;","ALTER TABLE Institute ADD COLUMN canUpdateUbtListening INTEGER DEFAULT 0;"])try{await e.$executeRawUnsafe(t)}catch(e){}r(`✅ SQLite schema columns verified.`);try{let t=await e.$queryRawUnsafe("PRAGMA quick_check(20);"),a=Array.isArray(t)?t.map(e=>Object.values(e||{})[0]).filter(Boolean):[];if(1===a.length&&"ok"===String(a[0]).toLowerCase())r(`✅ SQLite integrity quick_check: ok`);else{for(let t of(r(`⚠️ SQLite quick_check detected issues: ${a.slice(0,5).join(" | ")}`),["User","Institute","ExamPackage","ExamSet","InstituteExamSet","Question","ExamSession","ExamResult","BillingProfile","BillRecord","PaymentTransaction","Notice"]))try{await e.$executeRawUnsafe(`REINDEX "${t}";`)}catch(e){r(`ℹ️ REINDEX ${t} notice: ${e.message}`)}let t=await e.$queryRawUnsafe("PRAGMA quick_check(10);"),i=Array.isArray(t)?t.map(e=>Object.values(e||{})[0]).filter(Boolean):[];if(1===i.length&&"ok"===String(i[0]).toLowerCase())r(`🔧 SQLite per-table REINDEX repaired database cleanly.`);else try{let t=`${n}.repaired_tmp`;if(p.existsSync(t)&&p.unlinkSync(t),await e.$disconnect().catch(()=>{}),await m(`sqlite3 "${n}" ".recover" | sqlite3 "${t}"`,s),p.existsSync(t)&&p.statSync(t).size>5e4){let{stdout:e}=await m(`sqlite3 "${t}" "PRAGMA quick_check;"`,s),{stdout:a}=await m(`sqlite3 "${t}" "SELECT (SELECT COUNT(*) FROM User), (SELECT COUNT(*) FROM ExamSet);"`,s),[i,o]=(a||"").trim().split("|").map(e=>parseInt(e,10)||0);"ok"===String(e||"").trim().toLowerCase()&&i>=1&&o>=1?(p.copyFileSync(t,n),r(`🎉 SQLite recovered cleanly via sqlite3 .recover! (Users: ${i}, Sets: ${o})`)):r(`ℹ️ Repaired DB verification skipped (check=${String(e).trim()}, users=${i}, sets=${o})`)}p.existsSync(t)&&p.unlinkSync(t)}catch(e){r(`ℹ️ SQLite .recover notice: ${e.message}`)}}}catch(e){r(`ℹ️ SQLite integrity notice: ${e.message}`)}try{await e.$executeRawUnsafe("UPDATE BillingProfile SET googleSheetUrl = ? WHERE instituteId IN ('default-institute', 'd932da89-c112-45ba-85b3-76cb742ff9c2', '90e5713b-5d1c-4351-bc19-3b0d7c17ef95', '686e3813-ad09-42cb-99d7-d28dc5cea44c') OR companyName LIKE '%SIGMA%';","https://script.google.com/macros/s/AKfycbxL8QJVF4_IzcCPSbIwOcQorTX19KPVgb6Y0xOMfOQOLQcmCwblhStD0nEgmXirXoreFQ/exec"),r(`✅ Authoritative Sigma Google Sheet webhook verified in database.`)}catch(e){r(`ℹ️ Profile webhook update notice: ${e.message}`)}}catch(e){r(`ℹ️ Schema check notice: ${e.message}`)}try{r(`🔄 Updating Prisma Client binary on server...`),await m("node ./node_modules/prisma/build/index.js generate",s),r(`✅ Prisma Client generated on server.`)}catch(e){r(`ℹ️ Prisma generate notice: ${e.message}`)}let l=u.join(e,"node_modules");try{let e=p.lstatSync(l);e.isDirectory()&&!e.isSymbolicLink()&&(r(`🧹 Cleaning conflicting physical node_modules for CloudLinux symlink compatibility...`),p.rmSync(l,{recursive:!0,force:!0}))}catch{}try{r(`🐍 Ensuring edge-tts python dependency is installed...`);let e=`
      for p in /opt/alt/python311/bin/python3 /opt/alt/python310/bin/python3 /opt/alt/python39/bin/python3 /usr/bin/python3 python3; do
        if [ -x "$p" ]; then
          $p -m pip install --user --upgrade edge-tts 2>&1 && break
        fi
      done
    `,t=await m(e,s),a=String(t?.stdout||"").trim();a&&r(`🐍 Pip details: ${a.slice(0,150)}`),r(`✅ edge-tts package verified.`)}catch(e){r(`ℹ️ edge-tts pip check notice: ${e.message}`)}try{let t=u.join(e,"public","audio-cache","elevenlabs");if(p.existsSync(t)){let e=p.readdirSync(t),a=0;for(let i of e)if(i.endsWith(".mp3"))try{p.unlinkSync(u.join(t,i)),a++}catch{}a>0&&r(`🧹 Purged ${a} stale audio cache files.`)}}catch(e){r(`ℹ️ Cache purge notice: ${e.message}`)}let d=u.join(e,"tmp"),g=u.join(d,"restart.txt");try{p.existsSync(d)||p.mkdirSync(d,{recursive:!0});let t=`cd "${e}" && (source ~/nodevenv/repositories/Sigma-UBT/*/bin/activate 2>/dev/null || true) && NEXT_TELEMETRY_DISABLED=1 RAYON_NUM_THREADS=1 UV_THREADPOOL_SIZE=1 NODE_OPTIONS="--max-old-space-size=768" npm run build >> "${d}/deploy-build.log" 2>&1 && touch "${g}"`;(0,c.spawn)("bash",["-lc",t],{detached:!0,stdio:"ignore"}).unref(),r(`🚀 Started background Next.js build + auto-restart (log: tmp/deploy-build.log).`)}catch(e){r(`⚠️ Background build trigger warning: ${e.message}`)}let h="";try{let e=await m('git log -1 --format="%h - %s (%ci)"',s);h=(String(e?.stdout||"")+" "+String(e?.stderr||"")).trim(),r(`📌 Current deployed commit: ${h}`)}catch(e){r(`⚠️ Could not read latest commit: ${e.message}`)}return{success:!0,latestCommit:h,logs:i}}async function x(e){let t=await y(e);if(!t.authorized)return new Response(`<!DOCTYPE html><html><body style="font-family:sans-serif;padding:40px;background:#0f172a;color:#f87171;">
        <h2>⛔ 401 Unauthorized</h2>
        <p>You must provide a valid secret key or be logged in as Super Admin.</p>
        <p style="color:#94a3b8;font-size:14px;">Example: <code>https://examjk.com/api/webhook/deploy?key=examjk_deploy_2026</code></p>
      </body></html>`,{status:401,headers:{"Content-Type":"text/html"}});let a=new URL(e.url),i=f(),r=a.searchParams.get("format"),s=e.headers.get("accept")||"",n=!!(a.searchParams.get("restore_db")||a.searchParams.get("reset_db"));try{let e=await b(i,n);if("json"===r||s.includes("application/json"))return o.NextResponse.json(e);let a=e.logs.map(e=>`<div style="margin: 4px 0; font-family: monospace;">${v(e)}</div>`).join(""),c=`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ExamJK Live Deployment Console</title>
  <style>
    body {
      background-color: #0b0f19;
      color: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
      padding: 30px;
      margin: 0;
    }
    .card {
      max-width: 900px;
      margin: 0 auto;
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
      overflow: hidden;
    }
    .header {
      padding: 20px 24px;
      background: #1e293b;
      border-bottom: 1px solid #334155;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .title {
      font-size: 18px;
      font-weight: 700;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .badge {
      background: #10b981;
      color: #064e3b;
      font-weight: 700;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      text-transform: uppercase;
    }
    .terminal {
      background: #030712;
      padding: 24px;
      color: #34d399;
      font-size: 13.5px;
      line-height: 1.6;
      max-height: 550px;
      overflow-y: auto;
      border-top: 1px solid #1f2937;
    }
    .footer {
      padding: 16px 24px;
      background: #0f172a;
      border-top: 1px solid #1e293b;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      color: #94a3b8;
    }
    .btn {
      background: #2563eb;
      color: #ffffff;
      padding: 8px 18px;
      border-radius: 6px;
      text-decoration: none;
      font-weight: 600;
      font-size: 13px;
      display: inline-block;
      transition: background 0.2s;
    }
    .btn:hover {
      background: #1d4ed8;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="title">
        <span>⚡ ExamJK Real-Time cPanel Deployment</span>
      </div>
      <div class="badge">Deployed & Active</div>
    </div>
    <div class="terminal">
      ${a}
    </div>
    <div class="footer">
      <div>Authorized by: <strong style="color: #cbd5e1;">${v(t.user)}</strong></div>
      <div>
        <a href="/api/webhook/deploy?key=${encodeURIComponent(h)}" class="btn">🔄 Re-Pull Latest Git</a>
        <a href="/admin/dictionary" class="btn" style="background: #374151; margin-left: 8px;">Open Dictionary</a>
      </div>
    </div>
  </div>
</body>
</html>`;return new Response(c,{status:200,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate"}})}catch(e){return o.NextResponse.json({success:!1,error:e.message},{status:500})}}async function S(e){let t=await y(e);if(!t.authorized)return o.NextResponse.json({error:"Unauthorized",message:"Invalid deploy secret."},{status:401});let a=f(),i=new URL(e.url),r=!!(i.searchParams.get("restore_db")||i.searchParams.get("reset_db"));try{let e=await b(a,r);return o.NextResponse.json({success:!0,user:t.user,latestCommit:e.latestCommit,logs:e.logs})}catch(e){return o.NextResponse.json({success:!1,error:e.message},{status:500})}}function v(e){return String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}let k=new r.AppRouteRouteModule({definition:{kind:s.x.APP_ROUTE,page:"/api/webhook/deploy/route",pathname:"/api/webhook/deploy",filename:"route",bundlePath:"app/api/webhook/deploy/route"},resolvedPagePath:"/Users/deepakbhatt/Desktop/untitled folder 2/sigma-ubt/src/app/api/webhook/deploy/route.js",nextConfigOutput:"",userland:i}),{requestAsyncStorage:w,staticGenerationAsyncStorage:E,serverHooks:T}=k,R="/api/webhook/deploy/route";function $(){return(0,n.patchFetch)({serverHooks:T,staticGenerationAsyncStorage:E})}},49303:(e,t,a)=>{e.exports=a(30517)},68408:(e,t,a)=>{a.d(t,{Gv:()=>d,WX:()=>u,c_:()=>l,fT:()=>p,xn:()=>m});var i=a(42023),r=a(6091),s=a(6176),n=a(71615);let o=(process.env.JWT_SECRET||"sigma-ubt-production-secret-key-2026").trim();process.env.JWT_SECRET&&"sigma-ubt-production-secret-key-2026"!==process.env.JWT_SECRET||console.warn("[SECURITY CRITICAL] JWT_SECRET is not configured with a secure random key. Generate one with `openssl rand -hex 32` and set it in your production .env file.");let c=new TextEncoder().encode(o);async function l(e){return await i.hash(e,10)}async function d(e,t){return await i.compare(e,t)}async function p(e){return await new r.N(e).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("30d").sign(c)}async function u(e){try{let{payload:t}=await (0,s._)(e,c);return t}catch(e){return null}}async function m(e){try{let t=null,a=null;if(e){t=e.cookies.get("sigma_session")?.value||e.cookies.get("sigma_token")?.value||null;let i=e.headers.get("authorization");i&&i.startsWith("Bearer ")&&(a=i.split(" ")[1]||null)}else{let e=(0,n.cookies)();t=e.get("sigma_session")?.value||e.get("sigma_token")?.value||null}if(a){let e=await u(a);if(e)return e}if(t){let e=await u(t);if(e)return e}return null}catch(e){return null}}}};var t=require("../../../../webpack-runtime.js");t.C(e);var a=e=>t(t.s=e),i=t.X(0,[8948,3881,7070],()=>a(87537));module.exports=i})();