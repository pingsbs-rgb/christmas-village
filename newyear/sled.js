/* 새해 마을 · 얼음썰매 (꽁꽁 언 저수지)
   규칙(RULE), 물가 모양(shore), 장애물 놓기(lay), 3D 저수지와 썰매(build)를 맡는다. 진행과 판정은 game.js의 "얼음썰매" 부분
   저수지는 마을에서 멀리 떨어진 z = -160에 있다. 왼쪽 A에서 출발해 오른쪽 B로 간다 (+x 쪽) */
window.Sled = (() => {
  const RULE = {
    cz: -160, A: 80, B: 15.5,             // 저수지 가운데 z, 반 길이, 반 너비 (칸)
    start: -66, finish: 58,             // 출발하는 곳, 도착선 (x)
    time: 90, rush: 15, lastRush: 3,    // 제한 시간, 첫 사람이 들어온 뒤 남는 시간, 사람이 모두 들어온 뒤 남는 시간 (초)
    push: 1.7, top: 10.5,               // 한 번 밀 때 붙는 빠르기, 더는 안 빨라지는 빠르기
    beat: [0.42, 0.72], good: 1.5, early: 0.15, least: 0.1,    // 박자가 맞는 때 (초), 맞았을 때와 너무 빨랐을 때의 배율
    drag: 0.4, air: 0.13, side: 1.5,    // 저절로 느려지는 정도, 옆으로 미끄러지는 게 잡히는 정도 (작을수록 미끄럽다)
    turn: [9, 3.6],                     // 도는 빠르기: 멈춰 있을 때, 빠를 때
    size: 1.55, bounce: 0.95, slam: 3.8,    // 부딪히는 거리, 튕기는 정도, 이보다 세게 받히면 빙글 돈다
    dizzy: 0.9, guard: 1.6,
    toss: 3, throwSpeed: 24,            // 간식을 다시 던지기까지 (초), 날아가는 빠르기
  };
  const R = { hole: 1.15, gat: 1, mound: 1.1, straw: 1.15 };

  /* 빙판은 큰 S자. mid는 가운데 선이 굽은 정도, wide는 너비의 배율
     굽이가 가장 큰 두 곳(x = ±26)은 넓은 빙판이고 그 사이와 양 끝은 좁다 */
  const CURVE = { bend: 13, half: 26, big: 1.3, slim: 0.72, end: 0.92 }, ease = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  const mid = x => CURVE.bend * Math.sin(Math.PI * x / (CURVE.half * 2)) * ease((58 - Math.abs(x)) / 14);
  const wide = x => { const k = ease((Math.abs(x) - 50) / 12), w = (CURVE.big + CURVE.slim) / 2 - (CURVE.big - CURVE.slim) / 2 * Math.cos(Math.PI * Math.min(CURVE.half * 2, Math.abs(x)) / CURVE.half); return w * (1 - k) + CURVE.end * k; };
  /* 물가: 네모에 가까운 타원에 물결을 조금 섞고 S자로 구부린다. 1보다 크면 물가 밖 */
  const N = 2.7, edge = t => 1 + 0.035 * Math.sin(3 * t + 1) + 0.03 * Math.sin(5 * t + 2.2) + 0.012 * Math.sin(11 * t);
  function shore(x, z) { const u = x / RULE.A, v = (z - RULE.cz - mid(x)) / (RULE.B * wide(x)); return Math.pow(Math.abs(u) ** N + Math.abs(v) ** N, 1 / N) / edge(Math.atan2(v, u)); }

  // 같은 seed면 모두의 화면에서 같은 자리에 놓인다. 서로 5칸 넘게 띄워 어디로든 지나갈 수 있다
  function lay(seed) {
    let s = (seed * 7919 + 13) >>> 0; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296, out = [], kinds = ['hole', 'hole', 'hole', 'gat', 'gat', 'straw', 'straw', 'mound', 'mound'];
    for (let i = 0; i < 1400 && out.length < 48; i++) {
      const x = RULE.start + 11 + rnd() * (RULE.finish - RULE.start - 17), z = RULE.cz + mid(x) + (rnd() * 2 - 1) * RULE.B * wide(x), k = kinds[rnd() * 9 | 0];
      if (shore(x, z) < 0.88 && out.every(o => Math.hypot(o.x - x, o.z - z) > 5.2)) out.push({ k, x, z, r: R[k] });
    }
    return out;
  }

  /* 3D. kit은 scene.js의 부품 만들기 함수들 */
  function build(kit) {
    const { THREE, world, put, clay, shiny, rbox, ball, tube, bake, detail, COLOR, make } = kit, { PI, sin, cos, abs } = Math;
    const group = new THREE.Group(); world.add(group);
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), rnd = i => { const v = sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const W = 97, D = 46, DEEP = 76, TALL = 926, snow = clay(COLOR.snow, { roughness: 0.85 }), cache = {}, model = (k, f, q) => cache[k] ??= detail(q, () => bake(f()));
    const smooth = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
    // 눈 언덕의 높이. 물가 안쪽은 얼음 아래로 내려간다
    const hill = (x, z) => { const q = shore(x, z) - 1; return q < -0.05 ? -0.4 : -0.4 + smooth((q + 0.05) / 0.13) * 0.75 + smooth((q - 0.04) / 0.3) * (1.1 + 0.8 * sin(x * 0.16 + 1) * cos(z * 0.21)) + (0.07 * sin(x * 0.9) * cos(z * 0.8) + 0.05 * sin(x * 2.1 + z * 1.7)) * smooth(q * 14); };
    const at = (deg, out) => { const t = deg * PI / 180, u = cos(t), v = sin(t), k = edge(t) / Math.pow(abs(u) ** N + abs(v) ** N, 1 / N); const x = u * k * RULE.A, z = RULE.cz + mid(x) + v * k * RULE.B * wide(x), gx = shore(x + 0.05, z) - shore(x - 0.05, z), gz = shore(x, z + 0.05) - shore(x, z - 0.05), l = Math.hypot(gx, gz) || 1; return [x + gx / l * out, z + gz / l * out]; };

    function land() {
      const g = new THREE.PlaneGeometry(W * 2, D * 2, 320, 150); g.rotateX(-PI / 2); g.translate(0, 0, RULE.cz); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i))); g.computeVertexNormals();
      const o = new THREE.Group(); put(o, g, snow); put(o, box(W * 2 + 0.2, 4, D * 2 + 0.2), clay(COLOR.box), 0, -2.65, RULE.cz); put(o, box(W * 2 + 1, 0.9, D * 2 + 1), clay(COLOR.boxRim), 0, -0.75, RULE.cz); group.add(bake(o));
    }
    // 얼음판: 푸른 얼음 위에 눈이 쓸린 자국, 금, 썰매 자국을 그린다
    function pond() {
      const mat = kit.drawn(2048, TALL, 1, 1, { roughness: 0.16, envMapIntensity: 1.5, sheen: 0 }, x => {
        const g = x.createRadialGradient(1024, TALL / 2, 60, 1024, TALL / 2, 1000); g.addColorStop(0, '#6FBBE4'); g.addColorStop(0.55, '#8CCBEB'); g.addColorStop(1, '#C3E8F7'); x.fillStyle = g; x.fillRect(0, 0, 2048, TALL);
        for (let i = 0; i < 70; i++) { const a = rnd(i) * 2048, b = rnd(i + 60) * TALL, w = 50 + rnd(i + 9) * 170, s = x.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, 'rgba(255,255,255,0.5)'); s.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.translate(a, b); x.rotate(rnd(i + 3) * 0.7 - 0.35); x.scale(w, w * 0.22); x.fillStyle = s; x.fillRect(-1, -1, 2, 2); x.restore(); }
        x.lineCap = 'round'; for (let i = 0; i < 32; i++) { let a = rnd(i + 200) * 2048, b = rnd(i + 230) * TALL, t = rnd(i + 260) * 6.3; x.strokeStyle = 'rgba(255,255,255,0.75)'; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 9; k++) { t += (rnd(i * 9 + k) - 0.5) * 1.3; a += cos(t) * 26; b += sin(t) * 26; x.lineTo(a, b); } x.lineWidth = 1.6 + rnd(i) * 1.6; x.stroke(); }
        for (let i = 0; i < 150; i++) { const a = rnd(i + 400) * 2048, b = rnd(i + 500) * TALL, l = 60 + rnd(i + 600) * 220, c = (rnd(i + 700) - 0.5) * 120; x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 1.3; for (const q of [0, 7]) { x.beginPath(); x.moveTo(a, b + q); x.quadraticCurveTo(a + l / 2, b + c + q, a + l, b + c * 0.4 + q); x.stroke(); } }
        // A 출발하는 곳, B 도착하는 곳
        const px = v => (v + 84) / 168 * 2048; x.fillStyle = 'rgba(255,92,147,0.2)'; x.fillRect(px(RULE.finish), 0, 2048, TALL); for (let i = 0; i < 38; i++) for (let k = 0; k < 2; k++) { x.fillStyle = (i + k) % 2 ? '#FFFFFF' : COLOR.navy; x.fillRect(px(RULE.finish) + k * 11 - 11, i * 25, 11, 25); }
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 170px SungkokSemiSerif, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillText('A', px(-69), TALL / 2); x.fillStyle = 'rgba(200,50,74,0.6)'; x.fillText('B', px(69), TALL / 2);
      });
      const g = new THREE.PlaneGeometry(168, DEEP); g.rotateX(-PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(0, 0.05, RULE.cz); m.receiveShadow = true; group.add(m);
    }
    const reeds = k => () => { const g = new THREE.Group(), stalk = clay('#D9B26A', { roughness: 0.9 }), head = clay('#A9713C', { roughness: 1 }); for (let i = 0; i < 13; i++) { const a = rnd(i + k * 20) * 6.3, r = rnd(i + 7 + k) * 0.9, h = 1.5 + rnd(i + 3 + k * 5) * 1.3, l = (rnd(i + k) - 0.5) * 0.9, x = cos(a) * r, z = sin(a) * r * 0.6; put(g, tube([[x, 0, z], [x + l * 0.3, h * 0.6, z], [x + l, h, z]], 0.035), stalk); if (i % 2) put(g, ball(0.12, 8), head, x + l, h + 0.12, z, { s: [0.8, 2.3, 0.8], r: [0, 0, -l * 0.4] }); } return g; };
    const flag = c => () => { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(0.05, 0.05, 2, 8), clay(COLOR.white), 0, 1, 0); put(g, box(0.95, 0.6, 0.05), clay(c), 0.5, 1.65, 0); put(g, ball(0.28, 12), snow, 0, 0.02, 0, { s: [1.2, 0.6, 1.2] }); return g; };
    // 물가의 마을 물건: [각도, 물가에서 떨어진 거리, 이름, 크기]. 카메라 앞쪽(각도 20~160)에는 낮은 것만 둔다
    function props(part) {
      const g = new THREE.Group(), add = (o, x, z, size, turn) => { const c = o.clone(); c.position.set(x, hill(x, z) - 0.05, z); c.scale.setScalar(size); c.rotation.y = turn; g.add(c); };
      const inPart = x => Math.min(5, Math.floor((x + W) / (W * 2) * 6)) === part;
      for (let i = 0; i < 132; i++) { const deg = i / 132 * 360, [x, z] = at(deg, 0.5 + rnd(i) * 1.1); if (inPart(x) && rnd(i + 50) < 0.55) add(model('reed' + i % 3, reeds(i % 3), 0.4), x, z, 0.75 + rnd(i + 5) * 0.4, rnd(i) * 6); }
      const back = [[-172, 3.2, 'pine0', 0.85], [-160, 4.6, 'house1', 0.8], [-150, 3, 'gam', 0.85], [-143, 5.4, 'pine1', 0.95], [-134, 4.8, 'house0', 0.85], [-126, 3, 'jars', 0.6], [-119, 5.2, 'gam', 0.9], [-111, 4.6, 'pine2', 0.95], [-103, 5, 'house2', 0.85], [-96, 3, 'straw', 0.6], [-90, 5.4, 'pine0', 1], [-84, 3.4, 'gat', 0.62], [-77, 5, 'house1', 0.85], [-69, 4.8, 'gam', 0.9], [-61, 5, 'pine1', 0.95], [-54, 3, 'jars', 0.6], [-46, 5, 'house0', 0.85], [-37, 4.6, 'pine2', 0.9], [-29, 3.2, 'gam', 0.8], [-18, 3.6, 'gat', 0.62], [-6, 5, 'pine0', 0.9], [8, 4.4, 'pine1', 0.8], [176, 4.6, 'pine2', 0.85], [166, 3.6, 'gam', 0.75], [150, 3.2, 'straw', 0.5], [128, 3.4, 'jars', 0.5], [104, 3, 'straw', 0.42], [76, 3.2, 'jars', 0.5], [52, 3, 'straw', 0.5], [30, 3.6, 'gat', 0.55], [18, 4, 'gam', 0.7]];
      for (const [deg, out, name, size] of back) { const [x, z] = at(deg, out); if (inPart(x)) add(make(name), x, z, size, /house|jars|gat/.test(name) ? (z > RULE.cz + mid(x) ? PI : 0) + (rnd(deg + 200) - 0.5) * 0.5 : deg); }
      for (let i = 0; i < 18; i++) { const [x, z] = at(i * 20 - 9, 1.9); if (inPart(x)) add(make('lamp'), x, z, 0.66, z > RULE.cz + mid(x) ? PI : 0); }
      for (let i = 0; i < 9; i++) if (inPart(RULE.finish)) { const z = RULE.cz - 15 + i * 3.75; if (shore(RULE.finish, z) < 1) { const c = model('flag' + i % 2, flag(i % 2 ? COLOR.gold : '#E0294A'), 0.5).clone(); c.position.set(RULE.finish, 0.05, z); g.add(c); } }
      if (g.children.length) group.add(bake(g));
    }
    // 뒤쪽 물가의 큰 간판
    function sign(x, text, color) {
      const z = RULE.cz - RULE.B * 1.0 - 1.2, y = hill(x, z), g = new THREE.Group(), wood = clay('#B8322B', { roughness: 0.5 }); for (const s of [-1, 1]) { put(g, new THREE.CylinderGeometry(0.2, 0.25, 4.6, 14), wood, x + s * 3.2, y + 2.2, z); put(g, ball(0.34, 14), shiny(COLOR.gold), x + s * 3.2, y + 4.6, z); } put(g, rbox(7.4, 0.24, 0.5, 0.1), snow, x, y + 4.35, z); group.add(bake(g));
      const m = new THREE.Mesh(box(6, 2.1, 0.3), kit.drawn(600, 210, 1, 1, { roughness: 0.6 }, c => { c.fillStyle = color; c.fillRect(0, 0, 600, 210); c.strokeStyle = '#FFE3A0'; c.lineWidth = 9; c.strokeRect(14, 14, 572, 182); c.fillStyle = '#FFF8EC'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 118px SungkokSemiSerif, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; c.fillText(text, 300, 112); })); m.position.set(x, y + 3.15, z + 0.1); m.castShadow = true; group.add(m);
    }

    /* 얼음 위의 물건: 한 벌씩 만들어 복제한다 */
    const ITEMS = {
      hole() { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(1.15, 1.15, 0.03, 32), clay('#1F4B78', { roughness: 0.12, envMapIntensity: 1.6 }), 0, 0.07, 0); for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2; put(g, box(0.56, 0.16, 0.28 + rnd(i) * 0.24), clay('#E4F6FD', { roughness: 0.3 }), cos(a) * 1.2, 0.1, sin(a) * 1.2, { r: [rnd(i + 4) * 0.3, -a + PI / 2, 0.1] }); } return g; },
      gat: () => { const g = new THREE.Group(), o = make('gat').clone(); o.scale.setScalar(0.62); g.add(o); return g; },
      straw: () => { const g = new THREE.Group(), o = make('straw').clone(); o.scale.setScalar(0.62); g.add(o); return g; },
      mound() { const g = new THREE.Group(); put(g, ball(1, 22), snow, 0, 0, 0, { s: [1.2, 0.5, 0.95] }); put(g, ball(0.6, 16), snow, 0.6, 0.05, 0.4, { s: [1, 0.55, 1] }); put(g, ball(0.5, 16), snow, -0.7, 0.05, -0.2, { s: [1, 0.6, 1] }); return g; },
    };
    const jobs = [land, pond, ...[0, 1, 2, 3, 4, 5].map(i => () => props(i)), () => sign(-61, '출 발', '#2E7D86'), () => sign(61, '도 착', '#C8324A')]; let shown = [];
    const step = () => { const f = jobs.shift(); if (f) detail(0.5, f); return !!f; };       // 한 번에 하나씩 만든다. 다 만들면 false
    return {
      group, step, ready() { while (step()); },
      lay(list) { shown.forEach(o => group.remove(o)); shown = list.map(i => { const o = model(i.k, ITEMS[i.k], 0.6).clone(); o.position.set(i.x, 0.02, i.z); if (i.k !== 'hole') o.rotation.y = (rnd(i.z) - 0.5) * 0.9; group.add(o); return o; }); },
    };
  }

  /* 앉은뱅이 썰매와 꼬챙이 두 개. 크기는 캐릭터 기준 */
  function sledge({ THREE, put, clay, shiny, rbox, bake, detail }) {
    const wood = clay('#C98F55', { roughness: 0.7 }), dark = clay('#8A5A3C', { roughness: 0.75 }), steel = shiny('#B9C6DC');
    return detail(0.7, () => {
      const g = new THREE.Group(); for (let i = 0; i < 5; i++) put(g, rbox(2.7, 0.17, 0.5, 0.05), i % 2 ? wood : clay('#D8A468', { roughness: 0.7 }), 0, 0.5, -1.1 + i * 0.56);
      for (const s of [-1, 1]) { put(g, rbox(0.2, 0.32, 3, 0.06), dark, s * 0.95, 0.28, 0); put(g, rbox(0.07, 0.14, 3.1, 0.03), steel, s * 0.95, 0.07, 0); } put(g, rbox(2.8, 0.26, 0.24, 0.08), clay('#D9483B', { roughness: 0.5 }), 0, 0.68, 1.3);
      const stick = new THREE.Group(); put(stick, new THREE.CylinderGeometry(0.09, 0.09, 1.75, 10), wood, 0, -0.75, 0); put(stick, rbox(0.42, 0.15, 0.17, 0.06), dark, 0, 0.14, 0); put(stick, new THREE.CylinderGeometry(0.035, 0.01, 0.35, 8), steel, 0, -1.75, 0);
      return { deck: bake(g), stick: bake(stick) };
    });
  }
  return { RULE, mid, shore, lay, build, sledge };
})();
