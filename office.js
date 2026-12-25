/* 우리끼리 방 목록을 운영자에게만 보여주는 부분 (두 마을 공통)
   방장이 방 이름과 인원을 아래 공개 열쇠로 잠가서 보내고, 짝이 되는 운영자 열쇠가 있는 브라우저만 풀 수 있다
   운영자 열쇠는 이 저장소에 절대 넣지 않는다. 게임 주소 뒤에 #admin=열쇠 를 붙여 한 번 열면 그 브라우저가 기억한다 */
window.Office = (() => {
  'use strict';
  const PUBLIC = { kty: 'EC', crv: 'P-256', x: 'UKxVf2Hd6rPp6BTqEQykyn4rac7a3Nw0xxe1hHCL-1M', y: 'toa6AE3xS3VMaeI1IDlqlChfA_yl3Tu7hGsDKb19Ya0' }, KEEP = 'village-admin', EC = { name: 'ECDH', namedCurve: 'P-256' }, sub = window.crypto?.subtle;
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const secretOf = (priv, pub, use) => sub.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, [use]);

  let d = null; const store = f => { try { return f(); } catch { return null; } };
  if (location.hash.startsWith('#admin=')) { d = location.hash.slice(7); history.replaceState(null, '', location.pathname + location.search); } else d = store(() => localStorage.getItem(KEEP));
  // 열쇠가 맞는지 확인하고 기억한다
  const admin = (async () => {
    if (!sub || !/^[\w-]{43}$/.test(d ?? '')) return null;
    try { const k = await sub.importKey('jwk', { ...PUBLIC, d, ext: true }, EC, false, ['deriveKey']); if (!await unseal(await seal({ ok: 1 }), k)) return null; store(() => localStorage.setItem(KEEP, d)); return k; } catch { return null; }
  })();
  async function seal(info) {
    if (!sub) return null;
    const to = await sub.importKey('jwk', PUBLIC, EC, false, []), one = await sub.generateKey(EC, true, ['deriveKey']), iv = crypto.getRandomValues(new Uint8Array(12));
    const box = await sub.encrypt({ name: 'AES-GCM', iv }, await secretOf(one.privateKey, to, 'encrypt'), new TextEncoder().encode(JSON.stringify(info)));
    return [b64(await sub.exportKey('raw', one.publicKey)), b64(iv), b64(box)].join('.');
  }
  async function unseal(text, key) {
    try { const [p, iv, box] = String(text).slice(0, 2000).split('.').map(raw); return JSON.parse(new TextDecoder().decode(await sub.decrypt({ name: 'AES-GCM', iv }, await secretOf(key, await sub.importKey('raw', p, EC, false, []), 'decrypt'), box))); } catch { return null; }
  }
  /* 방 닫기: 운영자 열쇠로 서명한 명령만 듣는다. 방 코드는 그대로 보내지 않고 지문(hash)만 보낸다 */
  const SIGN = { name: 'ECDSA', namedCurve: 'P-256' }, HOW = { name: 'ECDSA', hash: 'SHA-256' }, bytes = s => new TextEncoder().encode(s), print = async code => b64(await sub.digest('SHA-256', bytes('village-room|' + code)));
  async function closeOrder(code) { const k = await sub.importKey('jwk', { ...PUBLIC, d, ext: true }, SIGN, false, ['sign']), h = await print(code), at = Date.now(); return { h, at, s: b64(await sub.sign(HOW, k, bytes(`close|${h}|${at}`))) }; }
  async function isClosed(o, code) {
    try { return typeof o?.at === 'number' && Math.abs(Date.now() - o.at) < 864e5 && o.h === await print(code) && await sub.verify(HOW, await sub.importKey('jwk', PUBLIC, SIGN, false, ['verify']), raw(o.s), bytes(`close|${o.h}|${o.at}`)); } catch { return false; }
  }
  /* 비공개 마을의 비밀번호: 방 코드를 비밀번호로 잠근다. 비밀번호는 어디에도 저장하거나 보내지 않는다. 틀리면 풀리지 않는다
     숫자 4자리라 작정하면 풀 수 있다. 하나씩 넣어보는 데 오래 걸리게만 해 둔다 */
  const pinKey = async (pin, salt, use) => sub.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 300000 }, await sub.importKey('raw', bytes(pin), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, [use]);
  async function makeLock(code, pin) { if (!sub) return null; const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)); return [b64(salt), b64(iv), b64(await sub.encrypt({ name: 'AES-GCM', iv }, await pinKey(pin, salt, 'encrypt'), bytes(code)))].join('.'); }
  async function openLock(lock, pin) { try { const [salt, iv, box] = lock.split('.').map(raw), code = new TextDecoder().decode(await sub.decrypt({ name: 'AES-GCM', iv }, await pinKey(pin, salt, 'decrypt'), box)); return /^[a-z0-9]{12}$/.test(code) ? code : null; } catch { return null; } }
  return { makeLock, openLock, admin, seal, unseal, closeOrder, isClosed, forget() { store(() => localStorage.removeItem(KEEP)); } };
})();
