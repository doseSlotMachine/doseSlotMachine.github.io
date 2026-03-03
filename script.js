// ✅ 여기만 너 환경에 맞게 변경
const API_BASE = "https://carbon-following-whose-millennium.trycloudflare.com"; // 예: https://xxxx.trycloudflare.com

// ====== DOM ======
const spinBtn = document.getElementById("spinBtn");
const resultText = document.getElementById("resultText");
const triesText = document.getElementById("triesText");
const hypeText = document.getElementById("hypeText");
const banner = document.getElementById("banner");
const leverArm = document.getElementById("leverArm");

const strip1 = document.getElementById("strip1");
const strip2 = document.getElementById("strip2");
const strip3 = document.getElementById("strip3");

const musicToggle = document.getElementById("musicToggle");
const musicVol = document.getElementById("musicVol");

const badgeCode = document.getElementById("badgeCode");

const canvas = document.getElementById("fxCanvas");
const ctx = canvas.getContext("2d");

// ====== 세션 ======
const sessionId = localStorage.getItem("dos_session_id") || "";
const ticketValue = Number(localStorage.getItem("dos_ticket_value") || "0");

// 없으면 entry로
if (!sessionId) {
  window.location.href = "index.html";
}

// badge에 티켓값 표시(선택)
if (badgeCode) {
  badgeCode.textContent = ticketValue ? `TICKET • ₩${ticketValue.toLocaleString("ko-KR")} • DOS CASINO` : "LAS VEGAS • DOS CASINO";
}

// ====== Canvas Fit ======
function fitCanvas(){
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

// ====== 심볼 ======
const ICONS = ["💰","💎","🍒","🔔","🍀","⭐","🎲","🃏","💵","♠️","♥️","♦️","♣️"];
const SEVEN = "7";

// ====== 오디오 ======
const bgm = new Audio("back.mp3");
bgm.loop = true;
bgm.volume = 0.55;

const winSound = new Audio("win.mp3");
const failSound = new Audio("fail.mp3");

let audioCtx = null;
let spinTickTimer = null;

function initAudioCtx(){
  if(!audioCtx){
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}
function ding(freq=1100, duration=0.06){
  if(!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = "triangle";
  o.frequency.value = freq;

  const t = audioCtx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.28, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

  o.connect(g);
  g.connect(audioCtx.destination);
  o.start(t);
  o.stop(t + duration);
}
function startSpinTicks(){
  initAudioCtx();
  stopSpinTicks();
  spinTickTimer = setInterval(() => {
    ding(820 + Math.random()*520, 0.055);
  }, 95);
}
function stopSpinTicks(){
  if(spinTickTimer){
    clearInterval(spinTickTimer);
    spinTickTimer = null;
  }
}

if(musicToggle){
  musicToggle.addEventListener("click", async () => {
    try{ initAudioCtx(); await audioCtx.resume(); }catch{}
    if (bgm.paused) {
      await bgm.play().catch(()=>{});
      musicToggle.textContent = "🔈 BGM ON";
    } else {
      bgm.pause();
      musicToggle.textContent = "🔇 BGM OFF";
    }
  });
}
if(musicVol){
  musicVol.addEventListener("input", () => {
    bgm.volume = Number(musicVol.value);
  });
}

// ====== 릴 생성 ======
function makeStripHTML(repeat=160){
  const pool = [...ICONS, SEVEN];
  let html = "";
  for(let i=0;i<repeat;i++){
    const sym = pool[i % pool.length];
    const is7 = (sym === SEVEN);
    html += `<div class="slot-item ${is7 ? "seven":""}">${sym}</div>`;
  }
  return html;
}
strip1.innerHTML = makeStripHTML(160);
strip2.innerHTML = makeStripHTML(160);
strip3.innerHTML = makeStripHTML(160);

const ITEM_H = 146;

// ✅ “도중에 심볼 바꾸기” 금지: 이미 존재하는 심볼의 인덱스만 선택
function pickExistingIndex(stripEl, targetSym){
  const items = Array.from(stripEl.querySelectorAll(".slot-item"));
  const minIdx = 70;
  const maxIdx = Math.min(items.length - 10, 105);

  let candidates = [];
  for (let i = minIdx; i <= maxIdx; i++) {
    if (items[i] && items[i].textContent === targetSym) candidates.push(i);
  }
  if (candidates.length === 0) {
    for (let i = 0; i < items.length; i++) {
      if (items[i].textContent === targetSym) candidates.push(i);
    }
  }
  if (candidates.length === 0) return minIdx;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function easeOutCubic(x){ return 1 - Math.pow(1 - x, 3); }

async function spinReel(stripEl, reelRootEl, stopMs, targetSym, startTime){
  const items = Array.from(stripEl.querySelectorAll(".slot-item"));
  const itemsCount = items.length;

  const minY = -((itemsCount * ITEM_H) - ITEM_H);
  const maxY = 0;
  const clamp = (v) => Math.min(maxY, Math.max(minY, v));

  const targetIndex = pickExistingIndex(stripEl, targetSym);
  const targetY = clamp(-(targetIndex * ITEM_H));

  // 충분히 도는 느낌: 시작 위치만 더 아래로 “점프”
  const extraRounds = 10 + Math.floor(Math.random()*6);
  const extraY = -(extraRounds * ITEM_H);

  let currentY = clamp(stripEl._y || 0);
  const fromY = clamp(currentY + extraY);
  stripEl.style.transform = `translateY(${fromY}px)`;
  stripEl._y = fromY;

  const toY = targetY;

  reelRootEl.classList.add("spinning");

  return new Promise((resolve) => {
    const tick = (t) => {
      const elapsed = t - startTime;
      const p = Math.min(1, elapsed / stopMs);
      const e = easeOutCubic(p);

      // 끝에서만 약하게 흔들리고, 0으로 사라짐(스냅 점프 방지)
      const wobble = (p > 0.85) ? Math.sin((p-0.85) * 35) * 6 * (1 - p) : 0;

      let y = fromY + (toY - fromY) * e + wobble;
      y = clamp(y);

      stripEl.style.transform = `translateY(${y}px)`;
      stripEl._y = y;

      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        stripEl.style.transform = `translateY(${toY}px)`;
        stripEl._y = toY;

        reelRootEl.classList.remove("spinning");
        reelRootEl.animate(
          [{transform:"translateY(0px)"},{transform:"translateY(-2px)"},{transform:"translateY(0px)"}],
          {duration:180, easing:"ease-out"}
        );

        // 눈에 보이는 칸 = 결과
        const visibleIndex = Math.round((-toY) / ITEM_H);
        const visibleSym = items[visibleIndex]?.textContent || targetSym;
        resolve(visibleSym);
      }
    };
    requestAnimationFrame(tick);
  });
}

// ====== FX (폭죽/낙담) ======
let particles = [];
let fxOn = false;

function clearFx(){
  particles = [];
  ctx.clearRect(0,0,canvas.width,canvas.height);
}

function startFx(){
  if (fxOn) return;
  fxOn = true;
  const loop = () => {
    if (!fxOn) return;
    drawFx();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function stopFxSoon(ms=1200){
  setTimeout(() => {
    fxOn = false;
    clearFx();
  }, ms);
}

function spawnFireworks(x,y,count=160){
  for(let i=0;i<count;i++){
    const a = Math.random()*Math.PI*2;
    const s = 2 + Math.random()*6;
    particles.push({ x,y, vx:Math.cos(a)*s, vy:Math.sin(a)*s-(1+Math.random()*2), life:90+Math.random()*60, size:2+Math.random()*2.8, kind:"spark" });
  }
}
function spawnGoldRain(count=180){
  const w = canvas.getBoundingClientRect().width;
  for(let i=0;i<count;i++){
    particles.push({ x:Math.random()*w, y:-20-Math.random()*220, vx:-0.8+Math.random()*1.6, vy:2.2+Math.random()*4.8, life:90+Math.random()*70, size:2+Math.random()*3.4, kind:"coin" });
  }
}
function spawnSad(count=170){
  const w = canvas.getBoundingClientRect().width;
  for(let i=0;i<count;i++){
    particles.push({ x:Math.random()*w, y:-10-Math.random()*160, vx:-0.3+Math.random()*0.6, vy:2.8+Math.random()*5.4, life:55+Math.random()*45, size:1+Math.random()*2.2, kind:"sad" });
  }
}
function drawFx(){
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0,0,rect.width,rect.height);

  for(const p of particles){
    p.x += p.vx; p.y += p.vy;
    p.vy += (p.kind==="sad") ? 0.11 : 0.075;
    p.vx *= 0.99;
    p.life -= 1;

    const a = Math.max(0, Math.min(1, p.life / 140));
    if(p.kind==="spark"){
      ctx.globalAlpha = a;
      ctx.fillStyle = (Math.random()<0.34) ? "#ffdf6b" : (Math.random()<0.5 ? "#29f3a7" : "#8a6bff");
      ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill();
    }else if(p.kind==="coin"){
      ctx.globalAlpha = a;
      ctx.fillStyle = "#ffdf6b";
      ctx.fillRect(p.x,p.y,p.size*1.9,p.size*1.2);
    }else{
      ctx.globalAlpha = a*0.9;
      ctx.fillStyle = "#6aa8ff";
      ctx.fillRect(p.x,p.y,1.5,p.size*3.6);
    }
  }
  ctx.globalAlpha = 1;
  particles = particles.filter(p => p.life>0 && p.y < rect.height + 100);
}

function setBanner(type, text){
  banner.className = "banner " + (type || "");
  banner.textContent = text || "";
}

// 전구 생성(이미 CSS/HTML 있으면 그대로)
function fillBulbs(){
  const left = document.querySelector(".bulb-row.left");
  const right = document.querySelector(".bulb-row.right");
  if(!left || !right) return;
  const count = 12;
  left.innerHTML = "";
  right.innerHTML = "";
  for(let i=0;i<count;i++){
    const b1 = document.createElement("div"); b1.className = "bulb";
    const b2 = document.createElement("div"); b2.className = "bulb";
    left.appendChild(b1); right.appendChild(b2);
  }
}
fillBulbs();

// ====== 서버에서 스핀 결과 받기 ======
async function apiSpin(){
  const res = await fetch(`${API_BASE}/api/spin`, {
    method: "POST",
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({ session_id: sessionId })
  });
  const data = await res.json().catch(()=> ({}));
  if(!res.ok) throw new Error(data.error || "스핀 실패");
  return data; // { outcome:[...], win:boolean, payout:int, balance:int }
}

let tries = 0;
function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }

async function spin(){
  try{ initAudioCtx(); await audioCtx.resume(); }catch{}

  spinBtn.disabled = true;
  clearFx();
  setBanner("", "");
  resultText.textContent = "???";
  hypeText.textContent = "0%";

  // 레버
  if(leverArm){
    leverArm.classList.remove("pull");
    void leverArm.offsetWidth;
    leverArm.classList.add("pull");
  }

  startSpinTicks();

  let server;
  try {
    server = await apiSpin();
  } catch (e) {
    stopSpinTicks();
    setBanner("lose", e.message || "서버 오류");
    spinBtn.disabled = false;
    return;
  }

  const outcome = server.outcome; // 서버가 결정한 결과(5% 777)
  const win = !!server.win;

  const startTime = performance.now();
  const stop1 = 3000, stop2 = 6000, stop3 = 9000, total = 10000;

  const hypeTimer = setInterval(() => {
    const now = performance.now();
    const p = Math.min(1, (now - startTime) / total);
    hypeText.textContent = `${Math.round(p*100)}%`;
  }, 70);

  const reel1 = document.querySelector('.reel[data-reel="1"]');
  const reel2 = document.querySelector('.reel[data-reel="2"]');
  const reel3 = document.querySelector('.reel[data-reel="3"]');

  const p1 = spinReel(strip1, reel1, stop1, outcome[0], startTime);
  const p2 = spinReel(strip2, reel2, stop2, outcome[1], startTime);
  const p3 = spinReel(strip3, reel3, stop3, outcome[2], startTime);

  const [a,b,c] = await Promise.all([p1,p2,p3]);

  clearInterval(hypeTimer);
  hypeText.textContent = "100%";
  await sleep(350);

  stopSpinTicks();

  tries += 1;
  triesText.textContent = String(tries);

  const combo = `${a}${b}${c}`;
  resultText.textContent = combo;

  if(win){
    setBanner("win", `💎 JACKPOT! 777! +₩${(server.payout||0).toLocaleString("ko-KR")} 💥`);
    winSound.currentTime = 0; winSound.play().catch(()=>{});

    startFx();
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width/2;
    const cy = rect.height/2;

    spawnGoldRain(220);
    spawnFireworks(cx, cy-60, 180);
    setTimeout(()=>spawnFireworks(cx-180, cy+10, 150), 220);
    setTimeout(()=>spawnFireworks(cx+190, cy, 150), 420);
    setTimeout(()=>spawnFireworks(cx, cy+110, 180), 650);
    stopFxSoon(1900);
  } else {
    setBanner("lose", "😵 아깝다… 다음 판에!");
    failSound.currentTime = 0; failSound.play().catch(()=>{});

    startFx();
    spawnSad(190);
    stopFxSoon(950);
  }

  // 티켓은 서버에서 이미 폐기 처리됨 → 세션도 폐기
  localStorage.removeItem("dos_session_id");
  localStorage.removeItem("dos_ticket_value");

  spinBtn.disabled = false;
}

spinBtn.addEventListener("click", spin);