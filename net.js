/* 크리스마스 마을 — 친구들과 연결하는 부분
   Supabase  누가 들어왔는지, 서로를 어떻게 찾는지만 맡는다. 데이터베이스에는 아무것도 저장하지 않는다
   직접 연결 위치, 채팅, 놀이 진행은 브라우저끼리 바로 주고받는다 (WebRTC). 방장 한 명에게 모두가 이어진다
   중계      직접 연결이 막힌 사람만 Supabase를 거쳐 조금 천천히 주고받는다
   방장은 먼저 들어온 사람이고, 나가면 그다음 사람이 이어받는다. 무슨 말을 주고받는지는 game.js가 정한다 */
window.Net = (() => {
  'use strict';
  // 공개해도 되는 값만 둔다. secret 키나 비밀번호는 절대 넣지 않는다
  const PROJECT = 'https://jvsmnwozwjnqmsldlqkm.supabase.co', KEY = 'sb_publishable_v9X-GeUYjLl9gsGa26t-NQ_8055cvyX';
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js', HASH = 'sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p';
  const VERSION = 1;                       // 주고받는 방식이 바뀌면 올린다. 버전이 다르면 서로 다른 마을로 들어간다
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const WAIT = { open: 9000, look: 900, rtc: 7000, relay: 4500, silent: 14000, dead: 20000 };
  const uid = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  let client = null, ch = null, relay = null, on = {}, at = 0, since = 0, live = 0, timer = 0;
  let host = false, hostId = null, relayT = 0, relayAt = 0, out = [], electing = false;
  const peers = new Map(), dead = new Map();               // dead: 대답이 없던 사람과 그 시각. 잠시 뒤 다시 살핀다. peers: 상대 id → { pc, dc, relay, heard }

  function library() {
    if (window.supabase?.createClient) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.integrity = HASH; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('library')); }; document.head.append(s); });
  }
  const within = (p, ms, why) => Promise.race([p, sleep(ms).then(() => { throw new Error(why); })]);
  const open = c => new Promise((ok, no) => c.subscribe(s => { if (s === 'SUBSCRIBED') ok(); else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') no(new Error(s)); }));
  // 지금 이 마을에 있는 사람들
  const roster = () => Object.entries(ch?.presenceState() ?? {}).map(([id, list]) => ({ id, ...list.at(-1) })).filter(p => p.id !== uid && !(Date.now() - dead.get(p.id) < WAIT.dead));
  const post = d => ch?.send({ type: 'broadcast', event: 'sig', payload: { ...d, from: uid } });

  async function connect() {
    await within(library(), WAIT.open, 'library');
    client ||= window.supabase.createClient(PROJECT, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  }

  /* ---------- 채널 목록 ----------
     각 채널의 방장이 '몇 명인지, 무엇을 하는지'를 안내소에 적어두고, 입장 화면이 그걸 읽는다 */
  let desk = null, deskOpen = null, deskGone = null, onDesk = null, told = '', tellT = 0;
  function openDesk() {
    if (deskOpen) return deskOpen;
    return deskOpen = (async () => {
      try {
        await connect(); await deskGone; const c = desk = client.channel(`village-${VERSION}-desk`, { config: { broadcast: { self: false }, presence: { key: uid } } });
        c.on('presence', { event: 'sync' }, () => desk === c && readDesk()); await within(open(c), WAIT.open, 'open'); if (desk === c) readDesk();
      } catch { closeDesk(); onDesk?.(null); }
    })();
  }
  function closeDesk() { const c = desk; desk = deskOpen = null; told = ''; clearTimeout(tellT); tellT = 0; if (c) deskGone = within(client.removeChannel(c), 1500, 'leave').catch(() => {}); }
  function readDesk() {
    const map = {}; for (const [id, list] of Object.entries(desk.presenceState())) { const p = list.at(-1); if (id !== uid && typeof p?.room === 'string' && Number.isInteger(p.n) && !(map[p.room]?.at > p.at)) map[p.room] = { n: p.n, st: p.st, v: p.v, at: p.at }; }
    onDesk?.(map, Object.entries(desk.presenceState()).filter(([id]) => id !== uid).map(([, l]) => l.at(-1)).filter(p => p?.secret === 1 && typeof p.lock === 'string' && Number.isInteger(p.n)).slice(0, 200));
  }
  const lobby = fn => { onDesk = fn; if (fn) openDesk(); else closeDesk(); };
  // 방장이 부른다. 바뀐 게 있을 때만, 1초에 한 번까지 보낸다
  const announce = (room, n, st, v) => tell({ room, n, st, v }), announceSecret = info => tell({ secret: 1, ...info });       // 비공개 마을은 방 코드 없이 잠근 상자(lock)만 올린다
  function tell(info) {
    const key = JSON.stringify(info); if (key === told || tellT) return;
    tellT = setTimeout(() => { tellT = 0; }, 1000); told = key; openDesk().then(() => { if (host && desk) desk.track({ ...info, at: Date.now() }); else told = ''; });
  }

  /* ---------- 운영자 안내소 ----------
     우리끼리 방의 방장이 잠근 방 정보를 올린다(office). 열쇠가 있는 운영자만 풀어볼 수 있다(watchOffice). 내용은 office.js가 잠그고 푼다 */
  let off = null, offOpen = null, onOffice = null, offGone = null;
  function openOffice() {
    return offOpen ??= (async () => { try { await connect(); await offGone; const c = off = client.channel(`village-${VERSION}-office`, { config: { broadcast: { self: false }, presence: { key: uid } } }); c.on('presence', { event: 'sync' }, () => off === c && readOffice()).on('broadcast', { event: 'close' }, m => { if (off === c && host) on.close?.(m.payload); }); await within(open(c), WAIT.open, 'open'); if (off === c) readOffice(); } catch { closeOffice(); } })();
  }
  function closeOffice() { const c = off; off = offOpen = null; if (c) offGone = within(client.removeChannel(c), 1500, 'leave').catch(() => {}); }
  function readOffice() { onOffice?.(Object.entries(off.presenceState()).filter(([id]) => id !== uid).map(([, l]) => l.at(-1)?.e).filter(e => typeof e === 'string').slice(0, 200)); }
  const office = e => openOffice().then(() => { if (host) off?.track({ e }); }), watchOffice = fn => { onOffice = fn; if (fn) openOffice(); else closeOffice(); }, sendClose = o => off?.send({ type: 'broadcast', event: 'close', payload: o });

  /* ---------- 엿보기 ----------
     우리끼리 방에 지금 몇 명이 있는지만 본다. 나는 그 방 사람들에게 보이지 않는다. 입장하기 직전에 닫는다 */
  const topic = room => `village-${VERSION}-${[...new TextEncoder().encode(room.normalize('NFC'))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 120)}`;
  let peekCh = null, peekGone = null, peeks = 0;
  function unpeek() { peeks++; const c = peekCh; peekCh = null; if (c) peekGone = within(client.removeChannel(c), 1500, 'leave').catch(() => {}); return peekGone; }
  async function peek(room, fn) {
    unpeek(); if (!room) return; const my = peeks; let c = null;
    try {
      await connect(); await peekGone; if (my !== peeks || ch) return;
      c = peekCh = client.channel(topic(room), { config: { broadcast: { self: false }, presence: { key: uid } } });
      c.on('presence', { event: 'sync' }, () => { if (peekCh === c) fn(Object.keys(c.presenceState()).filter(id => id !== uid).length); }); await within(open(c), WAIT.open, 'open');
    } catch { if (c && peekCh === c) unpeek(); }
  }

  async function join(room, most, handlers) {
    await leave(); await unpeek(); const my = ++live; on = handlers; at = Date.now();
    const stop = () => { if (my !== live) throw new Error('left'); };
    try {
      await connect(); stop();
      const name = topic(room);
      ch = client.channel(name, { config: { broadcast: { self: false }, presence: { key: uid } } }); ch.topicName = name;
      let synced; const first = new Promise(r => synced = r);
      ch.on('broadcast', { event: 'sig' }, m => m.payload?.to === uid && signal(m.payload)).on('presence', { event: 'sync' }, () => { synced(); look(); if (!host && peers.get(hostId)?.relay && !ch?.presenceState()[hostId]) lost(hostId, true); });     // 중계로 이어진 방장이 나간 것을 바로 알아챈다
      await within(open(ch), WAIT.open, 'open'); stop();
      await Promise.race([first, sleep(2500)]); stop();
      if (roster().length >= most) throw new Error('full');
      await ch.track({ at, host: false }); await sleep(WAIT.look); stop();
      timer = setInterval(watch, 1000);
      await elect(my); stop();
    } catch (e) { if (my === live) await leave(); throw e; }
    return host;
  }

  /* ---------- 방장 정하기 ---------- */
  async function elect(my) {
    if (electing) return; electing = true;
    try {
      for (let i = 0; my === live; i++) {
        const all = roster(), boss = all.filter(p => p.host).sort((a, b) => b.since - a.since || (a.id < b.id ? -1 : 1))[0];     // 가장 최근 방장부터
        if (boss) { if (await reach(boss.id, my)) return; if (my !== live) return; dead.set(boss.id, Date.now()); continue; }
        const first = [...all, { id: uid, at }].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))[0];
        if (first.id === uid) { host = true; hostId = uid; since = Date.now(); ch.track({ at, host: true, since }); on.host?.(); return; }
        await sleep(700); if (i > 5) { dead.set(first.id, Date.now()); i = 0; }                       // 먼저 온 사람이 대답이 없으면 건너뛴다
      }
    } finally { if (my === live) electing = false; }
  }
  // 방장이 둘이 되면 나중에 된 쪽이 물러난다. 이미 사라진 사람일 수 있으니 살아 있는지 먼저 물어본다
  const older = (p, id) => p.since < since || p.since === since && id < uid;
  let asked = 0;
  function look() {
    if (!host || electing || Date.now() - asked < 4000) return;
    for (const p of roster()) if (p.host && older(p, p.id)) { asked = Date.now(); post({ to: p.id, ask: 1 }); }
  }
  function stepDown() { host = false; closeDesk(); closeOffice(); closeAll(); on.lost?.(uid); ch.track({ at, host: false }); elect(live); }
  // 방장에게 이어지기: 직접 → 안 되면 중계
  async function reach(id, my) {
    if (await direct(id)) { if (my === live) ready(id); return true; }
    if (my !== live) return false;
    try {
      await openRelay(); const p = { relay: true, heard: Date.now() }; const yes = new Promise(r => p.yes = r); peers.set(id, p); post({ to: id, relay: 1 });
      await within(yes, WAIT.relay, 'relay'); if (my === live) ready(id); return true;
    } catch { drop(id, true); return false; }
  }
  function ready(id) { hostId = id; host = false; peers.get(id).heard = Date.now(); on.guest?.(); }

  /* ---------- 직접 연결 ---------- */
  const gathered = pc => pc.iceGatheringState === 'complete' ? null : Promise.race([new Promise(r => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r())), sleep(1500)]);
  async function direct(id) {
    if (!window.RTCPeerConnection) return false;
    const pc = new RTCPeerConnection({ iceServers: ICE }), dc = pc.createDataChannel('village'), p = { pc, dc, heard: Date.now() }; peers.set(id, p);
    try {
      const up = new Promise(r => dc.addEventListener('open', r)); wire(id, p);
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); post({ to: id, sdp: pc.localDescription.toJSON() });
      await within(up, WAIT.rtc, 'rtc'); return true;
    } catch { if (peers.get(id) === p) drop(id, true); return false; }
  }
  function wire(id, p) {
    p.dc.onmessage = e => { p.heard = Date.now(); if (typeof e.data === 'string' && e.data.length < 60000) take(id, e.data); };
    p.dc.onclose = () => { if (peers.get(id) === p) lost(id); };
  }
  function take(id, text) { let m; try { m = JSON.parse(text); } catch { return; } if (m && m.t !== 'ping' && (host || id === hostId || m.t === 'bye')) on.message?.(id, m); }
  async function signal(d) {
    const id = String(d.from); let p = peers.get(id);
    if (d.ask === 1) { if (host) post({ to: id, ask: 2, since }); return; }
    if (d.ask === 2) { if (host && !electing && older(d, id)) stepDown(); return; }
    if (d.relay === 1 && host) { try { await openRelay(); } catch { return; } if (p) close(p); peers.set(id, { relay: true, heard: Date.now() }); post({ to: id, relay: 2 }); return; }
    if (d.relay === 2) { p?.yes?.(); return; }
    if (d.sdp?.type === 'offer' && host && window.RTCPeerConnection) {
      if (p) close(p); const pc = new RTCPeerConnection({ iceServers: ICE }); p = { pc, dc: null, heard: Date.now() }; peers.set(id, p); const mine = p;
      pc.ondatachannel = e => { mine.dc = e.channel; wire(id, mine); };
      try { await pc.setRemoteDescription(d.sdp); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); post({ to: id, sdp: pc.localDescription.toJSON() }); } catch { if (peers.get(id) === mine) drop(id, true); }
    } else if (d.sdp?.type === 'answer' && p?.pc?.signalingState === 'have-local-offer') p.pc.setRemoteDescription(d.sdp).catch(() => {});
  }

  /* ---------- 중계. 한 번에 모아서 보내 Supabase 사용량을 아낀다 ---------- */
  let relayOpen = null;
  function openRelay() {
    if (relayOpen) return relayOpen;
    relay = client.channel(ch.topicName + '-relay', { config: { broadcast: { self: false } } });
    relay.on('broadcast', { event: 'r' }, m => { const d = m.payload; if (!d || !Array.isArray(d.m)) return; const p = peers.get(String(d.from)); if (!p?.relay) return; p.heard = Date.now(); for (const [to, text] of d.m.slice(0, 200)) if (to === uid || to === '*') take(String(d.from), String(text)); });
    relayOpen = within(open(relay), WAIT.open, 'relay'); relayOpen.catch(() => { relayOpen = null; }); return relayOpen;
  }
  function pushRelay(to, text, kind) {
    if (kind === 's' || kind === 'p') out = out.filter(o => o[2] !== kind || o[0] !== to);          // 위치는 마지막 것만
    out.push([to, text, kind]);
    const now = kind === 'say' || kind === 'emo', wait = now ? 30 : Math.max(350, [...peers.values()].filter(p => p.relay).length * 200);      // 채팅과 이모지는 모으지 않고 바로 보낸다
    if (now && relayT && relayAt) { clearTimeout(relayT); relayT = 0; }
    if (!relayT) { relayAt = now ? 0 : 1; relayT = setTimeout(() => { relayT = 0; const m = out.map(o => [o[0], o[1]]); out = []; if (m.length) relay?.send({ type: 'broadcast', event: 'r', payload: { from: uid, m } }); }, wait); }
  }

  /* ---------- 보내기 ---------- */
  function send(id, m) { const p = peers.get(id); if (!p) return; const text = JSON.stringify(m); if (p.relay) pushRelay(id, text, m.t); else if (p.dc?.readyState === 'open' && (m.t !== 's' || p.dc.bufferedAmount < 60000)) p.dc.send(text); }
  function all(m, but = null) {
    const text = JSON.stringify(m); let far = false;
    for (const [id, p] of peers) if (id !== but) { if (p.relay) { if (but) pushRelay(id, text, m.t); else far = true; } else if (p.dc?.readyState === 'open' && (m.t !== 's' || p.dc.bufferedAmount < 60000)) p.dc.send(text); }
    if (far) pushRelay('*', text, m.t);
  }

  /* ---------- 끊김 살피기 ---------- */
  function watch() {
    look();
    const now = Date.now();
    for (const [id, p] of peers) { if (now - p.heard > WAIT.silent && (host || id === hostId)) lost(id); else send(id, { t: 'ping' }); }
  }
  function close(p) { if (p.dc) p.dc.onclose = p.dc.onmessage = null; try { p.pc?.close(); } catch { /* 이미 닫힘 */ } }
  function drop(id, quiet) { const p = peers.get(id); if (!p) return; peers.delete(id); close(p); if (!quiet) on.gone?.(id); }
  function closeAll() { for (const id of [...peers.keys()]) drop(id, true); }
  // bye: 인사하고 나간 경우. 그냥 끊겼으면 같은 방장에게 먼저 다시 이어본다
  function lost(id, bye = false) {
    if (host) { drop(id); return; }
    if (id !== hostId) { drop(id, true); return; }
    drop(id, true); if (bye) dead.set(id, Date.now()); hostId = null; on.lost?.(id); elect(live);                 // 방장이 사라졌다. 새 방장을 정한다
  }
  async function leave() {
    if (host) { closeDesk(); closeOffice(); }
    live++; clearInterval(timer); clearTimeout(relayT); relayT = 0; out = [];
    const bye = JSON.stringify({ t: 'bye' }); for (const p of peers.values()) if (p.dc?.readyState === 'open') try { p.dc.send(bye); } catch { /* 이미 닫힘 */ }
    const old = [ch, relay], ps = [...peers.values()]; ch = relay = relayOpen = null; host = false; hostId = null; peers.clear(); dead.clear(); electing = false;
    setTimeout(() => ps.forEach(close), 150);
    for (const c of old) if (c) try { await within(client.removeChannel(c), 1500, 'leave'); } catch { /* 끊긴 뒤라 괜찮다 */ }
  }
  addEventListener('pagehide', () => { if (ch) leave(); });
  addEventListener('pageshow', e => { if (e.persisted && onDesk) { closeDesk(); openDesk(); } });

  return { id: uid, lobby, peek, office, watchOffice, sendClose, announce, announceSecret, join, leave, send, all, toHost: m => hostId && send(hostId, m), gone: id => host ? drop(id) : id === hostId && lost(id, true), get host() { return host; }, get size() { return peers.size; }, get relayed() { return [...peers.values()].some(p => p.relay); } };
})();
