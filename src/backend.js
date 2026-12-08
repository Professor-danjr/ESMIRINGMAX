/* ESMIRINGMAX account + cloud sync (progressive enhancement). Works offline when stack keys are empty. */
(() => {
const CFG = window.ESM_STACK || {};
const LS_NICK = "esm_nick", LS_CRED = "esm_passkey_cred";
let supa = null, supaReady = false, session = null;
let liveRoom = null, liveEls = null;
function cfgOn(k){ const v = (CFG[k]||"").trim(); return v.length > 8; }
function supaOn(){ return cfgOn("SUPABASE_URL") && cfgOn("SUPABASE_ANON_KEY"); }
function liveOn(){ return cfgOn("LIVEKIT_URL") && cfgOn("LIVEKIT_TOKEN_ENDPOINT"); }
// ---------- styles ----------
function ensureStyles(){
  if(document.getElementById("esmAccCss")) return;
  const s = document.createElement("style"); s.id = "esmAccCss";
  s.textContent = ".esm-accbtn{width:34px;height:34px;border-radius:50%;border:1px solid var(--line);background:var(--bg3);color:var(--fg);cursor:pointer;font-size:16px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}.esm-accbtn:hover{border-color:var(--acc2)}.esm-modal{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7)}.esm-box{width:100%;max-width:400px;background:var(--bg2);border:1px solid var(--line);border-radius:10px;padding:18px}.esm-box h3{margin:0 0 10px;font-size:17px}.esm-box input{width:100%;background:var(--bg);border:1px solid var(--line);border-radius:6px;color:var(--fg);padding:9px 10px;margin:6px 0;font-size:14px;box-sizing:border-box}.esm-box .row{display:flex;gap:8px;margin-top:10px}.esm-box .mut{color:var(--mut);font-size:12px;margin-top:8px}.esm-live{position:fixed;right:10px;bottom:70px;z-index:150;background:var(--bg2);border:1px solid var(--line);border-radius:10px;padding:10px;width:240px}.esm-live video,.esm-live audio{display:block;width:100%;margin-top:6px;background:#000;border-radius:6px}";
  document.head.appendChild(s);
}
// ---------- Supabase ----------
async function initSupa(){
  if(supaReady || !supaOn()) return supa;
  try{
    const m = await import("https://esm.sh/@supabase/supabase-js@2.39.0");
    supa = m.createClient(CFG.SUPABASE_URL.trim(), CFG.SUPABASE_ANON_KEY.trim());
    supaReady = true;
    const { data } = await supa.auth.getSession();
    session = data.session || null;
    supa.auth.onAuthStateChange((_e, s) => { session = s; updateAccBtn(); if(s) pullCloud(); });
    subscribeRealtime();
  }catch(e){ console.warn("cloud off", e); supa = null; }
  return supa;
}
async function subscribeRealtime(){
  if(!supa || !session) return;
  try{
    supa.channel("esm-hist").on("postgres_changes", { event: "*", schema: "public", table: "watch_history", filter: "user_id=eq." + session.user.id }, (p) => {
      try{
        if(p.new && p.new.url){ const l = cwLocalRead(); const i = l.findIndex(x => x.url === p.new.url); const rec = { url: p.new.url, title: p.new.title, poster: p.new.poster, position_sec: p.new.position_sec, duration_sec: p.new.duration_sec, updated_at: Date.now() }; if(i>=0) l[i]=rec; else l.unshift(rec); cwLocalWrite(l.slice(0,16)); } 
      }catch{}
    }).subscribe();
  }catch{}
}
function cwLocalRead(){ try{ const a = JSON.parse(localStorage.getItem("bx_cw_v1")||"[]"); return Array.isArray(a)?a:[]; }catch{ return []; } }
function cwLocalWrite(a){ try{ localStorage.setItem("bx_cw_v1", JSON.stringify(a.slice(0,16))); }catch{} }
async function pullCloud(){
  if(!supa || !session) return;
  try{
    const { data } = await supa.from("watch_history").select("*").order("updated_at", { ascending:false }).limit(16);
    if(data && data.length){ const local = cwLocalRead(); const byUrl = {}; local.forEach(r => byUrl[r.url]=r); data.forEach(r => { if(!byUrl[r.url]) local.push({ url:r.url, title:r.title, poster:r.poster, position_sec:r.position_sec, duration_sec:r.duration_sec, updated_at:new Date(r.updated_at).getTime() }); }); cwLocalWrite(local.slice(0,16)); }
  }catch{}
}
async function syncWatch(rec){
  if(!supa || !session || !rec || !rec.url) return;
  try{ await supa.from("watch_history").upsert({ user_id: session.user.id, url: rec.url, title: rec.title||"", poster: rec.poster||"", position_sec: Math.floor(rec.position_sec||0), duration_sec: Math.floor(rec.duration_sec||0), updated_at: new Date().toISOString() }, { onConflict: "user_id,url" }); }catch{}
}
async function rateCloud(url, stars){
  if(!supa || !session) return;
  try{ await supa.from("ratings").upsert({ user_id: session.user.id, url, stars, updated_at: new Date().toISOString() }, { onConflict: "user_id,url" }); }catch{}
}
// ---------- WebAuthn (device biometrics) ----------
function webAuthnAvailable(){ return !!(navigator.credentials && window.PublicKeyCredential); }
function bufToB64(b){ return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }
function b64ToBuf(s){ s=s.replace(/-/g,"+").replace(/_/g,"/"); while(s.length%4) s+="="; const bin=atob(s); const b=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) b[i]=bin.charCodeAt(i); return b.buffer; }
async function passkeyRegister(){
  if(!webAuthnAvailable()) throw new Error("no-webauthn");
  const nick = (localStorage.getItem(LS_NICK)||"user").slice(0,32);
  const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: CFG.APP_NAME||"ESMIRINGMAX" }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: nick, displayName: nick }, pubKeyCredParams: [{ alg:-7, type:"public-key" },{ alg:-257, type:"public-key" }], authenticatorSelection: { userVerification: "required" }, timeout: 60000 } });
  localStorage.setItem(LS_CRED, JSON.stringify({ id: cred.id, rawId: bufToB64(cred.rawId) }));
  return true;
}
async function passkeyLogin(){
  const saved = JSON.parse(localStorage.getItem(LS_CRED)||"null");
  if(!saved) throw new Error("no-cred");
  await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ id: b64ToBuf(saved.rawId), type:"public-key" }], userVerification: "required", timeout: 60000 } });
  localStorage.setItem("esm_unlocked","1");
  return true;
}
// ---------- LiveKit watch party ----------
async function joinParty(roomName){
  if(!liveOn()) throw new Error("live-off");
  const m = await import("https://esm.sh/livekit-client@2.5.0");
  const identity = (localStorage.getItem(LS_NICK)||"guest") + "-" + Math.floor(Math.random()*9999);
  const r = await fetch(CFG.LIVEKIT_TOKEN_ENDPOINT.trim(), { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ room: roomName, identity }) });
  if(!r.ok) throw new Error("token " + r.status);
  const { token } = await r.json();
  const room = new m.Room();
  await room.connect(CFG.LIVEKIT_URL.trim(), token);
  await room.localParticipant.setMicrophoneEnabled(false);
  await room.localParticipant.setCameraEnabled(false);
  showLivePanel(room, roomName);
  liveRoom = room;
  return room;
}
function showLivePanel(room, roomName){
  closeLivePanel();
  const d = document.createElement("div"); d.className = "esm-live"; d.id = "esmLive";
  d.innerHTML = "<b>Watch Party: " + roomName.replace(/</g,"&lt;") + "</b><div class=mut style='color:var(--mut);font-size:12px'><span id=esmPc>1</span> in room</div><div id=esmVids></div><div class=row style='display:flex;gap:6px;margin-top:8px'><button class=src-btn id=esmMic>Mic</button><button class=src-btn id=esmLeave>Leave</button></div>";
  document.body.appendChild(d);
  const upd = () => { const el = document.getElementById("esmPc"); if(el) el.textContent = String(room.remoteParticipants.size + 1); };
  room.on("participantConnected", upd); room.on("participantDisconnected", upd);
  room.on("trackSubscribed", (t) => { if(t.kind==="video"||t.kind==="audio"){ const el = t.attach(); document.getElementById("esmVids").appendChild(el); } });
  document.getElementById("esmLeave").onclick = () => { try{ room.disconnect(); }catch{} closeLivePanel(); };
  let mic=false; document.getElementById("esmMic").onclick = async (e) => { mic=!mic; await room.localParticipant.setMicrophoneEnabled(mic); e.target.textContent = mic?"Mute":"Mic"; };
}
function closeLivePanel(){ const d = document.getElementById("esmLive"); if(d) d.remove(); liveRoom=null; }
// ---------- Account UI ----------
function updateAccBtn(){
  const b = document.getElementById("esmAccBtn");
  if(!b) return;
  const nick = localStorage.getItem(LS_NICK);
  b.textContent = nick ? nick.slice(0,1).toUpperCase() : "\u25cb";
  b.title = session ? ("Signed in") : (nick ? nick + " (offline)" : "Account");
}
function openAccount(){
  ensureStyles();
  closeAccount();
  const nick = localStorage.getItem(LS_NICK)||"";
  const m = document.createElement("div"); m.className="esm-modal"; m.id="esmModal";
  m.innerHTML = "<div class=esm-box><h3>Account</h3>"
    + "<input id=esmNick placeholder='Nickname' value='" + nick.replace(/"/g,"&quot;") + "'>"
    + (supaOn() ? "<input id=esmEmail placeholder='Email' type=email><input id=esmPass placeholder='Password' type=password><div class=row><button class=src-btn id=esmSignIn>Sign in</button><button class=src-btn id=esmSignUp>Sign up</button><button class=src-btn id=esmSignOut>Sign out</button></div><div class=mut id=esmAuthMsg>" + (session ? "Signed in." : "Cloud sync off \u2014 sign in to sync history.") + "</div>" : "<div class=mut>Offline mode \u2014 history stays on this device.</div>")
    + (webAuthnAvailable() ? "<div class=row><button class=src-btn id=esmPkReg>Fingerprint setup</button><button class=src-btn id=esmPkGo>Fingerprint unlock</button></div>" : "")
    + (liveOn() ? "<input id=esmRoom placeholder='Watch party room (e.g. movie-night)'><div class=row><button class=src-btn id=esmJoin>Join watch party</button></div>" : "")
    + "<div class=row><button class=src-btn id=esmSave>Save</button><button class=src-btn id=esmClose>Close</button></div></div>";
  document.body.appendChild(m);
  document.getElementById("esmSave").onclick = () => { const v = (document.getElementById("esmNick").value||"").trim().slice(0,24); if(v) localStorage.setItem(LS_NICK, v); updateAccBtn(); closeAccount(); };
  document.getElementById("esmClose").onclick = closeAccount;
  m.addEventListener("click", (e) => { if(e.target===m) closeAccount(); });
  const msg = (t) => { const el = document.getElementById("esmAuthMsg"); if(el) el.textContent = t; };
  const si = document.getElementById("esmSignIn");
  if(si && supa){ si.onclick = async () => { try{ const em=document.getElementById("esmEmail").value, pw=document.getElementById("esmPass").value; const { error } = await supa.auth.signInWithPassword({ email:em, password:pw }); msg(error?error.message:"Signed in."); updateAccBtn(); }catch(e){ msg(String(e.message||e)); } }; }
  const su = document.getElementById("esmSignUp");
  if(su && supa){ su.onclick = async () => { try{ const em=document.getElementById("esmEmail").value, pw=document.getElementById("esmPass").value; const { error } = await supa.auth.signUp({ email:em, password:pw }); msg(error?error.message:"Check email to confirm."); }catch(e){ msg(String(e.message||e)); } }; }
  const so = document.getElementById("esmSignOut");
  if(so && supa){ so.onclick = async () => { await supa.auth.signOut(); session=null; msg("Signed out."); updateAccBtn(); }; }
  const pr = document.getElementById("esmPkReg");
  if(pr) pr.onclick = async () => { try{ await passkeyRegister(); alert("Fingerprint ready on this device."); }catch(e){ alert("Setup failed: " + (e.message||e)); } };
  const pg = document.getElementById("esmPkGo");
  if(pg) pg.onclick = async () => { try{ await passkeyLogin(); alert("Unlocked."); closeAccount(); }catch(e){ alert("Unlock failed: " + (e.message||e)); } };
  const j = document.getElementById("esmJoin");
  if(j) j.onclick = async () => { const rm = (document.getElementById("esmRoom").value||"lobby").trim(); try{ await joinParty(rm); closeAccount(); }catch(e){ alert("Join failed: " + (e.message||e)); } };
}
function closeAccount(){ const m = document.getElementById("esmModal"); if(m) m.remove(); }
function injectAccBtn(){
  ensureStyles();
  if(document.getElementById("esmAccBtn")) return;
  const host = document.querySelector(".hd-acc");
  if(!host) { setTimeout(injectAccBtn, 800); return; }
  const b = document.createElement("button");
  b.id = "esmAccBtn"; b.className = "esm-accbtn"; b.type = "button"; b.setAttribute("aria-label","Account");
  b.onclick = openAccount;
  host.prepend(b);
  updateAccBtn();
}
window.ESM_Backend = { syncWatch, rateCloud, pullCloud, passkeyRegister, passkeyLogin, joinParty, openAccount, initSupa, getSession: () => session, isCloud: () => !!(supa&&session), webAuthnAvailable };
injectAccBtn();
initSupa();
})();
