const TILE = 16, WIDTH = 640, HEIGHT = 368;
// [열, 행, 길이]. solid는 통과 불가, 나머지는 아래에서 뚫고 올라갈 수 있음
const MAP = [
  { c: 0,  r: 20, w: 17, solid: true },
  { c: 23, r: 20, w: 17, solid: true },
  ...[[3,16,7],[17,16,6],[30,16,7],[10,12,7],[23,12,7],[3,8,6],[15,8,10],[31,8,6],[18,4,4]]
    .map(([c, r, w]) => ({ c, r, w, solid: false }))
].map(p => ({ x: p.c * TILE, y: p.r * TILE, w: p.w * TILE, h: p.solid ? HEIGHT - p.r * TILE : 8, solid: p.solid }));

function drawMap(ctx) {
  ctx.fillStyle = "#1f3a68";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#2b4f85"; // 먼 언덕
  for (let x = 0; x < WIDTH; x += 8) {
    const h = 90 + Math.round(Math.sin(x / 70) * 30 / 8) * 8;
    ctx.fillRect(x, HEIGHT - h, 8, h);
  }
  for (const p of MAP) {
    ctx.fillStyle = p.solid ? "#6b4a3a" : "#c98d55";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = p.solid ? "#7ccf5b" : "#f2c27d";
    ctx.fillRect(p.x, p.y, p.w, 4);
  }
}
