/* 원스토어(원플레이) 연결. 두 마을 공통
   실행 URL 뒤에 ?store=one 을 붙여 열었을 때만 켜진다. 보통 링크로 들어온 사람에게는 아무 일도 하지 않는다
   하는 일: 로딩 알리기, 앱이 가려지면 멈추기, 뒤로 가기, 나갈 때 정리, 광고 보고 선물 뽑기, 단체사진 뒤 광고. 결제는 쓰지 않는다
   안내서: https://onestore-dev.gitbook.io/dev/tools/web-sdk */
window.OneStore = (() => {
  'use strict';
  const SDK = 'https://h5sdk.onestore.net/lib/v1.2.0/onestore-h5-sdk.min.js', KEY = 'village-store', WAIT = 30000;     // WAIT: 3D가 끝내 안 떠도 이만큼 뒤에는 로딩 화면을 걷는다
  /* 광고 보고 뽑기. AD에 개발자센터(수익화 > 인앱 광고)에서 받은 리워드 지면 ID를 넣으면 켜진다
     비어 있으면 광고 버튼이 안 나오고 뽑기도 무제한이다. 링크로 들어온 사람은 늘 무제한 */
  const AD = '', GIFT = { most: 3, every: 120, key: 'village-gift' };       // most: 모아둘 수 있는 뽑기 (처음에도 이만큼), every: 한 번 충전되는 시간 (초)
  /* 단체사진 뒤 광고. BREAK에 전면 지면 ID를 넣으면 켜진다. 비어 있으면 안 나온다
     사진을 다 보고 '마을로 돌아가기'를 누를 때, games판(3판이나 4판 중 아무 때나)에 한 번. 방금 뽑기 광고를 끝까지 봤으면 다음 판으로 미룬다 */
  const BREAK = '', REST = { games: [3, 4], after: 180, key: 'village-games' };       // after: 뽑기 광고를 본 뒤 이만큼은 안 나온다 (초)
  // 마을을 옮기거나 다른 채널을 보러 가면 주소 뒤가 지워지므로 이 창에서만 기억한다
  let on = new URLSearchParams(location.search).get('store') === 'one';
  try { if (on) sessionStorage.setItem(KEY, 'one'); else on = sessionStorage.getItem(KEY) === 'one'; } catch { /* 저장소가 막힌 곳 */ }
  const me = { on, silent: false, gift: { on: false }, played() {}, rest() {} }; if (!on) return me;
  const root = document.documentElement, $ = id => document.getElementById(id); root.classList.add('is-onestore');
  // 앱이 마이크를 막아 두었으면 눌러도 안 되는 버튼을 보여주지 않는다
  if (document.featurePolicy?.allowsFeature?.('microphone') === false) root.classList.add('is-nomic');

  /* ---------- 멈추기 ----------
     앱이 가려지면 '다른 탭을 보는 중'과 똑같이 다룬다. 음악이 꺼지고, 방장이면 놀이는 계속 돌아간다 */
  let paused = false; const hidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get, held = new Map(), raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window); let no = 0;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => paused || hidden.call(document) });
  window.requestAnimationFrame = fn => { if (!paused) return raf(fn); held.set(--no, fn); return no; };
  window.cancelAnimationFrame = id => { if (id < 0) held.delete(id); else caf(id); };
  function pause(v) {
    if (paused === v) return; paused = v; document.dispatchEvent(new Event('visibilitychange'));
    if (!v) { const list = [...held.values()]; held.clear(); list.forEach(fn => raf(fn)); }
  }

  /* ---------- 뒤로 가기 ----------
     열린 창 닫기 → 채팅 닫기 → 마을에서 나갈지 묻기 → 입장 화면이면 앱이 종료를 묻는다. 0.2초 안에 바로 답해야 한다 */
  function back() {
    const box = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (box) { if (box.dispatchEvent(new Event('cancel', { cancelable: true }))) box.close(); return true; }
    if (document.activeElement?.matches?.('input, textarea')) { document.activeElement.blur(); return true; }
    if (document.body?.dataset.screen === 's02') { $('exit')?.click(); return true; }
    return false;
  }

  /* ---------- 선물 뽑기 횟수 ----------
     left번 남았고, 모자라면 every초마다 1번씩 찬다. 마을을 옮기거나 껐다 켜도 이어진다 */
  let seen = -1e9;                 // 뽑기 광고를 끝까지 본 시각
  function openGift(sdk) {
    let n = GIFT.most, at = Date.now(), busy = false;
    try { const o = JSON.parse(localStorage.getItem(GIFT.key)); if (Number.isInteger(o?.n) && Number.isFinite(o?.at)) { n = Math.min(GIFT.most, Math.max(0, o.n)); at = Math.min(o.at, Date.now()); } } catch { /* 처음이거나 저장소가 막힌 곳 */ }
    const save = () => { try { localStorage.setItem(GIFT.key, JSON.stringify({ n, at })); } catch { /* 저장소가 막힌 곳 */ } };
    const fill = () => { const add = Math.floor((Date.now() - at) / 1000 / GIFT.every); if (n >= GIFT.most) at = Date.now(); else if (add > 0) { n = Math.min(GIFT.most, n + add); at += add * GIFT.every * 1000; save(); } };
    me.gift = {
      on: true, most: GIFT.most, get busy() { return busy; }, get left() { fill(); return n; },
      get wait() { fill(); return Math.max(1, Math.ceil(GIFT.every - (Date.now() - at) / 1000)); },
      use() { fill(); if (n < 1) return false; n--; save(); return true; },
      add() { fill(); n = Math.min(GIFT.most, n + 1); save(); },
      // 끝까지 봤을 때만 1번 준다. 볼 광고가 없을 때 그냥 주는 것은 원스토어 규칙에 어긋난다. 돌려주는 말: rewarded, dismissed, failed
      async ad() {
        if (busy) return 'busy'; busy = true;
        try { const r = await sdk.ads.showRewardedAsync({ placementId: AD, requestId: crypto.randomUUID() }); if (r?.status === 'rewarded') { seen = Date.now(); me.gift.add(); } else if (r?.reason) console.warn('[원스토어 광고]', r.reason); return r?.status ?? 'failed'; }
        catch (e) { console.warn('[원스토어 광고]', e?.reason ?? e?.message ?? e); return 'failed'; }
        finally { busy = false; pause(false); }                 // 다시 시작하라는 신호를 놓쳐도 멈춰 있지 않게
      },
    };
  }

  /* ---------- 단체사진 뒤 광고 ---------- */
  function openRest(sdk) {
    const roll = () => REST.games[Math.random() * REST.games.length | 0]; let n = 0, goal = roll(), busy = false; const save = () => { try { sessionStorage.setItem(REST.key, n); } catch { /* 저장소가 막힌 곳 */ } };
    try { n = Math.max(0, Number(sessionStorage.getItem(REST.key)) | 0); } catch { /* 저장소가 막힌 곳 */ }        // 마을을 옮겨도 이어서 센다
    me.played = () => { n++; save(); };
    // 실패하거나 볼 광고가 없으면 그냥 지나간다. 놀이는 광고를 기다리지 않는다
    me.rest = async () => {
      if (busy || n < goal || Date.now() - seen < REST.after * 1000) return; busy = true; n = 0; goal = roll(); save();
      try { const r = await sdk.ads.showInterstitialAsync({ placementId: BREAK }); if (r?.reason) console.warn('[원스토어 광고]', r.reason); }
      catch (e) { console.warn('[원스토어 광고]', e?.reason ?? e?.message ?? e); }
      finally { busy = false; pause(false); }
    };
  }

  /* ---------- 시작 ---------- */
  const shown = new Promise(done => {
    const look = () => { const s = $('stage'), t = $('status'); return s?.classList.contains('is-ready') || t && /못했어요|볼 수 없어요/.test(t.textContent); };
    const n = setInterval(() => { if (look()) end(); }, 200), late = setTimeout(() => end(), WAIT), end = () => { clearInterval(n); clearTimeout(late); done(); };
  });
  async function begin() {
    const { createSDK } = await import(SDK), sdk = createSDK();
    sdk.on('pause', () => pause(true));
    sdk.on('resume', e => { if (typeof e?.ringerSilent === 'boolean') me.silent = e.ringerSilent; pause(false); });
    sdk.on('exit', () => { try { window.Net?.leave(); } catch { /* 이미 끊김 */ } });          // 같이 놀던 친구들에게 바로 알린다
    sdk.onBackPressed(back);
    let info; try { info = await sdk.initializeAsync(); } catch { await new Promise(r => setTimeout(r, 1000)); info = await sdk.initializeAsync(); }
    if (info?.err) return;                                      // 원스토어 앱이 아니다. 그냥 웹처럼 놀면 된다
    me.silent = info?.ringerSilent === true; if (AD && sdk.ads?.isSupported?.('rewarded')) openGift(sdk); if (BREAK && sdk.ads?.isSupported?.('interstitial')) openRest(sdk);
    for (const side of ['top', 'bottom']) { const v = Number(info?.safeArea?.[side]); if (v > 0) root.style.setProperty(`--store-${side}`, `${Math.min(v, 120)}px`); }
    let n = 10; sdk.setLoadingProgress(n); const more = setInterval(() => { if (n < 90) sdk.setLoadingProgress(n += 5); }, 400);
    await shown; clearInterval(more); sdk.setLoadingProgress(100);
    await sdk.startGameAsync();
  }
  begin().catch(e => console.warn('[원스토어]', e?.reason ?? e?.message ?? e));
  return me;
})();
