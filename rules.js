// 방장(또는 혼자 연습)이 판정하고, 모두는 state를 그대로 반영
let state = { r: 0, h: [100], s: [0, 0, 0, 0], e: [], k: {}, w: {}, m: "Enter를 눌러 단어를 입력하세요" };
let wordN = 0, word = "", actN = 0, fallN = 0, sentTurn = 0, openTurn = 0, seenHit = 0, myRound = 0;
const TOUCH = matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("pad");
const TURN_MS = 5000, GAP_MS = 10000;
const myTurn = () => !!state.t && state.t.in && state.t.p === me.color && state.t.n !== sentTurn && !me.dead;
const host = { seen: {}, turn: null, sword: {}, last: {}, id: 0, endAt: 0, actAt: {}, playing: false };
const NAMES = ["빨강", "노랑", "초록", "보라"];

function hostTick() {
  if (room && !isHost) return;
  const now = performance.now(), list = {};
  const add = (slot, [, x, y, dir, anim, wn = 0, w = "", an = 0, fn = 0]) => list[slot] = { slot, x, y, dir, ground: anim !== "jump", wn, w, an, fn };
  add(me.color, [0, me.x, me.y, me.dir, me.anim, wordN, word, actN, fallN]);
  if (isHost) for (const s in remotes) add(+s, remotes[s].last);
  for (let i = 0; i < 4; i++) {
    if (!list[i]) { delete state.h[i]; delete host.seen[i]; delete state.k[i]; }
    else state.h[i] ??= 100;
  }
  const alive = () => Object.values(list).filter(p => state.h[p.slot] > 0);
  const inTurn = slot => host.turn?.in && host.turn.p === slot;
  const guard = host.guard ||= {};
  const safe = slot => inTurn(slot) || guard[slot] > now; // 입력 중이거나 무적 스킬
  const push = (slot, vx, vy, x, y) => safe(slot) || (state.k[slot] = [(state.k[slot]?.[0] || 0) + 1, vx, vy, x, y]);
  const hurt = (slot, d) => safe(slot) || (state.h[slot] = Math.max(0, state.h[slot] - d));

  const ids = alive().map(p => p.slot);
  let tu = host.turn;
  const begin = prev => host.turn = { p: ids.find(s => s > prev) ?? ids[0], in: true, at: now, n: (tu?.n || 0) + 1 };
  if (!host.endAt && ids.length) {
    if (!tu || tu.over) tu = begin(tu ? tu.p : -1);
    else if (tu.in && !ids.includes(tu.p)) tu = begin(tu.p); // 탈락·퇴장은 건너뜀
    else if (tu.in && now - tu.at > TURN_MS + 300) Object.assign(tu, { in: false, at: now }); // 지연 여유 0.3초
    else if (!tu.in && now - tu.at > GAP_MS) tu = begin(tu.p);
  }

  state.p ||= {}; state.fx ||= {};
  const stopping = e => e.k === "stop" && now - e.at > 800 && now - e.at < 3300;
  for (const p of alive()) {
    const seen = host.seen[p.slot] ??= { wn: p.wn, an: p.an, fn: p.fn };
    if (p.fn !== seen.fn) { seen.fn = p.fn; hurt(p.slot, 35); }
    if (p.an !== seen.an) {
      seen.an = p.an;
      const armed = host.sword[p.slot] > now;
      const world = state.e.some(e => stopping(e) && e.by === p.slot); // 내가 시간을 멈춘 상태
      if (now - (host.actAt[p.slot] || 0) > (world ? 200 : armed ? 400 : 800)) {
        host.actAt[p.slot] = now;
        let hit = 0;
        for (const o of alive()) {
          const dx = (o.x - p.x) * p.dir;
          if (o.slot !== p.slot && dx > -8 && dx < (armed ? 48 : 30) && Math.abs(o.y - p.y) < 24) {
            if (armed) hurt(o.slot, 25);
            if (safe(o.slot)) continue;
            hit = 1;
            const vx = p.dir * (armed ? 9 : 7);
            if (world) { // 바로 밀지 않고 쌓기
              const [sx, , n] = state.p[o.slot] || [0, 0, 0];
              state.p[o.slot] = [Math.max(-28, Math.min(28, sx + vx)), Math.max(-8, -4 - n), n + 1];
            } else push(o.slot, vx, -4);
          }
        }
        state.fx[p.slot] = [(state.fx[p.slot]?.[0] || 0) + 1, p.x, p.y, p.dir, hit];
      }
    }
    if (p.wn !== seen.wn) {
      seen.wn = p.wn;
      const key = findSkill(p.w), sk = SKILLS[key];
      if (!sk || !inTurn(p.slot)) continue;
      Object.assign(host.turn, { in: false, at: now }); // 일찍 외치면 바로 대기 시작
      state.m = `${NAMES[p.slot]}: ${sk.name}!`;
      if (key === "guard") guard[p.slot] = now + 3000;
      else if (key === "sword") host.sword[p.slot] = now + 8000;
      else if (key === "heal") state.h[p.slot] = Math.min(100, state.h[p.slot] + 30);
      else if (key === "warp") {
        const others = alive().filter(o => o.slot !== p.slot);
        const o = others[Math.random() * others.length | 0];
        if (o) push(p.slot, 0, 0, Math.round(o.x - o.dir * 24), Math.round(o.y));
      } else {
        state.e.push({ i: ++host.id, k: key, at: now, by: p.slot, seed: Math.random() * 1000 | 0, x: p.x, y: p.y, dir: p.dir });
      }
    }
  }
  state.e = state.e.filter(e => now - e.at < (SKILLS[e.k].warn ?? 1500) + SKILLS[e.k].dur);
  for (const e of state.e) {
    const sk = SKILLS[e.k], t = now - e.at - (sk.warn ?? 1500);
    e.a = Math.round(now - e.at);
    if (t < 0 || !sk.hit) continue;
    for (const p of alive()) {
      const id = e.i + ":" + p.slot;
      if (now - (host.last[id] || -1e9) < (sk.every || 5000)) continue;
      const r = sk.hit(e, t, p);
      if (r) { host.last[id] = now; hurt(p.slot, r[0]); push(p.slot, r[1], r[2]); }
    }
  }
  if (!state.e.some(stopping)) { // 시간이 다시 흐르면 한꺼번에 날림
    for (const slot in state.p) push(+slot, state.p[slot][0], state.p[slot][1]);
    state.p = {};
  }
  tu = host.turn;
  state.t = tu && { p: tu.p, n: tu.n, in: tu.in, left: Math.max(0, (tu.in ? TURN_MS : GAP_MS) - (now - tu.at)) };
  state.g = {};
  for (const s in guard) if (guard[s] > now) state.g[s] = 1;
  state.w = {};
  for (const s in host.sword) if (host.sword[s] > now) state.w[s] = 1;

  const total = Object.keys(list).length, living = alive();
  if (total < 2) host.started = false;
  else if (!host.started) { // 상대가 들어오면 연습 때 상태를 지우고 새로 시작
    Object.assign(host, { started: true, playing: false, endAt: 0, guard: {}, sword: {}, last: {}, cd: {} });
    if (host.turn) host.turn.over = true;
    state.r++; state.s = [0, 0, 0, 0]; state.h = []; state.e = []; state.p = {}; state.m = "게임 시작! 체력 회복";
    return;
  }
  if (total >= 2) host.playing = true;
  if (!host.endAt && (host.playing ? living.length <= 1 : !living.length)) {
    host.endAt = now + 3000;
    const win = host.playing ? living[0] : null;
    if (win) {
      state.s[win.slot]++;
      state.m = state.s[win.slot] >= 3 ? `${NAMES[win.slot]} 최종 우승!` : `${NAMES[win.slot]} 라운드 승리`;
    } else state.m = host.playing ? "무승부" : "다시 시작합니다";
  }
  if (host.endAt && now > host.endAt) {
    if (state.s.some(v => v >= 3) || total < 2) state.s = [0, 0, 0, 0];
    Object.assign(host, { endAt: 0, guard: {}, sword: {}, last: {}, playing: false });
    if (host.turn) host.turn.over = true;
    state.r++; state.e = []; state.h = []; state.p = {}; state.m = "라운드 시작!";
  }
}
setInterval(hostTick, 1000 / 30);

// 상태를 내 화면에 반영 (game.js의 매 프레임)
function applyState() {
  if (state.r !== myRound) { myRound = state.r; me = spawn(me.color); }
  // 내 차례가 시작되면 입력창을 열고, 끝나면 닫기
  if (myTurn() && openTurn !== state.t.n) { openTurn = state.t.n; input.value = ""; if (!TOUCH) input.focus(); }
  else if (openTurn && !myTurn()) { openTurn = 0; input.blur(); }
  const k = state.k[me.color];
  if (k && k[0] !== seenHit) {
    seenHit = k[0];
    me.kx = k[1] || 0; me.vy = k[2] || me.vy;
    if (k[3] != null) { me.x = k[3]; me.y = k[4]; me.vy = 0; }
  }
  for (const e of state.e) {
    if (e.k !== "blackhole" || me.dead || state.g?.[me.color] || myTurn() || frozen()) continue;
    const t = performance.now() - e.at - 1500;
    if (t < 0 || t > SKILLS.blackhole.dur) continue;
    const pull = 0.4 + 3 * (t / SKILLS.blackhole.dur) ** 1.5;
    const dx = holeX(e) - me.x, dy = HOLE_Y - (me.y - 11), d = Math.hypot(dx, dy) || 1;
    me.x += dx / d * Math.min(pull, d);
    me.vy = Math.max(-6, me.vy + dy / d * pull * 0.28);
  }
  if (state.h[me.color] === 0 && !me.dead) { me.dead = 1; me.vy = -5; }
}
const frozen = () => state.e.some(e => e.k === "stop" && e.by !== me.color && performance.now() - e.at > 800);

function drawBar(c, slot, x, y) {
  box(c, "#0b1026", x - 13, y - 34, 26, 5);
  box(c, colorOf(slot), x - 12, y - 33, 24 * (state.h[slot] ?? 100) / 100, 3);
}
function drawSword(c, slot, x, y, dir) {
  if (state.w[slot]) { box(c, "#eef4ff", x + (dir > 0 ? 10 : -28), y - 12, 18, 3); box(c, "#ffd166", x + (dir > 0 ? 10 : -13), y - 16, 3, 11); }
}
const fxSeen = {};
function drawPushes(c) {
  const now = performance.now();
  for (const slot in state.fx || {}) {
    const [n, x, y, dir, hit] = state.fx[slot];
    if (fxSeen[slot]?.n !== n) fxSeen[slot] = { n, at: now };
    const k = (now - fxSeen[slot].at) / 250;
    if (k >= 1) continue;
    for (let i = -1; i <= 1; i++) box(c, "#fff", x + dir * (14 + k * 18) - 4, y - 13 + i * 9, 9, 2);
    if (hit) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; box(c, "#ffd166", x + dir * 24 + Math.cos(a) * (6 + k * 18) - 2, y - 12 + Math.sin(a) * (6 + k * 18) - 2, 5, 5); }
  }
}
// 쌓인 밀치기의 예상 궤적 (game.js의 이동 공식과 같음)
function drawPaths(c) {
  for (const slot in state.p || {}) {
    const pos = +slot === me.color ? [0, me.x, me.y] : remotes[slot]?.last;
    if (!pos) continue;
    let [, x, y] = pos, [kx, vy, n] = state.p[slot];
    c.fillStyle = "#fff";
    c.fillText(`x${n}`, x + 12, y - 20);
    for (let f = 0; f < 90; f++) {
      const prev = y;
      x = Math.max(9, Math.min(631, x + kx)); kx *= 0.88;
      vy = Math.min(vy + 0.34, 8); y += vy;
      const floor = vy > 0 && MAP.find(m => x + 9 > m.x && x - 9 < m.x + m.w && prev <= m.y && y >= m.y);
      if (floor) y = floor.y;
      if (f % 4 === 0) box(c, colorOf(+slot), x - 2, y - 13, 4, 4);
      if (floor || y > 380) break;
    }
    box(c, "#ff3d3d", x - 7, Math.min(y, 360) - 13, 14, 3);
    box(c, "#ff3d3d", x - 2, Math.min(y, 360) - 18, 3, 14);
  }
}
// 입력 중 무적인 캐릭터를 감싸는 파란 포스 필드
function drawShield(c) {
  const slots = new Set(Object.keys(state.g || {}).map(Number));
  if (state.t?.in) slots.add(state.t.p);
  for (const slot of slots) if (state.h[slot] !== 0) drawField(c, slot);
}
function drawField(c, slot) {
  const pos = slot === me.color ? [0, me.x, me.y] : remotes[slot]?.last;
  if (!pos) return;
  const now = performance.now(), r = 22 + Math.sin(now / 120) * 2, x = pos[1], y = pos[2] - 12;
  c.save();
  c.fillStyle = "#3aa8ff33"; c.strokeStyle = "#6fd3ff"; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = "#e6f8ff";
  for (let i = 0; i < 3; i++) { const g = now / 300 + i * 2.1; c.fillRect(x + Math.cos(g) * r - 2, y + Math.sin(g) * r - 2, 4, 4); }
  c.restore();
}
function drawEffects(c) {
  drawShield(c);
  drawPushes(c);
  drawPaths(c);
  for (const e of state.e) { const sk = SKILLS[e.k]; sk.draw(c, e, performance.now() - e.at - (sk.warn ?? 1500)); }
  c.fillStyle = "#fff"; c.font = "14px system-ui";
  c.fillText(state.m, 8, 18);
  c.fillText(state.s.map((v, i) => state.h[i] != null ? `${NAMES[i]} ${v}점` : "").filter(Boolean).join("  "), 8, 36);
  const t = state.t, sec = t ? Math.ceil(t.left / 1000) : 0;
  c.fillText(state.h[me.color] === 0 ? "탈락! 다음 라운드까지 관전" : !t ? "" : myTurn() ? `내 차례! ${sec}초 안에 입력 (무적)${TOUCH ? " · 입력 버튼" : ""}` : t.in ? `${NAMES[t.p]} 입력 중 ${sec}초` : `다음 입력까지 ${sec}초`, 8, 54);
  c.font = "10px system-ui";
}

const form = document.getElementById("say"), input = document.getElementById("word");
input.onfocus = () => keys.clear();
form.onsubmit = ev => {
  ev.preventDefault();
  const w = input.value.trim(), key = findSkill(w);
  input.value = "";
  if (!w) return;
  if (!myTurn()) { state.m = "아직 내 차례가 아니에요"; input.blur(); }
  else if (!key) state.m = "모르는 단어예요: " + Object.values(SKILLS).map(s => s.name).join(", "); // 시간 안에 다시 입력 가능
  else { word = SKILLS[key].words[0]; wordN++; sentTurn = state.t.n; input.blur(); if (SKILLS[key].self) state.m = SKILLS[key].self; }
};
