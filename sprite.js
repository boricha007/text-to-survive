// 12x11 도트 몸통: o 외곽선, b 몸색, h 하이라이트
const BODY = [
  "....oooo....",
  "..oobbbboo..",
  ".obhhbbbbbo.",
  ".obhbbbbbbo.",
  "obbbbbbbbbbo",
  "obbbbbbbbbbo",
  "obbbbbbbbbbo",
  "obbbbbbbbbbo",
  ".obbbbbbbbo.",
  "..obbbbbbo..",
  "...oooooo..."
];
const COLORS = ["#ff6b6b", "#ffd166", "#5ee6a8", "#b693ff"];

// x, y = 발 중앙 좌표
function drawBlob(ctx, x, y, color, anim, t, dir) {
  const S = 2;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(dir, 1);
  const px = (c, r, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(c * S, r * S, w * S, h * S); };

  let bob = 0, feet = [[-4, -1], [1, -1]];
  if (anim === "idle") bob = Math.floor(t / 30) % 2;
  if (anim === "walk") {
    const f = Math.floor(t / 6) % 4;
    bob = f % 2;
    feet = [[[-5,-1],[2,-1]], [[-4,-2],[1,-1]], [[-2,-1],[-1,-1]], [[-4,-1],[1,-2]]][f];
  }
  if (anim === "jump") { bob = -1; feet = [[-4, -2], [1, -2]]; }

  feet.forEach(([c, r]) => px(c, r, 3, 1, "#0b1026"));
  BODY.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch !== ".") px(c - 6, r - 12 + bob, 1, 1, ch === "o" ? "#0b1026" : ch === "h" ? "#ffffffcc" : color);
  }));
  if (anim === "dead") {
    for (const ex of [-2, 2]) for (const [a, b] of [[0,0],[2,0],[1,1],[0,2],[2,2]]) px(ex + a - 1, -8 + b, 1, 1, "#0b1026");
  } else {
    const blink = t % 180 < 6;
    for (const ex of [0, 3]) px(ex, -8 + bob + (blink ? 1 : 0), 1, blink ? 1 : 2, "#0b1026");
  }
  ctx.restore();
}
