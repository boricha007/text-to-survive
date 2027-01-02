// 랜덤 매칭: match/{방코드}에 빈자리 있는 공개 방을 올려 둠
// 모르는 사람에게 IP가 보이지 않도록 P2P 없이 Firebase 중계만 사용
const openCodes = async () => Object.keys((await db.ref("match").get()).val() || {}).sort();
const roomAlive = async code => !!(await db.ref(`rooms/${code}/host`).get()).val();

async function randomMatch() {
  await login();
  relayOnly = true;
  status("상대를 찾는 중...");
  for (const code of await openCodes()) {
    if (!await roomAlive(code)) continue;
    $("code").value = code;
    await joinRoom(); // 가득 찼으면 다음 방으로
    if (room) return;
  }
  await createRoom();
  const code = room.key, entry = db.ref("match/" + code);
  entry.onDisconnect().remove();
  room.child("slots").on("value", s => {
    if (s.numChildren() < 4) entry.set(firebase.database.ServerValue.TIMESTAMP).catch(() => {});
    else entry.remove().catch(() => {});
  });
  // 둘이 동시에 방을 만든 경우: 혼자라면 번호가 앞선 방으로 옮겨 감
  setInterval(async () => {
    if (Object.keys(peers).length) return;
    for (const other of await openCodes()) {
      if (other >= code || !await roomAlive(other)) continue;
      try { sessionStorage.setItem("rematch", "1"); } catch (e) {}
      location.reload();
      return;
    }
  }, 4000);
}

$("random").onclick = async () => {
  $("random").disabled = true;
  await enter(randomMatch);
  if (!room) { relayOnly = FORCE_RELAY; $("random").disabled = false; }
};
addEventListener("load", () => {
  try {
    if (sessionStorage.getItem("rematch")) { sessionStorage.removeItem("rematch"); $("random").click(); }
  } catch (e) {}
});
