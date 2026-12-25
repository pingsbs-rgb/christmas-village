/* 크리스마스 마을 — 음성 채팅
   목소리는 서버를 거치지 않고 브라우저끼리 바로 간다 (WebRTC). 녹음하거나 저장하지 않는다
   마이크를 켠 사람이 듣는 사람마다 연결을 하나씩 만든다. 연결에 필요한 신호는 game.js가 방장을 거쳐 전해준다
   누가 마이크를 켤 수 있는지(최대 인원)도 game.js의 방장이 정한다 */
window.Voice = opt => {
  'use strict';
  const { send, hushed } = opt;              // send(id, 신호), hushed(id): 이 사람 말을 안 듣기로 했는지
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const RULE = { wait: 15000, tries: 3, bitrate: 32000, level: 0.012, hold: 450 };       // level: 이보다 크면 말하는 중
  const out = new Map(), inn = new Map();        // out: 내 목소리를 듣는 사람, inn: 내가 듣는 사람
  let mic = null, meter = null, bins = null, ctx = null, allowed = false, quiet = false, listeners = [], turn = 0, serial = 0, myTalk = 0;

  const shut = p => { clearTimeout(p.timer); try { p.pc?.close(); } catch { /* 이미 닫힘 */ } if (p.el) { p.el.pause(); p.el.srcObject = null; } };
  const drop = (map, id) => { const p = map.get(id); if (p) { map.delete(id); shut(p); } };
  // 연결 후보를 다 모은 뒤 한 번에 보낸다
  const gathered = pc => pc.iceGatheringState === 'complete' ? null : Promise.race([new Promise(r => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r())), new Promise(r => setTimeout(r, 1500))]);

  /* ---------- 말하는 쪽 ---------- */
  async function start() {
    if (mic) return true;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw Object.assign(new Error('none'), { name: 'NotSupportedError' });
    const my = ++turn, s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (my !== turn) { s.getTracks().forEach(t => t.stop()); return false; }          // 허용 창이 떠 있는 동안 나갔거나 껐다
    mic = s;
    try { ctx ||= new AudioContext(); ctx.resume(); meter = ctx.createAnalyser(); meter.fftSize = 512; bins = new Float32Array(512); ctx.createMediaStreamSource(s).connect(meter); } catch { meter = null; }
    return true;
  }
  function stop() {
    turn++; allowed = false; myTalk = 0; mic?.getTracks().forEach(t => { t.onended = null; t.stop(); }); mic = meter = null;
    for (const id of [...out.keys()]) drop(out, id);
  }
  async function call(id, tries) {
    const n = ++serial, pc = new RTCPeerConnection({ iceServers: ICE }), p = { pc, n, tries, ok: false }; out.set(id, p);
    const fail = () => { if (out.get(id) !== p) return; shut(p); p.dead = Date.now(); };
    p.timer = setTimeout(() => { if (!p.ok) fail(); }, RULE.wait);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') { p.ok = true; p.tries = 0; } else if (pc.connectionState === 'failed') fail(); };
    try {
      const t = pc.addTransceiver(mic.getAudioTracks()[0], { direction: 'sendonly', streams: [mic] });
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (out.get(id) !== p) return;
      send(id, { k: 'offer', n, sdp: pc.localDescription.sdp });
      const q = t.sender.getParameters(); if (q.encodings?.length) { q.encodings[0].maxBitrate = RULE.bitrate; t.sender.setParameters(q).catch(() => {}); }
    } catch { fail(); }
  }

  /* ---------- 듣는 쪽 ---------- */
  async function answer(id, d) {
    drop(inn, id); if (!window.RTCPeerConnection) return;
    const pc = new RTCPeerConnection({ iceServers: ICE }), el = new Audio(), p = { pc, el, talk: 0 }; inn.set(id, p); el.autoplay = true; loud(id, p);
    pc.ontrack = e => { el.srcObject = e.streams[0] ?? new MediaStream([e.track]); el.play().catch(() => {}); };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }); const a = await pc.createAnswer();
      a.sdp = a.sdp.replace(/useinbandfec=1/g, 'useinbandfec=1;usedtx=1');              // 말이 없을 때는 거의 안 보낸다
      await pc.setLocalDescription(a); await gathered(pc); if (inn.get(id) === p) send(id, { k: 'answer', n: d.n, sdp: pc.localDescription.sdp });
    } catch { if (inn.get(id) === p) drop(inn, id); }
  }
  // 소리를 껐으면 목소리도 안 들린다. 단 내 마이크가 켜져 있으면 들린다 (말만 하고 못 듣는 일이 없게)
  const loud = (id, p) => { const m = quiet && !mic || hushed(id); if (p.el.muted !== m) p.el.muted = m; };
  function signal(id, d) {
    if (!d || typeof d.sdp !== 'string' || d.sdp.length > 20000 || !Number.isInteger(d.n)) return;
    if (d.k === 'offer') answer(id, d);
    else if (d.k === 'answer') { const p = out.get(id); if (p && p.n === d.n && p.pc.signalingState === 'have-local-offer') p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }).catch(() => {}); }
  }

  /* ---------- 맞추기 ---------- */
  // everyone: 지금 마을에 있는 다른 친구들, talkers: 그중 마이크를 켠 친구들, ok: 내가 말해도 되는지
  function sync(everyone, talkers, ok) {
    listeners = everyone; allowed = ok && !!mic;
    for (const id of [...inn.keys()]) if (!talkers.includes(id)) drop(inn, id);
    for (const id of [...out.keys()]) if (!allowed || !everyone.includes(id)) drop(out, id);
    if (allowed) for (const id of listeners) { const p = out.get(id); if (!p) call(id, 0); else if (p.dead && p.tries < RULE.tries - 1 && Date.now() - p.dead > 4000 * (p.tries + 1)) call(id, p.tries + 1); }
  }
  // 0.1초마다: 누가 말하고 있는지 잰다
  function listen() {
    const now = Date.now();
    if (meter && allowed) { meter.getFloatTimeDomainData(bins); let s = 0; for (const v of bins) s += v * v; if (Math.sqrt(s / bins.length) > RULE.level) myTalk = now; }
    for (const [id, p] of inn) { loud(id, p); if ((p.pc.getReceivers()[0]?.getSynchronizationSources?.()[0]?.audioLevel ?? 0) > RULE.level) p.talk = now; }
  }
  // 브라우저가 소리를 막아 뒀으면 처음 누를 때 풀어준다
  for (const type of ['pointerup', 'keydown']) addEventListener(type, () => { if (ctx?.state === 'suspended') ctx.resume(); for (const p of inn.values()) if (p.el.srcObject && p.el.paused) p.el.play().catch(() => {}); }, true);

  return {
    start, stop, signal, sync, listen,
    clear() { stop(); for (const id of [...inn.keys()]) drop(inn, id); },
    set quiet(v) { quiet = v; }, get on() { return !!mic; }, get track() { return mic?.getAudioTracks()[0] ?? null; },
    talking: id => Date.now() - (id ? inn.get(id)?.talk ?? 0 : myTalk) < RULE.hold,
    // 연결을 끝내 못 만든 친구 수
    get unreached() { return [...out.values()].filter(p => p.dead && p.tries >= RULE.tries - 1).length; },
    get stats() { return { out: [...out.values()].map(p => p.pc.connectionState), inn: [...inn.values()].map(p => [p.pc.connectionState, p.el.muted, p.el.paused]) }; },
  };
};
