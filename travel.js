/* 마을 옮겨 다니기 (크리스마스 ↔ 새해). 두 마을이 같이 쓰는 파일
   1. 언제 어느 마을이 열리는지  2. 옮겨 갈 때 가져가는 짐  3. 이동 화면
   누가 언제 바꾸는지(10초 알림, 취소, 1분 쿨타임)는 각 마을의 game.js가 정한다 */
window.Travel = (() => {
  'use strict';
  /* ---------- 1. 여는 날. 한국 시간 ---------- */
  const DAYS = {
    christmas: { name: '크리스마스 마을', short: '크리스마스', until: '2027-02-01T00:00:00+09:00' },     // 1월 31일까지
    newyear:   { name: '새해 마을', short: '새해', from: '2026-12-28T00:00:00+09:00' },
  };
  const TIPS = {
    christmas: ['무궁화꽃은 "멈춰!"에 가만히 있어야 해요', '눈싸움은 하트 10개를 지키면 이겨요', '얼음땡에서 F를 누르면 얼음이 돼요', '1~4를 누르면 이모지가 나와요'],
    newyear:   ['Space를 누르면 큰절을 해요', '세뱃돈은 앞에 있는 친구한테 절하면 받아요', 'F를 누르면 간식을 던져요', '둘이 동시에 절하면 무효예요'],
  };
  // 3D 소품에 적힌 글씨(효자손, 압류 딱지)가 그려지기 전에 글꼴을 받아 둔다
  for (const w of [700, 800]) document.fonts?.load(`${w} 20px NanumSquareRound`, '압류').catch(() => {});
  const HERE = document.documentElement.dataset.village, OTHER = HERE === 'christmas' ? 'newyear' : 'christmas';
  // 내 컴퓨터에서 연 것. 여는 날과 상관없이 둘 다 볼 수 있고, 채널도 '연습'으로 따로 써서 진짜 마을과 섞이지 않는다
  const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  /* 테스트 서버: 여는 날 전에도 두 마을을 다 열어 주는 방 하나. 입장 화면 맨 아래에서 비밀번호를 쓰면 들어간다
     방 코드는 비밀번호로 만들고, 여기에는 코드를 확인하는 숫자(mark)만 둔다. 비밀번호를 바꾸려면 콘솔에서 await Travel.testMark('새 비밀번호') 를 쳐서 나온 숫자로 바꾼다
     4자리라 마음먹으면 뚫을 수 있다. 들켜도 되는 것만 올린다 */
  const TEST = { mark: 1472514835, name: '테스트 서버' }, inRoom = (new URLSearchParams(location.search).get('room') || '').replace(/^local/, '');
  const markOf = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }, testing = markOf(inRoom) === TEST.mark;
  const codeOf = async pw => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('christmas-village-test:' + pw))), b => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
  const isOpen = v => { const d = DAYS[v], now = Date.now(); return local || testing || !(d.from && now < Date.parse(d.from)) && !(d.until && now >= Date.parse(d.until)); };
  const path = v => new URL((HERE === 'newyear' ? '../' : './') + (v === 'newyear' ? 'newyear/' : '') + (location.protocol === 'file:' ? 'index.html' : ''), location.href);

  /* ---------- 2. 짐. 이 탭에만 잠깐 두고, 도착하면 바로 지운다 ---------- */
  const KEY = 'village-travel', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function unpack() {
    let text = null; try { text = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* 저장소가 막힌 곳 */ }
    if (!text && location.hash.startsWith('#go=')) { try { text = decodeURIComponent(location.hash.slice(4)); } catch { /* 깨진 주소 */ } }
    if (location.hash.startsWith('#go=')) history.replaceState(null, '', location.pathname + location.search);
    try { const b = JSON.parse(text); return b && b.to === HERE && Date.now() - b.at < 60000 && typeof b.name === 'string' && b.name ? b : null; } catch { return null; }
  }
  const arrival = unpack();

  let canGo = false;
  // 문을 연 날이 지났어도 파일이 아직 안 올라갔으면 못 간다 (빈 페이지로 가지 않게)
  async function check() {
    if (!isOpen(OTHER)) { canGo = false; return false; }
    if (canGo || location.protocol === 'file:') { fetchArt(OTHER); return canGo = true; }
    try { canGo = (await fetch(path(OTHER), { method: 'HEAD', cache: 'no-store' })).ok; if (canGo) fetchArt(OTHER); } catch { canGo = false; }
    return canGo;
  }
  // 아직 안 열린 마을은 주소를 알아도 크리스마스 마을로 돌려보낸다. 문을 열면 처음 화면은 새해 마을이다
  const shut = !isOpen(HERE) && HERE === 'newyear';
  if (shut) location.replace(path(OTHER));
  const ready = Promise.resolve().then(check).then(ok => { if (ok && !local && !testing && HERE === 'christmas' && !arrival) location.replace(path(OTHER).href + location.search); return ok; });
  setInterval(check, 60000);

  /* ---------- 3. 이동 화면 ---------- */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  // 배경 그림은 게임의 3D 모델을 그대로 찍은 것 (travel 폴더). travel.css가 깔고, 여기서는 떠나기 전에 미리 받아 둔다
  const ART = new URL('travel/', document.currentScript.src).href, kept = [];
  const fetchArt = v => { if (!kept.length) kept.push(...['near', 'far', 'sky'].map(n => { const i = new Image(); i.src = `${ART}${v}-${n}.webp`; return i; })); };

  let cover = null, word = null, late = 0;
  function curtain(to, still) {
    cover?.remove(); cover = el('div', 'travel' + (still ? '' : ' is-coming')); cover.dataset.to = to; cover.setAttribute('role', 'status');
    const sky = el('div', 'travel__sky'), text = el('div', 'travel__text'), hills = el('div', 'travel__hills'), road = el('div', 'travel__road');
    sky.innerHTML = '<i class="travel__moon"></i>' + Array.from({ length: 26 }, (_, i) => `<i class="travel__snow" style="left:${(i * 37.7) % 100}%;--d:${6 + i % 5 * 1.3}s;--w:${-(i * 1.7 % 9)}s;--s:${4 + i % 4 * 2}px"></i>`).join('');
    word = el('p', 'travel__word'); const tips = TIPS[to];
    text.append(el('h2', 'travel__title', `${DAYS[to].name}로 가는 중`), word, el('p', 'travel__tip', tips[Math.random() * tips.length | 0])); cover.append(sky, hills, road, text); document.body.prepend(cover);
  }
  const say = s => { if (word) word.textContent = s; };
  // 도착했다. 이동 화면을 걷는다
  function done() {
    clearTimeout(late); const c = cover; if (!c) return; cover = word = null; document.documentElement.classList.remove('is-traveling');
    c.classList.remove('is-coming'); c.classList.add('is-gone'); setTimeout(() => c.remove(), calm ? 250 : 900);
  }
  let going = false;
  // bag: { room, name, items, cast, sound, moved, hop }, before: 떠나기 전에 할 일 (연결 끊기)
  async function go(bag, before) {
    if (going) return; going = true; document.querySelectorAll('dialog[open]').forEach(d => d.close());
    curtain(OTHER, false); say('짐 싸는 중…'); document.documentElement.classList.add('is-traveling');
    await new Promise(r => setTimeout(r, 900)); try { await before?.(); } catch { /* 이미 끊김 */ }
    const text = JSON.stringify({ ...bag, to: OTHER, at: Date.now() }), url = path(OTHER); url.search = location.search;
    try { sessionStorage.setItem(KEY, text); } catch { /* 저장소가 막힌 곳 */ }
    if (location.protocol === 'file:') url.hash = 'go=' + encodeURIComponent(text);
    location.replace(url);
  }
  addEventListener('pageshow', e => { if (e.persisted && going) location.reload(); });
  if (arrival && !shut) {
    curtain(HERE, true); say('마을 짓는 중…'); document.documentElement.classList.add('is-traveling');
    late = setTimeout(() => { if (!cover) return; say('생각보다 오래 걸려요'); const b = el('button', 'button button--secondary', '입장 화면으로'); b.type = 'button'; b.addEventListener('click', () => location.replace(location.pathname + location.search)); cover.querySelector('.travel__text').append(b); }, 40000);
  }
  /* ---------- 4. 테스트 서버 문. 두 마을의 입장 화면 맨 아래 ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const ask = new URLSearchParams(location.search), credit = document.querySelector('#entry .credit'), nick = document.getElementById('nick'); if (!credit || !nick || ask.get('room') || ask.get('solo')) return;
    const door = el('form', 'test-door'), open = el('button', 'test-door__open', TEST.name), pin = el('input', 'channel__input channel__pin'), enter = el('button', 'channel__copy', '입장'), note = el('p', 'test-door__note');
    open.type = 'button'; open.setAttribute('aria-expanded', 'false'); enter.type = 'submit'; note.setAttribute('role', 'status'); pin.type = 'text'; pin.inputMode = 'numeric'; pin.maxLength = 4; pin.autocomplete = 'off'; pin.placeholder = '비밀번호 숫자 4자리'; pin.setAttribute('aria-label', '테스트 서버 비밀번호 숫자 4자리');
    const warn = s => { note.textContent = s; note.scrollIntoView({ block: 'nearest' }); };
    const show = on => { pin.hidden = enter.hidden = !on; open.setAttribute('aria-expanded', on); note.textContent = ''; pin.value = ''; if (on) pin.focus({ preventScroll: true }); door.scrollIntoView({ block: 'nearest' }); };
    open.addEventListener('click', () => show(pin.hidden)); pin.addEventListener('input', () => { pin.value = pin.value.replace(/[^0-9]/g, ''); note.textContent = ''; }); pin.addEventListener('keydown', e => { if (e.key === 'Escape') { show(false); open.focus(); } });
    door.addEventListener('submit', async e => {
      e.preventDefault(); const name = nick.value.trim(); if (pin.value.length !== 4) { warn('숫자 4자리를 써주세요'); pin.focus(); return; }
      const code = await codeOf(pin.value); if (markOf(code) !== TEST.mark) { warn('비밀번호가 달라요'); pin.value = ''; pin.focus(); return; }
      if (!name) { warn('닉네임부터 써주세요'); nick.focus(); return; }
      if (going) return; enter.disabled = true; const live = location.protocol === 'file:' || await fetch(path('newyear'), { method: 'HEAD', cache: 'no-store' }).then(r => r.ok, () => false); enter.disabled = false;
      if (!live) { warn('새해 마을 파일이 아직 안 올라왔어요. 조금 뒤에 다시 눌러주세요'); return; }
      if (going) return; going = true; enter.disabled = true; const url = path('newyear'), text = JSON.stringify({ to: 'newyear', at: Date.now(), room: '', name, items: [], cast: [{ n: name }], sound: document.getElementById('sound')?.getAttribute('aria-pressed') === 'true', hop: 0 });
      url.search = ''; url.searchParams.set('room', (local ? 'local' : '') + code); url.searchParams.set('name', TEST.name);       // 내 컴퓨터에서 열면 진짜 테스트 서버와 섞이지 않는다
      try { sessionStorage.setItem(KEY, text); } catch { /* 저장소가 막힌 곳 */ } if (location.protocol === 'file:') url.hash = 'go=' + encodeURIComponent(text);
      location.href = url.href;
    });
    door.append(open, pin, enter, note); credit.before(door); show(false); if (document.activeElement === pin) pin.blur();
  });
  return { testing, testMark: async pw => markOf(await codeOf(pw)), opens: DAYS.newyear.from.slice(0, 10), HERE, OTHER, name: DAYS[OTHER].name, short: v => DAYS[v]?.short ?? '', known: v => Object.hasOwn(DAYS, v), local, tag: local ? '연습 ' : '', arrival, ready, go, say, done, get canGo() { return canGo; } };
})();
