// 새 재난/스킬은 SKILLS에 한 항목만 추가하면 됩니다.
// t: 경고가 끝난 뒤 흐른 ms, p: {x, y(발), ground, slot}, hit → [피해, vx, vy] 또는 null
const rnd = (seed, i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
const box = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
const waveX = (e, t) => { const x = -60 + t / 4000 * 760; return e.seed % 2 ? 640 - x : x; };
const lavaY = t => 368 - 218 * Math.max(0, Math.min(1, t / 2000, (5000 - t) / 1000));
const twX = (e, t) => 320 + Math.sin(t / 800 + e.seed) * 280;
const meteor = (e, t, i) => ({ x: 20 + rnd(e.seed, i) * 600, y: (t - i * 350) * 0.5 });

const holeX = e => 160 + rnd(e.seed, 0) * 320, HOLE_Y = 170;
const SKILLS = {
  blackhole: { name: "블랙홀", words: ["블랙홀", "블랙 홀", "웜홀"], dur: 5000,
    hit: (e, t, p) => Math.hypot(p.x - holeX(e), p.y - 11 - HOLE_Y) < 28 ? [30, p.x < holeX(e) ? -12 : 12, -6] : null,
    draw: (c, e, t) => {
      const x = holeX(e), r = t < 0 ? 14 : 16 + t / 250;
      c.save();
      c.fillStyle = t < 0 ? "#b693ff55" : "#05010f";
      c.beginPath(); c.arc(x, HOLE_Y, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#b693ff"; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x, HOLE_Y, r + 8 + i * 9, t / 150 + i * 2, t / 150 + i * 2 + 3); c.stroke(); }
      c.restore();
    } },
  tsunami: { name: "쓰나미", words: ["쓰나미", "해일", "파도", "홍수"], dur: 4000,
    hit: (e, t, p) => p.y > 215 && Math.abs(p.x - waveX(e, t)) < 50 ? [35, e.seed % 2 ? -9 : 9, -4] : null,
    draw: (c, e, t) => t < 0 ? box(c, "#4cc9f055", 0, 215, 640, 153) : box(c, "#4cc9f0cc", waveX(e, t) - 45, 215, 90, 153) },
  meteor: { name: "운석", words: ["운석", "유성", "메테오", "별똥별"], dur: 4000,
    hit: (e, t, p) => [...Array(8).keys()].some(i => { const m = meteor(e, t, i); return t > i * 350 && Math.hypot(p.x - m.x, p.y - 11 - m.y) < 28; }) ? [30, 0, -5] : null,
    draw: (c, e, t) => { for (let i = 0; i < 8; i++) { const m = meteor(e, t, i); if (t < 0) box(c, "#ff5a36", m.x - 3, 4, 6, 14); else if (t > i * 350) { box(c, "#ffb703", m.x - 5, m.y - 24, 10, 16); box(c, "#8d5a44", m.x - 10, m.y - 10, 20, 20); } } } },
  quake: { name: "지진", words: ["지진", "흔들", "땅울림"], dur: 3000, every: 900,
    hit: (e, t, p) => p.ground && t % 900 < 150 ? [18, 0, -4] : null,
    draw: (c, e, t) => { if (t < 0 || t % 900 < 250) box(c, "#ffd16644", 0, 0, 640, 368); } },
  lava: { name: "용암", words: ["용암", "마그마", "화산", "라바"], dur: 5000, every: 500,
    hit: (e, t, p) => p.y > lavaY(t) + 4 ? [15, 0, -7] : null,
    draw: (c, e, t) => t < 0 ? box(c, "#ff5a3655", 0, 150, 640, 218) : box(c, "#ff5a36dd", 0, lavaY(t), 640, 368) },
  tornado: { name: "토네이도", words: ["토네이도", "회오리", "태풍", "허리케인"], dur: 5000,
    hit: (e, t, p) => Math.abs(p.x - twX(e, t)) < 38 ? [20, p.x < twX(e, t) ? -6 : 6, -9] : null,
    draw: (c, e, t) => { const x = twX(e, Math.max(t, 0)); for (let y = 0; y < 368; y += 16) { const w = 76 - y / 7; box(c, "#dfe7f599", x - w / 2 + Math.sin(y / 20 + t / 60) * 8, y, w, 10); } } },
  thunder: { name: "번개", words: ["번개", "벼락", "천둥", "낙뢰"], dur: 3000,
    hit: (e, t, p) => [0, 1, 2, 3, 4].some(i => t > i * 500 && t < i * 500 + 200 && Math.abs(p.x - 40 - rnd(e.seed, i) * 560) < 26) ? [30, 0, -4] : null,
    draw: (c, e, t) => { for (let i = 0; i < 5; i++) { const x = 40 + rnd(e.seed, i) * 560; if (t < 0) box(c, "#fff3", x - 26, 0, 52, 368); else if (t > i * 500 && t < i * 500 + 200) box(c, "#fff275", x - 8, 0, 16, 368); } } },
  blast: { name: "기공파", words: ["기공파", "에네르기파", "장풍", "파동"], dur: 600,
    hit: (e, t, p) => p.slot !== e.by && (p.x - e.x) * e.dir > 0 && Math.abs(p.y - e.y) < 26 ? [45, e.dir * 11, -4] : null,
    draw: (c, e, t) => { const x = e.dir > 0 ? e.x : 0, w = e.dir > 0 ? 640 - e.x : e.x; box(c, t < 0 ? "#7df9ff44" : "#7df9ffee", x, e.y - 24, w, 24); if (t >= 0) box(c, "#fff", x, e.y - 17, w, 10); } },
  stop: { name: "시간정지", words: ["시간정지", "시간 정지", "멈춰", "더월드"], dur: 2500, warn: 800,
    draw: (c, e, t) => box(c, t < 0 ? "#b693ff22" : "#b693ff55", 0, 0, 640, 368) },
  sword: { name: "검", words: ["검", "칼", "소드"], self: "E키로 휘두르기 (8초)" },
  warp: { name: "순간이동", words: ["순간이동", "텔레포트"], self: "상대 뒤로 이동" },
  guard: { name: "무적", words: ["무적", "방패", "실드", "쉴드"], self: "3초 동안 무적" },
  heal: { name: "회복", words: ["회복", "치유", "힐", "포션"], self: "체력 +30" }
};
const findSkill = w => Object.keys(SKILLS).find(k => SKILLS[k].words.includes(w.trim()));
