// 별 모양 연결: 손님 → 방장 → 모든 손님
const $ = id => document.getElementById(id);
const FORCE_RELAY = new URLSearchParams(location.search).has("relay");
let relayOnly = FORCE_RELAY; // 랜덤 매칭이면 true
const RTC = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
const remotes = {};  // slot → 보간 버퍼
const peers = {};    // uid → 연결
let db, uid, room, isHost = false, hostUid, seq = 0;

const status = text => $("status").textContent = text;
function leave(msg) { alert(msg); location.reload(); }

async function login() {
  if (uid) return;
  firebase.initializeApp(firebaseConfig);
  // 탭마다 다른 사용자가 되도록 저장하지 않음
  await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);
  uid = (await firebase.auth().signInAnonymously()).user.uid;
  db = firebase.database();
}

// ---------- 방 ----------
async function createRoom() {
  await login();
  for (let i = 0; i < 5 && !room; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const ref = db.ref("rooms/" + code);
    try { await ref.set({ host: uid, slots: { 0: uid } }); room = ref; } catch (e) { if (i === 4) throw e; }
  }
  isHost = true; hostUid = uid;
  room.onDisconnect().remove();
  me = spawn(0);
  listenRelay();
  const guests = {}; // slot → uid
  room.child("slots").on("child_added", s => {
    if (s.val() === uid) return;
    guests[s.key] = s.val();
    makePeer(s.val(), +s.key);
  });
  room.child("slots").on("child_removed", s => {
    const id = guests[s.key];
    if (!id) return;
    closePeer(id);
    delete remotes[s.key];
    room.child("signal/" + id).remove();
    room.child("relay/" + uid + "/" + id).remove();
    room.child("relay/" + id).remove().catch(() => {});
  });
}

async function joinRoom() {
  const code = $("code").value.trim();
  if (!/^\d{6}$/.test(code)) return status("숫자 6자리를 입력하세요.");
  await login();
  const ref = db.ref("rooms/" + code);
  hostUid = (await ref.child("host").get()).val();
  if (!hostUid) return status("그런 방이 없어요. 코드를 확인하세요.");
  await ref.child("signal/" + uid).remove();
  let slot = 0;
  for (let i = 1; i <= 3 && !slot; i++) {
    try { await ref.child("slots/" + i).set(uid); slot = i; } catch (e) { /* 이미 찬 자리 */ }
  }
  if (!slot) return status("방이 가득 찼어요 (최대 4명).");
  room = ref;
  me = spawn(slot);
  state.h = []; state.e = []; // 연습 기록 지우기
  for (const path of ["slots/" + slot, "signal/" + uid, "relay/" + hostUid + "/" + uid])
    room.child(path).onDisconnect().remove();
  listenRelay();
  makePeer(hostUid, 0);
  room.child("host").on("value", s => { if (!s.val()) leave("방장이 나가서 방이 닫혔어요."); });
  room.child("slots/" + slot).on("value", s => { if (s.val() !== uid) leave("방과 연결이 끊겼어요."); });
}

// ---------- WebRTC + 신호 ----------
function makePeer(id, slot) {
  if (relayOnly) { peers[id] = { slot, relay: true, pc: { close() {} } }; return; } // IP 교환 없이 중계
  const pc = new RTCPeerConnection(RTC);
  const p = peers[id] = { pc, slot, relay: FORCE_RELAY, pending: [] };
  const sig = room.child("signal/" + (isHost ? id : uid));
  const [mine, theirs] = isHost ? ["h", "g"] : ["g", "h"];
  const setup = ch => { p.ch = ch; ch.onmessage = e => receive(id, e.data); ch.onopen = () => { if (!FORCE_RELAY) p.relay = false; }; };
  const flush = () => p.pending.splice(0).forEach(c => pc.addIceCandidate(c).catch(() => {}));

  pc.onicecandidate = e => { if (e.candidate && !FORCE_RELAY) sig.child("ice/" + mine).push(JSON.stringify(e.candidate)); };
  pc.onconnectionstatechange = () => {
    if (["failed", "disconnected"].includes(pc.connectionState)) p.relay = true;
    if (pc.connectionState === "connected" && !FORCE_RELAY) p.relay = false;
  };
  setTimeout(() => { if (pc.connectionState !== "connected") p.relay = true; }, 6000);
  sig.child("ice/" + theirs).on("child_added", s => {
    p.pending.push(JSON.parse(s.val()));
    if (pc.remoteDescription) flush();
  });

  if (isHost) {
    setup(pc.createDataChannel("game", { ordered: false, maxRetransmits: 0 }));
    pc.createOffer().then(o => pc.setLocalDescription(o))
      .then(() => sig.child("offer").set(JSON.stringify(pc.localDescription)));
    sig.child("answer").on("value", async s => {
      if (!s.val() || pc.remoteDescription) return;
      await pc.setRemoteDescription(JSON.parse(s.val())); flush();
    });
  } else {
    pc.ondatachannel = e => setup(e.channel);
    sig.child("offer").on("value", async s => {
      if (!s.val() || pc.remoteDescription) return;
      await pc.setRemoteDescription(JSON.parse(s.val())); flush();
      await pc.setLocalDescription(await pc.createAnswer());
      sig.child("answer").set(JSON.stringify(pc.localDescription));
    });
  }
}

function closePeer(id) {
  if (!peers[id]) return;
  room.child("signal/" + id).off();
  peers[id].pc.close();
  delete peers[id];
}

// ---------- 전송 / 수신 ----------
function listenRelay() {
  const onMsg = s => receive(s.key, s.val());
  const ref = room.child("relay/" + uid);
  // 방장은 손님별 경로, 손님은 방장 경로만 옴
  if (isHost) { ref.on("child_added", onMsg); ref.on("child_changed", onMsg); }
  else room.child("relay/" + uid + "/" + hostUid).on("value", s => { if (s.val()) receive(hostUid, s.val()); });
}

let tick = 0;
setInterval(() => { // 초당 30번 (중계는 15번)
  if (!room) return;
  tick++;
  const mine = [++seq, Math.round(me.x), Math.round(me.y), me.dir, me.anim, wordN, word, actN, fallN, myLook];
  let msg = { s: mine };
  if (isHost) {
    const all = { 0: mine };
    for (const slot in remotes) all[slot] = remotes[slot].last;
    const g = { ...state, e: state.e.map(({ at, ...e }) => e) };
    msg = { p: all, g };
  }
  const data = JSON.stringify(msg);
  const names = [];
  for (const [id, p] of Object.entries(peers)) {
    const open = p.ch && p.ch.readyState === "open";
    if (p.relay) { if (tick % 2) room.child("relay/" + id + "/" + uid).set(data).catch(() => {}); }
    else if (open) p.ch.send(data);
    names.push(p.relay ? "중계" : open ? "P2P" : "연결 중");
  }
  status(`초대코드 ${room.key} | ${isHost ? "방장" : "참가자"} | ${names.join(", ") || "친구를 기다리는 중"}`);
}, 1000 / 30);

function receive(id, data) {
  const peer = peers[id];
  if (!peer) return;
  const msg = JSON.parse(data);
  if (isHost) { if (msg.s) push(peer.slot, msg.s); return; }
  if (!msg.p || msg.p[0][0] <= (peer.n || 0)) return;
  peer.n = msg.p[0][0];
  const now = performance.now();
  msg.g.e.forEach(e => e.at = state.e.find(o => o.i === e.i)?.at ?? now - e.a);
  // 내 화면 전용 안내 문구가 바로 지워지지 않게, 바뀐 경우에만 갱신
  const m = msg.g.m !== peer.m ? msg.g.m : state.m;
  peer.m = msg.g.m;
  state = { ...msg.g, m };
  for (const slot in msg.p) if (+slot !== me.color) push(slot, msg.p[slot]);
  for (const slot in remotes) if (!(slot in msg.p)) delete remotes[slot];
}

function push(slot, s) {
  const r = remotes[slot] ||= { buf: [], last: null, t: 0 };
  if (r.last && s[0] <= r.last[0]) return; // 늦게 도착한 옛 데이터 버림
  r.last = s;
  r.buf.push({ at: performance.now(), s });
  if (r.buf.length > 30) r.buf.shift();
}

// ---------- 상대 캐릭터 보간 ----------
function drawRemotes(ctx, now) {
  const delay = Object.values(peers).some(p => p.relay) ? 180 : 80;
  const at = now - delay;
  for (const [slot, r] of Object.entries(remotes)) {
    while (r.buf.length > 2 && r.buf[1].at <= at) r.buf.shift();
    const a = r.buf[0], b = r.buf[1] || a;
    const k = b.at > a.at ? Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))) : 1;
    const [, ax, ay] = a.s, [, bx, by, dir, anim] = b.s;
    const jumped = Math.abs(bx - ax) + Math.abs(by - ay) > 80; // 부활은 순간이동
    const x = jumped ? bx : ax + (bx - ax) * k, y = jumped ? by : ay + (by - ay) * k;
    const out = state.h[slot] === 0;
    ctx.globalAlpha = out ? 0.3 : 1;
    drawBlob(ctx, x, y, colorOf(+slot), out ? "dead" : anim, ++r.t, dir);
    ctx.globalAlpha = 1;
    drawHat(ctx, +slot, x, y, dir);
    drawBar(ctx, +slot, x, y);
    drawName(ctx, +slot, x, y);
    drawSword(ctx, +slot, x, y, dir);
  }
}

// ---------- 버튼 ----------
async function enter(fn) {
  $("create").disabled = $("join").disabled = true;
  document.activeElement.blur();
  try { await fn(); } catch (e) { status("연결 실패: " + e.message); }
  if (!room) $("create").disabled = $("join").disabled = false;
}
$("create").onclick = () => enter(createRoom);
$("join").onclick = () => enter(joinRoom);
