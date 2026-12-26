/* 새해 마을 · 집으로 (사과박스를 이고 할머니 댁까지 뛰는 S자 장애물 달리기)
   규칙(RULE), 길(PATH, near, point), 땅 높이(ground), 시간만 알면 모두의 화면에서 똑같이 움직이는 것들(cars, stoneY, ghosts, balls), 3D(build)를 맡는다. 진행과 판정은 game.js의 "집으로" 부분
   길은 20칸. s는 출발해서 온 거리, d는 길 가운데에서 옆으로 벗어난 정도(오른손 쪽이 +)
   1 출발 · 2 찻길 · 3 바나나 · 5 개집 · 7 옆길 · 10 징검다리 · 12 무덤가 · 14 통나무 다리 · 16 호랑이 · 18 눈덩이 · 19 오르막 · 20 할머니 댁. 나머지는 안전칸 */
window.Home = (() => {
  const RULE = {
    cz: 160, X: 32, Z: 33, W: 3.3,                  // 판 가운데 z, 판 반 너비와 반 깊이, 길 반 너비 (칸)
    time: 180, rush: 25, lastRush: 3,               // 제한 시간, 첫 사람이 들어온 뒤, 사람이 모두 들어온 뒤 (초)
    speed: 5.3, heavy: 0.1, jump: 7.6, fall: 22,    // 빠르기, 사과 하나마다 느려지는 정도, 뛰는 힘, 떨어지는 힘
    apples: 5, most: 7, bonus: 2,                   // 처음 사과, 많이 들 수 있는 만큼, 남은 사과 하나가 깎아 주는 시간 (초)
    dizzy: 0.9, guard: 1.6, toss: 1.1, range: 9.5,  // 어지러운 시간, 다친 뒤 봐주는 시간, 다시 던지기까지, 던져서 닿는 거리
    high: 4, slope: 0.6,                            // 할머니 댁 언덕 높이, 오르막에서 느려지는 배율
    dog: 4, tiger: 5, hits: 3, flip: 4,             // 개와 호랑이가 기절하는 시간, 호랑이를 기절시키는 횟수, 귀신에게 홀린 시간
    flow: 8.5, swim: 2.7,                           // 강물 빠르기, 헤엄치는 빠르기
  };
  const { sin, cos, PI, abs, min, max, floor, hypot } = Math, cz = RULE.cz, rnd = i => { const v = sin(i * 127.1 + 311.7) * 43758.5453; return v - floor(v); }, smooth = v => { v = min(1, max(0, v)); return v * v * (3 - 2 * v); };
  /* 길: 곧은 줄(line)과 반원(arc)을 이어 붙인 S자. z는 판 가운데를 0으로 센다 */
  const PARTS = [{ x: -20, z: 23, u: 1, v: 0, len: 36 }, { cx: 16, cz: 16.5, r: 6.5, a: PI / 2, w: -1 }, { x: 16, z: 10, u: -1, v: 0, len: 30 }, { cx: -14, cz: 0, r: 10, a: PI / 2, w: 1 }, { x: -14, z: -10, u: 1, v: 0, len: 28 }, { cx: 14, cz: -16.5, r: 6.5, a: PI / 2, w: -1 }, { x: 14, z: -23, u: -1, v: 0, len: 32 }];
  let total = 0; for (const p of PARTS) { p.s = total; p.len ??= PI * p.r; total += p.len; }
  // s, d → 판 위의 자리와 앞쪽 방향
  function point(s, d = 0) {
    const p = PARTS.findLast(p => s >= p.s) ?? PARTS[0], k = s - p.s; if (p.u) return { x: p.x + p.u * k - p.v * d, z: cz + p.z + p.v * k + p.u * d, u: p.u, v: p.v };
    const t = p.a + p.w * k / p.r, c = cos(t), n = sin(t), u = -n * p.w, v = c * p.w; return { x: p.cx + p.r * c - v * d, z: cz + p.cz + p.r * n + u * d, u, v };
  }
  // 판 위의 자리 → 가장 가까운 길
  function near(x, z) {
    let best = null; z -= cz;
    for (const p of PARTS) {
      let k, d; if (p.u) { k = min(p.len, max(0, (x - p.x) * p.u)); const px = p.x + p.u * k; d = (z - p.z) * p.u; const far = hypot(x - px, z - p.z); if (!best || far < best.far) best = { s: p.s + k, d, far }; }
      else { const dx = x - p.cx, dz = z - p.cz; let t = (Math.atan2(dz, dx) - p.a) * p.w; t = ((t % (2 * PI)) + 2 * PI) % (2 * PI); if (t > 1.5 * PI) t = 0; k = min(PI, t) * p.r; const q = point(p.s + k), far = hypot(x - q.x, z + cz - q.z); d = (x - q.x) * -q.v + (z + cz - q.z) * q.u; if (far < best.far) best = { s: p.s + k, d, far }; }
    }
    return best;
  }
  const MID = PARTS[3].s + PARTS[3].len / 2, EDGE = [...Array(10)].map((_, i) => (MID - 6) / 9 * i).concat([...Array(11)].map((_, i) => MID + 6 + (total - MID - 6) / 10 * i));       // EDGE[n - 1] ~ EDGE[n]이 n번 칸
  const at = (n, k = 0.5) => EDGE[n - 1] + (EDGE[n] - EDGE[n - 1]) * k, FINISH = at(20, 0.35), BAD = [2, 3, 5, 7, 10, 12, 14, 16, 18, 19];
  const RIVER = 5, STONES = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const q = r * 3 + c; STONES.push({ x: -26.2 + c * 2.3 + (rnd(q + 7) - 0.5) * 0.5, z: cz + 2.75 - r * 2.75, r: 1.0, row: r, sink: [1, 3, 5, 6].includes(q) ? rnd(q + 80) : -1 }); }
  const stoneY = (s, t) => { if (s.sink < 0) return 0.1; const u = (t / 4.8 + s.sink) % 1; return u < 0.56 ? 0.1 : u < 0.7 ? 0.1 + sin(t * 34) * 0.05 : 0.1 - 1.5 * smooth(min((u - 0.7) / 0.06, (1 - u) / 0.06)); };
  // 통나무 다리: 셋째 줄(z = -10)의 낭떠러지
  const PIT = [point(at(14, 0.08)).x, point(at(14, 0.95)).x], LOGS = [-1.75, 1.75].map(d => ({ z: -10 + d, r: 0.85 }));
  const HILL = [point(at(19, 0)).x, point(at(19, 1)).x], hillY = x => RULE.high * min(1, max(0, (HILL[0] - x) / (HILL[0] - HILL[1])));
  /* 신호등: 차가 가는 동안 빨간불, 멈춘 동안 초록불. 한 번에 차 간격만큼 가서 늘 횡단보도를 비우고 선다. 뒤쪽은 굴로 들어간다 */
  const DRIVE = 5, STOP = 3.8, SOFT = 0.6, GAP = 15, LEN = 30, ROAD = [point(at(2, 0.04)).x, point(at(2, 0.96)).x], LANES = [[ROAD[0] + 2.6, 1, 3], [ROAD[1] - 2.6, -1, 4]];
  const drive = t => { const c = DRIVE + STOP, n = floor(t / c), s = t - n * c, ramp = v => v <= 0 ? 0 : v < SOFT ? v * v / (2 * SOFT) : v - SOFT / 2; return n * (DRIVE - SOFT) + (s < DRIVE ? ramp(s) - max(0, s - (DRIVE - SOFT)) ** 2 / (2 * SOFT) : DRIVE - SOFT); };
  const light = t => { const s = t % (DRIVE + STOP); return s < DRIVE ? { go: false, left: DRIVE - s } : { go: true, left: DRIVE + STOP - s }; };
  function cars(t) { const d = drive(t), v = (drive(t + 0.05) - d) / 0.05; return LANES.flatMap(([x, dir, k], l) => [0, 1].map(i => { const far = k * GAP / (DRIVE - SOFT); let z = (((i * GAP + dir * d * far) % LEN) + LEN) % LEN; return { x, z: cz + 15 + (z > 22 ? z - LEN : z), dir, v: v * far, id: l * 2 + i }; })); }
  const BANANAS = [[at(3, 0.18), -1.9], [at(3, 0.36), 1.2], [at(3, 0.58), -0.5], [at(3, 0.78), 2.3], [at(3, 0.86), -2.1]].map(([s, d]) => point(s, d));
  const DOG = { ...point(at(5), 3.2), leash: 6 }, HUT = point(at(5), 5.3), TRAP = { s: at(7), long: 1.7, from: 0.2, to: at(4, 0.4) }, TIGER = { s: at(16), from: at(16, 0.12), till: at(16, 0.95) };
  const PET = { x: -14.6, z: cz - 27.4, near: 6 };        // 할머니 댁 개. 순해서 물지 않고, 누가 가까이 오면 반갑다고 뱅글뱅글 돈다
  const ghosts = t => [[at(12, 0.28), 0], [at(12, 0.74), 2.2]].map(([s, o]) => { const d = sin(t * 1.5 + o) * 2.9, p = point(s, d); return { x: p.x, z: p.z, dir: cos(t * 1.5 + o) > 0 ? 0 : PI }; });
  const balls = t => [[-1.9, 0], [0.7, 0.5]].map(([d, o]) => { const u = (((t / 3.6 + o) % 1) + 1) % 1, s = at(19, 0.95) - u * (at(19, 0.95) - at(18, 0.05)), p = point(s, d); return { x: p.x, z: p.z, y: hillY(p.x) + 0.95, r: 1.0 * smooth(min(u, 1 - u) * 9), u }; });
  /* 땅 높이. 물이나 낭떠러지면 아주 낮다 */
  function ground(x, z, t) {
    const q = z - cz; if (abs(q) < RIVER) { for (const s of STONES) if (hypot(x - s.x, z - s.z) < s.r) return stoneY(s, t); return -3; }
    if (abs(q + 10) < 4.6 && x > PIT[0] && x < PIT[1]) { for (const l of LOGS) if (abs(q - l.z) < l.r) return 0.15; return -9; }
    return q < -15.5 ? hillY(x) : 0;
  }
  const inRiver = (x, z) => z - cz > -4.5 && z - cz < 7.4 && x > -27 && x < 34 && !(z - cz > 4.7 && x > 19);

  function build(kit) {
    const { THREE, world, put, clay, shiny, rbox, ball, tube, bake, detail, COLOR, make } = kit, group = new THREE.Group(); world.add(group);
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), moss = clay('#86C45F', { roughness: 0.95 }), wood = clay('#A8713F', { roughness: 0.75 }), dark = clay('#6E4526', { roughness: 0.8 }), X = RULE.X, Z = RULE.Z, W = RULE.W;
    const land3 = (x, z) => {
      const q = z - cz, n = near(x, z), out = max(0, n.far - W - 0.25), dune = smooth(out / 1.5) * (0.65 + 0.25 * sin(x * 0.4 + 1) * cos(q * 0.5)); if (x > ROAD[0] - 0.3 && x < ROAD[1] + 0.3 && q > 16) return -0.05;
      const water = RIVER - abs(q); if (water > -0.4) return -1.7 * smooth((water + 0.4) / 0.8); if (x > PIT[0] - 0.3 && x < PIT[1] + 0.3 && abs(q + 10) < 4.2) return -4.6 * smooth(min(x - PIT[0] + 0.3, PIT[1] + 0.3 - x) / 0.6);
      return hillY(x) * smooth((-q - 14.2) / 1.6) + dune * smooth((abs(q) - RIVER) / 1.2);
    };
    // 판 하나에 눈밭, 스무 칸, 찻길을 그린다
    function land() {
      const S = 26, w = X * 2 * S, h = Z * 2 * S, px = x => (x + X) * S, py = z => (z - cz + Z) * S, skin = kit.drawn(w, h, 1, 1, { roughness: 0.88, sheen: 0 }, c => {
        c.fillStyle = '#8FCB66'; c.fillRect(0, 0, w, h); const blob = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r * 0.62, 0, 0, 7); c.fill(); };
        for (let i = 0; i < 260; i++) blob(rnd(i) * w, rnd(i + 500) * h, 30 + rnd(i + 900) * 90, i % 2 ? 'rgba(120,186,80,0.28)' : 'rgba(176,224,120,0.26)'); c.lineCap = 'round'; for (let i = 0; i < 5200; i++) { const x = rnd(i + 11) * w, y = rnd(i + 6011) * h; c.strokeStyle = i % 3 ? 'rgba(86,150,58,0.5)' : 'rgba(200,236,140,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd(i + 77) - 0.5) * 6, y - 6 - rnd(i + 99) * 6); c.stroke(); }
        const side = (a, b, d) => { const o = []; for (let i = 0; i <= 220; i++) { const s = a + (b - a) * i / 220, k = d ? Math.sign(d) * (0.16 * sin(s * 1.7 + d) + 0.1 * sin(s * 4.1 + d * 3)) : 0, p = point(s, d + k); o.push([px(p.x), py(p.z)]); } return o; };
        const strip = (a, b, l, r, col) => { const e = [...side(a, b, l), ...side(a, b, r).reverse()]; c.fillStyle = col; c.beginPath(); e.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
        // 흙길: 풀이 덮은 가장자리, 다져진 가운데, 바퀴 자국, 자갈
        strip(0, total, -W - 0.35, W + 0.35, '#9A7A48'); strip(0, total, -W - 0.05, W + 0.05, '#C39662'); strip(0, total, -W + 0.7, W - 0.7, '#CFA573'); for (const d of [-1.35, 1.35]) strip(0, total, d - 0.3, d + 0.3, 'rgba(158,116,72,0.4)');
        for (let i = 0; i < 1500; i++) { const p = point(rnd(i + 31) * total, (rnd(i + 1731) * 2 - 1) * (W - 0.1)), r = 1.5 + rnd(i + 55) * 4; blob(px(p.x), py(p.z), r, ['rgba(120,84,50,0.55)', 'rgba(236,206,160,0.7)', 'rgba(150,140,130,0.6)'][i % 3]); }
        for (let i = 0; i < 700; i++) { const k = i % 2 ? 1 : -1, p = point(rnd(i + 210) * total, k * (W + 0.1 - rnd(i + 340) * 0.4)); c.strokeStyle = i % 3 ? '#6FAF4A' : '#A6D977'; c.lineWidth = 3; c.beginPath(); c.moveTo(px(p.x), py(p.z)); c.lineTo(px(p.x) + (rnd(i) - 0.5) * 9, py(p.z) - 10); c.stroke(); }
        c.fillStyle = '#5A5F76'; c.fillRect(px(ROAD[0]), py(cz + 13), (ROAD[1] - ROAD[0]) * S, h); c.fillStyle = '#F4F4FA'; for (const x of [ROAD[0] + 0.25, ROAD[1] - 0.4]) c.fillRect(px(x), py(cz + 13), 5, h); c.fillStyle = '#FFC23D'; for (const x of [-0.18, 0.12]) c.fillRect(px((ROAD[0] + ROAD[1]) / 2 + x), py(cz + 13), 4, h);
        c.fillStyle = '#FFFFFF'; for (let x = ROAD[0] + 0.7; x < ROAD[1] - 0.8; x += 1.5) c.fillRect(px(x), py(cz + 23 - W), 0.85 * S, W * 2 * S);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        { const a = side(TRAP.s - TRAP.long, TRAP.s + TRAP.long, TRAP.from), b = side(TRAP.s - TRAP.long, TRAP.s + TRAP.long, W).reverse(); c.fillStyle = '#7A4FD0'; c.beginPath(); [...a, ...b].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill(); const p = point(TRAP.s, 1.8); c.fillStyle = '#FFE27A'; c.font = `800 ${0.86 * S}px "NanumSquareRound", "Malgun Gothic", sans-serif`; c.fillText('지름길?', px(p.x), py(p.z)); }
        { const p = point(FINISH - 0.7), g = 0.7; for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) { c.fillStyle = (i + k) % 2 ? '#FFFFFF' : COLOR.navy; c.fillRect(px(p.x - k * g), py(p.z - W + i * 0.735), g * S, 0.735 * S); } }
      });
      const g = new THREE.PlaneGeometry(X * 2, Z * 2, 200, 206); g.rotateX(-PI / 2); g.translate(0, 0, cz); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, land3(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const m = new THREE.Mesh(g, skin); m.receiveShadow = true; group.add(m);
      const o = new THREE.Group(); put(o, rbox(X * 2 + 0.6, 6, Z * 2 + 0.6, 0.3), clay('#7A5638'), 0, -7.7, cz); for (const s of [-1, 1]) { put(o, box(0.5, 5.2, Z * 2 + 1), clay('#96693F'), s * (X + 0.2), -2.5, cz); put(o, box(X * 2 + 0.9, 5.2, 0.5), clay('#96693F'), 0, -2.5, cz + s * (Z + 0.2)); } group.add(bake(o));
      const water = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, RIVER * 2 + 0.4).rotateX(-PI / 2), clay('#4FA8D8', { roughness: 0.12, envMapIntensity: 1.6, sheen: 0 })); water.position.set(0, -0.6, cz); water.receiveShadow = true; group.add(water);
      const deep = new THREE.Mesh(new THREE.PlaneGeometry(PIT[1] - PIT[0] + 0.4, 8.2).rotateX(-PI / 2), clay('#39426E')); deep.position.set((PIT[0] + PIT[1]) / 2, -4.3, cz - 10); group.add(deep);
    }
    const foam = []; function flow() { const m = new THREE.MeshBasicMaterial({ color: '#E8F7FF', transparent: true, opacity: 0.75 }), g = new THREE.PlaneGeometry(2.4, 0.16).rotateX(-PI / 2); for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(g, m); o.position.set(0, -0.56, cz - 4.3 + rnd(i) * 8.6); o.userData.x = rnd(i + 60) * X * 2; group.add(o); foam.push(o); } }
    const lamps = [];
    function road() {
      const o = new THREE.Group(), pole = clay('#4B4F66', { roughness: 0.5 }), mid = (ROAD[0] + ROAD[1]) / 2, w = ROAD[1] - ROAD[0]; for (const x of [ROAD[0] - 0.7, ROAD[1] + 0.7]) { const z = cz + 23 - W - 0.7; put(o, cyl(0.12, 0.16, 4), pole, x, 2, z); put(o, rbox(0.9, 1.7, 0.6, 0.12), pole, x, 4, z); for (const [k, y, on] of [[0, 4.4, '#FF3B4E'], [1, 3.62, '#35E07A']]) { const m = new THREE.Mesh(ball(0.3, 14), new THREE.MeshBasicMaterial({ color: on })); m.position.set(x, y, z + 0.25); m.userData = { k, on }; group.add(m); lamps.push(m); } }
      const stone = clay('#8E8FA3', { roughness: 0.9 }); put(o, box(w - 0.4, 3, 0.2), clay('#23263A'), mid, 1.4, cz + 16.6); for (const s of [-1, 1]) put(o, rbox(0.9, 3.4, 3.4, 0.2), stone, mid + s * (w / 2 + 0.2), 1.6, cz + 16.2); put(o, rbox(w + 1.8, 0.9, 3.6, 0.25), stone, mid, 3.4, cz + 16.1); put(o, rbox(w + 1.6, 0.4, 3.4, 0.18), moss, mid, 3.95, cz + 16.1); group.add(bake(o));       // 차가 드나드는 굴
    }
    const PAINT = ['#E8505B', '#F7C948', '#4D8FE0', '#F4F4FA', '#5BAA93'];
    function car(color) {
      const g = new THREE.Group(), body = clay(color, { roughness: 0.3 }), glass = clay('#2E3A5C', { roughness: 0.15 }), tire = clay('#262838', { roughness: 0.8 }); put(g, rbox(2.1, 0.9, 4.3, 0.34), body, 0, 0.85, 0); put(g, rbox(1.8, 0.85, 2.3, 0.34), body, 0, 1.6, -0.2); put(g, rbox(1.84, 0.5, 1.9, 0.16), glass, 0, 1.64, -0.2); put(g, rbox(1.5, 0.5, 2.36, 0.16), glass, 0, 1.64, -0.2);
      for (const x of [-1, 1]) for (const z of [-1.3, 1.35]) put(g, cyl(0.45, 0.45, 0.34, 18), tire, x * 0.95, 0.45, z, { r: [0, 0, PI / 2] }); for (const x of [-0.65, 0.65]) { put(g, ball(0.2, 12), clay('#FFF3B8', { roughness: 0.2 }), x, 0.95, 2.12); put(g, ball(0.17, 12), clay('#FF4A4A', { roughness: 0.3 }), x, 0.95, -2.12); }
      put(g, rbox(1.3, 0.55, 1, 0.1), clay(color === '#E8505B' ? '#8FE3BF' : '#D9483B', { roughness: 0.6 }), 0, 2.3, -0.2); put(g, box(0.2, 0.58, 1.04), clay(COLOR.gold), 0, 2.31, -0.2); return bake(g);       // 지붕 위의 명절 선물
    }
    let fleet = []; function traffic() { fleet = cars(0).map((c, i) => { const m = car(PAINT[i]); group.add(m); return m; }); }
    const stones = [];
    function river() { const make1 = c => { const g = new THREE.Group(); put(g, cyl(1.0, 1.15, 0.9, 22), clay(c, { roughness: 0.85 }), 0, -0.47, 0); put(g, ball(0.8, 20), moss, 0, -0.03, 0, { s: [1, 0.09, 1] }); return bake(g); }, a = make1('#8D90A6'), b = make1('#B08E77'); for (const s of STONES) { const o = (s.sink < 0 ? a : b).clone(); o.position.set(s.x, 0, s.z); group.add(o); stones.push(o); } }
    function logs() {
      const o = new THREE.Group(), L = PIT[1] - PIT[0] + 1.8, x = (PIT[0] + PIT[1]) / 2, r = [0, 0, PI / 2]; for (const l of LOGS) { put(o, cyl(l.r, l.r, L, 22), wood, x, 0.13 - l.r, cz + l.z, { r }); for (const s of [-1, 1]) put(o, cyl(l.r * 0.82, l.r * 0.82, 0.1, 22), clay('#E6C48E'), x + s * L / 2, 0.13 - l.r, cz + l.z, { r }); for (let i = 0; i < 4; i++) put(o, cyl(l.r * 1.03, l.r * 1.03, 0.16, 22), dark, x - 3.3 + i * 2.2, 0.12 - l.r, cz + l.z, { r }); }
      for (let i = 0; i < 6; i++) { const s = at(19, 0.06 + i * 0.17), p = point(s); put(o, rbox(0.4, 0.2, W * 2 - 0.2, 0.08), i % 2 ? wood : dark, p.x, hillY(p.x) + 0.05, p.z, { r: [0, 0, -0.4] }); } group.add(bake(o));
    }
    let pup = null, leash = null, pet = null, spun = 0, last = 0; const stars = [];
    function kennel() {
      const h = new THREE.Group(); put(h, rbox(2.3, 1.7, 2, 0.1), clay('#D9483B', { roughness: 0.7 }), 0, 0.85, 0); for (const k of [-1, 1]) put(h, rbox(1.75, 0.2, 2.5, 0.07), k > 0 ? dark : wood, k * 0.68, 2.1, 0, { r: [0, 0, -k * 0.72] }); put(h, cyl(0.6, 0.6, 0.1, 20), clay('#2B2130'), 0, 0.72, 1.0, { r: [PI / 2, 0, 0] }); const b = bake(h); b.position.set(HUT.x, land3(HUT.x, HUT.z), HUT.z); b.rotation.y = Math.atan2(DOG.x - HUT.x, DOG.z - HUT.z); group.add(b);
      const i = 0, dogs = [];
        const g = new THREE.Group(), fur = clay(['#E9C48F', '#F5EDE0', '#8A6248'][i], { roughness: 0.95 }), pale = clay('#FFF6E8'), black = clay('#2B2130', { roughness: 0.3 });
        put(g, ball(0.55, 20), fur, 0, 0.85, -0.1, { s: [0.9, 0.85, 1.5] }); put(g, ball(0.56, 22), fur, 0, 1.5, 0.75); put(g, ball(0.3, 16), pale, 0, 1.36, 1.2, { s: [1, 0.8, 1] }); put(g, ball(0.1, 10), black, 0, 1.5, 1.46); for (const s of [-1, 1]) { put(g, new THREE.ConeGeometry(0.2, 0.46, 12), fur, s * 0.34, 2.02, 0.65, { r: [0, 0, -s * 0.2] }); put(g, ball(0.075, 10), black, s * 0.22, 1.64, 1.22); put(g, rbox(0.24, 0.06, 0.06, 0.02), black, s * 0.23, 1.8, 1.2, { r: [0, 0, -s * 0.5] }); for (const z of [-0.6, 0.4]) put(g, cyl(0.14, 0.13, 0.7), fur, s * 0.28, 0.35, z); }
        put(g, tube([[0, 1.0, -0.8], [0, 1.6, -1.15], [0, 1.85, -0.8]], 0.15), fur); put(g, new THREE.TorusGeometry(0.42, 0.07, 8, 20), clay('#E0294A'), 0, 1.14, 0.5, { r: [0.5, 0, 0] }); put(g, box(0.34, 0.1, 0.05), pale, 0, 1.2, 1.42);
      pup = bake(g); group.add(pup); pet = pup.clone(); pet.scale.setScalar(1.05); group.add(pet); { const h2 = b.clone(), x = PET.x - 2.7, z = PET.z - 0.9; h2.position.set(x, land3(x, z), z); h2.rotation.y = 0.35; group.add(h2); } leash = new THREE.Mesh(cyl(0.05, 0.05, 1, 6).rotateX(PI / 2), clay('#E0294A')); group.add(leash);
    }
    let tiger = null;
    function beast() {
      const g = new THREE.Group(), fur = clay('#F39A2E', { roughness: 0.9 }), pale = clay('#FFF3DE'), black = clay('#2B2130', { roughness: 0.5 }); put(g, ball(1, 26), fur, 0, 1.45, -0.3, { s: [1.0, 0.95, 1.55] }); put(g, ball(1.05, 28), fur, 0, 2.6, 1.15); for (const s of [-1, 1]) { put(g, ball(0.34, 16), fur, s * 0.75, 3.45, 1.0); put(g, ball(0.2, 12), pale, s * 0.75, 3.47, 1.14); put(g, ball(0.42, 18), pale, s * 0.28, 2.3, 2.0, { s: [1, 0.8, 0.7] }); put(g, ball(0.13, 12), black, s * 0.42, 2.8, 2.05); put(g, rbox(0.42, 0.1, 0.1, 0.03), black, s * 0.45, 3.06, 2.0, { r: [0, 0, -s * 0.4] }); for (const z of [-1.2, 0.6]) { put(g, cyl(0.32, 0.3, 1.1), fur, s * 0.6, 0.55, z); put(g, ball(0.36, 14), pale, s * 0.6, 0.2, z + 0.12, { s: [1, 0.6, 1.2] }); } for (let i = 0; i < 4; i++) put(g, rbox(0.12, 0.62, 0.2, 0.04), black, s * 0.93, 1.85, -1.3 + i * 0.6, { r: [0, 0, s * 0.45] }); for (const y of [2.45, 2.75]) put(g, rbox(0.4, 0.09, 0.1, 0.03), black, s * 0.93, y, 1.5); }
      put(g, ball(0.17, 12), clay('#E8505B'), 0, 2.52, 2.3); for (let i = -1; i <= 1; i++) put(g, rbox(0.12, 0.4, 0.12, 0.04), black, i * 0.28, 3.42, 1.6, { r: [-0.5, 0, 0] }); put(g, tube([[0, 1.8, -1.7], [0.3, 2.7, -2.4], [0.1, 3.4, -2.1]], 0.19), fur); put(g, ball(0.25, 12), black, 0.1, 3.42, -2.1);
      tiger = bake(g); tiger.scale.setScalar(0.92); group.add(tiger);
    }
    // 기절한 동물 머리 위를 도는 별
    function dizzy() { const m = new THREE.MeshBasicMaterial({ color: '#FFD633' }); for (let i = 0; i < 2; i++) { const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), m); s.position.set(cos(k * PI / 2) * 0.85, 0, sin(k * PI / 2) * 0.85); g.add(s); } g.visible = false; group.add(g); stars.push(g); } }
    const spooks = [];
    function graves() {
      const o = new THREE.Group(), grass = clay('#7DBB55', { roughness: 0.95 }), stone = clay('#9C9BAE', { roughness: 0.9 }); for (const [k, d, s] of [[0.12, 4.9, 1.2], [0.5, 5.2, 1.4], [0.9, 4.9, 1.15], [0.3, -4.9, 1.1], [0.72, -5, 1.2]]) { const p = point(at(12, k), d); put(o, ball(1.25 * s, 24), grass, p.x, 0.35, p.z, { s: [1, 0.72, 1] }); for (let q = 0; q < 5; q++) put(o, ball(0.13, 8), clay(q % 2 ? '#FFFFFF' : '#FFD84D'), p.x + cos(q * 1.3) * 0.8 * s, 0.35 + 0.62 * s, p.z + sin(q * 1.3) * 0.7 * s); put(o, rbox(0.62, 1.1, 0.24, 0.1), stone, p.x + 1.5 * s, 0.7, p.z); } group.add(bake(o));
      for (let i = 0; i < 2; i++) { const g = new THREE.Group(), m = clay('#FFFFFF', { roughness: 0.4, transparent: true, opacity: 0.86 }), hair = clay('#2B2130', { roughness: 0.5 }); put(g, cyl(0.42, 0.95, 1.7, 20), m, 0, 1.3, 0); put(g, ball(0.72, 24), m, 0, 2.45, 0); put(g, ball(0.78, 24), hair, 0, 2.55, -0.12, { s: [1, 1, 0.95] }); for (const s of [-1, 1]) { put(g, rbox(0.34, 1.5, 0.3, 0.12), hair, s * 0.6, 1.95, 0.12); put(g, ball(0.1, 10), clay('#E0294A'), s * 0.24, 2.5, 0.68); put(g, tube([[s * 0.5, 1.8, 0.2], [s * 0.6, 1.85, 0.8], [s * 0.55, 1.6, 1.15]], 0.15), m); } put(g, ball(0.13, 10), hair, 0, 2.2, 0.69, { s: [1, 1.4, 0.5] }); group.add(g); spooks.push(g); }
    }
    // 굴러 내려오는 짚더미
    const rolling = []; function bales() { const b = detail(0.8, () => { const g = new THREE.Group(), hay = clay('#E3BC5A', { roughness: 0.98 }), deep = clay('#C4953A', { roughness: 0.98 }), r = [PI / 2, 0, 0]; put(g, cyl(1, 1, 1.9, 26), hay, 0, 0, 0, { r }); for (const s of [-1, 1]) for (const [q, m] of [[0.82, deep], [0.6, hay], [0.36, deep], [0.16, hay]]) put(g, cyl(q, q, 0.06, 22), m, 0, 0, s * (0.96 + (0.9 - q) * 0.05), { r }); for (const z of [-0.5, 0.5]) put(g, new THREE.TorusGeometry(1.01, 0.05, 6, 28), deep, 0, 0, z); for (let i = 0; i < 16; i++) put(g, cyl(0.03, 0.03, 0.5, 5), deep, cos(i * 1.9), sin(i * 1.9), rnd(i) * 1.6 - 0.8, { r: [rnd(i + 4) * 2, 0, i] }); return bake(g); }); for (let i = 0; i < 2; i++) { const m = b.clone(); group.add(m); rolling.push(m); } }
    function peel() { const g = new THREE.Group(), y = clay('#FFD633', { roughness: 0.5 }), tip = clay('#7A5A24'); for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + 0.4; put(g, tube([[0, 0.42, 0], [cos(a) * 0.3, 0.36, sin(a) * 0.3], [cos(a) * 0.72, 0.07, sin(a) * 0.72]], 0.13), y); } put(g, cyl(0.07, 0.1, 0.24, 8), tip, 0, 0.54, 0); const m = bake(g), o = new THREE.Group(); for (const p of BANANAS) { const c = m.clone(); c.position.set(p.x, 0.05, p.z); c.rotation.y = p.x; o.add(c); } group.add(bake(o)); }
    /* 봄 마을: 벚나무, 푸른 나무, 덤불, 돌담, 기와집. 다른 놀이의 눈 덮인 물건은 쓰지 않는다 */
    const KIND = {
      cherry() { const g = new THREE.Group(), bark = clay('#7A5140', { roughness: 0.9 }); put(g, tube([[0, 0, 0], [0.15, 1.3, 0], [-0.1, 2.6, 0.1]], 0.3), bark); put(g, tube([[0, 1.9, 0], [0.9, 2.8, 0.2], [1.3, 3.4, 0.3]], 0.15), bark); put(g, tube([[0, 2, 0], [-0.9, 2.9, -0.1], [-1.4, 3.3, 0]], 0.15), bark); [[0, 4.3, 0, 1.55], [1.35, 3.8, 0.3, 1.15], [-1.4, 3.7, 0.1, 1.15], [0.5, 3.6, 1.1, 1.05], [-0.4, 3.7, -1.0, 1.05], [0.8, 4.9, -0.2, 0.95], [-0.8, 4.9, 0.3, 0.9]].forEach(([x, y, z, r], i) => put(g, ball(r, 20), clay(['#FFC4D8', '#FFB3CC', '#FFD6E4'][i % 3], { roughness: 0.95 }), x, y, z, { s: [1, 0.86, 1] })); return g; },
      tree() { const g = new THREE.Group(); put(g, cyl(0.24, 0.34, 2.2), clay('#7B5636', { roughness: 0.9 }), 0, 1.1, 0); [[0, 3.1, 0, 1.5], [0.8, 2.6, 0.5, 1.0], [-0.85, 2.7, 0.2, 1.05], [0.1, 4.1, -0.1, 1.05]].forEach(([x, y, z, r], i) => put(g, ball(r, 20), clay(['#5FAE4B', '#74BF57', '#4F9C42'][i % 3], { roughness: 0.95 }), x, y, z)); return g; },
      bush() { const g = new THREE.Group(); [[0, 0.45, 0, 0.75], [0.7, 0.35, 0.1, 0.55], [-0.7, 0.36, 0, 0.58]].forEach(([x, y, z, r], i) => put(g, ball(r, 16), clay(i ? '#6DB850' : '#58A644', { roughness: 0.95 }), x, y, z)); for (let i = 0; i < 9; i++) put(g, ball(0.12, 8), clay(['#FFD84D', '#FF8FB4', '#FFFFFF'][i % 3]), cos(i * 2.2) * 0.75, 0.65 + rnd(i) * 0.4, 0.35 + sin(i * 1.7) * 0.35); return g; },
      gold() { const g = new THREE.Group(); for (let i = 0; i < 11; i++) { const a = i * 0.57, r = 0.5 + rnd(i) * 0.7; put(g, tube([[0, 0, 0], [cos(a) * r * 0.6, 1.2, sin(a) * r * 0.6], [cos(a) * r * 1.5, 0.95 + rnd(i + 3) * 0.6, sin(a) * r * 1.5]], 0.05), clay('#8A6A3A')); for (let k = 1; k < 5; k++) put(g, ball(0.16, 8), clay(k % 2 ? '#FFD12E' : '#FFE36B'), cos(a) * r * (0.35 + k * 0.27), 0.5 + k * 0.22 - (k > 3 ? 0.2 : 0), sin(a) * r * (0.35 + k * 0.27)); } return g; },
      pots() { const g = new THREE.Group(), m = clay('#7A4632', { roughness: 0.35 }); [[0, 0, 1], [1.25, 0.2, 0.8], [-1.15, 0.3, 0.86]].forEach(([x, z, k]) => { put(g, ball(0.62 * k, 20), m, x, 0.62 * k, z, { s: [1, 1.12, 1] }); put(g, cyl(0.4 * k, 0.4 * k, 0.14, 18), m, x, 1.3 * k, z); put(g, ball(0.12 * k, 10), m, x, 1.45 * k, z); }); return g; },
      house() { const g = new THREE.Group(), wall = clay('#F7EBD3', { roughness: 0.9 }), post = clay('#8A5A34'), tile = clay('#47536E', { roughness: 0.7 }), paper = clay('#FFF6DC'); put(g, rbox(7.6, 0.6, 5.2, 0.12), clay('#A9A6A0'), 0, 0.3, 0); put(g, rbox(6.4, 2.5, 3.8, 0.08), wall, 0, 1.8, 0); for (const x of [-3.15, -1.05, 1.05, 3.15]) put(g, cyl(0.17, 0.17, 2.7), post, x, 1.85, 2.0); for (const x of [-2.1, 0, 2.1]) { put(g, rbox(1.6, 1.8, 0.1, 0.03), post, x, 1.7, 1.93); put(g, rbox(1.4, 1.6, 0.12, 0.03), paper, x, 1.7, 1.95); for (const k of [-0.35, 0, 0.35]) { put(g, box(0.05, 1.6, 0.05), post, x + k, 1.7, 2.02); put(g, box(1.4, 0.05, 0.05), post, x, 1.7 + k * 1.4, 2.02); } }
        for (const s of [-1, 1]) put(g, rbox(8.4, 0.34, 3.7, 0.12), tile, 0, 3.85, s * 1.45, { r: [s * 0.52, 0, 0] }); for (let i = 0; i < 14; i++) for (const s of [-1, 1]) put(g, cyl(0.12, 0.12, 3.6, 8), clay('#5A6786'), -3.9 + i * 0.6, 4.02, s * 1.45, { r: [PI / 2 + s * 0.52, 0, 0] }); put(g, rbox(8.7, 0.45, 0.6, 0.16), tile, 0, 4.72, 0); for (const s of [-1, 1]) put(g, ball(0.34, 14), tile, s * 4.3, 4.85, 0); return g; },
    }, forms = {}, form = k => forms[k] ??= detail(k === 'house' ? 0.6 : 0.42, () => bake(KIND[k]()));
    function props(part) {
      const g = new THREE.Group(), add = ([name, x, q, size, turn = x * 1.7]) => { const c = form(name).clone(); c.position.set(x, land3(x, cz + q) - 0.06, cz + q); c.scale.setScalar(size); c.rotation.y = turn; g.add(c); };
      (part ? [['house', -26, -22.5, 0.92, 0.75], ['pots', -26.5, -15.6, 0.7, 0.4], ['cherry', -19.5, -29.4, 0.95], ['tree', -12, -30, 0.95], ['cherry', -5, -29.6, 0.95], ['tree', 2.5, -30, 1.0], ['cherry', 10, -29.8, 0.95], ['tree', 17, -30.2, 0.95], ['cherry', 25, -26, 1.05], ['tree', 28.6, -18.5, 1.0], ['cherry', 28.4, -10, 0.95], ['gold', -7, -16.4, 0.55], ['bush', 5, -16.5, 0.6], ['gold', 12, -16.4, 0.5], ['bush', -20, -16.2, 0.62]]
        : [['cherry', 28.6, 10.8, 0.85], ['tree', 28.8, 18.5, 0.9], ['cherry', 28, 27, 0.8], ['tree', -29, 10.5, 0.85], ['cherry', -28.6, 17.5, 0.85], ['bush', 5.5, 16.6, 0.62], ['gold', 9.5, 16.4, 0.55], ['bush', 13.6, 16.8, 0.6], ['gold', -13, 16.4, 0.55], ['pots', -25.6, 22, 0.5, 0.6], ['bush', -16, 28.6, 0.6], ['gold', 5, 28.8, 0.5], ['bush', 12, 28.8, 0.6], ['gold', 22, 28.6, 0.55], ['bush', -28.6, 6.9, 0.6], ['tree', -29.5, -7.2, 0.8], ['gold', -26, 27.6, 0.55], ['bush', 24, 7.2, 0.55], ['gold', 21.4, -7, 0.5]]).forEach(add); group.add(bake(g));
    }
    // 풀포기와 들꽃. 길과 물을 비켜 흩뿌린다
    function plants() {
      const spots = []; for (let i = 0; spots.length < 620 && i < 4000; i++) { const x = (rnd(i + 3000) * 2 - 1) * (X - 0.6), q = (rnd(i + 8000) * 2 - 1) * (Z - 0.6); if (abs(q) < RIVER + 0.5 || near(x, cz + q).far < W + 0.35 || x > ROAD[0] - 1.2 && x < ROAD[1] + 1.2 && q > 13.5) continue; spots.push([x, land3(x, cz + q), cz + q]); }
      const o = new THREE.Object3D(), many = (geo, color, list, up, size) => { const m = new THREE.InstancedMesh(geo, clay(color, { roughness: 0.95 }), list.length); list.forEach(([x, y, z], i) => { o.position.set(x, y + up, z); o.rotation.set((rnd(i) - 0.5) * 0.5, i, (rnd(i + 9) - 0.5) * 0.5); o.scale.setScalar(size * (0.7 + rnd(i + 5) * 0.6)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.receiveShadow = true; group.add(m); };
      const blade = new THREE.ConeGeometry(0.16, 0.6, 4), petal = new THREE.SphereGeometry(0.17, 8, 6), tufts = spots.slice(0, 400).flatMap(([x, y, z]) => [[x, y, z], [x + 0.16, y, z + 0.08], [x - 0.14, y, z + 0.1]]); many(blade, '#5FAF45', tufts, 0.22, 0.9); ['#FFFFFF', '#FFD84D', '#FF9CBD', '#C9A4FF'].forEach((c, k) => { const l = spots.slice(400 + k * 55, 455 + k * 55); many(petal, c, l, 0.34, 1); many(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5), '#5FAF45', l, 0.16, 1); });
    }
    function sign(x, q, text, color) { const z = cz + q, y = land3(x, z), g = new THREE.Group(), red = clay('#B8322B', { roughness: 0.5 }); for (const s of [-1, 1]) put(g, cyl(0.14, 0.17, 3), red, x + s * 2, y + 1.4, z); put(g, rbox(4.8, 0.2, 0.4, 0.08), dark, x, y + 3.05, z); group.add(bake(g)); const m = new THREE.Mesh(box(3.9, 1.4, 0.24), kit.drawn(600, 210, 1, 1, { roughness: 0.6 }, c => { c.fillStyle = color; c.fillRect(0, 0, 600, 210); c.strokeStyle = '#FFE3A0'; c.lineWidth = 9; c.strokeRect(14, 14, 572, 182); c.fillStyle = '#FFF8EC'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 104px SungkokSemiSerif, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; c.fillText(text, 300, 112); })); m.position.set(x, y + 2.2, z + 0.1); m.castShadow = true; group.add(m); }
    // 사과: 땅에 떨어진 것과 머리에 인 상자
    const red = clay('#E5323F', { roughness: 0.28 }), stem = clay('#5B3A22'), leaf = clay('#4FA85A'), fruit = detail(0.6, () => { const g = new THREE.Group(); put(g, ball(0.42, 18), red, 0, 0.4, 0, { s: [1, 0.92, 1] }); put(g, cyl(0.035, 0.035, 0.24, 6), stem, 0, 0.86, 0); put(g, ball(0.13, 8), leaf, 0.12, 0.9, 0, { s: [1.3, 0.4, 0.7] }); return bake(g); });
    const pool = Array.from({ length: 12 }, () => { const m = fruit.clone(); m.visible = false; group.add(m); return m; });
    const tray = detail(0.7, () => { const g = new THREE.Group(), w = clay('#D9A566', { roughness: 0.8 }); put(g, rbox(2.5, 0.14, 1.9, 0.04), w, 0, 0.07, 0); for (const s of [-1, 1]) for (const y of [0.32, 0.72]) { put(g, rbox(2.5, 0.3, 0.12, 0.04), w, 0, y, s * 0.92); put(g, rbox(0.12, 0.3, 1.9, 0.04), w, s * 1.22, y, 0); } return bake(g); });
    const jobs = [land, flow, road, traffic, river, logs, kennel, beast, dizzy, graves, bales, peel, plants, () => props(0), () => props(1), () => sign(-20, 18.2, '주차장', '#2E7D86')], step = () => { const f = jobs.shift(); if (f) detail(0.5, f); return !!f; };
    return {
      group, step, ready() { while (step()); },
      crate() { const g = new THREE.Group(); g.add(tray.clone()); const list = [[-0.75, 0.25, -0.35], [0, 0.25, -0.35], [0.75, 0.25, -0.35], [-0.4, 0.25, 0.4], [0.42, 0.25, 0.4], [-0.1, 0.8, 0], [0.55, 0.8, 0.05]].map(p => { const m = fruit.clone(); m.position.set(...p); g.add(m); return m; }); g.userData.show = n => list.forEach((m, i) => { m.visible = i < n; }); return g; },
      // 모두의 화면에서 매번 부른다. s: { t 달린 시간, dog, tiger, drop }. stun은 기절해 있을 남은 시간
      update(s, now) {
        cars(s.t).forEach((c, i) => { const m = fleet[i], q = c.z - cz; m.position.set(c.x, 0.02 + (c.v > 1 ? abs(sin(now * 22 + i)) * 0.03 : 0), c.z); m.rotation.y = c.dir > 0 ? 0 : PI; m.scale.setScalar(max(0.01, min(1, min(q - 13.6, 34 - q) / 2))); m.visible = q > 14.4 && q < 33.6; });
        const L = light(s.t), on = L.go ? (L.left < 1.4 && sin(now * 18) < 0 ? -1 : 1) : 0; for (const m of lamps) m.material.color.set(m.userData.k === on ? m.userData.on : '#2B2E40');
        STONES.forEach((q, i) => { stones[i].position.y = stoneY(q, s.t); }); foam.forEach(o => { o.position.x = (o.userData.x + s.t * RULE.flow * 0.8) % (X * 2) - X; });
        balls(s.t).forEach((b, i) => { const m = rolling[i]; m.position.set(b.x, b.y - 1 + b.r, b.z); m.scale.setScalar(max(0.01, b.r)); m.rotation.z = -b.u * 14; });
        ghosts(s.t).forEach((g, i) => { const m = spooks[i]; m.position.set(g.x, 0.25 + sin(now * 2.4 + i) * 0.2, g.z); m.rotation.y = g.dir; });
        const show = (m, b, y, i, big) => { const out = b.stun > 0; m.position.set(b.x, 0.03 + (out ? 0.35 * big : b.run ? abs(sin(now * 14)) * 0.2 : 0), b.z); m.rotation.set(0, b.dir, out ? 1.35 : 0); stars[i].visible = out; if (out) { stars[i].position.set(b.x, y, b.z); stars[i].rotation.y = now * 5; stars[i].scale.setScalar(big); } };
        show(pup, s.dog, 2.2, 0, 1); show(tiger, s.tiger, 3.4, 1, 1.6); const dx = s.dog.x - HUT.x, dz = s.dog.z - HUT.z, n = hypot(dx, dz); leash.position.set(HUT.x + dx / 2, 0.75, HUT.z + dz / 2); leash.rotation.y = Math.atan2(dx, dz); leash.scale.z = max(0.01, n);
        { const dt = min(0.1, max(0, now - last)); last = now; const glad = s.glad, home = Math.round(spun / (PI * 2)) * PI * 2; spun = glad ? spun + dt * 8.5 : spun + (home - spun) * min(1, dt * 6); pet.position.set(PET.x, land3(PET.x, PET.z) + 0.03 + (glad ? abs(sin(now * 9)) * 0.35 : 0), PET.z); pet.rotation.y = 0.25 + spun; }
        pool.forEach((m, i) => { const a = s.drop[i]; m.visible = !!a; if (a) { m.position.set(a[0], a[2] + 0.02 + abs(sin(now * 3 + i)) * 0.12, a[1]); m.rotation.y = now * 2 + i; } });
      },
    };
  }
  return { RULE, total, EDGE, FINISH, at, point, near, RIVER, STONES, PIT, LOGS, HILL, ROAD, LANES, BANANAS, DOG, TRAP, TIGER, PET, cars, light, stoneY, ghosts, balls, ground, inRiver, build };
})();
