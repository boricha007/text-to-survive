const ctx = document.getElementById("game").getContext("2d");
const GRAVITY = 0.34, SPEED = 2.6, JUMP = 7.2, HW = 9, H = 22;

const keys = new Set();
let jumpPressed = false;
const JUMP_KEYS = ["Space", "ArrowUp", "KeyW"];

function spawn(color = 0) {
  return { x: [100, 540, 200, 440][color], y: 320, vx: 0, vy: 0, dir: 1, color, ground: false,
           coyote: 0, buffer: 0, drop: 0, dead: 0, anim: "idle", t: 0 };
}
let me = spawn();

addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  if (!e.repeat) {
    if (JUMP_KEYS.includes(e.code)) jumpPressed = true;
    if (e.code === "KeyE") actN++;
    if (e.code === "Enter") { e.preventDefault(); input.focus(); }
  }
  keys.add(e.code);
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

// 2단계에서 그대로 재사용: 입력(input)을 받아 플레이어(p)를 1프레임 진행
function step(p, input) {
  p.t++;
  if (p.dead) {
    p.anim = "dead";
    p.vy += GRAVITY / 2;
    p.y += p.vy;
    return;
  }
  p.vx = (input.right - input.left) * SPEED;
  if (p.vx) p.dir = Math.sign(p.vx);
  p.vx += p.kx || 0; // 밀려나는 힘
  p.kx = (p.kx || 0) * 0.88;

  p.coyote = p.ground ? 6 : p.coyote - 1;   // 발판을 막 벗어나도 점프 허용
  p.buffer = input.jump ? 8 : p.buffer - 1; // 착지 직전 입력 기억
  if (p.buffer > 0 && p.coyote > 0) { p.vy = -JUMP; p.buffer = p.coyote = 0; }
  if (input.down && p.ground) p.drop = 12;
  p.drop--;

  // 가로 이동과 충돌
  p.x = Math.max(HW, Math.min(WIDTH - HW, p.x + p.vx));
  for (const m of MAP) {
    if (m.solid && p.x + HW > m.x && p.x - HW < m.x + m.w && p.y > m.y && p.y - H < m.y + m.h)
      p.x = p.vx > 0 ? m.x - HW : m.x + m.w + HW;
  }
  // 세로 이동과 착지
  const prevY = p.y;
  p.vy = Math.min(p.vy + GRAVITY, 8);
  p.y += p.vy;
  p.ground = false;
  for (const m of MAP) {
    if (p.x + HW <= m.x || p.x - HW >= m.x + m.w) continue;
    if (!m.solid && p.drop > 0) continue;
    if (p.vy >= 0 && prevY <= m.y && p.y >= m.y) { p.y = m.y; p.vy = 0; p.ground = true; }
  }
  if (p.y > HEIGHT + 40) { fallN++; Object.assign(p, spawn(p.color)); } // 낙사
  p.anim = !p.ground ? "jump" : p.vx ? "walk" : "idle";
}

const down = (...c) => c.some(k => keys.has(k)) ? 1 : 0;

let last = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(now - last, 100);
  last = now;
  while (acc >= 1000 / 60) { // 모니터 주사율과 상관없이 같은 속도
    applyState();
    if (!frozen()) step(me, myTurn() ? { left: 0, right: 0, down: 0, jump: false } : { left: down("ArrowLeft", "KeyA"), right: down("ArrowRight", "KeyD"),
               down: down("ArrowDown", "KeyS"), jump: jumpPressed });
    jumpPressed = false;
    acc -= 1000 / 60;
  }
  drawMap(ctx);
  ctx.font = "10px system-ui";
  drawRemotes(ctx, now); // net.js
  drawBlob(ctx, me.x, me.y, colorOf(me.color), me.anim, me.t, me.dir);
  drawHat(ctx, me.color, me.x, me.y, me.dir);
  ctx.fillStyle = "#fff";
  drawBar(ctx, me.color, me.x, me.y);
  drawSword(ctx, me.color, me.x, me.y, me.dir);
  drawName(ctx, me.color, me.x, me.y);
  drawEffects(ctx);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
