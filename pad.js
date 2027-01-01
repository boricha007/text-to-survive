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
