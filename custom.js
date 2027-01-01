// 닉네임과 꾸미기: look = [이름, 색 번호, 모자 번호]
const PALETTE = ["#ff6b6b", "#ffd166", "#5ee6a8", "#b693ff", "#4cc9f0", "#ff8fd0", "#ff9f43", "#f1f5ff"];
let myLook = ["", -1, 0];
try { myLook = JSON.parse(localStorage.getItem("look")) || myLook; } catch (e) {}

const lookOf = slot => slot === me.color ? myLook : remotes[slot]?.last?.[9] || ["", -1, 0];
const colorOf = slot => PALETTE[lookOf(slot)[1]] || COLORS[slot];
const nameOf = slot => String(lookOf(slot)[0] || `${slot + 1}P`).slice(0, 6);

// (x, y) = 발 중앙. 몸의 위쪽은 y - 24
function drawHat(c, slot, x, y, dir) {
  const hat = lookOf(slot)[2];
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(dir, 1);
  const px = (col, a, b, w, h) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
  if (hat === 1) { px("#ffd700", -7, -28, 14, 5); for (const a of [-7, -1, 5]) px("#ffd700", a, -32, 2, 4); }
  if (hat === 2) for (const a of [-10, 4]) { px("#0b1026", a, -28, 6, 7); px("#ff8fd0", a + 2, -26, 2, 4); }
  if (hat === 3) { px("#ff3d7f", -8, -27, 5, 6); px("#ff3d7f", 1, -27, 5, 6); px("#fff", -3, -25, 4, 3); }
  if (hat === 4) { for (const a of [-2, 5]) { px("#0b1026", a, -18, 6, 2); px("#0b1026", a, -12, 6, 2); px("#0b1026", a, -18, 1, 7); px("#0b1026", a + 5, -18, 1, 7); } }
  c.restore();
}
function drawName(c, slot, x, y) {
  c.fillStyle = "#fff"; c.textAlign = "center";
  c.fillText(nameOf(slot) + (slot === me.color ? " (나)" : ""), x, y - 38);
  c.textAlign = "left";
}

const nick = document.getElementById("nick");
const pickers = [document.getElementById("color"), document.getElementById("hat")];
nick.value = myLook[0];
pickers[0].value = myLook[1];
pickers[1].value = myLook[2];
for (const el of [nick, ...pickers]) el.oninput = el.onchange = () => {
  myLook = [nick.value.trim(), +pickers[0].value, +pickers[1].value];
  try { localStorage.setItem("look", JSON.stringify(myLook)); } catch (e) {}
  if (el !== nick) el.blur(); // 방향키가 다시 캐릭터를 움직이도록
};
setInterval(() => { for (let i = 0; i < 4; i++) NAMES[i] = nameOf(i); }, 200);
