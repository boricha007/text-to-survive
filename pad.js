// 터치 기기에서만 게임패드 표시 (PC에서 시험하려면 주소 뒤에 ?pad)
if (TOUCH) {
  document.body.classList.add("touch");
  const pad = document.getElementById("pad");
  pad.hidden = false;
  pad.oncontextmenu = e => e.preventDefault();
  for (const b of pad.querySelectorAll("button")) {
    const code = b.dataset.key;
    if (b.id === "type") { b.onclick = () => input.focus(); continue; } // 키보드는 click에서만 안정적으로 열림
    const release = () => { keys.delete(code); b.classList.remove("on"); };
    b.onpointerdown = e => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      b.classList.add("on");
      if (code === "Space") jumpPressed = true;
      else if (code === "KeyE") actN++;
      else keys.add(code);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = release;
  }
}
setInterval(() => document.getElementById("lobby").hidden = !!room, 500);

// 상단 전체화면 버튼 (터치 기기이고 브라우저가 지원할 때만)
const root = document.documentElement;
const enterFs = root.requestFullscreen || root.webkitRequestFullscreen;
if (TOUCH && enterFs) {
  const fs = document.createElement("button");
  const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  const label = () => fs.textContent = isFull() ? "✕ 닫기" : "⛶ 전체화면";
  fs.style.cssText = "position:fixed;z-index:3;top:calc(4px + env(safe-area-inset-top));right:calc(6px + env(safe-area-inset-right));font-size:11px;padding:4px 8px;border-radius:6px;border:1px solid #fff8;background:#0b1026aa;color:#fff";
  fs.onclick = async () => {
    try {
      if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        await enterFs.call(root);
        await screen.orientation?.lock?.("landscape"); // 지원 기기는 가로로 고정
      }
    } catch (e) { /* 지원하지 않는 기능은 무시 */ }
  };
  document.addEventListener("fullscreenchange", label);
  document.addEventListener("webkitfullscreenchange", label);
  label();
  document.body.appendChild(fs);
}
