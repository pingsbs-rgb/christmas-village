/* 폰과 태블릿 조작 (두 마을이 같이 쓴다)
   왼쪽 아래를 누르고 끌면 그 자리에 조이스틱이 생긴다. 채팅은 말풍선 버튼으로 접어 둔다.
   마우스를 쓰는 컴퓨터에서는 아무것도 하지 않는다. 모양은 touch.css */
window.Touch = (() => {
  const $ = id => document.getElementById(id), { hypot, min } = Math;
  const RULE = { left: 0.5, top: 0.35, reach: 52, dead: 9, pinch: 250 };       // 조이스틱 자리(왼쪽 절반, 위에서 35% 아래), 손잡이가 움직이는 길이, 이만큼은 가만히 있는 것(px), 두 손가락 확대로 보는 사이(ms)
  const ready = matchMedia('(pointer: coarse)').matches, KEY = 'village-stick';
  let id = null, from = [0, 0], at = [0, 0], moved = false, since = 0;
  const T = { ready, on: false, x: 0, y: 0, grab: () => false, drag: () => false, drop: () => '', lend: () => null, words: s => s };
  if (!ready) return T;

  document.body.classList.add('is-touch');
  // 키보드 이름 대신 버튼으로 안내한다
  T.words = s => s.replace('(Space)', '').replace('Space로', '버튼으로').replace('F로 얼음', '🧊로 얼음');
  document.querySelectorAll('.game > span:last-child').forEach(el => { el.innerHTML = T.words(el.innerHTML); });

  /* ---------- 조이스틱 ---------- */
  const hud = $('hud'), stick = document.createElement('div'), knob = document.createElement('i'), tip = document.createElement('p');
  stick.className = 'stick'; stick.setAttribute('aria-hidden', 'true'); tip.className = 'stick__tip'; tip.textContent = '여기를 끌어서 움직여요'; stick.append(knob, tip); hud.prepend(stick);
  let known = false; try { known = localStorage.getItem(KEY) === '1'; } catch { /* 저장소가 막힌 곳 */ }
  stick.classList.toggle('is-hint', !known);                       // 처음 온 사람에게만 자리를 보여준다
  const draw = () => {
    const r = hud.getBoundingClientRect(); stick.style.left = `${from[0] - r.left}px`; stick.style.top = `${from[1] - r.top}px`;
    knob.style.transform = `translate(${at[0] - from[0]}px, ${at[1] - from[1]}px)`;
  };
  const rest = () => { id = null; T.on = false; T.x = T.y = 0; stick.classList.remove('is-on'); stick.style.left = stick.style.top = knob.style.transform = ''; };
  // 누른 손가락을 조이스틱이 가져가면 true
  T.grab = e => {
    if (id !== null || e.pointerType === 'mouse' || e.clientX > innerWidth * RULE.left || e.clientY < innerHeight * RULE.top) return false;
    id = e.pointerId; from = [e.clientX, e.clientY]; at = [...from]; moved = false; since = performance.now(); stick.classList.add('is-on'); draw(); return true;
  };
  T.drag = e => {
    if (e.pointerId !== id) return false;
    at = [e.clientX, e.clientY]; const dx = at[0] - from[0], dy = at[1] - from[1], d = hypot(dx, dy);
    if (d > RULE.reach) { const k = 1 - RULE.reach / d; from = [from[0] + dx * k, from[1] + dy * k]; }       // 멀리 끌면 바탕이 따라온다
    T.on = d > RULE.dead; T.x = T.on ? dx / d : 0; T.y = T.on ? dy / d : 0;
    if (T.on && !moved) { moved = true; if (!known) { known = true; stick.classList.remove('is-hint'); try { localStorage.setItem(KEY, '1'); } catch { /* 저장소가 막힌 곳 */ } } }
    draw(); return true;
  };
  // 떼면 'tap'(끌지 않음) 또는 'drag', 조이스틱 손가락이 아니면 ''
  T.drop = e => { if (e.pointerId !== id) return ''; const was = moved ? 'drag' : 'tap'; rest(); return was; };
  // 두 손가락을 거의 같이 대면 확대하려는 것이라 조이스틱 손가락을 돌려준다
  T.lend = () => { if (id === null || moved || performance.now() - since > RULE.pinch) return null; const f = [id, at]; rest(); return f; };
  addEventListener('blur', rest); document.addEventListener('visibilitychange', rest);
  // 손을 다 뗐는데 조이스틱이 잡힌 채로 남지 않게 (끄는 중에 창이 뜨면 뗐다는 신호를 못 받을 때가 있다)
  for (const type of ['touchend', 'touchcancel']) addEventListener(type, e => { if (!e.touches.length && id !== null) setTimeout(rest); }, { capture: true, passive: true });

  /* ---------- 페이지 확대 막기 ----------
     입장 화면에서는 글자를 키워 볼 수 있게 두고, 마을에 들어가면 원래 크기로 되돌린다 */
  const inside = () => document.body.dataset.screen === 's02', meta = document.querySelector('meta[name="viewport"]'), plain = meta?.content;
  const fit = () => { if (meta) meta.content = inside() ? `${plain}, maximum-scale=1` : plain; }; fit();
  new MutationObserver(fit).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, e => { if (inside()) e.preventDefault(); }, { passive: false });      // 아이폰

  /* ---------- 놀이 버튼 ----------
     조이스틱을 잡은 채 다른 손가락으로 누르면 브라우저가 click을 안 보내 준다. 그래서 누르는 순간 바로 실행한다 */
  let pressed = null;
  document.addEventListener('pointerdown', e => { pressed = null; if (e.pointerType === 'mouse') return; const b = e.target.closest?.('#toss, #bow, #ice'); if (b) { b.click(); pressed = b; } }, true);
  document.addEventListener('click', e => { if (e.isTrusted && pressed && pressed.contains(e.target)) { pressed = null; e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  /* ---------- 채팅 접기 ---------- */
  const chat = document.querySelector('.chat'), say = $('say'), talk = document.createElement('button');
  talk.type = 'button'; talk.id = 'talk'; talk.className = 'icon-button talk';
  talk.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.500c-5 0-8.500 3-8.500 7 0 2.200 1.100 4.100 2.900 5.400L5.800 20.500l4-2.200c.7.100 1.400.2 2.200.2 5 0 8.500-3 8.500-7s-3.500-7-8.500-7ZM8.500 11.500h.1M12 11.500h.1M15.500 11.500h.1"/></svg><i class="talk__dot"></i>';
  const label = () => talk.setAttribute('aria-label', talk.classList.contains('has-new') ? '채팅 쓰기, 새 말이 있어요' : '채팅 쓰기'); label(); chat.append(talk); say.enterKeyHint = 'send';
  const isOpen = () => hud.classList.contains('is-talking-now');
  // 키보드가 가린 만큼 입력칸을 올린다
  const view = window.visualViewport, lift = () => { if (view) hud.style.setProperty('--kb', `${isOpen() ? Math.max(0, hud.getBoundingClientRect().bottom - view.offsetTop - view.height) : 0}px`); };
  view?.addEventListener('resize', lift); view?.addEventListener('scroll', lift);
  function open(on) { if (on === isOpen()) return; hud.classList.toggle('is-talking-now', on); if (on) { talk.classList.remove('has-new'); label(); say.focus({ preventScroll: true }); } else { say.blur(); scrollTo(0, 0); } lift(); }
  talk.addEventListener('click', () => open(true));
  document.addEventListener('pointerdown', e => { if (isOpen() && !e.target.closest?.('.chat__content, .emoji')) open(false); });
  // 보내면 접는다. 못 보낸 말이 남아 있으면 그대로 둔다
  $('chat-form').addEventListener('submit', () => setTimeout(() => { if (!say.value.trim()) open(false); }));
  document.querySelectorAll('.emoji button').forEach(b => b.addEventListener('click', () => open(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  // 접혀 있을 때 다른 사람이 말하면 빨간 점
  new MutationObserver(list => { if (!isOpen() && list.some(m => [...m.addedNodes].some(n => n.querySelector?.('button.chat__name:not(.chat__name--me)')))) { talk.classList.add('has-new'); label(); } if (!$('log').children.length) { talk.classList.remove('has-new'); label(); } }).observe($('log'), { childList: true });
  return T;
})();
