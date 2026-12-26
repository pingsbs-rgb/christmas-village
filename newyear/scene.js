/* 새해 마을 · 3D 장면 (Three.js r170)
   화면 진행과 채팅은 game.js, 이 파일은 마을과 캐릭터의 모양·빛을 맡는다.

   고치기 쉬운 순서로 적어두었다.
   1. MODELS  블렌더에서 뽑은 GLB로 바꿀 때
   2. COLOR   색
   3. LOOK    조명, 그림자, AO, 블룸 세기
   4. 부품 만들기 → 5. 배치 → 6. 화면 그리기                            */

window.villageReady = (async () => {
  const stage = document.getElementById('stage');
  const statusText = document.getElementById('status');

  /* ---------- 1. 블렌더 모델 교체 ----------
     null이면 아래 코드로 만든 모양을 쓰고, 'models/house1.glb'처럼 경로를 적으면 그 모델로 바뀐다.
     규칙: 1칸 = 1m, 바닥 중앙이 원점, 앞면은 +Z(블렌더에서는 -Y), 크기 적용(Ctrl+A) 후 내보내기.
     GLB를 쓰면 더블클릭으로는 안 열리고 로컬 서버나 GitHub Pages가 필요하다. */
  const MODELS = {
    house1: null, house2: null, tree: null, giftBox: null, snowman: null, lamp: null,
    pine: null, sleigh: null, giftPile: null, candyCane: null,
    cat: null, bin: null, princess: null, granny: null,              // S01에 서 있는 네 명 (몸 전체)
// 마을에서 입는 선물 (옷만)
    gearCat: null, gearBin: null, gearFedora: null, gearSantahat: null, gearBald: null, gearRibbon: null, gearNest: null, gearPlant: null, gearNoodle: null, gearFiles: null, gearBasket: null, gearSocks: null, gearBlanket: null, gearRice: null, gearEgg: null, gearBerrycake: null, gearBerrychoco: null, gearCandlecake: null, gearCandlechoco: null, gearApple: null, gearCherry: null, gearPopcorn: null, gearMug: null, gearToilet: null, gearPerm: null, gearCarrot: null, gearRudolph: null, gearWreath: null, gearCane: null, gearVest: null, gearBox: null, gearLights: null,
    gearDress: null, gearSanta: null, gearFairy: null, gearElf: null, gearSnowman: null, gearSkeleton: null, gearTree: null, gearGinger: null, gearAngel: null, gearSheep: null,
  };

  /* ---------- 2. 색 ---------- */
  const COLOR = {
    bg: '#6C78AE', snow: '#F8F9FB', snowShade: '#E9E2F0',
    house1: '#FBF3E4', house2: '#F3DFC0', door: '#3F8F7A', window: '#FFC65C',
    box: '#D9483B', boxRim: '#F6E3BE', gold: '#FFC65C', goldDeep: '#F3A65A',
    tree: '#3E9C80', pine: '#5BAA93', trunk: '#6B4A63', navy: '#2B2F5A', navyLight: '#3D4275', mint: '#8FE3BF', white: '#FFFFFF', tile: '#4A5672', tileDark: '#38425C', wood: '#8A5A3C', straw: '#D9B26A', jar: '#6E4032', silk: '#2E7D86',
    skin: '#FFDCC8', cheek: '#F58FA8', hairDark: '#4A3350', hairBrown: '#8C5A48', hairGray: '#B3ADC6',
    metal: '#A9B4CC', metalDark: '#7F8BAA', cat: '#F3A65A', catLine: '#C9742F', vest: '#8E3F8F', dress: '#A9D3F5',
  };

  /* ---------- 3. 빛과 효과 ---------- */
  const LOOK = {
    sun: { color: '#FFD3A0', power: 1.75, from: [-15, 25, 13] },   // 따뜻한 주광
    sky: { color: '#A9BEFF', ground: '#C98FB4', power: 0.95 },    // 푸른 하늘빛, 바닥에서 되비치는 분홍빛
    lamps: { color: '#FFB45C', power: 13 },                        // 트리와 가로등 주변
    shadowBlur: 5,
    ao: { radius: 1.3, strength: 1.0 },
    bloom: { strength: 0.3, radius: 0.5, threshold: 1.0 },
    glow: 3.2,                                                     // 전구 밝기
    windowGlow: 1.55,
  };

  let THREE, RoundedBoxGeometry, mergeGeometries, toCreasedNormals, GLTFLoader, EffectComposer, RenderPass, GTAOPass, UnrealBloomPass, OutputPass, RoomEnvironment;
  try {
    [THREE, { RoundedBoxGeometry }, { mergeGeometries, toCreasedNormals }, { GLTFLoader }, { EffectComposer }, { RenderPass }, { GTAOPass }, { UnrealBloomPass }, { OutputPass }, { RoomEnvironment }] = await Promise.all([
      import('three'),
      import('three/addons/geometries/RoundedBoxGeometry.js'),
      import('three/addons/utils/BufferGeometryUtils.js'),
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/GTAOPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
      import('three/addons/environments/RoomEnvironment.js'),
    ]);
  } catch (err) {
    statusText.textContent = '3D를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
    return null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  } catch (err) {
    statusText.textContent = '이 브라우저에서는 3D를 볼 수 없어요. 크롬이나 엣지 최신 버전으로 열어주세요.';
    return null;
  }

  /* ---------- 4. 부품 만들기 ---------- */
  const { PI, sin, cos, abs } = Math;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // 재질: 같은 색은 하나만 만들어 함께 쓴다
  const mats = new Map();
  function clay(color, o = {}) {
    const key = color + JSON.stringify(o);
    if (!mats.has(key)) mats.set(key, new THREE.MeshPhysicalMaterial({ color, roughness: 0.68, metalness: 0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFE9F0'), envMapIntensity: 0.5, ...o }));
    return mats.get(key);
  }
  function light(color, power = LOOK.glow) {
    const key = 'light' + color + power;
    if (!mats.has(key)) mats.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    return mats.get(key);
  }
  const shiny = color => clay(color, { roughness: 0.32, metalness: 0.25, envMapIntensity: 1 });

  function put(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (o.r) m.rotation.set(...o.r);
    if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
    if (o.part) m.userData.part = o.part;
    parent.add(m);
    return m;
  }
  // 촘촘함: 가까이 보는 캐릭터는 1, 멀리 작게 보이는 배경은 낮게 만들어 가볍게 한다
  let lod = 1;
  const seg = (n, least = 3) => Math.max(least, Math.round(n * lod));
  const rbox = (w, h, d, r = 0.15) => new RoundedBoxGeometry(w, h, d, seg(4, 1), Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const ball = (r = 1, n = 28) => new THREE.SphereGeometry(r, seg(n, 7), seg(n * 0.7, 5));
  const pill = (r, len) => new THREE.CapsuleGeometry(r, len, seg(8), seg(20, 8));
  const donut = (r, t, arc = PI * 2) => new THREE.TorusGeometry(r, t, seg(12, 5), seg(36, 10), arc);
  const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg(28, 10), r, seg(10, 6));
  function slab(shape, depth, bevel = 0.1, curve = 14) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(depth - bevel * 2, 0.01), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg(5, 2), curveSegments: seg(curve, 5) });
    g.translate(0, 0, bevel - depth / 2);
    return toCreasedNormals(g, 0.7);   // 둥근 모서리가 각져 보이지 않게
  }
  const polygon = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  function archShape(w, h, inset = 0) {
    const s = new THREE.Shape(), r = w / 2 - inset;
    s.moveTo(-r, inset); s.lineTo(r, inset); s.lineTo(r, h - w / 2); s.absarc(0, h - w / 2, r, 0, PI); s.lineTo(-r, inset);
    return s;
  }
  // 물결치는 원뿔 한 단 (트리와 눈)
  function skirt(r, h, waves, amp, phase = 0) {
    const p = [[0.001, h], [r * 0.12, h * 0.97], [r * 0.45, h * 0.55], [r * 0.82, h * 0.16], [r * 0.98, 0.02], [r, -0.12], [r * 0.93, -0.26], [r * 0.7, -0.2], [0.001, -0.05]];
    const curve = new THREE.CatmullRomCurve3(p.map(([x, y]) => V(x, y, 0)), false, 'catmullrom', 0.4);
    const g = new THREE.LatheGeometry(curve.getPoints(seg(36, 10)).reverse().map(v => new THREE.Vector2(Math.max(v.x, 0.001), v.y)), seg(72, 24));
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), z = a.getZ(i), d = Math.hypot(x, z) / r, w = cos(Math.atan2(z, x) * waves + phase) * d * d;
      a.setXYZ(i, x * (1 + w * amp * 0.35), a.getY(i) - w * amp, z * (1 + w * amp * 0.35));
    }
    g.computeVertexNormals();
    return g;
  }
  // 같은 재질끼리 합쳐서 가볍게 만든다
  /* 큰절: 모양을 두 벌 더 만들어 두고(무릎 꿇기, 머리 대기) 섞어서 움직인다. 어떤 옷을 입어도 함께 접힌다
     몸은 높이에 따라 허리에서 굽고, 팔(arm)과 다리(leg)는 따로 접힌다 */
  const HIP = 0.62, DROP = 0.3, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const FOLD = [{ bend: 0.1, nod: 0.12, hand: [0.2, 1.5, 1.0] }, { bend: 1.3, nod: 0.12, hand: [1.0, 0.2, 2.62] }, { up: true, hand: [1.36, 2.72, 0.2] }];       // 셋째는 만세 (시상대)
  // 허리 위의 점을 굽힌다. 머리는 조금 더 숙인다
  function trunk(x, y, z, f, out) {
    const k = smooth(HIP - 0.15, HIP + 0.75, y), a = f.bend * k, h = y - HIP, c = cos(a), n = sin(a);
    let ny = HIP - DROP + h * c - z * n, nz = h * n + z * c - 0.35 * smooth(0, 1, f.bend);
    if (y < HIP) { ny = Math.max(0.05, y * (HIP - DROP) / HIP); nz = z * (1 + 0.25 * (1 - y / HIP)) - 0.35 * smooth(0, 1, f.bend); x *= 1 + 0.2 * (1 - y / HIP); }
    out[0] = x; out[1] = Math.max(0.04, ny); out[2] = nz; return out;
  }
  function fold(x, y, z, f, part, out) {
    if (f.up && part !== 'arm') { out[0] = x; out[1] = y; out[2] = z; return out; }
    if (part === 'leg') {                                     // 정강이가 뒤로 눕는다
      const back = 0.35 * smooth(0, 1, f.bend); out[0] = x * 1.12; out[1] = Math.max(0.04, 0.34 - z * 0.75); out[2] = (y - 0.75) * 1.25 + 0.1 - back; return out;
    }
    if (part === 'arm') {
      const s = x < 0 ? -1 : 1, ax = 0.62, ay = 1.82, bx = 1.14, by = 1.02, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = ((x * s - ax) * dx + (y - ay) * dy) / L, k = Math.min(1.25, Math.max(-0.3, t));
      const px = x * s - (ax + dx * k), py = y - (ay + dy * k), pz = z - 0.06, side = (px * -dy + py * dx) / Math.sqrt(L);   // 팔 굵기 방향
      const sh = f.up ? [ax, ay, 0.06] : trunk(ax, ay, 0.06, f, [0, 0, 0]), H = f.hand, vx = H[0] - sh[0], vy = H[1] - sh[1], vz = H[2] - sh[2], len = Math.hypot(vx, vy, vz), u = [vx / len, vy / len, vz / len];
      let n1 = [u[2], 0, -u[0]]; const l1 = Math.hypot(...n1) || 1; n1 = n1.map(v => v / l1); const n2 = [u[1] * n1[2] - u[2] * n1[1], u[2] * n1[0] - u[0] * n1[2], u[0] * n1[1] - u[1] * n1[0]];
      const more = (t - k) * Math.sqrt(L), g = k * len + more;
      out[0] = s * (sh[0] + u[0] * g + n1[0] * side + n2[0] * pz); out[1] = Math.max(0.05, sh[1] + u[1] * g + n1[1] * side + n2[1] * pz); out[2] = sh[2] + u[2] * g + n1[2] * side + n2[2] * pz; return out;
    }
    return trunk(x, y, z, f, out);
  }
  function addFolds(g, part) {
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], e = 0.01; g.morphAttributes = { position: [], normal: [] };
    for (const f of FOLD) {
      const q = new Float32Array(n * 3), m = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); fold(x, y, z, f, part, a); q.set(a, i * 3);
        // 법선은 면에 붙은 두 방향을 같이 접어서 다시 구한다
        let tx = -nz, ty = 0, tz = nx; if (abs(ny) > 0.9) { tx = 0; ty = nz; tz = -ny; } const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const wx = ny * tz - nz * ty, wy = nz * tx - nx * tz, wz = nx * ty - ny * tx;
        fold(x + tx * e, y + ty * e, z + tz * e, f, part, b); fold(x + wx * e, y + wy * e, z + wz * e, f, part, c);
        const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let ox = p[1] * r[2] - p[2] * r[1], oy = p[2] * r[0] - p[0] * r[2], oz = p[0] * r[1] - p[1] * r[0]; const k = Math.hypot(ox, oy, oz); if (k > 1e-9) m.set([ox / k, oy / k, oz / k], i * 3); else m.set([0, 1, 0], i * 3);
      }
      g.morphAttributes.position.push(new THREE.BufferAttribute(q, 3)); g.morphAttributes.normal.push(new THREE.BufferAttribute(m, 3));
    }
  }
  const softs = new Map(), KEEP = new Set();               // 접히는 옷은 재질을 따로 둔다 (배경과 섞이면 느려진다). KEEP은 나중에 찾아야 하는 재질
  const soft = mat => { if (KEEP.has(mat)) return mat; if (!softs.has(mat)) softs.set(mat, mat.clone()); return softs.get(mat); };
  function bake(group, folds = false) {
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert(), byMat = new Map();
    group.traverse(m => {
      if (!m.isMesh) return;
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'uv' && m.material.map)) g.deleteAttribute(k);
      g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
      // 잘못된 법선 하나가 블룸을 타고 화면 전체를 까맣게 만들 수 있어 미리 고친다
      const nor = g.attributes.normal, pos = g.attributes.position;
      for (let i = 0; i < nor.count; i++) { const l = Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)); if (!(l > 0.01)) nor.setXYZ(i, 0, 1, 0); if (!Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))) pos.setXYZ(i, 0, 0, 0); }
      if (folds) addFolds(g, m.userData.part);
      const mat = folds ? soft(m.material) : m.material; if (!byMat.has(mat)) byMat.set(mat, []);
      byMat.get(mat).push(g);
    });
    const out = new THREE.Group();
    for (const [mat, list] of byMat) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = !mat.isMeshBasicMaterial; m.receiveShadow = true;
      out.add(m);
    }
    return out;
  }

  // 옷에 달린 머리 장식(왕관, 귀도리, 수염 등)은 탈이나 모자를 쓰면 숨긴다. 나중에 찾을 수 있게 재질을 따로 둔다
  // face가 true면 얼굴 둘레를 덮는 탈과 리스에만 숨는다 (산타 수염은 모자와 같이 써도 된다)
  const TOPS = new Map(), topMats = new Map(); let hatOf = () => 0;       // hatOf: 0 안 가림 · 1 머리에 얹는 것 · 2 탈과 리스
  function topPart(g, make, face = false) {
    const h = new THREE.Group(); make(h);
    h.traverse(m => { if (!m.isMesh) return; const key = m.material.uuid + face; if (!topMats.has(key)) { const c = m.material.clone(); topMats.set(key, c); TOPS.set(c, face ? 2 : 1); KEEP.add(c); } m.material = topMats.get(key); }); g.add(h);
  }
  // bare: 머리를 감싸던 부분이 숨어서 원래 머리카락이 다시 보여야 하는 옷
  function hideTops(worn) {
    const hat = Math.max(0, ...worn.map(g => hatOf(g.userData.kind)));
    for (const g of worn) { g.userData.bare = false; g.traverse(m => { const t = TOPS.get(m.userData.solid ?? m.material); if (!t) return; m.visible = hat < t; if (!m.visible) g.userData.bare = true; }); }
  }

  const BULBS = [COLOR.gold, '#FF5C93', '#FFF1D6', COLOR.mint];
  function garland(g, a, b, n, k = 0, r = 0.13) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      put(g, ball(r, 10), light(BULBS[(i + k) % 4]), a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sin(t * PI) * 0.12, a[2] + (b[2] - a[2]) * t);
    }
  }

  function house(color, { w = 4.3, d = 4, h = 4.5, roof = 2.6, twin = false } = {}) {
    const g = new THREE.Group(), wall = clay(color), snow = clay(COLOR.snow), white = clay(COLOR.white), hw = w / 2, slope = roof / hw;
    put(g, slab(polygon([[-hw, 0], [hw, 0], [hw, h], [0, h + roof], [-hw, h]]), d, 0.16), wall);
    // 두툼한 눈 지붕
    const o = 0.5, t = 0.85, e = h - o * slope;
    const s = new THREE.Shape();
    s.moveTo(-hw - o, e + 0.1); s.lineTo(0, h + roof + 0.05); s.lineTo(hw + o, e + 0.1);
    s.quadraticCurveTo(hw + o + 0.35, e + 0.35, hw + o - 0.05, e + t);
    s.quadraticCurveTo(hw * 0.4, h + roof * 0.62 + t + 0.25, 0, h + roof + t);
    s.quadraticCurveTo(-hw * 0.4, h + roof * 0.62 + t + 0.25, -hw - o + 0.05, e + t);
    s.quadraticCurveTo(-hw - o - 0.35, e + 0.35, -hw - o, e + 0.1);
    put(g, slab(s, d + 0.9, 0.24), snow, 0, 0, 0.1);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) put(g, ball(0.4, 16), snow, side * (hw + o - 0.02), e + 0.32 - (i % 2) * 0.16, -d / 2 + 0.3 + i * (d / 3.3), { s: [0.75, 1 + (i % 2) * 0.35, 1.35] });
    // 굴뚝
    put(g, rbox(0.95, 2.2, 0.95, 0.12), wall, hw * 0.45, h + roof * 0.75 + 0.7, -d * 0.18);
    put(g, rbox(1.25, 0.5, 1.25, 0.24), snow, hw * 0.45, h + roof * 0.75 + 1.9, -d * 0.18);
    // 문과 창문
    const f = d / 2;
    const door = x => {
      put(g, slab(archShape(1.75, 2.75), 0.3, 0.1), white, x, 0, f + 0.05);
      put(g, slab(archShape(1.3, 2.5), 0.3, 0.09), clay(COLOR.door), x, 0, f + 0.14);
      put(g, ball(0.11, 12), shiny(COLOR.gold), x + 0.4, 1.15, f + 0.34);
      put(g, donut(0.3, 0.09), clay('#2F7263'), x, 1.85, f + 0.3);
      put(g, ball(0.09, 10), clay(COLOR.box), x, 1.56, f + 0.38);
      put(g, rbox(2, 0.22, 0.8, 0.1), snow, x, 0.08, f + 0.4);
    };
    const win = (x, y, ww, hh) => {
      put(g, slab(archShape(ww + 0.42, hh + 0.42), 0.26, 0.09), white, x, y - 0.21, f + 0.05);
      put(g, slab(archShape(ww, hh), 0.2, 0.05), light(COLOR.window, LOOK.windowGlow), x, y, f + 0.12);
      put(g, rbox(0.1, hh, 0.12, 0.04), white, x, y + hh / 2, f + 0.21);
      put(g, rbox(ww, 0.1, 0.12, 0.04), white, x, y + hh * 0.45, f + 0.21);
      put(g, rbox(ww + 0.75, 0.32, 0.5, 0.15), snow, x, y - 0.22, f + 0.2);
    };
    if (twin) { door(0); win(-hw * 0.64, 1.35, 0.62, 1.3); win(hw * 0.64, 1.35, 0.62, 1.3); }
    else { door(-hw * 0.42); win(hw * 0.44, 1.35, 1, 1.5); }
    const ry = h + 0.45;
    put(g, new THREE.CylinderGeometry(0.72, 0.72, 0.24, 32), white, 0, ry, f + 0.03, { r: [PI / 2, 0, 0] });
    put(g, new THREE.CylinderGeometry(0.5, 0.5, 0.2, 32), light(COLOR.window, LOOK.windowGlow), 0, ry, f + 0.1, { r: [PI / 2, 0, 0] });
    put(g, rbox(0.09, 1, 0.1, 0.03), white, 0, ry, f + 0.2); put(g, rbox(1, 0.09, 0.1, 0.03), white, 0, ry, f + 0.2);
    // 지붕선 전구
    const z = f + 0.62;
    garland(g, [-hw - o + 0.1, e, z], [0, h + roof - 0.12, z], 7);
    garland(g, [0, h + roof - 0.12, z], [hw + o - 0.1, e, z], 7, 3);
    return g;
  }

  function tree() {
    const g = new THREE.Group(), leaf = clay(COLOR.tree), snow = clay(COLOR.snow);
    put(g, new THREE.CylinderGeometry(0.55, 0.75, 1.8, 20), clay(COLOR.trunk), 0, 0.8, 0);
    [[3.7, 4.2, 1.7], [3.0, 3.8, 4.4], [2.3, 3.3, 6.9], [1.6, 2.9, 9.1]].forEach(([r, h, y], i) => {
      put(g, skirt(r, h, 9 - i, 0.3, i), leaf, 0, y, 0);
      put(g, skirt(r * 0.74, h * 0.8, 8 - i, 0.45, i * 2 + 1), snow, 0, y + h * 0.27, 0);
      const n = 15 - i * 3;
      for (let k = 0; k < n; k++) {
        const a = k / n * PI * 2 + i * 0.4;
        put(g, ball(0.21, 14), light(BULBS[(k + i) % 3]), cos(a) * r * 1.0, y - 0.05 - cos(a * (9 - i) + i) * 0.26, sin(a) * r * 1.0);
      }
    });
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.52 : 1.1; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); }
    s.closePath();
    put(g, slab(s, 0.5, 0.14), light(COLOR.gold, 1.9), 0, 12.9, 0, { r: [0, PI / 4, 0] });
    return g;
  }

  function present(w, h, color, ribbon) {
    const g = new THREE.Group(), rb = clay(ribbon, { roughness: 0.45 });
    put(g, rbox(w, h, w, 0.14), clay(color), 0, h / 2, 0);
    put(g, rbox(w + 0.12, h * 0.28, w + 0.12, 0.12), clay(color), 0, h * 0.9, 0);
    put(g, rbox(w * 0.2, h * 1.06, w + 0.18, 0.06), rb, 0, h / 2 + 0.02, 0); put(g, rbox(w + 0.18, h * 1.06, w * 0.2, 0.06), rb, 0, h / 2 + 0.02, 0);
    for (const s of [-1, 1]) put(g, donut(0.26, 0.1), rb, s * 0.27, h + 0.24, 0, { r: [0, 0, s * 0.5], s: [1.15, 0.8, 1.3] });
    put(g, ball(0.15, 14), rb, 0, h + 0.17, 0);
    return g;
  }

  // 선물 더미: 아래에 넓게, 위에 작게 쌓는다
  function giftPile(kind = 0) {
    const g = new THREE.Group(), P = [[COLOR.house2, COLOR.gold], [COLOR.door, COLOR.white], [COLOR.dress, COLOR.box], [COLOR.gold, COLOR.box], [COLOR.white, COLOR.box], [COLOR.box, COLOR.white]];
    [[0, 0, 0, 1.5, 1.2, 0.2], [1.35, 0, 0.35, 1.15, 0.95, -0.3], [-1.3, 0, 0.3, 1.2, 1.05, 0.4], [0.35, 0, 1.25, 1.05, 0.8, 0.1], [-0.75, 0, 1.35, 0.8, 0.7, -0.5], [0.45, 1.25, 0.1, 1, 0.8, -0.35], [-0.6, 1.2, 0.15, 0.9, 0.75, 0.3], [-0.05, 2.1, 0.1, 0.7, 0.6, 0.6]].forEach(([x, y, z, w, h, turn], i) => {
      const p = present(w, h, ...P[(i + kind * 2) % 6]); p.position.set(x, y, z); p.rotation.y = turn; g.add(p);
    });
    return g;
  }

  function pine() {
    const g = new THREE.Group(), green = clay(COLOR.pine), snow = clay(COLOR.snow);
    put(g, new THREE.CylinderGeometry(0.3, 0.4, 1, 16), clay(COLOR.trunk), 0, 0.45, 0);
    [[1.7, 2.2, 1.1], [1.3, 1.9, 2.4], [0.9, 1.7, 3.6]].forEach(([r, h, y], i) => { put(g, skirt(r, h, 7 - i, 0.16, i), green, 0, y, 0); put(g, skirt(r * 0.72, h * 0.78, 6 - i, 0.24, i * 2 + 1), snow, 0, y + h * 0.29, 0); });
    return g;
  }

  function candyCane(base = true) {
    const g = new THREE.Group(), pts = [[0, 0, 0], [0, 1, 0], [0, 2, 0], [0.08, 2.5, 0], [0.45, 2.85, 0], [0.85, 2.6, 0], [0.92, 2.2, 0]].map(p => V(...p)), curve = new THREE.CatmullRomCurve3(pts);
    put(g, new THREE.TubeGeometry(curve, 40, 0.2, 14), clay(COLOR.white, { roughness: 0.4 })); put(g, ball(0.2, 14), clay(COLOR.box), 0.92, 2.2, 0);
    for (let i = 0; i < 9; i++) { const m = put(g, donut(0.165, 0.065), clay(COLOR.box, { roughness: 0.4 })); m.position.copy(curve.getPoint((i + 0.5) / 9)); m.quaternion.setFromUnitVectors(V(0, 0, 1), curve.getTangent((i + 0.5) / 9).add(V(0, 0, 0.35)).normalize()); }
    if (base !== false) put(g, ball(0.5, 18), clay(COLOR.snow), 0, 0.05, 0, { s: [1.2, 0.5, 1.2] });
    return g;
  }

  function sleigh() {
    const g = new THREE.Group(), red = clay(COLOR.box, { roughness: 0.45 }), gold = shiny(COLOR.gold), snow = clay(COLOR.snow);
    const s = new THREE.Shape();   // 옆모습
    s.moveTo(-2.1, 0.9); s.lineTo(1.3, 0.9); s.bezierCurveTo(2.1, 0.9, 2.5, 1.4, 2.35, 2.2); s.bezierCurveTo(2, 2.35, 1.75, 2, 1.55, 1.85); s.lineTo(-0.5, 1.75); s.bezierCurveTo(-1, 1.9, -1.2, 2.6, -1.5, 3.1); s.bezierCurveTo(-2, 3.4, -2.5, 3, -2.45, 2.4); s.bezierCurveTo(-2.4, 1.8, -2.5, 1.2, -2.1, 0.9);
    for (const z of [-0.95, 0.95]) put(g, slab(s, 0.28, 0.11, 20), red, 0, 0, z);
    put(g, rbox(3.7, 0.3, 1.9, 0.12), red, -0.4, 1.05, 0); put(g, rbox(0.3, 1.9, 1.9, 0.14), red, -2.15, 2, 0, { r: [0, 0, 0.12] }); put(g, rbox(0.3, 1.1, 1.9, 0.14), red, 1.95, 1.5, 0, { r: [0, 0, -0.4] });
    for (const z of [-0.95, 0.95]) {
      put(g, tube([[-2.7, 0.2, z], [-1, 0.16, z], [1.4, 0.16, z], [2.5, 0.35, z], [3, 1, z], [2.75, 1.5, z], [2.45, 1.25, z]], 0.12), gold);
      put(g, tube([[-2.4, 3, z], [-1.5, 3.12, z], [-0.9, 2, z], [0.4, 1.82, z], [1.6, 1.92, z], [2.35, 2.2, z]], 0.09), gold);
      for (const x of [-1.5, 0.9]) put(g, new THREE.CylinderGeometry(0.08, 0.08, 0.8, 10), gold, x, 0.55, z);
    }
    put(g, ball(0.95, 26), clay('#8C5A48', { roughness: 0.9 }), -1.1, 2.1, 0, { s: [1, 1.25, 0.85] }); put(g, donut(0.4, 0.13), gold, -1.1, 3.1, 0, { r: [PI / 2, 0, 0] });
    [[0.1, 1.2, 0.35, 0.95, 0.85, COLOR.door, COLOR.white], [0.95, 1.2, -0.3, 0.9, 0.7, COLOR.dress, COLOR.box], [0.3, 2, 0, 0.75, 0.65, COLOR.gold, COLOR.box]].forEach(([x, y, z, w, h, c, r]) => { const q = present(w, h, c, r); q.position.set(x, y, z); q.rotation.y = x; g.add(q); });
    put(g, ball(0.5, 16), snow, 1.9, 2.05, 0, { s: [0.5, 0.35, 1.7] });
    return g;
  }

  function lamp() {
    const g = new THREE.Group(), navy = clay(COLOR.navy, { roughness: 0.45 });
    put(g, new THREE.CylinderGeometry(0.28, 0.42, 0.4, 20), navy, 0, 0.2, 0);
    put(g, new THREE.CylinderGeometry(0.1, 0.13, 3.4, 14), navy, 0, 1.9, 0);
    put(g, new THREE.CylinderGeometry(0.4, 0.24, 0.8, 8), light(COLOR.gold, 2), 0, 3.95, 0);
    put(g, new THREE.CylinderGeometry(0.1, 0.52, 0.32, 20), navy, 0, 4.5, 0);
    put(g, ball(0.45, 18), clay(COLOR.snow), 0, 4.62, 0, { s: [1.05, 0.5, 1.05] });
    return g;
  }

  function snowman() {
    const g = new THREE.Group(), snow = clay(COLOR.snow), navy = clay(COLOR.navy);
    put(g, ball(1.25, 36), snow, 0, 1.08, 0, { s: [1, 0.94, 1] }); put(g, ball(0.9, 32), snow, 0, 2.72, 0);
    put(g, donut(0.68, 0.19), clay(COLOR.box), 0, 2.05, 0, { r: [PI / 2, 0, 0] });
    put(g, pill(0.17, 0.6), clay(COLOR.box), 0.42, 1.62, 0.95, { r: [0.35, 0, 0.12] });
    put(g, new THREE.ConeGeometry(0.15, 0.75, 16), clay(COLOR.goldDeep), 0, 2.7, 1.15, { r: [PI / 2, 0, 0] });
    for (const s of [-1, 1]) { put(g, ball(0.11, 12), navy, s * 0.32, 2.92, 0.81); put(g, tube([[s * 1.05, 1.5, 0], [s * 1.6, 1.9, 0.1], [s * 1.95, 2.35, 0.1]], 0.08), clay(COLOR.trunk)); }
    for (const y of [1.55, 1.1]) put(g, ball(0.12, 12), navy, 0, y, 1.2);
    put(g, new THREE.CylinderGeometry(1, 1.02, 0.17, 32), navy, 0, 3.4, 0, { r: [0, 0, -0.08] });
    put(g, new THREE.CylinderGeometry(0.66, 0.6, 1.1, 32), navy, 0.04, 3.95, 0, { r: [0, 0, -0.08] });
    put(g, new THREE.CylinderGeometry(0.64, 0.64, 0.26, 32), clay(COLOR.box), 0.01, 3.62, 0, { r: [0, 0, -0.08] });
    return g;
  }

  /* 아바타: 머리 중심 높이 3.15, 머리 반지름 1.2 */
  const HEAD = 3.15;
  function flower(g, x, y, z, c, r = [0, 0, 0]) {
    const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.set(...r); g.add(f);
    for (let i = 0; i < 5; i++) put(f, ball(0.085, 10), clay(c), cos(i * 1.257) * 0.1, sin(i * 1.257) * 0.1, 0, { s: [1, 1, 0.6] });
    put(f, ball(0.065, 10), clay(COLOR.gold), 0, 0, 0.05);
  }
  function hairdo(hair, g = new THREE.Group()) {
    const hm = clay(hair, { roughness: 0.55 });
    put(g, ball(1.27, 40), hm, 0, HEAD + 0.14, -0.24, { s: [1.03, 0.98, 0.97] });
    // 앞머리
    put(g, ball(0.62, 24), hm, -0.42, HEAD + 0.83, 0.52, { s: [1.15, 0.55, 0.72], r: [0.75, 0, 0.32] });
    put(g, ball(0.56, 24), hm, 0.48, HEAD + 0.82, 0.52, { s: [1.05, 0.55, 0.72], r: [0.75, 0, -0.4] });
    return g;
  }
  function person({ shirt, hair, face = 'flat', sleeve = shirt, pants = COLOR.navyLight }) {
    const g = new THREE.Group(), skin = clay(COLOR.skin, { roughness: 0.6 }), ink = clay(COLOR.navy, { roughness: 0.3 });
    for (const s of [-1, 1]) {
      put(g, pill(0.27, 0.35), clay(pants), s * 0.33, 0.55, 0, { part: 'leg' });
      put(g, ball(0.36, 20), clay(COLOR.navy, { roughness: 0.4 }), s * 0.34, 0.22, 0.12, { s: [0.95, 0.66, 1.3], part: 'leg' });
      put(g, pill(0.23, 0.55), clay(sleeve), s * 0.86, 1.42, 0.05, { r: [0, 0, s * 0.62], part: 'arm' });
      put(g, ball(0.23, 18), skin, s * 1.13, 1.05, 0.08, { part: 'arm' });
    }
    put(g, new THREE.LatheGeometry([[0.001, 0.72], [0.66, 0.72], [0.8, 0.84], [0.76, 1.3], [0.6, 1.8], [0.42, 2.05], [0.001, 2.1]].map(p => new THREE.Vector2(...p)), 36), clay(shirt));
    put(g, ball(1.2, 44), skin, 0, HEAD, 0, { s: [1.04, 0.95, 0.96] });
    for (const s of [-1, 1]) {
      put(g, ball(0.17, 16), skin, s * 1.22, HEAD - 0.12, 0);
      put(g, ball(0.2, 18), clay(COLOR.cheek), s * 0.68, HEAD - 0.36, 0.86, { s: [1, 0.66, 0.3], r: [0, s * 0.65, 0] });
      if (face === 'sad') { put(g, pill(0.05, 0.24), ink, s * 0.4, HEAD - 0.08, 1.1, { r: [0, s * 0.32, PI / 2 - s * 0.32] }); }
      if (face === 'flat') put(g, pill(0.05, 0.24), ink, s * 0.4, HEAD - 0.06, 1.1, { r: [0, s * 0.32, PI / 2] });
      if (face === 'dot') { put(g, ball(0.125, 16), ink, s * 0.4, HEAD - 0.06, 1.07, { s: [0.85, 1.15, 0.5] }); put(g, ball(0.04, 8), light('#FFFFFF', 1), s * 0.4 + 0.04, HEAD, 1.14); }
      if (face === 'smile') put(g, donut(0.14, 0.045, PI), ink, s * 0.42, HEAD - 0.12, 1.09, { r: [0, s * 0.32, 0] });
    }
    if (face === 'flat') put(g, pill(0.04, 0.15), ink, 0, HEAD - 0.42, 1.09, { r: [0, 0, PI / 2] });
    if (face === 'sad') put(g, donut(0.13, 0.04, PI), ink, 0, HEAD - 0.5, 1.07);
    if (face === 'dot') put(g, donut(0.12, 0.038, PI), ink, 0, HEAD - 0.36, 1.1, { r: [0, 0, PI] });
    if (face === 'smile') { const m = new THREE.Shape(); m.absarc(0, 0, 0.2, PI, PI * 2); put(g, slab(m, 0.12, 0.03), clay(COLOR.box), 0, HEAD - 0.36, 1.08); }
    if (hair) hairdo(hair, g);
    return g;
  }
  // gear…는 옷만, wear…는 S01에 서 있는 옷 입은 사람
  function gearCat(g = new THREE.Group()) {
    const c = clay(COLOR.cat), line = clay(COLOR.catLine), ink = clay(COLOR.navy), top = HEAD + 1.3;
    put(g, ball(0.62, 28), c, -0.15, top + 0.32, -0.05, { s: [1.45, 0.78, 0.95] });
    put(g, ball(0.5, 28), c, 0.72, top + 0.66, 0.28, { s: [1.08, 0.94, 0.95] });
    for (const s of [-1, 1]) {
      put(g, new THREE.ConeGeometry(0.2, 0.38, 14), c, 0.72 + s * 0.3, top + 1.13, 0.24, { r: [0, 0, -s * 0.22] });
      put(g, new THREE.ConeGeometry(0.11, 0.24, 12), clay(COLOR.cheek), 0.72 + s * 0.3, top + 1.11, 0.33, { r: [0, 0, -s * 0.22] });
      put(g, donut(0.085, 0.028, PI), ink, 0.72 + s * 0.2, top + 0.68, 0.745, { r: [0, 0, PI] });
      for (const k of [-1, 1]) put(g, pill(0.016, 0.26), ink, 0.72 + s * 0.46, top + 0.56 + k * 0.05, 0.63, { r: [0, 0, PI / 2 + k * s * 0.16] });
      put(g, ball(0.17, 14), c, 0.42 + s * 0.24, top + 0.02, 0.4, { s: [1, 0.75, 1.3] });
    }
    put(g, ball(0.2, 16), clay(COLOR.white), 0.72, top + 0.54, 0.68, { s: [1.1, 0.7, 0.5] }); put(g, ball(0.05, 10), clay(COLOR.box), 0.72, top + 0.6, 0.79);
    for (const x of [-0.6, -0.28, 0.04]) put(g, donut(0.5, 0.055, PI * 0.8), line, x, top + 0.31, -0.05, { r: [0, PI / 2, 0], s: [1.14, 0.98 - abs(x + 0.15) * 0.18, 1] }).rotateZ(PI * 0.1);
    put(g, tube([[-0.85, top + 0.3, -0.1], [-1.35, top + 0.4, 0], [-1.42, top + 0.95, 0.05], [-1.15, top + 1.32, 0.05], [-1.35, top + 1.6, 0.05]], 0.13), c); put(g, ball(0.13, 12), line, -1.35, top + 1.62, 0.05);
    return g;
  }
  const wearCat = () => gearCat(person({ shirt: COLOR.door, hair: COLOR.hairDark, face: 'flat' }));
  function gearBin(g = new THREE.Group()) {
    const m = clay(COLOR.metal, { roughness: 0.38, metalness: 0.45, envMapIntensity: 1.1 }), dark = clay(COLOR.metalDark, { roughness: 0.4, metalness: 0.45, envMapIntensity: 1 });
    const h = new THREE.Group(); h.position.set(0, HEAD + 0.52, -0.05); h.rotation.set(-0.06, 0, -0.1); g.add(h);
    put(h, new THREE.CylinderGeometry(1.02, 1.32, 1.85, 44), m, 0, 0.95, 0);
    put(h, donut(1.34, 0.11), m, 0, 0.05, 0, { r: [PI / 2, 0, 0] }); put(h, donut(1.01, 0.09), dark, 0, 1.86, 0, { r: [PI / 2, 0, 0] });
    put(h, new THREE.CylinderGeometry(0.86, 0.96, 0.12, 40), dark, 0, 1.9, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; put(h, pill(0.04, 1.35), dark, cos(a) * 1.18, 0.95, sin(a) * 1.18, { r: [-sin(a) * 0.16, 0, cos(a) * 0.16] }); }
    for (const s of [-1, 1]) put(h, donut(0.27, 0.065), dark, s * 1.3, 1.15, 0, { r: [PI / 2 - 0.4, 0, 0] });
    const y = clay(COLOR.gold, { roughness: 0.5 });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.7; put(h, tube([[0.1, 2.35, 0.3], [0.1 + cos(a) * 0.4, 2.32, 0.3 + sin(a) * 0.4], [0.1 + cos(a) * 0.72, 2.03, 0.3 + sin(a) * 0.72], [0.1 + cos(a) * 0.82, 1.75, 0.3 + sin(a) * 0.82]], 0.13), y); put(h, ball(0.13, 12), y, 0.1 + cos(a) * 0.82, 1.75, 0.3 + sin(a) * 0.82); }
    put(h, ball(0.2, 14), y, 0.1, 2.33, 0.3); put(h, pill(0.08, 0.16), clay(COLOR.hairBrown), 0.1, 2.55, 0.3);
    return g;
  }
  const wearBin = () => gearBin(person({ shirt: COLOR.gold, hair: COLOR.hairBrown, face: 'dot' }));
  function gearDress(g = new THREE.Group(), pigtails = false) {
    const d = clay(COLOR.dress), gold = shiny(COLOR.gold);
    put(g, skirt(1.42, 1.35, 11, 0.09), d, 0, 0.5, 0); put(g, skirt(1.2, 1.1, 10, 0.1, 1), clay('#CBE6FB'), 0, 0.86, 0);
    put(g, donut(0.62, 0.1), clay(COLOR.white), 0, 1.5, 0, { r: [PI / 2, 0, 0], s: [1, 1, 1.4] });
    for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; put(g, ball(0.06, 10), gold, cos(a) * 1.4, 0.55, sin(a) * 1.4); }
    for (const s of [-1, 1]) { put(g, ball(0.38, 22), d, s * 0.66, 1.83, 0.02, { s: [1, 0.86, 1] }); put(g, ball(0.17, 16), gold, s * 0.18, 1.53, 0.7, { s: [1.15, 0.8, 0.6], r: [0, 0, s * 0.35] }); if (pigtails) { put(g, tube([[s * 0.95, HEAD + 0.1, -0.35], [s * 1.35, HEAD - 0.6, -0.3], [s * 1.12, HEAD - 1.2, -0.25]], 0.27), clay(COLOR.hairBrown, { roughness: 0.55 })); put(g, ball(0.27, 16), clay(COLOR.hairBrown, { roughness: 0.55 }), s * 1.12, HEAD - 1.2, -0.25); } }
    put(g, ball(0.1, 12), gold, 0, 1.53, 0.76);
    const c = new THREE.Group(); c.position.set(0, HEAD + 1.12, 0.05); c.rotation.x = -0.05;
    put(c, donut(0.72, 0.11), gold, 0, 0, 0, { r: [PI / 2, 0, 0], s: [1, 1, 1.5] });
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + PI / 2; put(c, new THREE.ConeGeometry(0.29, 0.75, 14), gold, cos(a) * 0.72, 0.4, sin(a) * 0.72, { r: [sin(a) * 0.16, 0, -cos(a) * 0.16] }); put(c, ball(0.11, 12), clay('#FF5C93', { roughness: 0.25 }), cos(a) * 0.8, 0.82, sin(a) * 0.8); }
    topPart(g, h => h.add(c)); return g;
  }
  const wearPrincess = () => gearDress(person({ shirt: COLOR.dress, hair: COLOR.hairBrown, face: 'flat', sleeve: COLOR.skin }), true);
  function gearVest(g = new THREE.Group(), perm = false) {
    const v = clay(COLOR.vest), fur = clay('#F3E8F4', { roughness: 0.95 }), hm = clay(COLOR.hairGray, { roughness: 0.8 });
    // 누빔 조끼: 앞이 열린 통
    const open = 0.32;
    [[0.92, 0.72, 0.3], [0.9, 1.08, 0.3], [0.82, 1.43, 0.3], [0.7, 1.75, 0.27]].forEach(([r, y, t]) => put(g, new THREE.TorusGeometry(r - 0.13, t * 0.72, 14, 44, PI * 2 - open * 2), v, 0, y + 0.08, 0, { r: [PI / 2, 0, 0] }).rotateZ(PI / 2 + open));
    for (const s of [-1, 1]) {
      put(g, tube([[s * 0.36, 2.02, 0.5], [s * 0.3, 1.5, 0.82], [s * 0.3, 1.0, 0.95], [s * 0.32, 0.62, 0.95]], 0.12), fur);
      flower(g, s * 0.62, 1.55, 0.74, s > 0 ? COLOR.white : '#FF5C93', [-0.2, s * 0.75, 0]); flower(g, s * 0.7, 0.98, 0.84, s > 0 ? '#FF5C93' : COLOR.white, [0, s * 0.75, 0]);
      put(g, donut(0.29, 0.045), clay(COLOR.navy, { roughness: 0.3 }), s * 0.42, HEAD - 0.06, 1.13, { r: [0, s * 0.3, 0] });
    }
    put(g, donut(0.86, 0.13), fur, 0, 0.6, 0, { r: [PI / 2, 0, 0] });
    put(g, pill(0.035, 0.14), clay(COLOR.navy), 0, HEAD - 0.02, 1.2, { r: [0, 0, PI / 2] });
    // 뽀글 파마
    const N = 74;
    if (perm) for (let i = 0; i < N; i++) {
      const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = cos(a) * r, z = sin(a) * r;
      if (z > 0.12 && y < 0.52 || y < -0.62) continue;
      put(g, ball(0.33 + (i % 3) * 0.03, 14), hm, x * 1.16, HEAD + 0.08 + y * 1.1, z * 1.1 - 0.05);
    }
    return g;
  }

  const wearGranny = () => gearVest(person({ shirt: COLOR.white, hair: null, face: 'smile' }), true);
  function gearDressOnly() {
    const g = gearDress();   // 상의를 덮는 윗부분
    put(g, new THREE.LatheGeometry([[0.001, 0.9], [0.8, 0.9], [0.81, 1.3], [0.65, 1.82], [0.46, 2.06], [0.001, 2.1]].map(p => new THREE.Vector2(...p)), 36), clay(COLOR.dress));
    return g;
  }
  function gearBox() {
    const g = new THREE.Group(), pink = clay(COLOR.house2), rb = clay(COLOR.gold, { roughness: 0.42 });
    put(g, rbox(2.15, 1.5, 1.85, 0.2), pink, 0, 1.32, 0); put(g, rbox(2.35, 0.36, 2.05, 0.16), pink, 0, 1.98, 0);
    put(g, rbox(0.42, 1.56, 1.95, 0.08), rb, 0, 1.33, 0); put(g, rbox(0.46, 0.4, 2.14, 0.1), rb, 0, 1.99, 0); put(g, rbox(2.24, 0.36, 1.94, 0.08), rb, 0, 1.25, 0);
    for (const s of [-1, 1]) put(g, donut(0.3, 0.13), rb, s * 0.36, 1.5, 1.14, { r: [0, 0, s * 0.45], s: [1.2, 0.85, 1] });
    put(g, ball(0.2, 16), rb, 0, 1.46, 1.18);
    return g;
  }

  /* ---------- 선물 옷과 소품 ----------
     몸 0.7~2.1, 머리 중심 HEAD(3.15) 반지름 1.2, 손 (±1.13, 1.05) 기준으로 만든다 */
  const SUIT = { santa: '#C92F45', fur: '#FBF7F4', elf: '#3FA66B', elfDark: '#7A4B45', petal: '#F4AFC0', petalDeep: '#EE93AB', leaf: '#8CBF7F', leafDeep: '#6BA37A', wingA: '#C7B2E8', wingB: '#A4DCE2', cream: '#FFE9AE', ginger: '#B8743C', icing: '#FFF6EA', wool: '#FFF3E2', carrot: '#F28A3C', hat: '#5B4A5E' };
  const lathe = (pts, n = 36) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg(n, 14));
  const coat = (g, mat, r = 0.98, hem = 0.5) => put(g, lathe([[0.001, hem], [r - 0.06, hem], [r, hem + 0.08], [r * 0.97, hem + 0.3], [0.87, 1.25], [0.7, 1.8], [0.48, 2.1], [0.001, 2.14]]), mat);
const sleeves = (g, mat, mitt) => { for (const s of [-1, 1]) { put(g, pill(0.29, 0.5), mat, s * 0.87, 1.42, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); if (mitt) put(g, ball(0.29, 18), mitt, s * 1.14, 1.04, 0.08, { part: 'arm' }); } };
  const legs = (g, mat, shoe) => { for (const s of [-1, 1]) { put(g, pill(0.32, 0.32), mat, s * 0.34, 0.58, 0, { part: 'leg' }); if (shoe) put(g, ball(0.42, 20), shoe, s * 0.35, 0.25, 0.13, { s: [0.95, 0.66, 1.3], part: 'leg' }); } };
  // 얼굴만 내놓는 모자. 앞이 뚫린 공 + 둥근 테두리
  function hood(g, mat, rim = mat, R = 1.42, open = 2.15) {   // 구멍 둘레는 얼굴에 붙고, 통통한 테두리에 얼굴이 살짝 파묻힌다
    const h = new THREE.SphereGeometry(R, seg(72, 40), seg(48, 28), 0, PI * 2, 0, open); h.rotateX(-PI / 2); const p = h.attributes.position;
    for (let i = 0; i < p.count; i++) snug(p, i, Math.acos(Math.max(-1, Math.min(1, -p.getZ(i) / R))) / open, [1, 1, 1], [0, 0.06, -0.12]);
    h.computeVertexNormals(); put(g, h, mat, 0, HEAD + 0.06, -0.12); faceRim(g, rim, 0.22);
  }
  const belt = (g, mat, y, r) => { put(g, new THREE.CylinderGeometry(r, r + 0.03, 0.26, seg(36, 16)), mat, 0, y, 0); const gold = shiny(COLOR.gold); for (const [x, yy, w, h] of [[0, 0.2, 0.62, 0.11], [0, -0.2, 0.62, 0.11], [0.26, 0, 0.11, 0.5], [-0.26, 0, 0.11, 0.5]]) put(g, rbox(w, h, 0.12, 0.05), gold, x, y + yy, r + 0.03); };
  // 끝이 옆으로 처지는 고깔
  function droopHat(g, mat, band, pom, tall = 1.75, side = 1) {
    const y = HEAD + 0.62, pts = [[0, 0, -0.1], [0, tall * 0.45, -0.12], [side * 0.22, tall * 0.85, -0.16], [side * 0.85, tall * 1.02, -0.2], [side * 1.3, tall * 0.72, -0.2]].map(p => V(...p)), c = new THREE.CatmullRomCurve3(pts), n = seg(24, 12);
    const geo = new THREE.TubeGeometry(c, n, 1, seg(28, 14)), a = geo.attributes.position, ring = seg(28, 14) + 1;   // 굵기가 줄어드는 관
    for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), k = 1.24 * Math.pow(1 - i / n, 0.75) + 0.1; for (let j = 0; j < ring; j++) { const m = i * ring + j; a.setXYZ(m, p.x + (a.getX(m) - p.x) * k, p.y + (a.getY(m) - p.y) * k, p.z + (a.getZ(m) - p.z) * k); } }
    geo.computeVertexNormals(); put(g, geo, mat, 0, y, 0);
    put(g, donut(1.24, 0.2), band, 0, y + 0.02, -0.1, { r: [PI / 2, 0, 0], s: [1, 1, 1.25] }); put(g, ball(0.27, 18), pom, side * 1.32, y + tall * 0.66, -0.2);
  }
  const G = () => new THREE.Group();

  function gearCarrot() {
    const g = G(), c = clay(SUIT.carrot, { roughness: 0.5 }), n = new THREE.Group(); n.position.set(0, HEAD - 0.2, 1.05); n.rotation.set(PI / 2 + 0.12, 0, -0.32); g.add(n);
    put(n, new THREE.ConeGeometry(0.23, 1.25, seg(20, 10)), c, 0, 0.55, 0); put(n, ball(0.23, 18), c, 0, -0.05, 0, { s: [1, 0.5, 1] });
    for (const [y, r] of [[0.15, 0.195], [0.42, 0.145], [0.7, 0.09]]) put(n, donut(r, 0.022, PI * 1.2), clay('#D8702A'), 0, y, 0, { r: [PI / 2, 0, y * 5] });
    return g;
  }
  function gearFedora() {
    const g = G(), h = new THREE.Group(), m = clay(SUIT.hat), y = HEAD + 0.72; h.position.set(0, y, -0.12); h.rotation.set(-0.08, 0, -0.1); g.add(h);
    put(h, lathe([[0.9, 0], [1.6, -0.02], [1.86, 0.1], [1.9, 0.2], [1.8, 0.2], [1.55, 0.12], [1.2, 0.14]], 44), m);
    put(h, lathe([[1.24, 0.02], [1.22, 0.5], [1.12, 1.05], [0.95, 1.32], [0.7, 1.36], [0.35, 1.14], [0.001, 1.08]], 40), m, 0, 0, 0, { s: [0.96, 1, 1.05] });
    put(h, new THREE.CylinderGeometry(1.235, 1.26, 0.34, seg(40, 18)), clay(COLOR.box), 0, 0.3, 0, { s: [0.965, 1, 1.055] });
    return g;
  }
  function gearSnowman() {
    const g = G(), snow = clay(COLOR.snow, { roughness: 0.85 }), ink = clay(COLOR.navy);
    put(g, ball(1.22, 34), snow, 0, 1.18, 0, { s: [1, 0.86, 0.98] }); hood(g, snow, snow, 1.45); sleeves(g, snow, clay(COLOR.box)); legs(g, snow);
    put(g, donut(0.82, 0.2), clay(COLOR.box), 0, 2.02, 0.02, { r: [PI / 2, 0, 0] }); put(g, pill(0.17, 0.5), clay(COLOR.box), 0.4, 1.62, 0.98, { r: [0.25, 0, 0.12] });
    for (const y of [1.5, 1.12, 0.76]) put(g, ball(0.12, 12), ink, 0, y, 1.13 + (y === 1.12 ? 0.06 : 0));
    const h = new THREE.Group(); h.position.set(0.35, HEAD + 1.36, -0.15); h.rotation.z = -0.24; g.add(h);
    put(h, new THREE.CylinderGeometry(0.82, 0.84, 0.13, seg(30, 14)), ink); put(h, new THREE.CylinderGeometry(0.55, 0.5, 0.85, seg(30, 14)), ink, 0, 0.45, 0); put(h, new THREE.CylinderGeometry(0.53, 0.53, 0.2, seg(30, 14)), clay(COLOR.box), 0, 0.17, 0);
    return g;
  }
  function gearSanta() {
    const g = G(), red = clay(SUIT.santa), fur = clay(SUIT.fur, { roughness: 0.95 }), ink = clay(COLOR.navy, { roughness: 0.4 });
    coat(g, red, 1.06, 0.48); sleeves(g, red, ink); legs(g, red, ink); belt(g, ink, 1.12, 0.96);
    put(g, donut(1.0, 0.16), fur, 0, 0.55, 0, { r: [PI / 2, 0, 0] }); put(g, tube([[0, 2.0, 0.55], [0, 1.55, 0.86], [0, 1.32, 0.95]], 0.14), fur); put(g, tube([[0, 0.96, 1.04], [0, 0.6, 1.07]], 0.14), fur);
    for (const s of [-1, 1]) put(g, donut(0.27, 0.11), fur, s * 1.02, 1.2, 0.06, { r: [PI / 2, 0, 0], s: [1, 1, 1] }).rotateY(s * 0.62);
    // 수염
    [[-0.86, -0.32, 0.72, 0.3], [-0.66, -0.66, 0.84, 0.36], [-0.34, -0.9, 0.95, 0.4], [0, -1.02, 0.98, 0.44], [0.34, -0.9, 0.95, 0.4], [0.66, -0.66, 0.84, 0.36], [0.86, -0.32, 0.72, 0.3]].forEach(([x, y, z, r]) => put(g, ball(r, 18), fur, x, HEAD + y, z));
    for (const s of [-1, 1]) put(g, ball(0.27, 18), fur, s * 0.24, HEAD - 0.33, 1.17, { s: [1.25, 0.62, 0.6], r: [0, 0, -s * 0.28] });
    return g;   // 모자는 따로 나오는 선물(gearSantaHat)
  }
  function petals(g, mat, n, r, y, size, tilt, phase = 0) { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + phase, q = new THREE.Group(); q.rotation.y = a; q.position.y = y; g.add(q); put(q, ball(1, 18), mat, 0, 0, r, { s: size, r: [tilt, 0, 0] }); } }
  function wing(shape, mat, spots, z) { const w = new THREE.Group(); put(w, slab(shape, 0.13, 0.05, 18), mat, 0, 0, z); for (const [x, y, r, k] of spots) put(w, ball(r, 12), clay(k ? SUIT.cream : COLOR.white), x, y, z, { s: [1, 1.25, 0.09 / r] }); return w; }
  function gearFairy() {   // 요정옷1: 분홍 후드와 더듬이, 나비 날개
    const g = G(), pink = clay(SUIT.petal), deep = clay(SUIT.petalDeep), leaf = clay(SUIT.leaf), leaf2 = clay(SUIT.leafDeep);
    hood(g, pink, deep, 1.45);
    for (const s of [-1, 1]) { put(g, tube([[s * 0.42, HEAD + 1.2, 0.3], [s * 0.62, HEAD + 1.85, 0.45], [s * 1.08, HEAD + 2.12, 0.5]], 0.07), deep); put(g, ball(0.21, 16), deep, s * 1.12, HEAD + 2.15, 0.5); }
    coat(g, leaf2, 0.8, 0.95); petals(g, pink, 9, 0.8, 0.78, [0.36, 0.52, 0.15], -0.42); petals(g, deep, 9, 0.68, 0.68, [0.32, 0.46, 0.13], -0.36, 0.35);
    petals(g, leaf, 8, 0.72, 1.82, [0.3, 0.42, 0.1], -0.95); petals(g, leaf2, 8, 0.78, 1.46, [0.28, 0.34, 0.1], -0.5, 0.39); put(g, rbox(0.3, 0.3, 0.16, 0.07), shiny(COLOR.gold), 0, 1.86, 0.98, { r: [-0.4, 0, PI / 4] });
    for (const s of [-1, 1]) { put(g, ball(0.4, 20), leaf, s * 0.35, 0.25, 0.14, { s: [0.95, 0.68, 1.3] }); flower(g, s * 0.35, 0.5, 0.48, SUIT.petalDeep, [-0.7, 0, 0]); }
    const up = new THREE.Shape(); up.moveTo(0, 0); up.bezierCurveTo(0.4, 1.5, 1.9, 2.3, 2.45, 1.75); up.bezierCurveTo(2.75, 1.1, 1.9, 0, 0, -0.1);
    const low = new THREE.Shape(); low.moveTo(0, 0); low.bezierCurveTo(1.2, 0.1, 2, -0.4, 1.8, -1.05); low.bezierCurveTo(1.5, -1.75, 0.5, -1.4, 0, 0);
    for (const s of [0, 1]) { const w = new THREE.Group(); w.position.set(s ? -0.2 : 0.2, 1.65, -0.85); w.rotation.y = s ? PI + -0.28 : 0.28; g.add(w); w.add(wing(up, clay(SUIT.wingA, { roughness: 0.45 }), [[2.05, 1.72, 0.17], [1.6, 1.66, 0.12], [2.2, 1.3, 0.12], [1.35, 1.0, 0.27, 1], [0.85, 0.72, 0.2, 1]], 0), wing(low, clay(SUIT.wingB, { roughness: 0.45 }), [[1.45, -0.9, 0.15], [1.05, -1.1, 0.11], [0.95, -0.45, 0.24, 1]], s ? 0.08 : -0.08)); }
    return g;
  }
  function gearElf() {   // 요정옷2: 초록 고깔, 뾰족 귀
    const g = G(), green = clay(SUIT.elf), dark = clay(SUIT.elfDark);
    coat(g, green, 0.95, 0.56); sleeves(g, green, dark); legs(g, green, dark); belt(g, dark, 1.08, 0.9);
    for (let i = 0; i < 8; i++) { const q = new THREE.Group(); q.rotation.y = i * PI / 4; q.position.y = 2.02; g.add(q); put(q, new THREE.ConeGeometry(0.36, 0.95, 4), dark, 0, -0.16, 0.66, { r: [PI - 0.95, 0, 0], s: [1, 1, 0.34] }); }
    put(g, donut(0.52, 0.17), dark, 0, 2.08, 0, { r: [PI / 2, 0, 0] });
    for (const s of [-1, 1]) { put(g, new THREE.ConeGeometry(0.34, 1.15, seg(18, 9)), clay(COLOR.skin, { roughness: 0.6 }), s * 1.58, HEAD + 0.14, -0.02, { r: [0, 0, -s * 1.15], s: [1, 1, 0.42] }); put(g, new THREE.ConeGeometry(0.19, 0.75, seg(14, 8)), clay(COLOR.cheek), s * 1.52, HEAD + 0.12, 0.1, { r: [0, 0, -s * 1.15], s: [1, 1, 0.3] }); }
    droopHat(g, green, dark, dark, 1.9);
    return g;
  }
  function gearCane() { const g = G(), c = candyCane(false); c.scale.setScalar(0.92); c.position.set(1.2, 0.2, 0.42); c.rotation.set(0.12, -0.35, 0.1); g.add(c); return g; }
  function gearTree() {
    const g = G(), green = clay(COLOR.tree), snow = clay(COLOR.snow);
    [[1.62, 1.25, 0.62], [1.34, 1.15, 1.24]].forEach(([r, h, y], i) => { put(g, skirt(r, h, 9 - i, 0.13, i), green, 0, y, 0); for (let k = 0; k < 9 - i; k++) { const a = k / (9 - i) * PI * 2 + 0.2; put(g, ball(0.12, 10), light(BULBS[(k + i) % 3], 1.9), cos(a) * r * 0.98, y + 0.02, sin(a) * r * 0.98); } });
    legs(g, clay(COLOR.trunk)); hood(g, green, clay(COLOR.pine), 1.45);
    put(g, skirt(1.12, 1.35, 7, 0.14), green, 0, HEAD + 1.02, -0.12); put(g, skirt(0.72, 0.95, 6, 0.18, 1), snow, 0, HEAD + 1.52, -0.12);
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.24 : 0.5; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } s.closePath();
    put(g, slab(s, 0.26, 0.07), light(COLOR.gold, 1.5), 0, HEAD + 2.62, -0.12);
    return g;
  }
  function gearWreath() {   // 사자 갈기처럼 얼굴이 꽉 끼는 리스
    const g = G(), w = new THREE.Group(), leaf = [clay('#2F7D5F'), clay(COLOR.tree), clay(COLOR.pine)], red = clay(SUIT.santa, { roughness: 0.4 }), cone = clay('#8A5A3C'); w.position.set(0, HEAD, 0.5); w.rotation.x = -0.06; g.add(w);
    put(w, donut(1.45, 0.33), leaf[0]);
    const at = (a, d, z, f) => f(cos(a) * (1.45 + d), sin(a) * (1.45 + d), z, a);
    for (let i = 0; i < 150; i++) { const a = i * 2.39996, k = i % 4; at(a, [0.3, 0.12, -0.14, 0.36][k], [0.05, 0.3, 0.26, -0.18][k], (x, y, z) => put(w, new THREE.ConeGeometry(0.1, 0.52, 5), leaf[i % 3], x, y, z, { r: [0, 0, a - PI / 2 + ((i * 7) % 5 - 2) * 0.28] }).rotateX([0, 0.7, 0.9, -0.5][k])); }
    for (const a of [0.15, 2.95, 3.9, 5.5]) at(a, 0.05, 0.36, (x, y, z) => { for (let q = 0; q < 4; q++) put(w, ball(0.2 - q * 0.035, 9), cone, x - cos(a) * 0 , y, z + q * 0.1, { s: [1, 1, 0.55] }); });
    for (const a of [0.6, 2.5, 3.4, 4.6, 5.95]) at(a, 0, 0.38, (x, y, z) => { for (let q = 0; q < 3; q++) put(w, ball(0.1, 10), red, x + cos(q * 2.1) * 0.11, y + sin(q * 2.1) * 0.11, z + 0.05); });
    for (let i = 0; i < 13; i++) at(i / 13 * PI * 2 + 0.33, i % 2 ? 0.2 : -0.1, 0.38, (x, y, z) => put(w, ball(0.085, 9), light('#FFE3A0', 2.2), x, y, z));
    const b = new THREE.Group(); b.position.set(0, 1.5, 0.52); w.add(b);
    for (const s of [-1, 1]) { put(b, ball(0.5, 22), red, s * 0.5, 0.1, 0, { s: [1.15, 0.72, 0.42], r: [0, 0, s * 0.3] }); put(b, slab(polygon([[-0.2, 0], [0.2, 0], [0.3, -0.95], [0.02, -0.72], [-0.26, -0.95]]), 0.16, 0.06), red, s * 0.24, -0.08, -0.03, { r: [0, 0, s * 0.42] }); }
    put(b, ball(0.23, 18), red, 0, 0.06, 0.1);
    return g;
  }
  function gearMug() {   // 머리에 얹은 컵: 코코아와 마시멜로
    const g = G(), h = new THREE.Group(), cup = clay('#E6E3DB', { roughness: 0.3, envMapIntensity: 0.9 }); h.position.set(0, HEAD + 1.0, -0.15); h.rotation.set(0.04, 0, 0.07); g.add(h);
    put(h, lathe([[0.001, 0], [0.62, 0], [0.7, 0.06], [0.92, 0.22], [1.1, 0.62], [1.13, 1.42], [1.1, 1.49], [1.03, 1.47], [1.0, 1.36], [1.0, 1.1]], 44), cup);
    put(h, tube([[1.05, 1.2, 0], [1.55, 1.24, 0], [1.72, 0.85, 0], [1.5, 0.45, 0], [1.0, 0.42, 0]], 0.125), cup);
    put(h, new THREE.CylinderGeometry(1.01, 1.01, 0.06, seg(40, 20)), clay('#6E4029', { roughness: 0.18, envMapIntensity: 1 }), 0, 1.24, 0); put(h, donut(0.55, 0.035), clay('#A5714F', { roughness: 0.3 }), 0.05, 1.27, 0, { r: [PI / 2, 0, 0] });
    [[-0.42, 0.28, 0.3], [0.3, 0.42, -0.5], [0.46, -0.24, 0.9], [-0.15, -0.42, 0.2], [0.02, 0.05, 1.3]].forEach(([x, z, a], i) => put(h, new RoundedBoxGeometry(0.4, 0.32, 0.4, 3, 0.12), clay(i % 2 ? '#FBD3DA' : COLOR.white), x, 1.35 + (i === 4 ? 0.12 : 0), z, { r: [0.15 * (i - 2), a, 0.12 * (2 - i)] }));
    return g;
  }
  function gearToilet() {   // 머리에 얹은 변기: 맑은 물
    const g = G(), h = new THREE.Group(), white = clay('#F6F5F7', { roughness: 0.16, envMapIntensity: 1.1 }); h.position.set(0, HEAD + 1.22, -0.1); h.rotation.set(0.03, 0, -0.06); g.add(h);
    put(h, lathe([[0.001, 0], [0.66, 0], [0.7, 0.08], [0.55, 0.26], [0.47, 0.5], [0.62, 0.78], [0.96, 1.02], [1.05, 1.28], [1.0, 1.38], [0.84, 1.36], [0.74, 1.2], [0.6, 1.0]], 44), white, 0, 0, 0, { s: [1, 1, 1.22] });
    put(h, donut(0.92, 0.13), white, 0, 1.44, 0, { r: [PI / 2, 0, 0], s: [1, 1.22, 0.7] });
    put(h, new THREE.CylinderGeometry(0.78, 0.7, 0.05, seg(40, 20)), clay('#7FD0F2', { roughness: 0.04, envMapIntensity: 1.8 }), 0, 1.26, 0, { s: [1, 1, 1.22] });
    for (const [q, x, z] of [[0.36, 0.08, 0.1], [0.17, 0.08, 0.1]]) put(h, donut(q, 0.022), clay('#D8F3FF', { roughness: 0.1 }), x, 1.295, z, { r: [PI / 2, 0, 0], s: [1, 1.15, 0.6] });
    put(h, ball(1, 34), white, 0, 2.62, -1.42, { s: [0.98, 1.2, 0.1], r: [-0.17, 0, 0] }); put(h, rbox(1.0, 0.2, 0.26, 0.09), white, 0, 1.46, -1.16);
    for (const s of [-1, 1]) put(h, ball(0.09, 10), shiny(COLOR.metal), s * 0.32, 1.58, -1.16);
    return g;
  }
  const hypotXZ = (x, z) => Math.sqrt(x * x + z * z);
  const rnd = i => { const v = sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };   // 매번 같은 모양이 나오는 난수
  const onHead = (g, y, z = -0.1, tilt = 0.05) => { const h = new THREE.Group(); h.position.set(0, HEAD + y, z); h.rotation.set(0.03, 0, tilt); g.add(h); return h; };
  function gearSantaHat() { const g = G(), fur = clay(SUIT.fur, { roughness: 0.95 }); droopHat(g, clay(SUIT.santa), fur, fur, 1.5); return g; }
  function gearBald() {   // 가운데만 반짝이는 머리. 원래 머리카락은 makeActor가 숨긴다
    const g = G(), h = clay(COLOR.hairBrown, { roughness: 0.6 });
    const cap = new THREE.SphereGeometry(1.206, seg(44, 22), seg(18, 9), 0, PI * 2, 0, 1.0); put(g, cap, clay(COLOR.skin, { roughness: 0.12, envMapIntensity: 1.6 }), 0, HEAD, 0, { s: [1.04, 0.95, 0.96] });
    for (let i = 0; i < 17; i++) { const a = PI * (1.02 + i / 16 * 0.96) , x = cos(a), z = sin(a); put(g, ball(0.33 + (i % 2) * 0.03, 16), h, x * 1.12, HEAD + 0.12 - Math.abs(z) * 0.12, z * 1.02 + 0.08, { s: [0.9, 1.25, 0.9] }); put(g, ball(0.3, 14), h, x * 1.08, HEAD - 0.32, z * 1.0 + 0.02, { s: [0.9, 1.1, 0.9] }); }
    for (const [x, b] of [[-0.12, -0.42], [0.02, 0.1], [0.14, 0.5]]) put(g, tube([[x, HEAD + 1.1, 0.05], [x + b * 0.3, HEAD + 1.42, 0.05], [x + b, HEAD + 1.5, 0.12]], 0.028), h);
    return g;
  }
  function gearRibbon() {
    const g = G(), h = onHead(g, 1.62, -0.05, 0.08), m = clay('#F0527F', { roughness: 0.4 }), dot = clay(COLOR.white);
    for (const s of [-1, 1]) {
      put(h, ball(1, 30), m, s * 1.12, 0.22, 0, { s: [1.18, 0.82, 0.5], r: [0, 0, s * 0.24] }); put(h, slab(polygon([[-0.32, 0], [0.32, 0], [0.5, -1.35], [0.04, -1.05], [-0.42, -1.35]]), 0.24, 0.09), m, s * 0.5, -0.1, -0.12, { r: [0.12, 0, s * 0.62] });
      for (const [x, y] of [[0.75, 0.3], [1.25, 0.62], [1.35, 0.08], [1.8, 0.42], [0.95, -0.12]]) { const dx = (x - 1.12) / 1.18, dy = (y - 0.22) / 0.82; put(h, ball(0.13, 12), dot, s * x, y, 0.49 * Math.sqrt(Math.max(0.05, 1 - dx * dx - dy * dy)), { s: [1, 1, 0.3] }); }
    }
    put(h, ball(0.42, 24), m, 0, 0.08, 0.16, { s: [0.95, 1.1, 0.9] });
    return g;
  }
  function gearNest() {
    const g = G(), h = onHead(g, 1.24), twig = [clay('#7A5238'), clay('#8F6444'), clay('#5E3E2C')];
    put(h, lathe([[0.001, 0.06], [0.7, 0.04], [1.02, 0.28], [1.1, 0.52], [0.98, 0.5], [0.75, 0.26], [0.001, 0.22]]), twig[2]);
    for (let i = 0; i < 84; i++) put(h, new THREE.TorusGeometry(0.9 + rnd(i) * 0.34, 0.03 + rnd(i + 90) * 0.016, 5, 9, 0.8 + rnd(i + 40) * 1.1), twig[i % 3], 0, 0.1 + rnd(i + 7) * 0.5, 0, { r: [PI / 2 + (rnd(i + 3) - 0.5) * 0.4, (rnd(i + 5) - 0.5) * 0.4, rnd(i + 11) * PI * 2] });
    [[-0.45, 0.35, COLOR.white], [-0.08, 0.5, '#F2EDE6'], [0.35, 0.42, COLOR.white], [-0.25, 0.68, '#F0702F'], [0.12, 0.76, '#F0702F']].forEach(([x, z, c], i) => put(h, ball(0.2, 18), clay(c, { roughness: 0.4 }), x * 1.15, 0.44, z * 0.95 + 0.12, { s: [1, 0.85, 1.28], r: [0, i * 0.7, 0] }));
    const b = new THREE.Group(), blue = clay('#86B4DC'), gray = clay('#7C8494'); b.position.set(0.12, 0.72, -0.52); b.rotation.y = -0.3; b.scale.setScalar(0.88); h.add(b);
    put(b, ball(0.42, 26), clay(COLOR.white), 0, 0, 0, { s: [1.3, 0.9, 0.95], r: [0, 0, -0.15] }); put(b, ball(0.32, 22), clay(COLOR.gold), -0.28, -0.12, 0.05, { s: [1, 0.85, 0.95] });
    put(b, ball(0.33, 26), clay(COLOR.white), -0.48, 0.36, 0); put(b, ball(0.325, 24), blue, -0.45, 0.45, 0, { s: [1, 0.85, 1.02] }); put(b, new THREE.ConeGeometry(0.1, 0.26, 12), clay(COLOR.goldDeep), -0.86, 0.32, 0, { r: [0, 0, PI / 2] });
    for (const s of [-1, 1]) { put(b, ball(0.05, 10), clay(COLOR.navy, { roughness: 0.2 }), -0.67, 0.42, s * 0.2); put(b, ball(0.3, 20), blue, 0.12, 0.1, s * 0.34, { s: [1.35, 0.72, 0.35], r: [0, s * 0.15, -0.25] }); }
    put(b, rbox(0.85, 0.09, 0.34, 0.04), gray, 0.78, 0.1, 0, { r: [0, 0, 0.12] });
    return g;
  }
  function gearPlant() {
    const g = G(), h = onHead(g, 1.18), pot = clay('#CB7D58', { roughness: 0.9 }), leaf = [clay('#5FA35A', { roughness: 0.4 }), clay('#74B565', { roughness: 0.4 })];
    put(h, lathe([[0.001, 0], [0.92, 0], [1.08, 0.12], [1.02, 0.16], [0.7, 0.1], [0.001, 0.1]]), pot); put(h, lathe([[0.62, 0.08], [0.86, 0.98], [1.02, 1.0], [1.05, 1.3], [0.92, 1.33], [0.86, 1.16]]), pot);
    put(h, new THREE.CylinderGeometry(0.88, 0.88, 0.05, seg(32, 16)), clay('#6B4636'), 0, 1.14, 0); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 0.8; put(h, ball(0.1, 8), clay(i % 4 ? '#9A6242' : '#6E9A4E'), cos(a) * r, 1.18, sin(a) * r); }
    for (let i = 0; i < 10; i++) { const a = i * 2.4 + 0.4, r = 0.35 + (i % 4) * 0.24, y = 2.55 - r * 0.75 + rnd(i) * 0.25, x = cos(a) * r * 1.25, z = sin(a) * r * 1.25; put(h, tube([[cos(a) * 0.12, 1.15, sin(a) * 0.12], [x * 0.45, (y + 1.3) / 2 + 0.15, z * 0.45], [x, y, z]], 0.035), leaf[0]); put(h, ball(1, 20), leaf[i % 2], x * 1.12, y + 0.02, z * 1.12, { s: [0.42, 0.045, 0.42], r: [sin(a) * 0.42, 0, -cos(a) * 0.42] }); }
    return g;
  }
  function gearNoodle() {   // 두 손으로 든 컵라면
    const g = G(), h = new THREE.Group(), cup = clay('#F7F4EE', { roughness: 0.4 }), nd = [clay('#F3C969', { roughness: 0.35 }), clay('#E8B450', { roughness: 0.35 })]; h.position.set(0, 0.82, 1.42); h.scale.setScalar(0.86); g.add(h);
    put(h, lathe([[0.001, 0], [0.66, 0], [0.7, 0.05], [0.93, 0.86], [1.04, 0.9], [1.04, 0.99], [0.95, 0.99], [0.9, 0.82]]), cup); put(h, new THREE.CylinderGeometry(0.865, 0.79, 0.36, seg(40, 20), 1, true), clay(COLOR.box), 0, 0.48, 0);
    put(h, new THREE.CylinderGeometry(0.9, 0.9, 0.05, seg(36, 18)), clay('#D4571C', { roughness: 0.12, envMapIntensity: 1.2 }), 0, 0.84, 0);
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * 0.64; put(h, new THREE.TorusGeometry(0.11 + rnd(i) * 0.11, 0.036, 6, 10, 2.4 + rnd(i + 9) * 2.6), nd[i % 2], cos(a) * r, 0.89 + rnd(i + 5) * 0.08, sin(a) * r, { r: [PI / 2 + (rnd(i + 2) - 0.5) * 0.9, (rnd(i + 8) - 0.5) * 0.9, i] }); }
    for (let i = 0; i < 9; i++) put(h, donut(0.055, 0.025), clay('#5FA35A'), cos(i * 2.1) * (0.2 + rnd(i) * 0.5), 0.98, sin(i * 2.1) * (0.2 + rnd(i) * 0.5), { r: [PI / 2, 0, 0] });
    put(h, ball(1, 30), clay('#C9CED8', { roughness: 0.25, metalness: 0.6, envMapIntensity: 1.3 }), 0, 1.32, -0.98, { s: [0.88, 0.56, 0.045], r: [-0.3, 0, 0] });
    for (const s of [0, 1]) put(h, new THREE.CylinderGeometry(0.045, 0.03, 2.1, 8), clay('#D9A866'), 0.62 + s * 0.17, 1.45, 0.05 + s * 0.05, { r: [0.12, 0, -0.62] });
    return g;
  }
  function gearFiles() {   // 앞으로 안은 서류박스
    const g = G(), h = new THREE.Group(), card = clay('#C48F5B', { roughness: 0.9 }), edge = clay('#A9764A', { roughness: 0.9 }); h.position.set(0, 0.72, 1.62); h.rotation.x = 0.1; g.add(h);
    put(h, rbox(2.1, 0.12, 1.5, 0.05), edge, 0, 0.06, 0); for (const s of [-1, 1]) { put(h, rbox(2.1, 0.95, 0.12, 0.05), card, 0, 0.5, s * 0.72); put(h, rbox(0.12, 1.06, 1.5, 0.05), card, s * 1.02, 0.55, 0); put(h, pill(0.09, 0.34), clay('#5C3D28'), s * 1.075, 0.8, 0, { r: [PI / 2, 0, 0], s: [0.3, 1, 1] }); }
    [['#F27A2E', 1.0], [COLOR.white, 1.12], [COLOR.white, 1.08], ['#F05A9E', 1.2], [COLOR.white, 1.3], ['#6CBF45', 1.32], [COLOR.white, 1.52], ['#3B62D6', 1.38], [COLOR.white, 1.62]].forEach(([c, y], i) => { const z = 0.55 - i * 0.14; put(h, rbox(1.72 - (i % 2) * 0.08, y, 0.07, 0.03), clay(c), (i % 3 - 1) * 0.05, y / 2 + 0.1, z, { r: [-0.1, 0, (rnd(i) - 0.5) * 0.06] }); if (c !== COLOR.white) put(h, rbox(0.6, 0.18, 0.07, 0.03), clay(c), [-0.5, 0.45, -0.4, 0.5][i % 4], y + 0.14, z - 0.08, { r: [-0.1, 0, 0] }); });
    for (const [x, c] of [[-0.3, COLOR.gold], [0.35, '#F05A9E']]) put(h, rbox(0.12, 0.26, 0.03, 0.01), clay(c), x, 1.78, -0.68);
    for (let i = 0; i < 3; i++) { put(h, rbox(0.3, 0.24, 0.04, 0.02), clay('#8FD04E'), -0.76, 0.76 - i * 0.27, 0.785); put(h, rbox(0.16, 0.05, 0.05, 0.01), clay('#2B3A22'), -0.76, 0.76 - i * 0.27, 0.8); } put(h, rbox(0.85, 0.42, 0.04, 0.02), clay('#F6EFE3'), 0.42, 0.5, 0.785); put(h, rbox(0.6, 0.06, 0.05, 0.01), clay('#5C3D28'), 0.42, 0.56, 0.8); put(h, rbox(0.4, 0.05, 0.05, 0.01), clay('#5C3D28'), 0.32, 0.43, 0.8);
    return g;
  }
  function gearBasket() {   // 팔에 건 피크닉 바구니
    const g = G(), h = new THREE.Group(), w = clay('#C9924F', { roughness: 0.85 }), w2 = clay('#AD7638', { roughness: 0.85 }), X = 1.35; h.position.set(-1.72, 0, 0.36); h.rotation.y = 0.5; h.scale.setScalar(0.74); g.add(h);
    put(h, lathe([[0.001, 0], [0.62, 0], [0.8, 0.3], [0.86, 0.75], [0.76, 0.78], [0.7, 0.55], [0.001, 0.5]]), w, 0, 0, 0, { s: [X, 1, 1] });
    for (let k = 0; k < 5; k++) for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2, y = 0.09 + k * 0.145, r = [0.67, 0.76, 0.81, 0.835, 0.85][k]; put(h, rbox(0.23, 0.1, 0.07, 0.03), (i + k) % 2 ? w2 : w, cos(a) * r * X, y, sin(a) * r, { r: [0, -a + PI / 2, 0] }); }
    put(h, donut(0.84, 0.085), w2, 0, 0.8, 0, { r: [PI / 2, 0, 0], s: [X, 1, 1] }); put(h, tube([[0, 0.7, -0.84], [0, 1.35, -0.68], [0, 1.68, 0], [0, 1.35, 0.68], [0, 0.7, 0.84]], 0.075), w2);
    put(h, ball(0.3, 20), clay('#D9954C'), -0.72, 1.0, -0.2, { s: [0.85, 1.75, 0.85], r: [0.1, 0, 0.28] }); put(h, new THREE.CylinderGeometry(0.14, 0.17, 0.75, 14), clay('#2C2438', { roughness: 0.2 }), -0.42, 1.0, 0.18, { r: [0.3, 0, 0.35] }); put(h, new THREE.CylinderGeometry(0.085, 0.09, 0.34, 12), clay(COLOR.box, { roughness: 0.3 }), -0.61, 1.47, 0.34, { r: [0.3, 0, 0.35] });
    [[-0.12, 0.9, -0.3], [0.2, 0.98, -0.36], [0.06, 1.08, -0.12], [-0.12, 0.88, 0.2]].forEach(([x, y, z]) => put(h, ball(0.24, 18), clay('#D43B3B', { roughness: 0.3 }), x, y, z)); put(h, rbox(0.36, 0.34, 0.2, 0.05), clay('#FFD873'), -0.02, 0.98, 0.46, { r: [0.2, 0.3, 0.15] });
    for (let i = 0; i < 3; i++) put(h, tube([[0.36, 0.98, -0.42 + i * 0.13], [0.62, 1.22, -0.36 + i * 0.13], [0.95, 1.12, -0.26 + i * 0.13]], 0.095), clay(COLOR.gold)); for (let i = 0; i < 12; i++) put(h, ball(0.13, 12), clay('#7B3B66', { roughness: 0.25 }), 0.62 + (i % 3) * 0.17, 0.98 - Math.floor(i / 4) * 0.17, 0.52 + (i % 4) * 0.11); for (let i = 0; i < 7; i++) put(h, ball(0.17, 9), clay('#8CCB55'), 0.3 + cos(i) * 0.2, 1.05, -0.58 + sin(i) * 0.1, { s: [1.2, 0.7, 1] });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) put(h, rbox(0.17, 0.17, 0.04, 0.012), clay((i + j) % 2 ? COLOR.white : COLOR.box), -0.6 + (j + i / 2) * 0.165, 0.8 - i * 0.16, 0.92 + i * 0.01);
    return g;
  }
  function gearSocks() {   // 짝짝이 수면 양말
    const g = G();
    for (const [s, a, b] of [[-1, COLOR.box, COLOR.white], [1, COLOR.door, COLOR.gold]]) { const m = clay(a, { roughness: 0.95 }), n = clay(b, { roughness: 0.95 }); put(g, pill(0.42, 0.3), m, s * 0.37, 0.56, 0); put(g, ball(0.5, 24), m, s * 0.38, 0.29, 0.2, { s: [0.92, 0.68, 1.32] }); put(g, ball(0.34, 18), n, s * 0.38, 0.3, 0.62, { s: [1.1, 0.78, 0.8] }); for (const y of [0.46, 0.66]) put(g, donut(0.41, 0.055), n, s * 0.37, y, 0, { r: [PI / 2, 0, 0] }); put(g, donut(0.41, 0.13), n, s * 0.37, 0.88, 0, { r: [PI / 2, 0, 0] }); }
    return g;
  }
  function gearBlanket() {   // 어깨에 두른 체크무늬 담요
    const g = G(), cols = [clay('#C9354B', { roughness: 0.95, side: THREE.DoubleSide }), clay('#8E2438', { roughness: 0.95, side: THREE.DoubleSide }), clay('#F3E3D3', { roughness: 0.95, side: THREE.DoubleSide })], open = 0.62, U = 22, W = 11;
    const at = (u, v) => { v = Math.max(0, v); const a = PI / 2 + open * (1 - v * 0.25) + u * (PI * 2 - open * 2 * (1 - v * 0.25)), r = 0.72 + 0.74 * Math.pow(v, 0.62) + sin(u * 44) * 0.055 * v; return V(cos(a) * r, 2.24 - v * 1.72 + sin(u * 44) * 0.03 * v, sin(a) * r * 0.98); };
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) {
      const p = [], n = 3; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) p.push(at((i + x / n) / U, (j + y / n) / W));
      const pos = [], nor = []; const N = (u, v) => { const e = 0.004, a = at(u + e, v).sub(at(u - e, v)), b = at(u, v + e).sub(at(u, v - e)); return a.cross(b).normalize(); };
      const add = (x, y) => { const q = p[y * (n + 1) + x], m = N((i + x / n) / U, (j + y / n) / W); pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z); };
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { add(x, y); add(x + 1, y); add(x, y + 1); add(x + 1, y); add(x + 1, y + 1); add(x, y + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      const k = (i % 4 < 2 ? 1 : 0) + (j % 4 < 2 ? 1 : 0); put(g, geo, cols[k === 2 ? 1 : k === 1 ? 0 : 2]);
    }
    const line = []; for (let k = 0; k <= 30; k++) line.push(at(k / 30, 0).toArray()); put(g, tube(line, 0.09), cols[1]);
    for (let k = 0; k < 44; k++) { const q = at((k + 0.5) / 44, 1); put(g, new THREE.CylinderGeometry(0.03, 0.02, 0.2, 5), cols[2], q.x, q.y - 0.08, q.z); }
    put(g, ball(0.16, 16), shiny(COLOR.gold), 0, 2.0, 0.86, { s: [1.2, 1, 0.6] }); put(g, tube([at(0.004, 0.05).toArray(), [0, 1.98, 0.84], at(0.996, 0.05).toArray()], 0.05), shiny(COLOR.gold));
    return g;
  }

  function gearRice() {   // 고봉밥과 숟가락. 위에 계란후라이가 얹힐 수 있다
    const g = G(), h = onHead(g, 1.16), bowl = clay('#FAF9F6', { roughness: 0.2, envMapIntensity: 1 }), rice = [clay('#FFFDF6', { roughness: 0.5 }), clay('#F6F0E2', { roughness: 0.5 })];
    put(h, lathe([[0.001, 0], [0.5, 0], [0.52, 0.12], [0.86, 0.38], [1.1, 0.8], [1.16, 1.02], [1.1, 1.04], [1.02, 0.86]], 44), bowl);
    put(h, ball(1.02, 30), rice[1], 0, 0.88, 0, { s: [1, 0.5, 1] });
    for (let i = 0; i < 120; i++) { const u = Math.sqrt((i + 0.5) / 120), a = i * 2.39996, rr = u * 1.0; put(h, ball(1, 7), rice[i % 2], cos(a) * rr, 0.9 + 0.52 * Math.sqrt(Math.max(0, 1 - u * u * 0.92)) + rnd(i) * 0.04, sin(a) * rr, { s: [0.13, 0.06, 0.065], r: [rnd(i + 1) * 0.8, rnd(i + 2) * 6, rnd(i + 3) * 0.8] }); }
    const s = new THREE.Group(); s.position.set(0.72, 1.3, 0.1); s.rotation.set(0.15, 0, -0.75); h.add(s);
    put(s, pill(0.04, 0.45), clay('#C9CED8', { roughness: 0.25, metalness: 0.6, envMapIntensity: 1.3 }), 0, 0.25, 0); put(s, pill(0.085, 0.75), clay('#A9683B', { roughness: 0.6 }), 0, 0.95, 0, { s: [1, 1, 0.7] }); for (const y of [0.75, 1.15]) put(s, ball(0.035, 8), clay('#C9CED8', { metalness: 0.6, roughness: 0.3 }), 0, y, 0.062);
    return g;
  }
  function gearEgg() {
    const g = G(), h = onHead(g, 1.36, -0.05, 0.06);
    const geo = lathe([[0.001, -0.06], [0.7, -0.06], [1.2, -0.08], [1.33, 0], [1.24, 0.1], [0.95, 0.12], [0.6, 0.17], [0.001, 0.2]], 72), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = hypotXZ(x, z), a = Math.atan2(z, x), w = 1 + (0.1 * sin(a * 3 + 0.6) + 0.07 * sin(a * 7) + 0.035 * sin(a * 13 + 2)) * Math.min(1, d); p.setXYZ(i, x * w, p.getY(i) - d * d * 0.2 + sin(a * 5) * 0.035 * d, z * w); }
    geo.computeVertexNormals(); put(h, geo, clay('#FFFEFA', { roughness: 0.18, envMapIntensity: 1 })); put(h, ball(0.52, 30), clay('#FFA51F', { roughness: 0.1, envMapIntensity: 1.3 }), 0.06, 0.13, 0.1, { s: [1, 0.72, 1] });
    return g;
  }
  /* 얼굴만 나오는 탈 */
  const STEM = clay('#5C8A3A', { roughness: 0.5 }), FLAME = light('#FFB03A', 2.4), rimAt = (open, wob, f) => open + wob * (sin(f * 5 + 0.7) * 0.55 + sin(f * 9) * 0.3 + sin(f * 14 + 2) * 0.2);
  // 앞이 뚫린 공. wob을 주면 베어 문 자국처럼 가장자리가 울퉁불퉁하다
  function shell(mat, R, open, wob = 0, squeeze = null) {
    const geo = new THREE.SphereGeometry(R, seg(60, 30), seg(34, 18), 0, PI * 2, 0, open), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) { const f = uv.getX(i) * PI * 2, th = (1 - uv.getY(i)) * rimAt(open, wob, f); p.setXYZ(i, -R * cos(f) * sin(th), R * cos(th), R * sin(f) * sin(th)); }
    geo.rotateX(-PI / 2); if (squeeze) for (let i = 0; i < p.count; i++) { const v = squeeze(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, ...v); } geo.computeVertexNormals(); return geo;
  }
  // 탈 가장자리에서 얼굴 둘레까지 이어지는 안쪽 면
  function collar(R, open, wob, r2, z2, squeeze = v => v) {
    const n = 72, pos = [], idx = []; for (let i = 0; i <= n; i++) { const f = i / n * PI * 2, th = rimAt(open, wob, f), a = [-R * cos(f) * sin(th), R * sin(f) * sin(th), -R * cos(th)], b = [-r2 * cos(f), r2 * sin(f), z2]; for (const k of [0, 0.5, 1]) { const q = a.map((v, j) => v + (b[j] - v) * k); if (k === 0.5) q[2] += 0.06; pos.push(...(k < 1 ? squeeze(...q) : q)); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function gearApple() {
    const g = G(), h = new THREE.Group(), red = clay('#C4162E', { roughness: 0.16, envMapIntensity: 1.5 }), flesh = clay('#FFF1C6', { roughness: 0.55, side: THREE.DoubleSide }); h.position.set(0, HEAD - 0.02, -0.14); g.add(h);
    const form = (x, y, z) => { const d = Math.sqrt(x * x + z * z), k = 1 + y * 0.075; return [x * k, y * 0.97 - (y > 0.9 ? Math.max(0, 0.75 - d) * 0.62 : 0) + (y < -1.1 ? Math.max(0, 0.5 - d) * 0.35 : 0), z * k]; };
    put(h, shell(red, 1.68, 2.2, 0.13, form), red); put(h, collar(1.68, 2.2, 0.13, 0.93, 0.8, form), flesh);
    put(h, tube([[0, 1.1, 0], [0.06, 1.65, 0], [0.22, 2.0, 0.02]], 0.075), clay('#6B4630')); put(h, ball(1, 20), clay('#6FA84A', { roughness: 0.4 }), 0.62, 1.85, 0.05, { s: [0.42, 0.06, 0.2], r: [0.2, 0.3, 0.35] });
    return g;
  }
  function gearCherry() {   // 짝을 만나면 반쪽 꼭지가 사라지고 하나로 이어진다 (stem)
    const g = G(), h = new THREE.Group(), red = clay('#A80F2A', { roughness: 0.09, envMapIntensity: 2 }), dark = clay('#7E0A20', { roughness: 0.3, side: THREE.DoubleSide }); h.position.set(0, HEAD - 0.02, -0.12); g.add(h);
    const form = (x, y, z) => { const d = Math.sqrt(x * x + z * z); return [x * 1.05, y * 0.96 - (y > 0.8 ? Math.max(0, 0.6 - d) * 0.45 : 0), z]; };
    put(h, shell(red, 1.6, 2.24, 0, form), red); put(h, collar(1.6, 2.24, 0, 0.94, 0.82, form), dark); put(h, donut(1.6 * sin(2.24), 0.07), red, 0, 0, -1.6 * cos(2.24), { s: [1.05, 0.96, 1] });
    put(h, tube([[0, 1.15, 0], [0.05, 1.8, 0], [0.24, 2.4, 0], [0.55, 2.85, 0]], 0.07), STEM); put(h, ball(0.11, 10), STEM, 0.57, 2.88, 0);
    return g;
  }
  function gearCake(choco, candle) {
    const g = G(), h = new THREE.Group(), sponge = clay(choco ? '#7C4E35' : '#F1CB88', { roughness: 0.9 }), top = clay(choco ? '#3E2219' : '#FFFBF3', { roughness: choco ? 0.18 : 0.4, envMapIntensity: choco ? 1.3 : 0.7 }), jam = clay(choco ? '#FFF3E0' : '#E2445C', { roughness: 0.4 }); h.position.set(0, HEAD, -0.36); g.add(h);
    const w = 3.2, H = 2.75, d = 2.5, lo = -1.4, f = d / 2;
    const s = new THREE.Shape(); s.moveTo(-w / 2, lo); s.lineTo(w / 2, lo); s.lineTo(w / 2, lo + H); s.lineTo(-w / 2, lo + H); s.closePath(); const hole = new THREE.Path(); hole.absellipse(0, -0.08, 0.99, 0.95, 0, PI * 2, true); s.holes.push(hole);
    put(h, slab(s, 0.42, 0.09, 26), sponge, 0, 0, f - 0.21); put(h, rbox(w, H, 0.4, 0.14), sponge, 0, lo + H / 2, -f + 0.2); for (const k of [-1, 1]) put(h, rbox(0.4, H, d, 0.14), sponge, k * (w / 2 - 0.2), lo + H / 2, 0);
    for (const k of [-1, 1]) { put(h, rbox(0.56, 0.17, 0.12, 0.05), jam, k * (w / 2 - 0.27), -0.42, f - 0.01); put(h, rbox(0.12, 0.17, d - 0.1, 0.05), jam, k * (w / 2 - 0.01), -0.42, 0); } put(h, rbox(w - 0.1, 0.17, 0.12, 0.05), jam, 0, -0.42, -f + 0.01);
    put(h, rbox(w + 0.22, 0.5, d + 0.22, 0.2), top, 0, lo + H + 0.02, 0);
    const drip = (len, seedN) => { const q = new THREE.Shape(), n = Math.round(len / 0.53), u = len / n; q.moveTo(-len / 2, 0.12); for (let i = 0; i < n; i++) { const x = -len / 2 + i * u, y = -0.32 - rnd(i + seedN) * 0.36; q.lineTo(x, -0.16); q.bezierCurveTo(x + u * 0.12, y, x + u * 0.88, y, x + u, -0.16); } q.lineTo(len / 2, 0.12); q.closePath(); return slab(q, 0.24, 0.1, 10); };
    [[0, f + 0.03, 0, w + 0.16, 3], [0, -f - 0.03, PI, w + 0.16, 20], [w / 2 + 0.03, 0, PI / 2, d + 0.16, 40], [-w / 2 - 0.03, 0, -PI / 2, d + 0.16, 60]].forEach(([x, z, r, len, n]) => put(h, drip(len, n), top, x, lo + H - 0.02, z, { r: [0, r, 0] }));
    const y = lo + H + 0.25; for (const [x, z] of [[-1.25, -0.9], [1.25, -0.9], [-1.25, 0.9], [1.25, 0.9]]) { put(h, ball(0.24, 14), top, x, y + 0.08, z, { s: [1, 0.75, 1] }); put(h, ball(0.13, 12), top, x, y + 0.27, z); }
    if (candle) {
      put(h, new THREE.CylinderGeometry(0.21, 0.23, 1.35, seg(24, 12)), clay('#E23A4E', { roughness: 0.4 }), 0, y + 0.6, 0); for (let i = 0; i < 4; i++) put(h, donut(0.215, 0.035), clay(COLOR.white), 0, y + 0.2 + i * 0.3, 0, { r: [PI / 2 + 0.28, 0, 0] });
      put(h, ball(0.22, 14), clay('#E23A4E', { roughness: 0.4 }), 0, y + 1.27, 0, { s: [1.05, 0.35, 1.05] }); put(h, new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), clay(COLOR.navy), 0, y + 1.4, 0); put(h, lathe([[0.001, 0], [0.13, 0.08], [0.17, 0.22], [0.11, 0.42], [0.03, 0.6], [0.001, 0.66]], 18), FLAME, 0, y + 1.42, 0);
    } else {
      put(h, ball(0.42, 18), top, 0, y + 0.05, 0, { s: [1.25, 0.6, 1.25] }); put(h, lathe([[0.001, 0], [0.2, 0.03], [0.4, 0.25], [0.46, 0.5], [0.34, 0.74], [0.001, 0.82]].map(([a, b]) => [a, b]), 28), clay('#E0263F', { roughness: 0.18, envMapIntensity: 1.3 }), 0, y + 1.05, 0, { r: [PI, 0, 0] }).position.y = y + 1.02;
      for (let i = 0; i < 20; i++) { const a = i * 2.4, q = 0.18 + (i % 4) * 0.15, r = [0.3, 0.4, 0.455, 0.42][i % 4]; put(h, ball(0.035, 6), clay(COLOR.gold), cos(a) * r, y + 1.02 - (0.82 - q), sin(a) * r, { s: [1, 1.4, 1] }); }
      for (let i = 0; i < 6; i++) put(h, ball(1, 10), clay('#6FA84A'), cos(i * 1.047) * 0.2, y + 1.03, sin(i * 1.047) * 0.2, { s: [0.24, 0.05, 0.1], r: [0, -i * 1.047, 0.15] });
    }
    return g;
  }
  function kernel(g, x, y, z, k, i) { const a = clay('#FFF2C4', { roughness: 0.8 }), b = clay('#FFD978', { roughness: 0.7 }); for (let q = 0; q < 4; q++) put(g, ball(0.115 * k, 8), q === 3 ? b : a, x + (rnd(i * 5 + q) - 0.5) * 0.19 * k, y + (rnd(i * 7 + q) - 0.5) * 0.16 * k, z + (rnd(i * 3 + q) - 0.5) * 0.19 * k); }
  function gearPopcorn() {   // 팝콘에 파묻힌 몸
    const g = G(), red = clay('#D7263D', { roughness: 0.45 }), white = clay(COLOR.white, { roughness: 0.45 }), y0 = 0.42, y1 = 1.98, a0 = 0.8, a1 = 1.12, N = 8;
    for (let s = 0; s < 4; s++) { const q = new THREE.Group(); q.rotation.y = s * PI / 2; g.add(q); for (let i = 0; i < N; i++) { const l = i / N * 2 - 1, r = (i + 1) / N * 2 - 1, geo = new THREE.BufferGeometry(), m = (l + r) / 2, up = y1 + 0.1; geo.setAttribute('position', new THREE.Float32BufferAttribute([l * a0, y0, a0, r * a0, y0, a0, l * a1, y1, a1, r * a0, y0, a0, r * a1, y1, a1, l * a1, y1, a1, l * a1, y1, a1, r * a1, y1, a1, m * a1, up, a1 + 0.02], 3)); geo.computeVertexNormals(); put(q, geo, (i + s) % 2 ? white : red); } }
    put(g, new THREE.BoxGeometry(a0 * 2, 0.04, a0 * 2), red, 0, y0, 0); put(g, new THREE.BoxGeometry(a1 * 1.9, 0.04, a1 * 1.9), clay('#E9B24A'), 0, y1 - 0.12, 0);
    for (let i = 0; i < 92; i++) { const a = i * 2.39996, u = Math.sqrt((i + 6) / 98), x = cos(a) * u * 1.06, z = sin(a) * u * 1.06, k = Math.max(abs(x), abs(z)); kernel(g, x, y1 + 0.02 + (1 - k) * 0.62 + rnd(i) * 0.1, z, 1.12, i); }
    // POP
    const t = 0.1, zz = 0.99, badge = new THREE.Group(); badge.position.set(0, 1.2, zz); badge.rotation.x = -0.2; g.add(badge);
    put(badge, new THREE.CylinderGeometry(0.5, 0.5, 0.05, 34), white, 0, 0, 0, { r: [PI / 2, 0, 0] }); put(badge, donut(0.5, 0.045), red, 0, 0, 0.01);
    for (const [x, l] of [[-0.27, 'P'], [0, 'O'], [0.27, 'P']]) { if (l === 'O') put(badge, donut(0.09, 0.036), red, x, 0, 0.05, { s: [1, 1.35, 1] }); else { put(badge, rbox(0.06, 0.3, 0.05, 0.02), red, x - 0.06, 0, 0.05); put(badge, donut(0.065, 0.03), red, x + 0.02, 0.07, 0.05); } }
    return g;
  }

  // 해골 옷. 감전될 때 뼈가 빛나고 번개가 보인다 (makeActor의 zap)
  const BONE = clay('#FBF9F4', { roughness: 0.5 }), BONE_ON = light('#C9F6FF', 1.7), BOLT = light('#FFC21F', 1.7);
  function gearSkeleton() {
    const g = G(), ink = clay('#26243A', { roughness: 0.8 }), y = HEAD + 0.05, R = h => (h > 1.8 ? 0.7 - (h - 1.8) * 0.7 : h > 1.25 ? 0.7 + (1.8 - h) * 0.31 : 0.87 + (1.25 - h) * 0.2) + 0.03;
    coat(g, ink, 0.98, 0.56); sleeves(g, ink, ink); legs(g, ink, ink); put(g, ball(1.44, 40), ink, 0, y + 0.06, -0.12, { s: [1.03, 1, 1.02] });
    put(g, ball(1.1, 40), BONE, 0, y + 0.16, 0.4, { s: [1.04, 0.92, 1.03] }); for (const x of [-0.4, 0, 0.4]) put(g, rbox(0.36, 0.62, 0.42, 0.13), BONE, x, y - 0.66, 1.12 - abs(x) * 0.22, { r: [0.24, x * 0.6, 0] });
    for (const s of [-1, 1]) { put(g, ball(0.38, 24), ink, s * 0.46, y + 0.12, 1.29, { s: [0.95, 1, 0.42], r: [0, s * 0.42, 0] }); put(g, ball(0.09, 12), ink, s * 0.055, y - 0.32, 1.45, { s: [0.8, 1.2, 0.5], r: [0, 0, s * 0.35] }); }
    const bone = (x, h, z, L, rz, rx = 0) => { const b = new THREE.Group(); b.position.set(x, h, z); b.rotation.set(rx, 0, rz); g.add(b); put(b, pill(0.065, L), BONE); for (const u of [-1, 1]) for (const v of [-1, 1]) put(b, ball(0.095, 12), BONE, v * 0.07, u * (L / 2 + 0.05), 0); };
    for (const s of [-1, 1]) { bone(s * 0.9, 1.42, 0.33, 0.42, s * 0.62); bone(s * 0.34, 0.56, 0.34, 0.24, 0); put(g, ball(0.2, 18), BONE, s * 0.19, 0.94, R(0.94) - 0.04, { s: [1.05, 0.8, 0.4], r: [0, s * 0.2, s * 0.4] }); }
    put(g, pill(0.07, 0.72), BONE, 0, 1.45, 0.86, { r: [-0.2, 0, 0] });
    [[1.8, 0.75], [1.57, 0.85], [1.34, 0.75]].forEach(([h, w]) => put(g, tube([-1, -0.6, 0, 0.6, 1].map(k => [sin(k * w) * R(h), h - k * k * 0.1, cos(k * w) * R(h)]), 0.062), BONE));
    // 번개: 평소에는 숨어 있다
    const zig = polygon([[0.1, 0.7], [-0.32, -0.08], [-0.05, -0.05], [-0.18, -0.7], [0.32, 0.12], [0.05, 0.1], [0.28, 0.7]]);
    [[1.75, 2.2, 0.3, -0.4], [-1.8, 2.7, 0.2, 0.5], [1.5, 4.5, 0, -0.7], [-1.35, 4.7, 0.1, 0.6], [-1.6, 1.1, 0.3, 0.9], [1.65, 0.9, 0.2, -0.9]].forEach(([x, h, z, rz], i) => put(g, slab(zig, 0.16, 0.05), BOLT, x, h, z, { r: [0, 0, rz], s: 0.8 + (i % 3) * 0.12 }));
    return g;
  }
  function gearRudolph() {
    const g = G(), horn = clay('#8C6048');
    put(g, ball(0.27, 22), clay('#FF2F45', { roughness: 0.22, emissive: '#FF1F38', emissiveIntensity: 0.55, envMapIntensity: 1 }), 0, HEAD - 0.2, 1.24);
    for (const s of [-1, 1]) {
      put(g, tube([[s * 0.5, HEAD + 1.05, -0.05], [s * 0.72, HEAD + 1.65, -0.05], [s * 1.12, HEAD + 2.05, -0.02], [s * 1.2, HEAD + 2.6, 0]], 0.13), horn); put(g, ball(0.13, 12), horn, s * 1.2, HEAD + 2.6, 0);
      for (const [a, b] of [[[0.7, 1.58], [0.36, 2.12]], [[1.08, 2.0], [1.68, 2.2]]]) { put(g, tube([[s * a[0], HEAD + a[1], -0.04], [s * (a[0] + b[0]) / 2, HEAD + (a[1] + b[1]) / 2 + 0.06, -0.04], [s * b[0], HEAD + b[1], -0.02]], 0.105), horn); put(g, ball(0.105, 12), horn, s * b[0], HEAD + b[1], -0.02); }
      put(g, ball(0.3, 18), clay('#A87452'), s * 1.3, HEAD + 0.62, -0.1, { s: [1.35, 0.62, 0.5], r: [0, 0, s * 0.35] });
    }
    return g;
  }
  function gearGinger() {
    const g = G(), b = clay(SUIT.ginger, { roughness: 0.85 }), ice = clay(SUIT.icing, { roughness: 0.4 });
    coat(g, b, 0.98, 0.56); sleeves(g, b, b); legs(g, b, b); hood(g, b, ice, 1.47);
    const wave = (r, y, n, amp, t = 0.055) => { const p = []; for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * PI * 2; p.push(V(cos(a) * r, y + sin(a * n) * amp, sin(a) * r)); } p.pop(); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), seg(110, 60), t, seg(8, 5), true); };
    put(g, wave(0.99, 0.8, 11, 0.09), ice);
    for (const s of [-1, 1]) { put(g, donut(0.31, 0.055), ice, s * 0.99, 1.25, 0.06, { r: [PI / 2, 0, 0] }).rotateY(s * 0.62); put(g, donut(0.34, 0.055), ice, s * 0.34, 0.5, 0.02, { r: [PI / 2, 0, 0] }); }
    [[1.72, COLOR.box], [1.38, COLOR.mint], [1.06, COLOR.box]].forEach(([y, c], i) => put(g, ball(0.14, 14), clay(c, { roughness: 0.3 }), 0, y, 0.76 + i * 0.1, { s: [1, 1, 0.7] }));
    for (const s of [-1, 1]) put(g, ball(0.17, 16), clay(s > 0 ? COLOR.box : COLOR.mint, { roughness: 0.3 }), s * 0.42, HEAD + 1.3, 0.42);
    return g;
  }
  function gearAngel() {
    const g = G(), w = clay(COLOR.white), gold = shiny(COLOR.gold);
    put(g, skirt(1.22, 1.5, 9, 0.07), w, 0, 0.5, 0); coat(g, w, 0.92, 0.8); sleeves(g, w); put(g, donut(0.74, 0.07), gold, 0, 1.5, 0, { r: [PI / 2, 0, 0], s: [1.06, 1.06, 1] });
    put(g, donut(0.74, 0.09), light(COLOR.gold, 1.5), 0, HEAD + 1.85, -0.1, { r: [PI / 2 - 0.12, 0, 0] });
    for (const s of [-1, 1]) for (const [x, y, L, r] of [[1.0, 2.35, 1.05, 0.55], [1.15, 1.95, 1.0, 0.2], [1.05, 1.58, 0.86, -0.15], [0.85, 1.28, 0.66, -0.5]]) put(g, ball(1, 20), w, s * x, y, -0.92 + (y - 1.9) * 0.05, { s: [L, 0.27, 0.13], r: [0, s * 0.25, s * r] });
    return g;
  }
  function gearSheep() {
    const g = G(), wool = clay(SUIT.wool, { roughness: 0.95 }), face = clay('#6E5A62');
    const fluff = (n, cx, cy, cz, rx, ry, rz, r, skip) => { for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, k = Math.sqrt(1 - y * y), a = i * 2.39996, x = cos(a) * k, z = sin(a) * k; if (skip && skip(x, y, z)) continue; put(g, ball(r + (i % 3) * 0.03, 12), wool, cx + x * rx, cy + y * ry, cz + z * rz); } };
    put(g, ball(1, 24), wool, 0, 1.25, 0, { s: [0.95, 0.85, 0.92] }); fluff(44, 0, 1.25, 0, 0.88, 0.75, 0.86, 0.27); sleeves(g, wool, face); legs(g, face, face);
    hood(g, wool, wool, 1.38); fluff(78, 0, HEAD + 0.08, -0.14, 1.3, 1.28, 1.26, 0.3, (x, y, z) => z > 0.42 && y < 0.6 || y < -0.8);
    for (const s of [-1, 1]) { put(g, ball(0.32, 18), face, s * 1.62, HEAD + 0.2, 0.12, { s: [1.35, 0.62, 0.45], r: [0, 0, -s * 0.4] }); const p = []; for (let i = 0; i < 12; i++) { const a = i / 11 * PI * 2.6, r = 0.36 - i * 0.02; p.push([s * (1.12 + i * 0.03), HEAD + 0.78 + cos(a) * r, 0.36 + sin(a) * r]); } put(g, tube(p, 0.11), clay('#D9B48A')); }
    return g;
  }
  function gearAlien() {   // 얼굴만 내민 외계인 옷. UFO가 가끔 데리러 온다
    const g = G(), skin = clay('#7CCB6B', { roughness: 0.5 }), deep = clay('#4E9C52', { roughness: 0.5 }), y = HEAD + 0.06;
    hood(g, skin, deep, 1.46, 2.2);
    put(g, lathe([[0.001, 0.5], [0.95, 0.5], [1.06, 0.6], [0.98, 0.95], [0.84, 1.35], [0.68, 1.8], [0.48, 2.1], [0.001, 2.14]]), skin); put(g, ball(0.6, 24), clay('#B9E6A0', { roughness: 0.55 }), 0, 1.2, 0.46, { s: [0.95, 1.05, 0.8] });
    for (const s of [-1, 1]) {
      // 팔은 끝이 뾰족한 별 모양, 다리는 아래로 퍼지는 나팔 모양
      put(g, tube([[s * 0.42, 1.85, 0], [s * 0.88, 1.48, 0.06], [s * 1.16, 1.08, 0.09]], 0.33), skin); put(g, ball(0.34, 20), skin, s * 1.16, 1.08, 0.09); put(g, new THREE.ConeGeometry(0.335, 0.8, seg(24, 12)), skin, s * 1.43, 0.8, 0.1, { r: [0, 0, s * -(PI - 0.77)] });
      put(g, lathe([[0.001, -0.02], [0.44, -0.02], [0.5, 0.08], [0.45, 0.42], [0.36, 0.76], [0.001, 0.84]], 28), skin, s * 0.46, 0, 0.13, { s: [1, 1, 1.32] }); put(g, donut(0.46, 0.07), deep, s * 0.46, 0.08, 0.13, { r: [PI / 2, 0, 0], s: [1, 1.32, 1] });
      for (let i = 0; i < 2; i++) put(g, ball(0.15 - i * 0.04, 12), deep, s * (0.98 + i * 0.2), y + 0.98 - i * 0.3, 0.28, { s: [1, 1, 0.6], r: [0, s * 1.1, s * -0.7] });
    }
    put(g, tube([[0, y + 1.36, -0.12], [0.05, y + 1.85, -0.12], [-0.14, y + 2.25, -0.12]], 0.075), deep); put(g, ball(0.3, 20), light('#C8FF7A', 1.5), -0.18, y + 2.44, -0.12, { s: [1.2, 0.85, 1] });
    return g;
  }
  function gearShades() {   // 외계인 안경: 바깥으로 치켜 올라간 커다란 검은 알
    const g = G(), green = clay('#35C93A', { roughness: 0.28, envMapIntensity: 1.2 }), black = clay('#17171F', { roughness: 0.08, envMapIntensity: 1.8 }), y = HEAD - 0.02;
    const drop = (w, h, C = THREE.Shape) => { const q = new C(); for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2, k = 1 - 0.2 * sin(a); q[i ? 'lineTo' : 'moveTo'](cos(a) * w * k, sin(a) * h); } return q; };
    for (const s of [-1, 1]) {
      const f = new THREE.Group(); f.position.set(s * 0.56, y, 1.24); f.rotation.set(0, s * 0.38, s * -0.42); g.add(f); const rim = drop(0.46, 0.66); rim.holes.push(drop(0.35, 0.54, THREE.Path));
      put(f, slab(rim, 0.15, 0.04), green); put(f, slab(drop(0.38, 0.57), 0.07, 0.03), black); put(f, pill(0.035, 0.2), light('#FFFFFF', 0.9), -0.12, 0.2, 0.08, { r: [0, 0, -0.5] });
      put(g, tube([[s * 1.02, y + 0.34, 1.04], [s * 1.27, y + 0.24, 0.55], [s * 1.31, y + 0.12, -0.1]], 0.085), green);
    }
    put(g, tube([[-0.24, y - 0.12, 1.3], [0, y - 0.04, 1.36], [0.24, y - 0.12, 1.3]], 0.075), green);
    return g;
  }
  function gearGhost() {   // 이불을 뒤집어쓴 유령. 바닥에서 떠 있다
    const g = G(), w = clay('#F6F4FF', { roughness: 0.75, side: THREE.DoubleSide }), ink = clay('#2B2747', { roughness: 0.3 }), y = HEAD + 0.02;
    const cloth = new THREE.LatheGeometry([[0.001, 4.68], [0.45, 4.62], [0.88, 4.42], [1.22, 4.02], [1.4, 3.5], [1.44, 3], [1.42, 2.45], [1.4, 1.9], [1.42, 1.4], [1.5, 0.95], [1.62, 0.5], [1.74, 0.12]].reverse().map(p => new THREE.Vector2(...p)), 72, PI), p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), h = p.getY(i), z = p.getZ(i), k = Math.max(0, (1.9 - h) / 1.8), a = Math.atan2(x, z), q = 1 + 0.075 * k * sin(a * 7); p.setXYZ(i, x * q, h + k * k * 0.24 * sin(a * 7 + 0.4), z * q - k * k * (z < 0 ? 0.5 : 0)); }
    cloth.computeVertexNormals(); put(g, cloth, w);
    for (const s of [-1, 1]) {
      put(g, ball(0.27, 22), ink, s * 0.47, y + 0.12, 1.36, { s: [0.85, 1.25, 0.35], r: [0, s * 0.33, s * -0.12] }); put(g, ball(0.07, 8), light('#FFFFFF', 1), s * 0.47 + 0.07, y + 0.26, 1.46); put(g, ball(0.2, 16), clay('#F3B8CC'), s * 0.86, y - 0.28, 1.16, { s: [1, 0.6, 0.3], r: [0, s * 0.65, 0] });
      put(g, tube([[s * 1.15, 2.1, 0.55], [s * 1.5, 2.12, 0.95], [s * 1.72, 1.78, 1.2]], 0.27), w); put(g, ball(0.27, 18), w, s * 1.72, 1.74, 1.21); for (const k of [-1, 1]) put(g, ball(0.13, 12), w, s * 1.72 + k * 0.15, 1.5, 1.24, { s: [0.9, 1.3, 0.9] });
    }
    put(g, tube([[-0.3, y - 0.52, 1.36], [-0.15, y - 0.42, 1.41], [0, y - 0.52, 1.42], [0.15, y - 0.42, 1.41], [0.3, y - 0.52, 1.36]], 0.045), ink);
    return g;
  }
  function gearUdon() {   // 머리에 얹은 컵우동
    const g = G(), h = new THREE.Group(), cup = clay('#FBF4E4', { roughness: 0.4 }), blue = clay('#2F4C8C', { roughness: 0.4 }), noodle = clay('#FFF3D2', { roughness: 0.3 }); h.position.set(0, HEAD + 0.98, -0.08); h.rotation.set(0.05, 0, -0.05); g.add(h);
    const R = v => 0.84 + v * 0.29; put(h, lathe([[0.001, 0], [0.78, 0], [0.84, 0.05], [1.21, 1.28], [1.36, 1.31], [1.38, 1.4], [1.33, 1.46], [1.2, 1.45], [1.16, 1.2]], 44), cup);
    for (const [v, t] of [[0.14, 0.1], [1.12, 0.08]]) put(h, new THREE.CylinderGeometry(R(v + t / 2) + 0.02, R(v - t / 2) + 0.02, t, seg(44, 22), 1, true), blue, 0, v, 0);
    put(h, new THREE.CylinderGeometry(1.17, 1.17, 0.05, seg(40, 20)), clay('#C98A3C', { roughness: 0.1, envMapIntensity: 1.3 }), 0, 1.28, 0);
    // 앞면 글자 "우동". 획을 컵의 둥근 면에 하나씩 붙인다
    const ink = (geo, u, v, rz = 0) => { const a = u / R(v), q = new THREE.Group(); q.position.set(sin(a) * (R(v) + 0.015), v, cos(a) * (R(v) + 0.015)); q.rotation.set(0, a, 0); h.add(q); put(q, geo, blue, 0, 0, 0, { r: [0.28, 0, rz] }); };
    ink(donut(0.105, 0.036), -0.33, 0.84); ink(pill(0.036, 0.42), -0.33, 0.62, PI / 2); ink(pill(0.036, 0.16), -0.33, 0.5);
    ink(pill(0.036, 0.26), 0.33, 0.93, PI / 2); ink(pill(0.036, 0.16), 0.2, 0.84); ink(pill(0.036, 0.26), 0.33, 0.76, PI / 2); ink(pill(0.036, 0.07), 0.33, 0.67); ink(pill(0.036, 0.42), 0.33, 0.6, PI / 2); ink(donut(0.085, 0.036), 0.33, 0.43);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 0.82; put(h, new THREE.TorusGeometry(0.17 + rnd(i) * 0.14, 0.075, 7, 12, 2.6 + rnd(i + 9) * 2.4), noodle, cos(a) * r, 1.34 + rnd(i + 5) * 0.08, sin(a) * r, { r: [PI / 2 + (rnd(i + 2) - 0.5) * 0.7, (rnd(i + 8) - 0.5) * 0.7, i] }); }
    put(h, rbox(0.72, 0.13, 0.62, 0.06), clay('#D9963F', { roughness: 0.75 }), 0.34, 1.5, -0.3, { r: [0.12, 0.5, -0.08] });
    for (const [x, z, t] of [[-0.45, 0.3, 0.2], [0.1, 0.55, -0.15]]) { const n = new THREE.Group(); n.position.set(x, 1.5, z); n.rotation.set(0.35, 0, t); h.add(n); put(n, new THREE.CylinderGeometry(0.25, 0.25, 0.1, seg(24, 14)), clay('#FFFFFF')); const sp = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * PI * 3.4, d = 0.02 + i / 16 * 0.15; sp.push([cos(a) * d, 0.055, sin(a) * d]); } put(n, tube(sp, 0.025), clay('#EE6E9A')); }
    for (let i = 0; i < 10; i++) put(h, donut(0.06, 0.026), clay('#5FA35A'), cos(i * 2.1) * (0.2 + rnd(i) * 0.7), 1.52, sin(i * 2.1) * (0.2 + rnd(i) * 0.7), { r: [PI / 2, 0, 0] });
    return g;
  }
  function gearGlasses() {   // 빨강 파랑 3D 안경
    const g = G(), black = clay('#1C1B26', { roughness: 0.25, envMapIntensity: 1.3 }), y = HEAD - 0.04;
    const pane = (w, h, r, C = THREE.Shape) => { const q = new C(), x = w / 2, v = h / 2; q.moveTo(-x + r, -v); q.lineTo(x - r, -v); q.quadraticCurveTo(x, -v, x, -v + r); q.lineTo(x, v - r); q.quadraticCurveTo(x, v, x - r, v); q.lineTo(-x + r, v); q.quadraticCurveTo(-x, v, -x, v - r); q.lineTo(-x, -v + r); q.quadraticCurveTo(-x, -v, -x + r, -v); return q; };
    for (const s of [-1, 1]) {
      const f = new THREE.Group(); f.position.set(s * 0.55, y, 1.2); f.rotation.y = s * 0.36; g.add(f); const rim = pane(1.06, 0.76, 0.2); rim.holes.push(pane(0.8, 0.52, 0.15, THREE.Path));
      put(f, slab(rim, 0.13, 0.03), black); put(f, slab(pane(0.84, 0.56, 0.15), 0.05, 0.01), light(s < 0 ? '#19BFE0' : '#F0322B', 0.85), 0, 0, -0.01); put(f, pill(0.03, 0.2), light('#FFFFFF', 0.95), -0.2, 0.1, 0.06, { r: [0, 0, -0.6] });
      put(g, tube([[s * 1.06, y + 0.2, 1.02], [s * 1.27, y + 0.18, 0.55], [s * 1.31, y + 0.12, -0.1]], 0.075), black);
    }
    put(g, rbox(0.26, 0.13, 0.14, 0.05), black, 0, y + 0.13, 1.32);
    return g;
  }
  function gearPerm() {
    const g = G(), m = clay(COLOR.hairGray, { roughness: 0.8 }), N = 84;
    for (let i = 0; i < N; i++) { const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = cos(a) * r, z = sin(a) * r; if (z > 0.2 && y < 0.5 || y < -0.62) continue; put(g, ball(0.36 + (i % 3) * 0.03, 13), m, x * 1.3, HEAD + 0.16 + y * 1.26, z * 1.24 - 0.14); }
    return g;
  }
  function gearLights() {
    const g = G(), p = [], turns = 3.6, n = 60, at = k => { const a = k * turns * PI * 2 + 0.6, y = 0.72 + k * 1.28, r = 1.0 + sin(k * PI) * 0.1 - k * 0.1; return [cos(a) * r, y + sin(a * 2.3) * 0.05, sin(a) * r]; };
    for (let i = 0; i <= n; i++) p.push(V(...at(i / n)));
    put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 120, 0.05, 6), clay('#2F6B57'));
    for (let i = 0; i < 24; i++) { const [x, y, z] = at((i + 0.5) / 24); put(g, ball(0.15, 12), light(BULBS[i % 4], 2.3), x * 1.07, y - 0.08, z * 1.07, { s: [0.85, 1.2, 0.85] }); }
    put(g, tube([[at(1)[0], 2, at(1)[2]], [1.25, 2.25, -0.5], [1.35, 1.7, -0.7], [1.2, 0.5, -0.9]], 0.05), clay('#2F6B57')); put(g, rbox(0.22, 0.3, 0.16, 0.05), clay(COLOR.navy), 1.2, 0.4, -0.9);
    return g;
  }

  function giftBox() {
    const g = new THREE.Group(), H = 8.6, S = 25.8, T = 0.9, wall = clay(COLOR.box, { roughness: 0.55 }), rim = clay(COLOR.boxRim), rb = clay(COLOR.gold, { roughness: 0.42 }), in2 = clay(COLOR.goldDeep, { roughness: 0.5 }), dot = clay('#F2C25A');
    const mid = -H / 2 + 1, e = S / 2 - T / 2;
    for (const [x, z, w, d] of [[0, e, S, T], [0, -e, S, T], [e, 0, T, S], [-e, 0, T, S]]) {
      put(g, rbox(w, H, d, 0.35), wall, x, mid, z);
      put(g, rbox(w + 0.35, 0.75, d + 0.35, 0.34), rim, x, 0.85, z);
    }
    const f = S / 2;
    for (const face of [0, 1]) {
      const q = new THREE.Group(); q.rotation.y = face * PI / 2; g.add(q);
      put(q, rbox(2.9, H + 0.1, 0.35, 0.14), rb, 0, mid, f + 0.02); put(q, rbox(2.9, 1, 0.5, 0.2), rb, 0, 0.88, f + 0.1);
      for (let r = 0; r < 3; r++) for (let c = -5; c <= 5; c++) {
        const x = c * 2.4 + (r % 2 ? 1.2 : 0); if (abs(x) < 2.2 || abs(x) > 12) continue;
        put(q, ball(0.36, 16), dot, x, -1 - r * 2.3, f - 0.04, { s: [1, 1, 0.32] });
      }
    }
    // 큰 리본
    const b = new THREE.Group(); b.position.set(0, -1.7, f + 0.75); g.add(b);
    const loop = new THREE.Shape(); loop.moveTo(0, 0); loop.bezierCurveTo(1.2, 2.6, 4.9, 3, 4.9, 0.4); loop.bezierCurveTo(4.9, -2, 1.4, -1.7, 0, 0);
    const hole = new THREE.Shape(); hole.moveTo(1.1, 0.2); hole.bezierCurveTo(1.9, 1.5, 3.7, 1.6, 3.7, 0.4); hole.bezierCurveTo(3.7, -0.8, 2, -0.8, 1.1, 0.2);
    const tail = polygon([[-0.35, 0], [0.55, 0], [2.1, -4.5], [0.95, -4.0], [0.2, -4.9]]);
    for (const s of [0, 1]) {
      const h = new THREE.Group(); h.rotation.y = s * PI; b.add(h);
      const ring = loop.clone(); ring.holes.push(hole);
      put(h, slab(ring, 1.5, 0.42, 22), rb, 0, 0, 0, { r: [0, 0, 0.08] }); put(h, slab(hole, 0.6, 0.1, 22), in2, 0, 0, s ? 0.25 : -0.25, { r: [0, 0, 0.08] });
      put(h, slab(tail, 0.4, 0.15), rb, 0.1, -0.2, s ? 0.4 : -0.4);
    }
    put(b, ball(0.98, 28), rb, 0, 0.05, 0.3, { s: [1, 0.95, 0.85] });
    return g;
  }

  /* ---------- 새해 마을 물건 ---------- */
  // 추녀 끝이 살짝 들린 기와지붕. 눈이 얇게 덮여 있다
  function eaves(w, d, rise, lift, thick) {
    const g = new THREE.PlaneGeometry(1, 1, 28, 20), a = g.attributes.position; g.rotateX(-PI / 2);
    for (let i = 0; i < a.count; i++) { const u = a.getX(i) * 2, v = a.getZ(i) * 2, t = 1 - abs(v), corner = Math.pow(abs(u), 4) * Math.pow(abs(v), 3); a.setXYZ(i, u * w / 2 * (1 - 0.13 * t), rise * Math.pow(t, 0.82) + lift * corner + lift * 0.4 * Math.pow(abs(u), 3), v * d / 2); }
    g.computeVertexNormals(); const under = g.clone(); { const p = under.attributes.position, ix = under.index.array; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - thick); for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; under.computeVertexNormals(); }
    return [g, under];
  }
  function hanok(wall, h) {
    const g = new THREE.Group(), w = 4.7, d = 3.4, H = 2.5 + (h - 3.8) * 0.45, f = d / 2, wood = clay(COLOR.wood), paper = light('#FFD58A', 1.15), tile = clay(COLOR.tile, { roughness: 0.6 }), dark = clay(COLOR.tileDark), snow = clay(COLOR.snow);
    put(g, rbox(w + 0.7, 0.5, d + 0.9, 0.12), clay('#B9B3BF'), 0, 0.25, 0); put(g, rbox(w, H, d, 0.08), clay(wall), 0, 0.4 + H / 2, 0);
    for (const x of [-w / 2, -w / 6, w / 6, w / 2]) put(g, new THREE.CylinderGeometry(0.14, 0.14, H, 10), wood, x, 0.4 + H / 2, f + 0.05);
    for (const y of [0.5, 0.3 + H]) put(g, rbox(w + 0.3, 0.22, 0.24, 0.05), wood, 0, y, f + 0.06);
    // 창호지 문
    for (const x of [-w / 3, 0, w / 3]) { put(g, rbox(1.15, H * 0.72, 0.12, 0.03), paper, x, 0.62 + H * 0.36, f + 0.02); for (const k of [-0.29, 0, 0.29]) put(g, rbox(0.055, H * 0.72, 0.06, 0.02), wood, x + k, 0.62 + H * 0.36, f + 0.1); for (const k of [0.2, 0.42, 0.64, 0.86]) put(g, rbox(1.15, 0.05, 0.06, 0.02), wood, x, 0.62 + H * 0.72 * k, f + 0.1); }
    const y = 0.35 + H, W = w + 1.9, D = d + 2.2, R = 1.75, [top, under] = eaves(W, D, R, 0.4, 0.24); put(g, top, tile, 0, y, 0); put(g, under, wood, 0, y, 0);
    // 기왓골
    for (let i = -7; i <= 7; i++) { const u = i / 7.6; for (const s of [-1, 1]) { const p = []; for (let k = 0; k <= 6; k++) { const v = k / 6 * 0.99, t = 1 - v; p.push([u * W / 2 * (1 - 0.13 * t), y + 0.05 + R * Math.pow(t, 0.82) + 0.4 * Math.pow(abs(u), 4) * Math.pow(v, 3) + 0.16 * Math.pow(abs(u), 3), s * v * D / 2]); } put(g, tube(p, 0.09), dark); } }
    const ridge = []; for (let k = -4; k <= 4; k++) ridge.push([k / 4 * W * 0.44, y + R + 0.12 + 0.24 * Math.pow(abs(k / 4), 3), 0]); put(g, tube(ridge, 0.22), dark); put(g, tube(ridge.map(([a, b, c]) => [a, b + 0.2, c]), 0.19), snow);
    const [cap, capUnder] = eaves(W * 0.95, D * 0.8, R * 0.76, 0.2, 0.14), sm = clay(COLOR.snow, { side: THREE.DoubleSide }); put(g, cap, sm, 0, y + R * 0.27 + 0.16, 0); put(g, capUnder, sm, 0, y + R * 0.27 + 0.16, 0); for (const q of [-1, 1]) for (let i = 0; i < 12; i++) put(g, ball(0.24, 10), snow, (i - 5.5) / 5.5 * W * 0.43, y + R * 0.27 + 0.13 + rnd(i + 3) * 0.05, q * D * 0.4, { s: [1.5, 0.62 + rnd(i) * 0.3, 0.9] });
    return g;
  }
  /* ---------- 마을 테두리: 돌담, 감나무, 장독, 볏짚, 장작 ---------- */
  // 돌을 쌓은 담. tiled면 흙담에 기와를 얹는다
  function stoneWall(len, tiled, k = 0) {
    const g = new THREE.Group(), H = 1.75, stones = ['#8C8790', '#A39C9C', '#777480', '#9A8B80', '#B0A79F'].map(c => clay(c, { roughness: 0.95 })), snow = clay(COLOR.snow); put(g, rbox(len, H, 0.62, 0.12), clay(tiled ? '#C9A47C' : '#7B6E68', { roughness: 0.95 }), 0, H / 2, 0);
    const rows = tiled ? 2 : 4; for (let r = 0; r < rows; r++) { let x = -len / 2 + 0.1, i = 0; while (x < len / 2 - 0.15) { const w = 0.36 + rnd(k * 97 + r * 31 + i) * 0.36, h = 0.44; for (const s of [-1, 1]) put(g, ball(1, 11), stones[(r * 3 + i + (s > 0 ? 1 : 0) + k) % 5], x + w / 2, 0.22 + r * 0.42, s * 0.27, { s: [w * 0.56, h * 0.54, 0.2], r: [0, 0, (rnd(i + r * 9 + k) - 0.5) * 0.3] }); x += w; i++; } }
    if (tiled) { const [top] = eaves(len + 0.3, 1.5, 0.42, 0.02, 0.1); put(g, top, clay(COLOR.tile), 0, H + 0.02, 0); for (let x = -len / 2; x <= len / 2; x += 0.42) for (const s of [-1, 1]) put(g, pill(0.075, 0.62), clay(COLOR.tileDark), x, H + 0.26, s * 0.38, { r: [PI / 2 - s * 0.53, 0, 0] }); }
    for (let x = -len / 2 + 0.2, i = 0; x < len / 2; x += 0.55, i++) put(g, ball(1, 14), snow, x, H + (tiled ? 0.44 : 0.06) + rnd(i + k) * 0.06, 0, { s: [0.46, 0.24 + rnd(i + k * 7) * 0.08, tiled ? 0.42 : 0.44] }); for (let x = -len / 2; x < len / 2; x += 0.9) put(g, ball(1, 12), snow, x + 0.3, 0.02, 0.42, { s: [0.62, 0.2, 0.36] });
    return g;
  }
  function persimmonTree(k = 0, bird = false) {   // 눈 쌓인 감나무
    const g = new THREE.Group(), bark = clay('#5B4540', { roughness: 0.95 }), snow = clay(COLOR.snow), fruit = [clay('#F2741B', { roughness: 0.35 }), clay('#F58B2A', { roughness: 0.35 }), clay('#E85F18', { roughness: 0.35 })], cal = clay('#7A7B45', { roughness: 0.8 }), R = i => rnd(i + k * 211); let n = 0;
    const limb = (pts, r) => { put(g, tube(pts, r), bark); if (r > 0.045) put(g, tube(pts.map(([x, y, z]) => [x, y + r * 0.72, z]), r * 0.74), snow); }, hang = (x, y, z) => { const s = 0.27 + R(n + 60) * 0.07; put(g, pill(0.02, 0.14), bark, x, y - 0.08, z); put(g, ball(s, 16), fruit[n % 3], x, y - 0.18 - s * 0.8, z, { s: [1, 0.86, 1] }); put(g, ball(s * 0.55, 10), cal, x, y - 0.17 - s * 0.05, z, { s: [1, 0.25, 1] }); put(g, ball(s * 0.72, 12), snow, x, y - 0.13 - s * 0.05, z, { s: [1.05, 0.42, 1.05] }); n++; };
    put(g, tube([[0, -0.1, 0], [0.16, 1.2, 0.05], [-0.18, 2.5, 0], [0.06, 3.8, 0.02]], 0.36), bark); put(g, tube([[0.1, 1.2, 0], [-0.14, 2.5, 0], [0.06, 4.0, 0]], 0.3), bark); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + k; put(g, tube([[cos(a) * 0.15, 0.4, sin(a) * 0.15], [cos(a) * 0.45, 0.1, sin(a) * 0.45], [cos(a) * 0.8, -0.05, sin(a) * 0.8]], 0.14), bark); } put(g, ball(1, 16), snow, 0, 0.02, 0, { s: [1.15, 0.24, 1.0] });
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * PI * 2 + R(i) * 0.7, L = 2.1 + R(i + 10) * 1.1, up = 1.1 + R(i + 20) * 1.3, y0 = 3.2 + (i % 3) * 0.32, at = (t, side = 0, lift = 0) => [cos(a) * L * t - sin(a) * side, y0 + up * Math.pow(t, 0.75) + 0.22 * sin(t * 6 + i) + lift, (sin(a) * L * t + cos(a) * side) * 0.72];
      limb([at(0), at(0.3, 0.12), at(0.62, -0.14), at(1, 0.08)], 0.155); for (let j = 0; j < 3; j++) { const t = 0.4 + j * 0.26, s = j % 2 ? 1 : -1, end = at(t + 0.24, s * (0.75 + R(i * 5 + j) * 0.5), 0.35 + R(i + j * 7) * 0.45), mid = at(t + 0.1, s * 0.4, 0.05); limb([at(t, 0.02), mid, end], 0.07); limb([mid, [mid[0] + 0.1, mid[1] + 0.35, mid[2] + s * 0.2], [mid[0] + 0.35 * cos(a), mid[1] + 0.7, mid[2] + s * 0.32]], 0.036); if (R(i * 7 + j + 30) > 0.12) hang(end[0], end[1], end[2]); if (R(i * 11 + j + 50) > 0.4) hang(...mid); } if (i % 2) hang(...at(1, 0.08));
    }
    if (bird) { const b = new THREE.Group(), ink = clay('#23222E', { roughness: 0.4 }), white = clay('#FBFAF6'), blue = clay('#2F5C9E', { roughness: 0.4 }), a = R(1) * 0.7 + 2 * PI / 7, L = 2.1 + R(11) * 1.1; b.position.set(cos(a) * L * 0.5, 3.52 + 1.55, sin(a) * L * 0.36); b.rotation.y = 0.5; b.scale.setScalar(1.15); g.add(b); put(b, ball(0.34, 18), ink, 0, 0.2, 0, { s: [0.82, 0.85, 1.15], r: [-0.35, 0, 0] }); put(b, ball(0.27, 16), white, 0, 0.12, 0.13, { s: [0.85, 0.85, 1] }); put(b, ball(0.23, 16), ink, 0, 0.55, 0.26); put(b, new THREE.ConeGeometry(0.06, 0.24, 8), ink, 0, 0.54, 0.54, { r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) { put(b, ball(0.2, 12), blue, s * 0.27, 0.2, -0.1, { s: [0.3, 0.75, 1.3], r: [-0.4, 0, 0] }); put(b, ball(0.03, 8), white, s * 0.13, 0.6, 0.43); } put(b, rbox(0.17, 0.06, 0.85, 0.02), ink, 0, -0.02, -0.68, { r: [0.35, 0, 0] }); }
    return g;
  }
  function jarCrowd(k = 0) {   // 옹기종기 모인 장독. 자리와 크기가 조금씩 다르다
    const g = new THREE.Group(), glazeJar = ['#6E4032', '#7B4A35', '#5C3429'].map(c => clay(c, { roughness: 0.28, envMapIntensity: 0.95 })), lid = clay('#50302A', { roughness: 0.35 }), ring = clay('#8C5A44', { roughness: 0.4 }), snow = clay(COLOR.snow);
    [[-1.35, -0.45, 1.35], [-0.25, -0.55, 1.6], [0.95, -0.4, 1.4], [1.95, -0.2, 1.05], [-0.8, 0.5, 0.95], [0.3, 0.6, 1.1], [1.25, 0.65, 0.75], [-1.75, 0.45, 0.65]].forEach(([x, z, s], i) => { if ((i + k) % 8 === 7) return; const q = new THREE.Group(); q.position.set(x + (rnd(i + k * 9) - 0.5) * 0.2, 0, z + (rnd(i + k * 5) - 0.5) * 0.16); q.scale.setScalar(s * (0.9 + rnd(i + k * 3) * 0.2)); g.add(q); put(q, lathe([[0.001, 0], [0.34, 0], [0.58, 0.5], [0.64, 0.86], [0.55, 1.2], [0.42, 1.38], [0.47, 1.46], [0.001, 1.46]], 26), glazeJar[(i + k) % 3]); for (const [r, h] of [[0.635, 0.76], [0.585, 1.12]]) put(q, donut(r, 0.016), ring, 0, h, 0, { r: [PI / 2, 0, 0] }); put(q, lathe([[0.001, 1.66], [0.14, 1.64], [0.56, 1.52], [0.57, 1.45], [0.001, 1.44]], 24), lid); put(q, ball(0.54, 18), snow, 0, 1.6, 0, { s: [1.02, 0.42 + rnd(i + k) * 0.12, 1.02] }); });
    for (let i = 0; i < 6; i++) put(g, ball(1, 12), snow, -1.7 + i * 0.75, 0, 1.0 - (i % 2) * 0.15, { s: [0.6, 0.15, 0.34] }); return g;
  }
  function strawStack() {   // 볏짚단
    const g = new THREE.Group(), straw = clay(COLOR.straw, { roughness: 0.98 }), tie = clay('#A87F3F', { roughness: 0.95 }), snow = clay(COLOR.snow); put(g, lathe([[0.001, 0], [1.0, 0], [1.12, 0.35], [1.02, 0.95], [0.66, 1.55], [0.001, 1.95]], 30), straw); for (const [r, h] of [[1.1, 0.45], [0.98, 1.02]]) put(g, donut(r, 0.055), tie, 0, h, 0, { r: [PI / 2, 0, 0] }); put(g, lathe([[0.74, 1.4], [0.84, 1.42], [0.62, 1.78], [0.3, 2.08], [0.001, 2.14]], 26), snow); return g;
  }
  function firewood() {   // 장작더미
    const g = new THREE.Group(), bark = clay('#6B4A36', { roughness: 0.95 }), cut = clay('#D9AE78', { roughness: 0.85 }), snow = clay(COLOR.snow); for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r % 2); i++) { const x = (i - (5 - (r % 2)) / 2) * 0.44, y = 0.22 + r * 0.38; put(g, new THREE.CylinderGeometry(0.21, 0.21, 1.1, 10), bark, x, y, 0, { r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.165, 0.165, 0.03, 10), cut, x, y, s * 0.555, { r: [PI / 2, 0, 0] }); } for (let i = 0; i < 5; i++) put(g, ball(1, 12), snow, (i - 2) * 0.5, 1.6, 0, { s: [0.42, 0.2, 0.6] }); return g;
  }
  function koreanPine(k = 0) {   // 소나무: 붉은 줄기가 구불구불하고 잎은 납작한 구름처럼 층층이
    const g = new THREE.Group(), bark = clay('#8A5442', { roughness: 0.95 }), green = [clay('#2F6B52', { roughness: 0.9 }), clay('#3A7D5E', { roughness: 0.9 })], snow = clay(COLOR.snow), R = i => rnd(i + k * 57), s = k % 2 ? -1 : 1; put(g, tube([[0, -0.1, 0], [s * 0.35, 1.2, 0.1], [s * -0.2, 2.6, 0], [s * 0.3, 3.9, -0.1], [0, 5.0, 0]], 0.27), bark); put(g, ball(1, 14), snow, 0, 0, 0, { s: [1.1, 0.22, 1] });
    [[1.35, 2.75, 0.3, 1.25], [-1.45, 3.3, -0.1, 1.35], [0.95, 3.95, -0.35, 1.2], [-0.8, 4.5, 0.25, 1.15], [0.15, 5.25, 0, 1.35]].forEach(([x, y, z, r], i) => { x *= s; if (i < 4) put(g, tube([[x * 0.08, y - 0.45, 0], [x * 0.5, y - 0.2, z * 0.5], [x, y - 0.05, z]], 0.11), bark); for (let j = 0; j < 6; j++) { const a = j / 6 * PI * 2 + i, q = r * (0.52 + R(i * 6 + j) * 0.12); put(g, ball(1, 14), green[(i + j) % 2], x + cos(a) * r * 0.62, y + (R(j + i) - 0.5) * 0.1, z + sin(a) * r * 0.5, { s: [q, 0.34, q * 0.85] }); put(g, ball(1, 13), snow, x + cos(a) * r * 0.58, y + 0.2, z + sin(a) * r * 0.46, { s: [q * 0.84, 0.24, q * 0.72] }); } put(g, ball(1, 16), green[i % 2], x, y + 0.12, z, { s: [r * 0.78, 0.42, r * 0.66] }); put(g, ball(1, 16), snow, x, y + 0.32, z, { s: [r * 0.68, 0.3, r * 0.56] }); }); return g;
  }
  function hearth() {   // 불 때는 아궁이: 가마솥 두 개, 아궁이 안의 불, 굴뚝 두 개
    const g = new THREE.Group(), mud = clay('#C98F5E', { roughness: 0.97 }), burnt = clay('#8A5E42', { roughness: 0.97 }), dark = clay('#1D1614', { roughness: 1 }), iron = clay('#26262B', { roughness: 0.3, metalness: 0.35, envMapIntensity: 1.1 }), wood = clay('#6B4632', { roughness: 0.95 }), cut = clay('#D9AE78'), ember = light('#FF6A1E', 2.2), snow = clay(COLOR.snow);
    // 몸통: 두 개의 아궁이 구멍을 뚫은 앞면
    const f = polygon([[-2.35, 0], [2.35, 0], [2.2, 1.25], [1.95, 1.4], [-1.95, 1.4], [-2.2, 1.25]]); for (const x of [-1.08, 1.08]) { const h = new THREE.Path(); h.moveTo(x - 0.52, 0.02); h.lineTo(x + 0.52, 0.02); h.lineTo(x + 0.48, 0.68); h.quadraticCurveTo(x, 1.0, x - 0.48, 0.68); h.closePath(); f.holes.push(h); } put(g, slab(f, 0.62, 0.1), mud, 0, 0, 0.95); put(g, rbox(4.6, 1.38, 1.9, 0.3), mud, 0, 0.69, -0.28); put(g, rbox(4.3, 0.2, 2.5, 0.1), mud, 0, 1.36, 0);
    for (const x of [-1.08, 1.08]) {
      put(g, rbox(1.0, 0.86, 0.1, 0.02), dark, x, 0.44, 0.7); put(g, tube([[x - 0.55, 0.6, 1.28], [x, 1.02, 1.29], [x + 0.55, 0.6, 1.28]], 0.075), burnt); put(g, ball(0.4, 16), ember, x, 0.08, 0.86, { s: [1.05, 0.22, 0.4] }); for (const [a, b, h, r] of [[0, 0, 0.62, 0.2], [-0.2, 0.03, 0.44, 0.15], [0.21, 0.02, 0.48, 0.15], [0.09, 0.08, 0.34, 0.12]]) put(g, lathe([[0.001, 0], [r * 0.8, h * 0.1], [r, h * 0.3], [r * 0.62, h * 0.65], [0.001, h]], 14), a ? FLAME : light('#FFD257', 2.2), x + a, 0.1, 0.92 + b, { s: [1, 1, 0.6] }); for (const [a, t] of [[-0.2, 0.3], [0.16, -0.25], [0, 0.05]]) { put(g, new THREE.CylinderGeometry(0.085, 0.095, 1.0, 10), wood, x + a, 0.1, 1.42, { r: [PI / 2, 0, t] }); put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), cut, x + a - Math.sin(t) * 0.5, 0.1, 1.42 + Math.cos(t) * 0.51, { r: [PI / 2, 0, t] }); }
      // 가마솥
      put(g, lathe([[0.95, 1.4], [1.0, 1.52], [0.98, 1.62], [0.92, 1.66], [0.6, 1.86], [0.2, 1.95], [0.001, 1.96]], 40), iron, x, 0, 0); for (const [r, y] of [[0.98, 1.6], [0.72, 1.79], [0.46, 1.9]]) put(g, donut(r, 0.018), clay('#3C3C44', { roughness: 0.3 }), x, y, 0, { r: [PI / 2, 0, 0] }); put(g, lathe([[0.001, 1.94], [0.06, 1.95], [0.05, 2.08], [0.12, 2.2], [0.1, 2.25], [0.001, 2.26]], 16), iron, x, 0, 0); put(g, new THREE.CylinderGeometry(0.2, 0.24, 1.0, 16), burnt, x * 0.38, 1.85, -1.0); put(g, new THREE.CylinderGeometry(0.23, 0.22, 0.24, 16), clay('#4A3A36', { roughness: 0.9 }), x * 0.38, 2.42, -1.0); put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), dark, x * 0.38, 2.545, -1.0);
    }
    for (const [x, z, a, b] of [[-2.05, -0.7, 0.4, 0.3], [2.05, -0.75, 0.42, 0.34], [-1.9, 0.75, 0.3, 0.22]]) put(g, ball(1, 14), snow, x, 1.46, z, { s: [a, 0.13, b] }); return g;
  }
  function kennel() {   // 개집과 그 앞의 누렁이
    const g = new THREE.Group(), wall = clay('#A9B5B0', { roughness: 0.85 }), seam = clay('#8D9A95'), white = clay('#F7F7F4'), roofM = clay('#8E3B33', { roughness: 0.95 }), roof2 = clay('#762F29', { roughness: 0.95 }), dark = clay('#2B2524', { roughness: 1 }), snow = clay(COLOR.snow), W = 1.15, H = 1.45, D = 2.1, T = 1.15;
    const f = polygon([[-W, 0], [W, 0], [W, H], [0, H + T], [-W, H]]); put(g, slab(f, D, 0.04), wall, 0, 0.18, 0); for (let i = 1; i < 6; i++) { for (const s of [-1, 1]) put(g, rbox(0.03, 0.025, D, 0.01), seam, s * (W + 0.005), 0.18 + i * 0.24, 0); if (i < 7) for (const s of [-1, 1]) put(g, rbox(0.36, 0.025, 0.03, 0.01), seam, s * 0.9, 0.18 + i * 0.24, D / 2 + 0.005); }
    put(g, slab(archShape(1.36, 1.55), 0.1, 0.03), white, 0, 0.2, D / 2 + 0.03); put(g, slab(archShape(1.1, 1.4), 0.08, 0.02), dark, 0, 0.22, D / 2 + 0.07); for (const x of [-W, W]) for (const z of [-D / 2, D / 2]) { put(g, rbox(0.14, H + 0.05, 0.14, 0.03), white, x, 0.18 + H / 2, z); put(g, rbox(0.2, 0.2, 0.2, 0.05), dark, x, 0.08, z); }
    const a = Math.atan2(T, W), L = Math.hypot(T, W) + 0.42; for (const s of [-1, 1]) { const q = new THREE.Group(); q.position.set(0, 0.18 + H + T + 0.07, 0); q.rotation.z = s * -a; g.add(q); put(q, rbox(L, 0.09, D + 0.6, 0.03), roofM, s * L / 2, 0, 0); for (const t of [0.34, 0.67]) put(q, rbox(0.03, 0.02, D + 0.6, 0.008), roof2, s * L * t, 0.05, 0); for (const z of [-1, 1]) put(q, rbox(L + 0.04, 0.15, 0.09, 0.03), white, s * L / 2, 0, z * (D / 2 + 0.3)); put(q, rbox(L * 0.72, 0.17, D + 0.34, 0.08), snow, s * L * 0.38, 0.1, 0); for (let i = 0; i < 6; i++) put(q, ball(1, 11), snow, s * L * 0.74, 0.08, (i - 2.5) * 0.43, { s: [0.2, 0.1 + rnd(i) * 0.05, 0.26] }); } put(g, pill(0.15, D + 0.2), snow, 0, 0.18 + H + T + 0.17, 0, { r: [PI / 2, 0, 0] });
    // 누렁이
    const d = new THREE.Group(), fur = clay('#D9A05B', { roughness: 0.95 }), pale = clay('#F6E7CC', { roughness: 0.95 }), ink = clay('#2A2224', { roughness: 0.35 }), red = clay('#D9382E'); d.position.set(0.95, 0, D / 2 + 0.95); d.rotation.y = -0.35; d.scale.setScalar(1.05); g.add(d); put(d, ball(0.42, 22), fur, 0, 0.42, -0.12, { s: [0.92, 1.1, 1], r: [-0.25, 0, 0] }); put(d, ball(0.3, 18), pale, 0, 0.45, 0.13, { s: [0.8, 1.05, 0.7] });
    for (const s of [-1, 1]) { put(d, pill(0.105, 0.34), fur, s * 0.18, 0.25, 0.22); put(d, ball(0.13, 14), pale, s * 0.18, 0.08, 0.3, { s: [1, 0.65, 1.3] }); put(d, ball(0.21, 16), fur, s * 0.33, 0.2, -0.1, { s: [0.75, 0.9, 1.3] }); put(d, new THREE.ConeGeometry(0.13, 0.27, 14), fur, s * 0.24, 1.33, 0.02, { r: [0, 0, s * -0.3] }); put(d, new THREE.ConeGeometry(0.075, 0.17, 12), clay('#F0A7A0'), s * 0.235, 1.31, 0.075, { r: [0, 0, s * -0.3] }); put(d, ball(0.052, 12), ink, s * 0.15, 1.06, 0.37); put(d, ball(0.07, 12), pale, s * 0.15, 1.17, 0.33, { s: [1, 0.6, 0.5] }); }
    put(d, ball(0.4, 26), fur, 0, 1.0, 0.03, { s: [1.05, 0.95, 0.95] }); put(d, ball(0.21, 18), pale, 0, 0.9, 0.34, { s: [1.1, 0.8, 0.95] }); put(d, ball(0.075, 14), ink, 0, 0.98, 0.54, { s: [1.25, 0.9, 0.8] }); put(d, ball(0.075, 12), clay('#EE7F86'), 0, 0.79, 0.49, { s: [0.9, 1.1, 0.4] }); put(d, donut(0.29, 0.05), red, 0, 0.68, 0.05, { r: [PI / 2 + 0.2, 0, 0] }); put(d, ball(0.065, 12), shiny(COLOR.gold), 0, 0.6, 0.34); put(d, tube([[0, 0.3, -0.48], [0.05, 0.55, -0.68], [0.02, 0.82, -0.62], [-0.02, 0.86, -0.46]], 0.1), fur);
    put(g, lathe([[0.001, 0.02], [0.3, 0.02], [0.36, 0.2], [0.3, 0.2], [0.27, 0.1], [0.001, 0.1]], 22), clay('#C9CDD6', { roughness: 0.3, metalness: 0.4 }), -0.85, 0, D / 2 + 0.7); put(g, ball(0.24, 14), clay('#9A6840', { roughness: 0.95 }), -0.85, 0.12, D / 2 + 0.7, { s: [1, 0.45, 1] }); return g;
  }
  function lantern() {   // 청사초롱
    const g = new THREE.Group(), wood = clay(COLOR.wood), gold = clay(COLOR.gold);
    put(g, new THREE.CylinderGeometry(0.3, 0.42, 0.35, 12), clay('#B9B3BF'), 0, 0.17, 0); put(g, new THREE.CylinderGeometry(0.09, 0.11, 4.9, 10), wood, 0, 2.5, 0); put(g, tube([[0, 4.75, 0], [0.35, 5.05, 0], [0.95, 4.95, 0]], 0.08), wood);
    put(g, new THREE.CylinderGeometry(0.52, 0.52, 0.72, 20), light('#F0483A', 1.25), 0.95, 4.05, 0); put(g, new THREE.CylinderGeometry(0.52, 0.52, 0.52, 20), light('#2F62C9', 1.25), 0.95, 3.43, 0);
    for (const y of [4.44, 3.14]) put(g, new THREE.CylinderGeometry(0.42, 0.56, 0.12, 20), gold, 0.95, y, 0); put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), wood, 0.95, 4.7, 0); put(g, new THREE.ConeGeometry(0.13, 0.5, 10), clay(COLOR.box), 0.95, 2.8, 0);
    put(g, ball(0.2, 12), clay(COLOR.snow), 0, 4.98, 0, { s: [1, 0.6, 1] });
    return g;
  }
  function jars() {   // 장독대
    const g = new THREE.Group(), m = clay(COLOR.jar, { roughness: 0.3, envMapIntensity: 0.9 }), lid = clay('#5A3328', { roughness: 0.35 }), snow = clay(COLOR.snow);
    put(g, rbox(4.4, 0.35, 3.2, 0.12), clay('#B9B3BF'), 0, 0.17, 0);
    for (const [x, z, k] of [[-1.25, -0.6, 1.2], [0.15, -0.7, 1.35], [1.4, -0.55, 1.1], [-0.7, 0.75, 0.8], [0.5, 0.8, 0.9], [1.5, 0.8, 0.65]]) { const q = new THREE.Group(); q.position.set(x, 0.33, z); q.scale.setScalar(k); g.add(q); put(q, lathe([[0.001, 0], [0.36, 0], [0.6, 0.6], [0.62, 1.0], [0.46, 1.35], [0.5, 1.42], [0.001, 1.42]], 28), m); put(q, lathe([[0.001, 1.62], [0.16, 1.6], [0.56, 1.47], [0.56, 1.4], [0.001, 1.4]], 28), lid); put(q, ball(0.5, 18), snow, 0, 1.55, 0, { s: [1, 0.36, 1] }); }
    return g;
  }
  function bundle(c, tie, w = 1.3) {   // 보자기로 싼 선물
    const g = new THREE.Group(), a = clay(c, { roughness: 0.5 }), b = clay(tie, { roughness: 0.5 }), h = w * 0.72; put(g, rbox(w, h, w, 0.2), a, 0, h / 2, 0); put(g, new THREE.ConeGeometry(w * 0.62, w * 0.4, 4), a, 0, h + w * 0.1, 0, { r: [0, PI / 4, 0] });
    for (let i = 0; i < 4; i++) { const q = new THREE.Group(); q.rotation.y = i * PI / 2 + PI / 4; q.position.y = h + w * 0.28; g.add(q); put(q, ball(1, 16), b, 0, w * 0.1, w * 0.26, { s: [w * 0.15, w * 0.09, w * 0.3], r: [-0.5, 0, 0] }); } put(g, ball(w * 0.13, 14), b, 0, h + w * 0.32, 0);
    return g;
  }
  function bundles(k) {
    const g = new THREE.Group(), P = [['#E9668B', '#F8D7A0'], [COLOR.silk, '#F4B9C4'], ['#F2B84B', '#D9483B'], ['#7C6BC4', '#F2D06B'], ['#4FA27A', '#F8E7C0']];
    [[0, 0, 0, 1.7, 0.2], [1.5, 0, 0.4, 1.3, -0.4], [-1.45, 0, 0.35, 1.35, 0.5], [0.3, 0, 1.45, 1.1, 0.1], [0.05, 1.6, 0, 1.05, 0.7]].forEach(([x, y, z, w, t], i) => { const b = bundle(...P[(i + k * 2) % 5], w); b.position.set(x, y, z); b.rotation.y = t; g.add(b); });
    return g;
  }
  function sotdae() {   // 솟대
    const g = new THREE.Group(), wood = clay(COLOR.wood); put(g, ball(0.5, 14), clay('#B9B3BF'), 0, 0.12, 0, { s: [1.3, 0.6, 1.3] }); put(g, tube([[0, 0, 0], [0.06, 1.8, 0], [-0.04, 3.6, 0], [0, 5, 0]], 0.1), wood);
    put(g, ball(0.34, 18), wood, 0, 5.18, 0, { s: [1.7, 0.75, 0.8] }); put(g, tube([[0.4, 5.2, 0], [0.6, 5.5, 0], [0.72, 5.62, 0]], 0.1), wood); put(g, new THREE.ConeGeometry(0.09, 0.34, 10), clay(COLOR.gold), 0.92, 5.64, 0, { r: [0, 0, -PI / 2] }); put(g, ball(0.24, 12), clay(COLOR.snow), -0.05, 5.4, 0, { s: [1.6, 0.4, 0.8] });
    return g;
  }
  function feast() {   // 평상 위의 떡국상
    const g = new THREE.Group(), wood = clay('#A8713F'), dark = clay(COLOR.wood), white = clay(COLOR.white, { roughness: 0.3 }); put(g, rbox(4.6, 0.3, 3, 0.08), wood, 0, 0.95, 0); for (const x of [-2, 2]) for (const z of [-1.2, 1.2]) put(g, rbox(0.3, 0.9, 0.3, 0.05), dark, x, 0.42, z);
    put(g, rbox(2.6, 0.18, 1.7, 0.08), dark, 0, 1.75, 0); for (const x of [-1, 1]) for (const z of [-0.6, 0.6]) put(g, rbox(0.16, 0.7, 0.16, 0.04), dark, x, 1.4, z);
    for (const x of [-0.65, 0.65]) { put(g, lathe([[0.001, 0], [0.24, 0], [0.42, 0.34], [0.46, 0.36], [0.4, 0.3], [0.001, 0.28]], 24), white, x, 1.84, 0.3); put(g, new THREE.CylinderGeometry(0.38, 0.38, 0.03, 22), clay('#F7E9CC', { roughness: 0.2 }), x, 2.13, 0.3); for (let i = 0; i < 6; i++) put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), white, x + cos(i * 1.05) * 0.2, 2.17, 0.3 + sin(i * 1.05) * 0.2, { r: [0.2, 0, 0.2] }); put(g, rbox(0.24, 0.04, 0.05, 0.02), clay('#F2C94C'), x, 2.2, 0.3); put(g, rbox(0.05, 0.04, 0.24, 0.02), clay('#3E6B4A'), x, 2.21, 0.3); }
    for (const [x, c] of [[-0.8, '#C9382E'], [0, '#E8862E'], [0.8, '#F3E2B8']]) for (const [a, b, y] of [[-0.13, 0, 0], [0.13, 0, 0], [0, 0.05, 0.2]]) put(g, ball(0.16, 14), clay(c, { roughness: 0.35 }), x + a, 1.98 + y, -0.42 + b);
    return g;
  }
  function gatman() {   // 갓 쓴 눈사람
    const g = new THREE.Group(), snow = clay(COLOR.snow), navy = clay(COLOR.navy), hat = clay('#2A2733', { roughness: 0.45 });
    put(g, ball(1.25, 36), snow, 0, 1.08, 0, { s: [1, 0.94, 1] }); put(g, ball(0.9, 32), snow, 0, 2.72, 0); put(g, donut(0.68, 0.19), clay(COLOR.silk), 0, 2.05, 0, { r: [PI / 2, 0, 0] });
    put(g, new THREE.ConeGeometry(0.15, 0.6, 16), clay(COLOR.goldDeep), 0, 2.68, 1.1, { r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) { put(g, ball(0.11, 12), navy, s * 0.32, 2.9, 0.81); put(g, tube([[s * 1.05, 1.5, 0], [s * 1.6, 1.9, 0.1], [s * 1.95, 2.35, 0.1]], 0.08), clay(COLOR.trunk)); put(g, tube([[s * 0.8, 3.3, 0.2], [s * 0.72, 2.6, 0.6], [s * 0.1, 1.95, 0.85]], 0.035), hat); }
    for (const y of [1.55, 1.1]) put(g, ball(0.13, 12), clay(COLOR.box), 0, y, 1.2); put(g, new THREE.CylinderGeometry(1.6, 1.62, 0.08, 40), hat, 0, 3.38, 0); put(g, new THREE.CylinderGeometry(0.58, 0.68, 0.95, 32), hat, 0, 3.86, 0);
    return g;
  }

  /* ---------- 새해 옷 ---------- */
  // 누빔 두루마기와 털 귀도리. 세로 누빔 줄을 옷 모양을 따라 붙인다
  function quilt(g, mat, line, pts, n) {
    put(g, lathe(pts, 44), mat); const run = pts.slice(2).map(([r, y]) => [r + 0.004, y]);
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI * 2; put(g, tube(run.map(([r, y]) => [sin(a) * r, y, cos(a) * r]), 0.017), line); }
  }
  function furHood(g, mat, line, fur) {
    hood(g, mat, fur, 1.46, 2.12); const y = HEAD + 0.06;
    for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2; const [u, v, q] = RIM(a); put(g, ball(0.25 + rnd(i) * 0.04, 12), fur, u * 1.02, HEAD + v * 1.02, q + 0.05); }
    for (let i = -4; i <= 4; i++) { const u = i * 0.3, p = []; for (let k = 0; k <= 8; k++) { const t = 1.62 + k / 8 * 1.2, q = Math.sqrt(1.475 * 1.475 - u * u); p.push([u, y + sin(t) * q, -0.12 + cos(t) * q]); } put(g, tube(p, 0.017), line); }
    put(g, lathe([[1.34, 2.55], [1.22, 2.2], [1.12, 1.92], [1.04, 1.9], [1.0, 2.2]], 36), mat, 0, 0, -0.16); put(g, donut(1.08, 0.13), fur, 0, 1.94, -0.16, { r: [PI / 2, 0, 0] });
  }
  function cuffs(g, fur) { for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; put(g, ball(0.13, 10), fur, s * 1.05 + cos(a) * 0.25 * 0.82, 1.17 - s * cos(a) * 0.25 * -0.57 * -1, 0.06 + sin(a) * 0.25, { part: 'arm' }); } }
  function brooch(g, x, y, z) { put(g, new THREE.CylinderGeometry(0.15, 0.15, 0.06, 18), clay('#8FD0CE', { roughness: 0.3 }), x, y, z, { r: [PI / 2 - 0.25, 0, 0] }); flower(g, x + 0.02, y + 0.02, z + 0.06, '#FFFFFF', [-0.25, 0.1, 0]); put(g, ball(0.06, 10), clay('#E8443A'), x + 0.12, y - 0.13, z + 0.06); }
  function gearHanbokM(g = G()) {   // 파란 누빔 두루마기, 남보라 바지, 갈색 털 귀도리
    const blue = clay('#6D8DC6', { roughness: 0.42 }), line = clay('#5674AC', { roughness: 0.5 }), tie = clay('#9DB8E2', { roughness: 0.4 }), fur = clay('#B59C94', { roughness: 1 }), pants = clay('#43365C'), black = clay('#23202B', { roughness: 0.4 }), white = clay(COLOR.white);
    quilt(g, blue, line, [[0.001, 0.62], [1.2, 0.62], [1.27, 0.68], [1.14, 1.05], [0.94, 1.45], [0.76, 1.82], [0.5, 2.1]], 34); sleeves(g, blue); cuffs(g, fur);
    for (const s of [-1, 1]) { put(g, pill(0.38, 0.2), pants, s * 0.38, 0.55, 0, { part: 'leg' }); put(g, donut(0.29, 0.06), clay('#5B4B7C'), s * 0.36, 0.4, 0.02, { r: [PI / 2, 0, 0], part: 'leg' }); put(g, ball(0.42, 20), black, s * 0.36, 0.2, 0.15, { s: [0.88, 0.55, 1.3], part: 'leg' }); put(g, donut(0.26, 0.055), white, s * 0.36, 0.33, 0.06, { r: [PI / 2, 0, 0], part: 'leg' }); put(g, ball(0.1, 10), white, s * 0.36, 0.3, 0.62, { s: [1, 0.6, 0.6], part: 'leg' }); }
    put(g, tube([[-0.36, 2.06, 0.44], [0, 1.72, 0.82], [0.34, 1.4, 0.93]], 0.095), tie); put(g, tube([[0.36, 2.06, 0.44], [0.1, 1.84, 0.72]], 0.095), tie);
    put(g, rbox(0.62, 0.15, 0.07, 0.03), tie, 0.42, 1.38, 0.93, { r: [-0.3, 0.42, 0] }); for (const [x, l] of [[0.1, 0.42], [0.28, 0.62]]) put(g, tube([[x, 1.36, 0.99], [x - 0.02, 1.0, 1.14], [x + 0.02, 1.36 - l - 0.1, 1.26]], 0.07), tie);
    topPart(g, h => furHood(h, blue, line, fur)); brooch(g, 0.5, 1.72, 0.78); return g;
  }
  function gearHanbokF(g = G()) {   // 하얀 누빔 두루마기, 진분홍 치마, 하얀 털 귀도리
    const white = clay('#FBF6EF', { roughness: 0.4 }), line = clay('#DDD2CB', { roughness: 0.5 }), fur = clay('#F3E4DF', { roughness: 1 }), pink = clay('#E8265F', { roughness: 0.42 }), deep = clay('#C91A4E', { roughness: 0.45 }), red = clay('#D93A3A', { roughness: 0.4 }), tie = clay('#F2B9CB', { roughness: 0.4 });
    put(g, lathe([[0.001, 0.16], [1.5, 0.16], [1.58, 0.24], [1.5, 0.5], [1.3, 0.85], [1.1, 1.05], [0.001, 1.06]], 44), pink); for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; put(g, tube([[sin(a) * 1.4, 0.7, cos(a) * 1.4], [sin(a) * 1.53, 0.45, cos(a) * 1.53], [sin(a) * 1.59, 0.22, cos(a) * 1.59]], 0.035), deep); }
    quilt(g, white, line, [[0.001, 0.58], [1.42, 0.58], [1.5, 0.64], [1.32, 1.0], [1.03, 1.42], [0.78, 1.82], [0.5, 2.1]], 38); sleeves(g, white); cuffs(g, fur);
    for (const s of [-1, 1]) put(g, ball(0.4, 20), red, s * 0.38, 0.2, 0.95, { s: [0.85, 0.5, 1.4] });
    put(g, tube([[0.36, 2.06, 0.44], [0, 1.72, 0.84], [-0.36, 1.4, 0.98]], 0.09), line); put(g, tube([[-0.36, 2.06, 0.44], [-0.1, 1.84, 0.74]], 0.09), line); for (const [x, l] of [[-0.44, 0.3], [-0.3, 0.45]]) put(g, tube([[x, 1.36, 1.0], [x - 0.02, 1.1, 1.18], [x + 0.02, 1.3 - l, 1.28]], 0.06), tie);
    topPart(g, h => furHood(h, white, line, fur)); brooch(g, 0.48, 1.74, 0.78); return g;
  }
  function gearTiger() {   // 호랑이 옷
    const g = G(), o = clay('#F0A13A'), w = clay('#FFF6E6'), k = clay('#2F2733'), y = HEAD; coat(g, o, 1.0, 0.56); sleeves(g, o, w); legs(g, o, w); hood(g, o, w, 1.46); put(g, ball(0.72, 24), w, 0, 1.2, 0.52, { s: [0.9, 1, 0.72] });
    for (const s of [-1, 1]) { put(g, ball(0.42, 20), o, s * 0.92, y + 1.2, -0.1, { s: [1, 1, 0.5] }); put(g, ball(0.24, 16), clay('#F7B7B2'), s * 0.92, y + 1.2, 0.1, { s: [1, 1, 0.4] }); for (const q of [0, 1, 2]) put(g, tube([[s * 1.42, y + 0.45 - q * 0.42, 0.15], [s * 1.36, y + 0.42 - q * 0.42, 0.42], [s * 1.2, y + 0.36 - q * 0.42, 0.6]], 0.075), k); for (const q of [0, 1]) put(g, tube([[s * 0.99, 1.4 - q * 0.4, -0.05], [s * 0.93, 1.38 - q * 0.4, 0.3], [s * 0.74, 1.34 - q * 0.4, 0.52]], 0.065), k); }
    put(g, tube([[-0.3, y + 1.34, 0.66], [0, y + 1.38, 0.68], [0.3, y + 1.34, 0.66]], 0.07), k); put(g, tube([[-0.36, y + 1.52, 0.3], [0, y + 1.57, 0.3], [0.36, y + 1.52, 0.3]], 0.07), k); put(g, tube([[0, y + 1.6, 0.2], [0, y + 1.4, 0.72]], 0.07), k);
    put(g, tube([[0, 0.8, -0.95], [0.35, 0.75, -1.45], [0.75, 1.2, -1.55], [0.7, 1.75, -1.4]], 0.15), o); put(g, ball(0.2, 14), k, 0.7, 1.8, -1.4); return g;
  }
  function gearMagpie() {   // 까치 옷
    const g = G(), k = clay('#262433', { roughness: 0.45 }), w = clay('#FBF8F2'), b = clay('#2E5FA8', { roughness: 0.4 }), y = HEAD; put(g, ball(1.12, 34), k, 0, 1.22, -0.02, { s: [1, 0.86, 0.98] }); put(g, ball(0.9, 28), w, 0, 1.08, 0.36, { s: [0.95, 0.78, 0.9] }); hood(g, k, k, 1.46);
    put(g, new THREE.ConeGeometry(0.26, 0.75, 16), clay('#6A6478', { roughness: 0.3 }), 0, y + 1.12, 1.0, { r: [PI / 2 + 0.25, 0, 0] }); for (const s of [-1, 1]) { put(g, ball(0.17, 14), w, s * 0.5, y + 1.18, 0.78); put(g, ball(0.09, 10), k, s * 0.5, y + 1.2, 0.92); put(g, ball(0.62, 22), k, s * 1.12, 1.4, -0.05, { s: [0.38, 1.05, 0.85], r: [0, 0, s * 0.42], part: 'arm' }); put(g, ball(0.45, 18), b, s * 1.24, 1.15, -0.1, { s: [0.36, 0.95, 0.8], r: [0, 0, s * 0.42], part: 'arm' }); put(g, ball(0.38, 18), clay('#E8862E'), s * 0.38, 0.18, 0.2, { s: [0.95, 0.4, 1.35], part: 'leg' }); }
    for (const s of [-1, 0, 1]) put(g, rbox(0.34, 0.12, 1.5, 0.05), s ? k : b, s * 0.26, 0.98 + abs(s) * -0.05, -1.5, { r: [0.32, s * -0.12, 0] }); return g;
  }
  // 떡국 한 그릇. 머리에 얹거나 던진다
  function soupBowl(g, s = 1) {
    const h = new THREE.Group(); h.scale.setScalar(s); g.add(h); const white = clay(COLOR.white, { roughness: 0.25 }), blue = clay('#2F62A8', { roughness: 0.3 });
    put(h, lathe([[0.001, 0], [0.62, 0], [0.66, 0.14], [1.1, 0.4], [1.5, 0.95], [1.62, 1.2], [1.52, 1.22], [1.4, 1.0], [0.001, 0.95]], 44), white); put(h, donut(1.5, 0.045), blue, 0, 0.92, 0, { r: [PI / 2, 0, 0] }); put(h, new THREE.CylinderGeometry(1.46, 1.46, 0.05, seg(36, 18)), clay('#F6E9CD', { roughness: 0.12, envMapIntensity: 1.2 }), 0, 1.06, 0);
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt(i / 15) * 1.12; put(h, new THREE.CylinderGeometry(0.3, 0.3, 0.09, 18), white, cos(a) * r, 1.12 + rnd(i) * 0.08, sin(a) * r, { r: [(rnd(i + 3) - 0.5) * 0.5, 0, (rnd(i + 6) - 0.5) * 0.5], s: [1, 1, 0.68] }); }
    for (let i = 0; i < 5; i++) { put(h, rbox(0.62, 0.05, 0.1, 0.02), clay('#F5C73D'), 0.12 + rnd(i) * 0.2, 1.27, -0.32 + i * 0.12, { r: [0, 0.4 + rnd(i) * 0.4, 0.05] }); put(h, rbox(0.55, 0.05, 0.09, 0.02), clay('#2F4A3C'), -0.4 + rnd(i) * 0.2, 1.28, -0.1 + i * 0.12, { r: [0, -0.5 - rnd(i) * 0.4, 0] }); put(h, donut(0.08, 0.035), clay('#5FA35A'), cos(i * 1.6) * 0.75, 1.25, sin(i * 1.6) * 0.75, { r: [PI / 2, 0, 0] }); }
    return h;
  }
  function gearTteokguk() { const g = G(), h = soupBowl(g, 0.88); h.position.set(0, HEAD + 0.98, -0.08); h.rotation.set(0.06, 0, -0.06); return g; }
  // 약과: 꽃 모양에 윤기
  function yakgwa(g, r, d) {
    const q = new THREE.Shape(), m = clay('#9A5524', { roughness: 0.22, envMapIntensity: 1.3 }), deep = clay('#6E3816', { roughness: 0.3 }); for (let i = 0; i <= 96; i++) { const a = i / 96 * PI * 2, k = r * (0.93 + 0.07 * abs(cos(a * 6)) * 1.3); q[i ? 'lineTo' : 'moveTo'](cos(a) * k, sin(a) * k); }
    const h = new THREE.Group(); g.add(h); put(h, slab(q, d, Math.min(0.14, d * 0.3)), m); for (const f of [-1, 1]) { for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; put(h, ball(r * 0.13, 12), deep, cos(a) * r * 0.55, sin(a) * r * 0.55, f * d * 0.49, { s: [1.7, 0.75, 0.25], r: [0, 0, a] }); } put(h, donut(r * 0.24, r * 0.045), deep, 0, 0, f * d * 0.49); put(h, ball(r * 0.1, 12), deep, 0, 0, f * d * 0.49, { s: [1, 1, 0.4] }); } for (let i = 0; i < 9; i++) put(h, ball(r * 0.035, 8), clay('#F7E8C6'), cos(i * 2.4) * r * 0.74, sin(i * 2.4) * r * 0.74, d * 0.5, { s: [1.4, 0.8, 0.5] }); return h;
  }
  function gearYakgwa() { const g = G(), h = yakgwa(g, 1.3, 0.62); h.position.set(0, 1.3, 0.72); const b = yakgwa(g, 1.3, 0.5); b.position.set(0, 1.3, -0.82); for (const s of [-1, 1]) put(g, tube([[s * 0.5, 1.95, 0.85], [s * 0.56, 2.25, 0], [s * 0.5, 1.95, -0.85]], 0.09), clay('#D9483B')); return g; }
  function gearBeggar(g = G()) {   // 거지 옷: 해진 회백색 저고리와 바지, 천 조각, 보라 목도리, 털 귀마개, 머리 꽃, 검댕
    const cloth = clay('#B9C0CB', { roughness: 0.95 }), pale = clay('#DDE0E4', { roughness: 0.95 }), inner = clay('#EFEFEC', { roughness: 0.95 }), blue = clay('#6F93AE', { roughness: 0.95 }), purple = clay('#7E4A6E', { roughness: 0.95 }), fur = clay('#F6EFE2', { roughness: 1 }), soot = clay('#5A4C50', { roughness: 1 }), hair = clay('#2C2330', { roughness: 0.6 }), stitch = clay('#8089A0'), y = HEAD;
    coat(g, cloth, 1.02, 0.66); sleeves(g, cloth); put(g, rbox(0.62, 1.15, 0.2, 0.08), inner, 0.03, 1.28, 0.82, { r: [-0.16, 0, 0] });
    for (const s of [-1, 1]) { put(g, pill(0.37, 0.26), pale, s * 0.36, 0.55, 0, { part: 'leg' }); put(g, ball(0.38, 18), clay('#8A6B52', { roughness: 0.95 }), s * 0.35, 0.21, 0.13, { s: [0.95, 0.62, 1.3], part: 'leg' }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; put(g, new THREE.ConeGeometry(0.1, 0.26, 5), cloth, s * 1.05 + cos(a) * 0.24, 1.12 - s * cos(a) * 0.12 * s, 0.06 + sin(a) * 0.24, { r: [PI, 0, s * 0.5], part: 'arm' }); } }
    // 너덜너덜한 밑단
    for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; put(g, new THREE.ConeGeometry(0.15 + rnd(i) * 0.07, 0.28 + rnd(i + 7) * 0.26, 4), cloth, cos(a) * 0.93, 0.58, sin(a) * 0.93, { r: [PI, a, 0], s: [1, 1, 0.5] }); }
    // 기운 자국
    const patch = (x, yy, z, ry, c, w, h, part) => { const q = new THREE.Group(); q.position.set(x, yy, z); q.rotation.set(-0.12, ry, 0.12); g.add(q); put(q, rbox(w, h, 0.07, 0.03), c, 0, 0, 0, { part }); for (const s of [-1, 1]) for (const k of [-1, 1]) put(q, pill(0.018, 0.1), stitch, s * w * 0.48, k * h * 0.28, 0.05, { r: [0, 0, PI / 2], part }); };
    patch(-0.62, 0.98, 0.76, -0.68, blue, 0.34, 0.32); patch(0.74, 1.3, 0.55, 0.92, pale, 0.3, 0.34); patch(-0.38, 0.6, 0.37, 0, blue, 0.26, 0.26, 'leg'); patch(0.4, 0.52, 0.37, 0, clay('#8FA9BE'), 0.24, 0.3, 'leg'); patch(0.3, 1.2, -0.92, PI, blue, 0.42, 0.4);
    put(g, donut(0.62, 0.22), purple, 0, 2.06, 0.03, { r: [PI / 2, 0, 0] }); put(g, rbox(0.36, 0.86, 0.17, 0.07), purple, -0.3, 1.62, 0.86, { r: [-0.18, 0, -0.1] }); put(g, tube([[-0.1, 1.05, 1.0], [0.02, 0.86, 1.06], [0.3, 0.8, 1.0], [0.42, 0.5, 1.03]], 0.055), inner);
    // 바가지 머리, 귀마개, 꽃
    put(g, ball(1.29, 40), hair, 0, y + 0.16, -0.2, { s: [1.03, 0.98, 0.98] }); for (let i = -4; i <= 4; i++) put(g, ball(0.27, 16), hair, i * 0.235, y + 0.62 - abs(i) * 0.02, 1.02 - i * i * 0.032, { s: [0.72, 1.35, 0.55], r: [-0.28, i * 0.2, i * 0.05] });
    put(g, donut(1.4, 0.1, PI), fur, 0, y + 0.1, -0.05); for (const s of [-1, 1]) { put(g, ball(0.46, 22), fur, s * 1.36, y - 0.1, 0.02, { s: [0.62, 1, 1] }); for (let i = 0; i < 16; i++) { const v = 1 - (i + 0.5) / 8, r = Math.sqrt(1 - v * v), a = i * 2.4; put(g, ball(0.14, 9), fur, s * (1.4 + abs(cos(a)) * r * 0.2), y - 0.1 + v * 0.38, 0.02 + sin(a) * r * 0.4); } put(g, tube([[s * 1.3, y - 0.5, 0.2], [s * 0.85, y - 1.12, 0.6], [s * 0.36, y - 1.55, 0.95]], 0.035), fur); put(g, ball(0.16, 14), fur, s * 0.3, y - 1.66, 1.0); }
    flower(g, 0.55, y + 1.36, 0.42, '#E8574F', [-0.7, 0.3, 0]); flower(g, 0.86, y + 1.2, 0.32, '#F2B84B', [-0.6, 0.6, 0]); put(g, tube([[0.6, y + 1.2, 0.3], [0.52, y + 1.55, 0.3], [0.62, y + 1.78, 0.32]], 0.04), clay('#4FA27A')); put(g, ball(0.12, 12), clay('#4FA27A'), 0.62, y + 1.82, 0.32); 
    // 얼굴 검댕
    for (const [x, yy, w, h] of [[-0.64, -0.1, 0.25, 0.15], [0.74, -0.46, 0.21, 0.13], [-0.32, -0.66, 0.17, 0.09], [0.12, -0.16, 0.13, 0.08]]) { const z = Math.sqrt(Math.max(0.05, 1 - (x / 1.25) ** 2 - (yy / 1.14) ** 2)) * 1.155; put(g, ball(1, 14), soot, x, y + yy, z, { s: [w, h, 0.035], r: [-yy * 0.7, Math.atan2(x, z), x] }); }
    return g;
  }
  function gearGat() {   // 갓
    const g = G(), h = new THREE.Group(), m = clay('#25222D', { roughness: 0.4 }); h.position.set(0, HEAD + 0.92, -0.1); h.rotation.set(-0.06, 0, -0.05); g.add(h);
    put(h, lathe([[0.9, 0], [2.05, -0.06], [2.12, 0.0], [2.05, 0.05], [0.9, 0.12]], 48), m); put(h, new THREE.CylinderGeometry(0.86, 1.06, 1.35, seg(40, 20)), m, 0, 0.7, 0); put(h, new THREE.CylinderGeometry(1.03, 1.075, 0.2, seg(40, 20)), clay(COLOR.box), 0, 0.17, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8; put(g, ball(0.075, 10), clay(i % 3 ? '#E8862E' : '#7A3E9D'), s * (1.28 - t * 1.1), HEAD + 0.55 - Math.pow(t, 0.7) * 1.85, 0.35 + sin(t * PI * 0.6) * 0.85); }
    return g;
  }

  /* ---------- 옛날 의복 ---------- */
  // 소매: 어깨에서 손목으로 넓어진다. cuff는 끝동
  const wideSleeves = (g, mat, cuff, wide = 0.4) => { for (const s of [-1, 1]) { put(g, new THREE.CylinderGeometry(0.25, wide, 0.98, seg(22, 12)), mat, s * 0.88, 1.44, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, ball(0.27, 16), mat, s * 0.62, 1.82, 0.04, { part: 'arm' }); if (cuff) put(g, new THREE.CylinderGeometry(wide - 0.01, wide + 0.04, 0.22, seg(22, 12)), cuff, s * 1.13, 1.09, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); } };
  // 동정과 깃: 앞에서 엇갈리는 V
  function neckline(g, edge, band) {
    put(g, tube([[-0.4, 2.1, 0.36], [-0.1, 1.78, 0.74], [0.14, 1.5, 0.86]], 0.1), band); put(g, tube([[0.4, 2.1, 0.36], [0.16, 1.86, 0.7], [0.0, 1.68, 0.82]], 0.1), band);
    put(g, tube([[-0.33, 2.13, 0.4], [-0.04, 1.83, 0.76], [0.08, 1.7, 0.85]], 0.06), edge); put(g, tube([[0.33, 2.13, 0.4], [0.12, 1.92, 0.7], [0.02, 1.8, 0.78]], 0.06), edge);
  }
  const jeogori = (g, mat) => put(g, lathe([[0.001, 1.26], [0.84, 1.26], [0.88, 1.34], [0.8, 1.6], [0.66, 1.88], [0.48, 2.1], [0.001, 2.14]]), mat);
  function chima(g, mat, fold, top = 1.42) {
    put(g, lathe([[0.001, 0.14], [1.4, 0.14], [1.48, 0.22], [1.4, 0.55], [1.12, 1.0], [0.82, top], [0.001, top + 0.02]], 44), mat);
    for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; put(g, tube([[sin(a) * 0.95, 1.24, cos(a) * 0.95], [sin(a) * 1.16, 0.97, cos(a) * 1.16], [sin(a) * 1.42, 0.53, cos(a) * 1.42], [sin(a) * 1.49, 0.22, cos(a) * 1.49]], 0.035), fold); }
  }
  // 앞을 덮는 천. arc는 감싸는 각도
  const wrap = (g, color, pts, arc) => put(g, new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r + (y < 1.24 ? 0.075 : 0.02), y)), seg(30, 16), -arc / 2, arc), clay(color, { side: THREE.DoubleSide, roughness: 0.6 }));
  function bowTie(g, mat, x, y, z, long = 0.7, k = 1) { for (const s of [-1, 1]) put(g, ball(1, 14), mat, x + s * 0.17 * k, y + 0.02, z, { s: [0.19 * k, 0.085 * k, 0.07], r: [0, 0, s * 0.25] }); put(g, ball(0.075 * k, 12), mat, x, y, z + 0.04); for (const [d, l] of [[-0.05, long], [0.09, long * 0.8]]) put(g, tube([[x + d, y, z + 0.02], [x + d * 1.6, y - l * 0.5, z + 0.12], [x + d * 2, y - l, z + 0.26]], 0.055 * k), mat); }
  function robe(g, mat, seam) { put(g, lathe([[0.001, 0.36], [1.2, 0.36], [1.27, 0.43], [1.16, 0.85], [0.98, 1.36], [0.76, 1.82], [0.5, 2.1], [0.001, 2.12]], 44), mat); for (const s of [-1, 1]) put(g, tube([[s * 0.42, 1.0, 1.05], [s * 0.5, 0.7, 1.13], [s * 0.54, 0.42, 1.17]], 0.028), seam); put(g, donut(0.55, 0.1), seam, 0, 2.02, 0.05, { r: [PI / 2 + 0.12, 0, 0] }); put(g, donut(0.45, 0.11), clay(COLOR.white), 0, 2.1, 0.06, { r: [PI / 2 + 0.12, 0, 0] }); legs(g, clay('#23212B', { roughness: 0.4 }), clay('#23212B', { roughness: 0.4 })); for (const s of [-1, 1]) put(g, ball(0.43, 18), clay(COLOR.white), s * 0.35, 0.12, 0.14, { s: [0.95, 0.22, 1.32], part: 'leg' }); }
  function gearEunuch(g = G()) {   // 내시 옷
    const m = clay('#1F8274', { roughness: 0.38 }), seam = clay('#17665B'), black = clay('#24232B', { roughness: 0.5 }); robe(g, m, seam); wideSleeves(g, m, seam, 0.5); for (const s of [-1, 1]) put(g, tube([[s * 0.98, 1.3, 0.35], [s * 1.12, 0.95, 0.42], [s * 1.2, 0.6, 0.45]], 0.055), seam); put(g, tube([[0.1, 1.95, 0.62], [0.16, 1.4, 0.98], [0.2, 0.8, 1.14], [0.2, 0.42, 1.24]], 0.03), seam);
    put(g, lathe([[1.24, 0], [1.29, 0.05], [1.26, 0.6], [1.12, 1.32], [1.0, 1.44], [0.7, 1.5], [0.001, 1.52]], 40), black, 0, HEAD + 0.52, -0.12, { s: [1, 1, 0.98] }); put(g, donut(1.17, 0.055), clay('#3A3843', { roughness: 0.4 }), 0, HEAD + 1.22, -0.12, { r: [PI / 2, 0, 0] }); return g;
  }
  function gearCourtLady(g = G()) {   // 당의와 가체
    const teal = clay('#1E6C8A', { roughness: 0.42 }), red = clay('#B52F3A', { roughness: 0.45 }), navy = clay('#232849', { roughness: 0.42 }), white = clay(COLOR.white), hair = clay('#231D28', { roughness: 0.4 }), gold = shiny(COLOR.gold), y = HEAD;
    chima(g, navy, clay('#1A1E3A')); jeogori(g, teal); wideSleeves(g, teal, white, 0.38); neckline(g, white, teal); wrap(g, '#1E6C8A', [[1.44, 0.62], [1.34, 0.8], [1.18, 1.04], [0.96, 1.32], [0.86, 1.5]], 1.9); wrap(g, '#1E6C8A', [[1.44, 0.62], [1.34, 0.8], [1.18, 1.04], [0.96, 1.32], [0.86, 1.5]], 1.9).rotation.y = PI; bowTie(g, red, 0.08, 1.52, 0.95, 0.9, 1.3);
    // 가체: 두 가닥을 꼬아, 이마 위에서 뒤통수 아래로 비스듬히 두른다
    const w = new THREE.Group(); w.position.set(0, y + 0.3, -0.3); w.rotation.x = 0.62; g.add(w);
    for (const q of [0, PI]) { const p = []; for (let i = 0; i < 110; i++) { const a = i / 110 * PI * 2, t = a * 11 + q, r = 1.36 + cos(t) * 0.18; p.push(V(cos(a) * r, sin(a) * r, sin(t) * 0.18)); } put(w, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 190, 0.24, 7, true), hair); }
    put(g, ball(1.31, 34), hair, 0, y + 0.18, -0.3, { s: [1.02, 1, 0.96] }); hairdo('#231D28', g); put(w, ball(0.33, 20), red, 0, 1.52, 0.3, { s: [1.3, 0.62, 0.62] }); put(w, ball(0.09, 12), gold, 0, 1.56, 0.5); return g;
  }
  // 복주머니: 크림색 주름 입구, 끈 매듭, 꽃 매듭, 구슬
  function luckyPouch(color, cord) {
    const g = new THREE.Group(), m = clay(color, { roughness: 0.36, envMapIntensity: 0.9 }), c = clay(cord, { roughness: 0.5 }), cream = clay('#FFF6DF', { roughness: 0.4, side: THREE.DoubleSide }), pale = clay('#D9D4F0', { roughness: 0.4 }), F = 0.66;
    const bag = lathe([[0.001, 0], [0.62, 0.02], [0.78, 0.14], [0.76, 0.42], [0.62, 0.78], [0.42, 1.02], [0.26, 1.12]], 40), a = bag.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = Math.max(0, 1 - y / 0.9); a.setXYZ(i, x * (1 + 0.16 * k), y + 0.05 * Math.pow(abs(x) / 0.8, 3) * k, z * F + sin(x * 11) * 0.018 * smooth(0.4, 1, y)); } bag.computeVertexNormals(); put(g, bag, m);
    const top = lathe([[0.24, 1.1], [0.32, 1.2], [0.5, 1.42], [0.66, 1.66]], 56), b = top.attributes.position; for (let i = 0; i < b.count; i++) { const x = b.getX(i), y = b.getY(i), z = b.getZ(i), t = Math.atan2(x, z), k = (y - 1.1) / 0.56, w = 1 + 0.13 * k * sin(t * 7); b.setXYZ(i, x * w * 1.08, y + 0.07 * k * cos(t * 7 + 1), z * w * 0.72); } top.computeVertexNormals(); put(g, top, cream);
    put(g, donut(0.27, 0.05), c, 0, 1.11, 0, { r: [PI / 2, 0, 0], s: [1.05, 0.78, 1] }); put(g, donut(0.27, 0.045), c, 0, 1.18, 0, { r: [PI / 2, 0, 0], s: [1.05, 0.78, 1] });
    for (const s of [-1, 1]) { put(g, donut(0.17, 0.032), c, s * 0.19, 1.13, 0.27, { r: [0.2, 0, s * 0.35], s: [1.35, 0.72, 1] }); const p = [[0, 1.12, 0.28], [s * 0.14, 0.9, 0.4], [s * 0.2, 0.5, 0.52]]; put(g, tube(p, 0.028), c); [cream, pale, c].forEach((q, i) => put(g, ball(0.075, 12), q, s * (0.2 + i * 0.012), 0.46 - i * 0.12, 0.535)); } put(g, ball(0.06, 12), c, 0, 1.12, 0.3);
    for (let i = 0; i < 6; i++) { const t = i / 6 * PI * 2; put(g, donut(0.062, 0.02), c, cos(t) * 0.12, 0.76 + sin(t) * 0.12, 0.44 - sin(t) * 0.05, { r: [-0.4, 0, 0] }); } put(g, ball(0.05, 10), c, 0, 0.76, 0.46);
    return g;
  }

  /* ---------- 겨울 옷과 간식 탈 ---------- */
  // 패딩: 크게 나눈 칸이 볼록하다. cuts는 칸의 경계 높이(아래에서 위로), R은 그 높이의 반지름
  function bulge(cuts, R, puff) { const p = []; for (let i = 0; i < cuts.length - 1; i++) for (let k = i ? 1 : 0; k <= 10; k++) { const t = k / 10, y = cuts[i] + (cuts[i + 1] - cuts[i]) * t; p.push([R(y) + puff * Math.pow(sin(t * PI), 0.62), y]); } return p; }
  function puffer(g, mat, cuts, R, puff, cuff) {
    const body = bulge(cuts, R, puff); put(g, lathe([[0.001, body[0][1]], ...body, [0.001, body.at(-1)[1]]], 52), mat);
    for (const s of [-1, 1]) { const arm = bulge([-0.5, -0.17, 0.17, 0.52], y => 0.27 - y * 0.04, 0.105); put(g, lathe([[0.001, -0.5], ...arm, [0.2, 0.62], [0.001, 0.66]], 30), mat, s * 0.89, 1.42, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); if (cuff) put(g, new THREE.CylinderGeometry(0.27, 0.25, 0.16, seg(24, 12)), cuff, s * 1.21, 0.97, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); }
  }
  function gearLongPadding(color, line, fur, shoe) {   // 롱패딩: 모자가 붙어 있다
    const g = G(), m = clay(color, { roughness: 0.38, envMapIntensity: 0.9 }), d = clay(line, { roughness: 0.5 }), open = 2.1, W = v => 1.16 - 0.5 * Math.pow(Math.max(0, v - 0.3) / 1.8, 1.9);
    puffer(g, m, [0.32, 0.76, 1.2, 1.64, 2.08], W, 0.13, null); legs(g, clay('#2B2A36'), clay(shoe)); put(g, tube([0.4, 0.76, 1.2, 1.64, 1.98].map(v => [0, v, W(v) + 0.1]), 0.045), d);
    for (const s of [-1, 1]) put(g, pill(0.035, 0.34), d, s * 0.62, 1.0, 1.03, { r: [0, s * 0.54, s * -0.35] });
    topPart(g, g => { hood(g, m, m, 1.5, open);
    if (fur) { const f = clay(fur, { roughness: 1 }); for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; if (sin(a) < -0.8) continue; for (const k of [0, 1]) { const [u, v, q] = RIM(a); put(g, ball(0.22 + rnd(i + k * 50) * 0.08, 10), f, u * (1.02 + k * 0.17), HEAD + v * (1.02 + k * 0.17), q + 0.08 - k * 0.13, { s: [1, 1, 1.15] }); } } } else faceRim(g, m, 0.27); });
    return g;
  }
  function gearShortPadding(color, trim, inner, zip) {   // 숏패딩: 몸통을 크게 세 칸으로 나눈다
    const g = G(), m = clay(color, { roughness: 0.4, envMapIntensity: 0.9 }), t = clay(trim, { roughness: 0.6 }), d = clay(zip, { roughness: 0.45 }), W = v => 1.08 - 0.42 * Math.pow(Math.max(0, v - 0.72) / 1.36, 1.8); puffer(g, m, [0.78, 1.2, 1.62, 2.02], W, 0.17, t);
    put(g, new THREE.CylinderGeometry(1.08, 1.06, 0.24, seg(44, 22)), t, 0, 0.72, 0); put(g, donut(1.02, 0.06), t, 0, 0.62, 0, { r: [PI / 2, 0, 0] });
    put(g, lathe([[0.62, 1.9], [0.84, 1.96], [0.9, 2.12], [0.82, 2.3], [0.7, 2.3], [0.62, 2.1]], 40), clay(inner, { roughness: 0.45 }), 0, 0, 0.02);
    put(g, tube([0.64, 0.8, 1.2, 1.62, 1.9, 2.1, 2.26].map(v => [0, v, v < 1.95 ? W(v) + 0.13 : 0.88]), 0.05), d); for (const s of [-1, 1]) put(g, pill(0.045, 0.34), d, s * 0.62, 1.02, 1.1, { r: [0, s * 0.52, s * -0.4] }); return g;
  }
  function gearTracksuit() {   // 파란 츄리닝: 하얀 두 줄, 하얀 지퍼, 슬리퍼
    const g = G(), b = clay('#2149DA', { roughness: 0.45 }), w = clay('#FFFFFF', { roughness: 0.5 }), k = clay('#25242E', { roughness: 0.4 }); coat(g, b, 0.94, 0.66); sleeves(g, b); put(g, donut(0.88, 0.09), b, 0, 0.7, 0, { r: [PI / 2, 0, 0] });
    put(g, lathe([[0.5, 1.98], [0.62, 2.0], [0.66, 2.2], [0.6, 2.24], [0.54, 2.1]], 36), b); put(g, donut(0.63, 0.032), w, 0, 2.23, 0, { r: [PI / 2, 0, 0] }); put(g, tube([[0, 2.2, 0.66], [0, 1.9, 0.68], [0, 1.6, 0.8], [0, 1.25, 0.9], [0, 0.72, 0.955]], 0.036), w);
    for (const s of [-1, 1]) {
      for (const q of [-0.07, 0.09]) { put(g, tube([[s * 0.68, 1.99, 0.05 + q], [s * 0.93, 1.75, 0.05 + q], [s * 1.12, 1.48, 0.05 + q], [s * 1.28, 1.2, 0.05 + q]], 0.03), w, 0, 0, 0, { part: 'arm' }); put(g, tube([[s * 0.71, 0.82, q], [s * 0.725, 0.6, q], [s * 0.715, 0.36, q]], 0.03), w, 0, 0, 0, { part: 'leg' }); }
      put(g, pill(0.36, 0.3), b, s * 0.36, 0.58, 0, { part: 'leg' }); put(g, ball(0.36, 18), w, s * 0.36, 0.2, 0.16, { s: [0.9, 0.58, 1.25], part: 'leg' }); put(g, rbox(0.68, 0.1, 1.06, 0.05), k, s * 0.36, 0.05, 0.17, { part: 'leg' }); put(g, ball(0.39, 20), k, s * 0.36, 0.17, 0.26, { s: [0.95, 0.62, 0.75], part: 'leg' }); for (const q of [0.14, 0.32]) put(g, tube([[s * 0.36 - 0.3, 0.24, 0.12 + q], [s * 0.36, 0.42 - q * 0.12, 0.13 + q], [s * 0.36 + 0.3, 0.24, 0.12 + q]], 0.026), w, 0, 0, 0, { part: 'leg' });
    } return g;
  }
  function gearGimbap() {   // 머리에 얹은 김밥 한 조각
    const g = G(), h = new THREE.Group(), nori = clay('#1E2A26', { roughness: 0.4 }), rice = clay('#FFFDF6', { roughness: 0.6 }), c = (x, o) => clay(x, { roughness: 0.45, ...o }), D = 0.5; h.position.set(0.02, HEAD + 1.56, -0.05); h.rotation.set(-PI / 2 + 0.16, 0.06, 0.3); g.add(h);       // 단면이 위로 오게 눕힌다
    put(h, new THREE.CylinderGeometry(1.22, 1.22, D * 2, seg(48, 26)), nori, 0, 0, 0, { r: [PI / 2, 0, 0] }); put(h, new THREE.CylinderGeometry(1.12, 1.12, D * 2 + 0.06, seg(44, 24)), rice, 0, 0, 0, { r: [PI / 2, 0, 0] });
    for (const f of [-1, 1]) {
      for (let i = 0; i < 46; i++) { const a = i * 2.39996, r = 0.72 + rnd(i) * 0.36; put(h, ball(0.075, 8), rice, cos(a) * r, sin(a) * r, f * (D + 0.03), { s: [1.5, 0.8, 0.7], r: [0, 0, i] }); }
      const z = f * (D + 0.05); for (let i = 0; i < 12; i++) put(h, ball(0.1, 10), c('#F08A2C'), -0.46 + rnd(i) * 0.34, -0.02 + rnd(i + 20) * 0.46, z, { s: [1.1, 0.9, 0.6] }); for (let i = 0; i < 12; i++) put(h, ball(0.12, 10), c(i % 2 ? '#3F9A46' : '#2E7D3A'), -0.12 + rnd(i + 3) * 0.6, 0.42 + rnd(i + 30) * 0.24, z, { s: [1.3, 0.7, 0.6], r: [0, 0, i] });
      put(h, rbox(0.34, 0.34, 0.12, 0.05), c('#F7C531'), 0.02, -0.4, z, { r: [0, 0, 0.12] }); put(h, rbox(0.32, 0.3, 0.12, 0.05), c('#F6B4B0'), -0.36, -0.36, z, { r: [0, 0, -0.2] }); put(h, ball(0.21, 16), c('#EE8E8C'), 0.02, 0.06, z, { s: [1.05, 0.95, 0.4] }); put(h, tube([[0.34, 0.4, z], [0.52, 0.1, z], [0.48, -0.28, z], [0.3, -0.56, z]], 0.1), c('#FBE17A')); put(h, rbox(0.12, 0.42, 0.12, 0.04), c('#A8713F'), 0.28, 0.0, z, { r: [0, 0, 0.15] });
    } return g;
  }
  // 탈과 이불의 얼굴 구멍을 머리에 딱 붙인다. t는 구멍 가장자리(1)에 가까운 정도, s와 o는 붙일 그룹의 크기와 위치(머리 중심 기준)
  const RIM = a => [cos(a) * 1.13, sin(a) * 1.04, 0.74 + 0.17 * Math.max(0, sin(a))];
  function snug(p, i, t, s = [1, 1, 1], o = [0, 0, 0]) { const k = Math.min(1, Math.max(0, (t - 0.68) / 0.32)), e = k * k * (3 - 2 * k); if (!e) return; const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = RIM(Math.atan2(y * s[1] + o[1], x * s[0] + o[0])); p.setXYZ(i, x + ((r[0] - o[0]) / s[0] - x) * e, y + ((r[1] - o[1]) / s[1] - y) * e, z + ((r[2] - o[2]) / s[2] - z) * e); }
  let rimmed = false;                                        // 방금 만든 옷에 얼굴 테두리가 있는지
  const faceRim = (g, mat, r = 0.27) => (rimmed = true, put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(40)].map((_, i) => { const [x, y, z] = RIM(i / 40 * PI * 2); return V(x, HEAD + y, z); }), true), seg(80, 40), r, seg(14, 9), true), mat));
  // 얼굴이 뚫린 탈. s는 찌그러뜨리는 비율
  function faceMask(g, mat, rim, R, open, s, cy = 0, shape = null) { const q = new THREE.SphereGeometry(R, seg(72, 40), seg(48, 28), 0, PI * 2, 0, open); q.rotateX(-PI / 2); const p = q.attributes.position; const uv = q.attributes.uv, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const near = Math.acos(Math.max(-1, Math.min(1, -v.z / R))) / open; uv.setXY(i, Math.atan2(v.x, v.z) / PI / 2 + 0.5, (v.y / R + 1) / 2); if (shape) { shape(v); p.setXYZ(i, v.x, v.y, v.z); } snug(p, i, near, s, [0, cy, -0.1]); } q.computeVertexNormals(); const h = new THREE.Group(); h.position.set(0, HEAD + cy, -0.1); h.scale.set(...s); g.add(h); put(h, q, mat); faceRim(g, rim); return h; }
  function gearBungeo() {   // 붕어빵 탈: 머리는 왼쪽, 꼬리는 오른쪽
    const g = G(), m = clay('#EDA43C', { roughness: 0.75 }), deep = clay('#B8702A', { roughness: 0.7 }), h = faceMask(g, m, clay('#F4BA5C'), 1.52, 2.22, [1.2, 1.06, 1], 0.12), on = (u, v) => { const z = cos(u) * cos(v), q = new THREE.BufferAttribute(new Float32Array([sin(u) * cos(v), sin(v), z].map(c => c * 1.53)), 3); snug(q, 0, Math.acos(Math.max(-1, Math.min(1, -z))) / 2.22, [1.2, 1.06, 1], [0, 0.12, -0.1]); return [q.getX(0), q.getY(0), q.getZ(0)]; };
    put(h, ball(0.62, 24), m, -1.18, 0.12, 0.45, { s: [1.05, 0.95, 0.95] }); put(h, donut(0.2, 0.07), deep, -1.68, 0.08, 0.78, { r: [0, -0.95, 0], s: [0.8, 1.2, 1] });
    put(h, ball(0.27, 20), clay('#FFF3D8'), ...on(-1.12, 0.92), { s: [1, 1, 0.75], r: [-0.4, -0.4, 0] }); put(h, ball(0.15, 16), clay('#3A2418', { roughness: 0.3 }), ...on(-1.12, 0.92).map((v, i) => v + [-0.04, 0.03, 0.17][i]));
    const fin = new THREE.Shape(); fin.moveTo(-0.75, 0); fin.quadraticCurveTo(-0.55, 0.75, 0.2, 0.72); fin.quadraticCurveTo(0.7, 0.62, 0.8, 0); put(h, slab(fin, 0.3, 0.12), m, 0.1, 1.38, -0.15); for (const x of [-0.25, 0.1, 0.42]) put(h, pill(0.03, 0.34), deep, x + 0.08, 1.72, 0.02, { r: [0, 0, -0.2] });
    const tail = new THREE.Shape(); tail.moveTo(0, -0.28); tail.quadraticCurveTo(0.5, -0.5, 0.95, -1.0); tail.quadraticCurveTo(1.3, -0.5, 0.95, 0); tail.quadraticCurveTo(1.3, 0.5, 0.95, 1.0); tail.quadraticCurveTo(0.5, 0.5, 0, 0.28); put(h, slab(tail, 0.36, 0.14), m, 1.32, 0.1, 0.05, { r: [0, -0.25, 0] }); for (const s of [-1, 0, 1]) put(h, pill(0.03, 0.42), deep, 1.95, 0.1 + s * 0.38, 0.38, { r: [0, 0, PI / 2 + s * 0.55] });
    // 비늘과 옆지느러미
    for (const [u, v] of [[0.25, 1.2], [0.85, 1.05], [1.22, 0.72], [1.4, 0.3], [1.4, -0.12], [1.32, -0.55], [1.78, 0.55], [1.85, 0.08], [1.8, -0.4]]) { const p = []; for (let k = -4; k <= 4; k++) { const a = k / 4 * 1.2; p.push(on(u + 0.14 * cos(a), v + 0.17 * sin(a)).map(q => q * 1.005)); } put(h, tube(p, 0.032), deep); } put(h, ball(0.42, 18), m, -0.72, -1.15, 0.75, { s: [1.1, 0.7, 0.3], r: [0.6, -0.4, 0.5] }); return g;
  }
  /* 그림으로 만드는 천: 깅엄 체크, 북슬북슬한 털 */
  const drawn = (w, h, rx, ry, o, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.85, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFE9F0'), envMapIntensity: 0.5, ...o }); };
  const gingham = (c, rx, ry) => drawn(64, 64, rx, ry, {}, x => { x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 64, 64); x.fillStyle = c; x.globalAlpha = 0.55; x.fillRect(0, 0, 32, 64); x.fillRect(0, 0, 64, 32); });
  function gearBear() {   // 곰 옷
    const g = G(), m = clay('#C67A45', { roughness: 0.85 }), dark = clay('#7A4526'), pink = clay('#F0717A'), ink = clay('#3E2A2A', { roughness: 0.35 }), y = HEAD; put(g, ball(1.14, 36), m, 0, 1.24, 0, { s: [1, 0.9, 0.96] }); legs(g, m, m); hood(g, m, m, 1.5);
    for (const s of [-1, 1]) { put(g, pill(0.33, 0.55), m, s * 0.93, 1.44, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, ball(0.34, 18), m, s * 1.17, 1.08, 0.08, { part: 'arm' }); put(g, ball(0.43, 22), m, s * 1.0, y + 1.2, -0.12, { s: [1, 1, 0.55] }); put(g, ball(0.26, 18), pink, s * 0.98, y + 1.18, 0.07, { s: [1, 1, 0.4] }); put(g, ball(0.12, 14), ink, s * 0.38, y + 1.4, 0.58); put(g, ball(0.04, 8), light('#FFFFFF', 1), s * 0.38 + 0.04, y + 1.46, 0.67); put(g, ball(0.18, 14), pink, s * 0.7, y + 1.24, 0.6, { s: [1.2, 0.5, 0.45], r: [-0.5, s * 0.6, s * -0.3] }); }
    put(g, ball(0.17, 18), ink, 0, y + 1.33, 0.78, { s: [1.35, 0.85, 0.7] }); for (let i = 0; i < 7; i++) { const a = -0.75 + i * 0.24; put(g, pill(0.03, 0.09), dark, 0, 1.24 + sin(a) * 1.03, cos(a) * 1.11, { r: [-a, 0, 0] }); } put(g, ball(0.24, 16), m, 0, 0.95, -1.08); return g;
  }
  function gearRabbit() {   // 북슬북슬한 회색 토끼 인형 옷, 노란 리본
    const fur = (rx, ry) => drawn(256, 256, rx, ry, { roughness: 1 }, x => { x.fillStyle = '#A3A6B0'; x.fillRect(0, 0, 256, 256); x.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const a = rnd(i) * 256, b = rnd(i + 3000) * 256, l = 7 + rnd(i + 6000) * 11, d = (rnd(i + 9000) - 0.5) * 9; x.strokeStyle = ['#E9EBF0', '#FFFFFF', '#6E717D', '#858895', '#C6C9D2'][i % 5]; x.lineWidth = 2 + rnd(i + 12000) * 2; for (const u of [-256, 0, 256]) for (const v of [-256, 0, 256]) { if (a + u < -20 || a + u > 276 || b + v < -20 || b + v > 276) continue; x.beginPath(); x.moveTo(a + u, b + v); x.lineTo(a + u + d, b + v + l); x.stroke(); } } });
    const g = G(), F = fur(3, 2), S = fur(1, 1), tuft = clay('#C9CCD5', { roughness: 1 }), tuft2 = clay('#8B8E9A', { roughness: 1 }), inner = clay('#A5766F', { roughness: 0.9 }), yel = clay('#F7D92E', { roughness: 0.6 }), y = HEAD; put(g, ball(1.42, 44), F, 0, 1.28, -0.02, { s: [1, 0.86, 0.95] }); hood(g, F, S, 1.52);
    for (const s of [-1, 1]) { put(g, pill(0.4, 0.55), S, s * 1.18, 1.42, 0.12, { r: [0, 0, s * 0.5], part: 'arm' }); put(g, ball(0.36, 20), S, s * 1.34, 1.02, 0.14, { part: 'arm' }); put(g, pill(0.42, 0.2), S, s * 0.46, 0.5, 0, { part: 'leg' }); put(g, ball(0.48, 22), S, s * 0.48, 0.26, 0.18, { s: [0.95, 0.66, 1.3], part: 'leg' }); put(g, ball(1, 26), S, s * 0.46, y + 2.08, -0.2, { s: [0.29, 0.92, 0.2], r: [0, 0, s * -0.14] }); put(g, ball(1, 22), inner, s * 0.46, y + 2.08, -0.06, { s: [0.17, 0.72, 0.12], r: [0, 0, s * -0.14] }); }
    // 삐죽삐죽한 털
    const spike = (p, n, k, i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.075 * k, 0.34 * k, 5), i % 2 ? tuft : tuft2); c.position.copy(p); c.quaternion.setFromUnitVectors(V(0, 1, 0), n.clone().add(V(0, -0.7, 0)).normalize()); g.add(c); };
    for (let i = 0; i < 150; i++) { const v = 1 - (i + 0.5) / 75, r = Math.sqrt(1 - v * v), a = i * 2.39996, n = V(cos(a) * r, v, sin(a) * r); if (v < 0.75) spike(V(n.x * 1.42, 1.28 + n.y * 1.22, -0.02 + n.z * 1.35), n, 1, i); if (n.z < 0.42 && v > -0.75) spike(V(n.x * 1.52, y + 0.06 + n.y * 1.52, -0.12 + n.z * 1.52), n, 1, i + 1); }
    for (const s of [-1, 1]) { put(g, ball(1, 24), yel, s * 0.56, 2.08, 1.2, { s: [0.56, 0.34, 0.2], r: [0, s * 0.4, s * 0.22] }); put(g, ball(1, 18), yel, s * 0.3, 1.66, 1.33, { s: [0.17, 0.4, 0.09], r: [-0.12, 0, s * 0.4] }); } put(g, ball(0.2, 18), yel, 0, 2.04, 1.32, { s: [1, 1, 0.8] }); put(g, ball(0.34, 18), S, 0, 1.0, -1.42); return g;
  }
  // 파자마 1: 분홍 깅엄, 프릴과 레이스, 머리띠.
  function gearPajamaPink() {
    const g = G(), c = '#EE7F88', m = gingham(c, 20, 6), sl = gingham(c, 8, 5), lace = clay('#FFF6E4', { roughness: 0.9 }), pink = clay('#EF8E95', { roughness: 0.7 }), y = HEAD; coat(g, m, 1.02, 0.78);
    const frill = (pts, n, w, mat) => { const q = lathe(pts, 84), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), h = a.getY(i), z = a.getZ(i), k = 1 + w * sin(Math.atan2(x, z) * n) * smooth(pts[0][1], pts.at(-1)[1], h); a.setXYZ(i, x * k, h, z * k); } q.computeVertexNormals(); const two = mat.clone(); two.side = THREE.DoubleSide; put(g, q, two); };
    frill([[1.0, 0.86], [1.08, 0.76], [1.16, 0.62], [1.22, 0.52]], 18, 0.035, m); put(g, donut(1.0, 0.035), pink, 0, 0.87, 0, { r: [PI / 2, 0, 0] });
    for (const s of [-1, 1]) { put(g, pill(0.31, 0.42), sl, s * 0.85, 1.46, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, donut(0.24, 0.06), pink, s * 1.05, 1.16, 0.06, { r: [PI / 2, s * -0.62, 0], part: 'arm' }); put(g, new THREE.CylinderGeometry(0.24, 0.34, 0.16, seg(22, 12)), sl, s * 1.1, 1.08, 0.06, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, pill(0.35, 0.3), sl, s * 0.36, 0.5, 0, { part: 'leg' }); put(g, ball(0.41, 22), lace, s * 0.34, 0.22, 0.12, { s: [0.95, 0.66, 1.3], part: 'leg' }); put(g, ball(0.1, 12), pink, s * 0.36, 0.4, 0.44, { part: 'leg' }); }
    frill([[0.42, 2.12], [0.56, 2.08], [0.74, 1.96], [0.82, 1.86]], 13, 0.04, sl); put(g, donut(0.8, 0.035), lace, 0, 1.87, 0, { r: [PI / 2, 0, 0] });
    put(g, tube([[-0.5, 1.84, 0.62], [-0.5, 1.6, 0.72], [-0.49, 1.42, 0.79], [-0.25, 1.4, 0.88], [0, 1.39, 0.92], [0.25, 1.4, 0.88], [0.49, 1.42, 0.79], [0.5, 1.6, 0.72], [0.5, 1.84, 0.62]], 0.045), lace); for (const h of [1.72, 1.54]) put(g, new THREE.CylinderGeometry(0.065, 0.065, 0.05, 16), pink, 0, h, 0.83 + (1.72 - h) * 0.3, { r: [PI / 2 - 0.35, 0, 0] }); bowTie(g, pink, 0, 1.36, 0.96, 0.42, 0.95);
    topPart(g, h => put(h, donut(1.33, 0.1, PI), pink, 0, y + 0.1, -0.02, { r: [0.08, 0, 0], s: [1, 1, 1.3] })); return g;
  }
  // 파자마 2: 노란 깅엄 반팔 반바지, 파란 테두리
  function gearPajamaYellow() {
    const g = G(), c = '#F6C90E', m = gingham(c, 20, 6), sl = gingham(c, 8, 3), blue = clay('#5E8FC4', { roughness: 0.6 }), skin = clay(COLOR.skin, { roughness: 0.6 }); coat(g, m, 1.03, 0.66); put(g, donut(1.0, 0.035), blue, 0, 0.68, 0, { r: [PI / 2, 0, 0] });
    for (const s of [-1, 1]) {
      put(g, pill(0.245, 0.55), skin, s * 0.88, 1.4, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, new THREE.CylinderGeometry(0.27, 0.37, 0.52, seg(24, 14)), sl, s * 0.81, 1.56, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, ball(0.28, 18), sl, s * 0.64, 1.78, 0.04, { part: 'arm' }); put(g, new THREE.CylinderGeometry(0.375, 0.38, 0.045, seg(24, 14)), blue, s * 0.94, 1.38, 0.05, { r: [0, 0, s * 0.62], part: 'arm' });
      put(g, pill(0.315, 0.36), skin, s * 0.34, 0.5, 0, { part: 'leg' }); put(g, ball(0.41, 22), skin, s * 0.34, 0.22, 0.12, { s: [0.95, 0.66, 1.3], part: 'leg' }); put(g, new THREE.CylinderGeometry(0.4, 0.43, 0.34, seg(24, 14)), sl, s * 0.36, 0.6, 0, { part: 'leg' }); put(g, new THREE.CylinderGeometry(0.437, 0.44, 0.045, seg(24, 14)), blue, s * 0.36, 0.46, 0, { part: 'leg' });
      // 넓은 깃
      const pts = [[0, 0], [0.12, 0.13], [0.42, 0.24], [0.56, 0.02], [0.5, -0.22], [0.25, -0.27], [0.04, -0.42]], f = new THREE.Group(); f.position.set(s * 0.05, 1.82, 0.74); f.rotation.set(-0.62, s * 0.5, 0); g.add(f);
      put(f, slab(polygon((s > 0 ? pts : [...pts].reverse()).map(([a, b]) => [a * s, b])), 0.07, 0.03), clay('#FBE58A'), 0, 0, 0.07); put(f, tube(pts.slice(2).map(([a, b]) => [a * s, b, 0.1]), 0.03), blue);
    }
    put(g, tube([[0.02, 1.5, 0.94], [0.02, 1.2, 0.97], [0.02, 0.9, 1.0], [0.02, 0.68, 1.03]], 0.028), blue); for (const h of [1.36, 1.08, 0.82]) put(g, new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), blue, 0.13, h, 0.96 + (1.36 - h) * 0.12, { r: [PI / 2 - 0.12, 0.12, 0] });
    const pk = new THREE.Group(); pk.position.set(0.52, 1.36, 0.76); pk.rotation.set(-0.3, 0.58, 0); g.add(pk); put(pk, rbox(0.36, 0.34, 0.06, 0.03), clay('#FBDD62')); put(pk, rbox(0.38, 0.05, 0.08, 0.02), blue, 0, 0.13, 0.01); return g;
  }
  function gearCabbage() {   // 생배추 탈: 하얀 줄기에 초록 잎이 겹겹이
    const g = G(), leafMat = drawn(256, 384, 1, 1, { side: THREE.DoubleSide, roughness: 0.6 }, x => {
      const bg = x.createLinearGradient(0, 0, 0, 384); bg.addColorStop(0, '#4F9A38'); bg.addColorStop(0.3, '#79B94A'); bg.addColorStop(0.62, '#C6DE8C'); bg.addColorStop(1, '#F7F6E2'); x.fillStyle = bg; x.fillRect(0, 0, 256, 384);
      const side = x.createLinearGradient(0, 0, 256, 0); for (const [t, a] of [[0, 0.75], [0.22, 0.2], [0.5, 0], [0.78, 0.2], [1, 0.75]]) side.addColorStop(t, `rgba(62, 134, 44, ${a})`); x.fillStyle = side; x.fillRect(0, 0, 256, 300);
      x.fillStyle = '#FBFAEE'; x.beginPath(); x.moveTo(74, 384); x.quadraticCurveTo(108, 190, 124, 40); x.lineTo(132, 40); x.quadraticCurveTo(148, 190, 182, 384); x.fill(); x.strokeStyle = 'rgba(246, 248, 220, 0.85)'; x.lineCap = 'round';
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { x.lineWidth = 5 - i * 0.4; const y = 330 - i * 42; x.beginPath(); x.moveTo(128 + s * 6, y); x.quadraticCurveTo(128 + s * 52, y - 26, 128 + s * (104 - i * 3), y - 74); x.stroke(); }
    });
    faceMask(g, clay('#DDEBB4', { roughness: 0.6 }), clay('#F1F4D6', { roughness: 0.55 }), 1.5, 2.24, [1.02, 1.14, 1.02], 0.14);
    // a는 도는 각도(0이 앞), y0~y1 높이, out은 겉으로 나온 정도
    const leaf = (a, wide, y0, y1, out, flare, k) => { const q = new THREE.PlaneGeometry(1, 1, seg(30, 16), seg(28, 14)), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, w = wide * (0.5 + 0.62 * sin(Math.min(1, v * 0.92 + 0.06) * PI * 0.72)), t = a + u * w, frill = Math.pow(abs(u), 2.2) * smooth(0.15, 0.6, v) + smooth(0.8, 1, v) * 0.8, y = y0 + (y1 - y0) * v - u * u * 0.32 * smooth(0.5, 1, v), r = 1.56 * Math.sqrt(Math.max(0.06, 1 - Math.pow((y - 0.2) / 2.05, 2))) + out + flare * Math.pow(v, 3) + 0.085 * frill * sin(u * 8 + v * 13 + k); p.setXYZ(i, sin(t) * r, HEAD + y + 0.06 * frill * sin(u * 11 + k * 2), cos(t) * r - 0.1); } q.computeVertexNormals(); put(g, q, leafMat); };
    for (const [a, k] of [[-0.62, 0], [0.62, 1], [0, 2], [PI, 3]]) leaf(a, 0.72, 1.12, 2.35, -0.12, -0.1, k);
    for (let i = 0; i < 5; i++) leaf(1.42 + i * (PI * 2 - 2.84) / 4, 0.62, -1.3, 2.12, 0.05, 0.12, i + 4); for (let i = 0; i < 4; i++) leaf(1.75 + i * (PI * 2 - 3.5) / 3, 0.6, -1.32, 1.65, 0.17, 0.32, i + 10);
    put(g, new THREE.CylinderGeometry(0.62, 0.5, 0.22, seg(26, 14)), clay('#F5F1DC'), 0, HEAD - 1.36, -0.45, { r: [0.25, 0, 0] }); return g;
  }
  function gearKimchiJar() {   // 김장독 옷: 독에서 얼굴만 내밀고 뚜껑을 모자로 썼다
    const g = G(), m = clay('#7A4630', { roughness: 0.26, envMapIntensity: 1 }), line = clay('#92593E', { roughness: 0.3 }), dark = clay('#5C3323', { roughness: 0.3 }), white = clay('#F8F4E2', { roughness: 0.5 }), red = clay('#D8432E', { roughness: 0.35 }), green = clay('#6FA548', { roughness: 0.5 }), y = HEAD;
    const P = [[0.001, 0.2], [1.02, 0.2], [1.1, 0.3], [1.42, 0.78], [1.56, 1.24], [1.5, 1.64], [1.24, 2.0], [1.18, 2.08], [1.26, 2.16], [1.36, 2.22], [1.34, 2.32], [1.18, 2.32], [1.08, 2.2], [0.001, 2.16]]; put(g, lathe(P, 56), m); for (const [r, h] of [[1.53, 1.02], [1.565, 1.32], [1.46, 1.72]]) put(g, donut(r, 0.032), line, 0, h, 0, { r: [PI / 2, 0, 0] });
    // 손으로 쓱 그린 물결무늬
    const R = h => 1.565 - 0.34 * Math.pow(abs(h - 1.28) / 0.72, 2), wave = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * PI * 2, h = 1.17 + 0.085 * sin(a * 9); wave.push([sin(a) * (R(h) + 0.005), h, cos(a) * (R(h) + 0.005)]); } put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wave.map(p => V(...p)), false), 180, 0.026, 6), line);
    for (const s of [-1, 1]) { put(g, donut(0.2, 0.075), dark, s * 1.52, 1.5, 0, { r: [0, 0, s * -0.3], s: [0.8, 1, 1] }); put(g, ball(0.4, 18), clay(COLOR.navy, { roughness: 0.4 }), s * 0.42, 0.18, 0.3, { s: [0.95, 0.6, 1.3], part: 'leg' }); }
    // 독 입구로 삐져나온 김치
    for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2 + 0.2, q = new THREE.Group(); q.position.set(sin(a) * 1.16, 2.33 + rnd(i) * 0.05, cos(a) * 1.16); q.rotation.set(0, a, 0); g.add(q); put(q, ball(1, 14), i % 3 === 0 ? white : i % 3 === 1 ? red : green, 0, 0, 0.05, { s: [0.3, 0.09, 0.24], r: [0.45 + rnd(i + 4) * 0.5, 0, (rnd(i + 9) - 0.5) * 0.5] }); if (i % 3 === 0) put(q, ball(1, 12), red, 0.03, 0.07, 0.1, { s: [0.17, 0.05, 0.15], r: [0.6, 0, 0.2] }); }
    // 뚜껑 모자
    const h = new THREE.Group(); h.position.set(0, y + 0.86, -0.1); h.rotation.set(-0.08, 0, 0.09); g.add(h); put(h, lathe([[1.1, 0.02], [1.62, -0.04], [1.72, 0.04], [1.68, 0.14], [1.4, 0.3], [0.85, 0.62], [0.42, 0.74], [0.001, 0.76]], 52), m); for (const [r, v] of [[1.42, 0.3], [0.98, 0.56]]) put(h, donut(r, 0.03), line, 0, v, 0, { r: [PI / 2, 0, 0] });
    put(h, lathe([[0.3, 0.72], [0.26, 0.84], [0.4, 0.98], [0.38, 1.06], [0.001, 1.08]], 28), dark); put(h, ball(1, 24), clay(COLOR.snow, { roughness: 0.9 }), -0.1, 0.62, -0.1, { s: [1.02, 0.24, 0.98] }); for (const [x, z, r] of [[1.15, 0.5, 0.17], [-0.95, 0.85, 0.2], [0.3, 1.2, 0.15], [-1.2, -0.3, 0.18]]) put(h, ball(r, 14), clay(COLOR.snow, { roughness: 0.9 }), x, 0.33 + (1.3 - Math.hypot(x, z)) * 0.3, z, { s: [1.3, 0.5, 1.2] }); return g;
  }
  /* ---------- 머리에 얹는 설음식과 소품 ---------- */
  const glaze = (x, r = 0.5) => clay(x, { roughness: r, envMapIntensity: 0.9 }), foodTop = (g, tilt = 0.1) => { const h = new THREE.Group(); h.position.set(0, HEAD + 0.98, -0.06); h.rotation.set(tilt, 0, -0.04); g.add(h); return h; };
  function gearGalbi() {   // 갈비찜
    const g = G(), h = foodTop(g), pot = glaze('#CFC4B0', 0.75), meat = [glaze('#5A2C1C', 0.26), glaze('#6E3822', 0.28), glaze('#4A2216', 0.24)], bone = glaze('#F0DDB0', 0.5), marrow = glaze('#7A4A34', 0.7);
    put(h, lathe([[0.001, 0], [1.02, 0], [1.2, 0.12], [1.42, 0.5], [1.46, 0.62], [1.4, 0.66], [1.32, 0.56], [1.22, 0.36], [0.001, 0.34]], 48), pot); for (const v of [0.3, 0.46]) put(h, donut(1.31 + (v - 0.3) * 0.55, 0.018), glaze('#B5A78F', 0.8), 0, v, 0, { r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) put(h, ball(0.3, 18), pot, s * 1.5, 0.52, 0, { s: [1, 0.35, 1.1] });
    put(h, new THREE.CylinderGeometry(1.3, 1.24, 0.05, seg(40, 20)), glaze('#3E1E12', 0.12), 0, 0.46, 0);
    const chunk = (x, y, z, k, t, i) => { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.set((rnd(i) - 0.5) * 0.5, t, (rnd(i + 5) - 0.5) * 0.5); q.scale.setScalar(k); h.add(q); put(q, rbox(0.66, 0.34, 0.5, 0.1), meat[i % 3]); put(q, rbox(0.42, 0.16, 0.42, 0.07), meat[(i + 1) % 3], -0.08, 0.17, 0, { r: [0.1, 0.3, 0.1] }); if (i % 3 !== 2) { put(q, rbox(0.3, 0.24, 0.62, 0.1), bone, 0.2, 0.08, 0.02); for (const f of [-1, 1]) put(q, ball(0.1, 14), marrow, 0.2, 0.08, 0.02 + f * 0.31, { s: [1.1, 0.85, 0.3] }); } };
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; chunk(cos(a) * 0.82, 0.62, sin(a) * 0.82, 0.95, -a + PI / 2, i); } for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + 0.6; chunk(cos(a) * 0.36, 0.86, sin(a) * 0.36, 1, i * 1.3, i + 8); }
    for (const [x, z] of [[-0.95, 0.42], [0.72, -0.72]]) put(h, ball(0.25, 18), glaze('#E4562A', 0.35), x, 0.86, z, { s: [1, 0.85, 1] }); put(h, new THREE.CylinderGeometry(0.13, 0.15, 0.62, 16), glaze('#B9D27A', 0.45), 0.86, 0.9, 0.42, { r: [1.2, 0.4, 0.3] });
    for (let i = 0; i < 14; i++) put(h, pill(0.024, 0.62), glaze('#3F8F3A', 0.5), -0.02 + (i % 5 - 2) * 0.045, 1.13 + (i / 5 | 0) * 0.04, 0.12 + (i % 3) * 0.03, { r: [0, 0.5, PI / 2 + (i % 5 - 2) * 0.06] }); put(h, ball(0.08, 12), glaze('#F6E2B4'), 0, 1.25, 0.14, { s: [1.4, 0.5, 1] }); return g;
  }
  function gearFish() {   // 생선구이 두 마리
    const g = G(), h = foodTop(g, 0.16), white = glaze('#FBFBFD', 0.22), dish = lathe([[0.001, 0], [0.8, 0], [0.95, 0.08], [1.5, 0.24], [1.62, 0.32], [1.58, 0.36], [1.42, 0.28], [0.001, 0.14]], 84), a = dish.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), r = Math.hypot(x, z), k = 1 + 0.035 * smooth(0.9, 1.6, r) * abs(cos(Math.atan2(z, x) * 12)); a.setXYZ(i, x * k, a.getY(i), z * k); } dish.computeVertexNormals(); put(h, dish, white);
    const skin = drawn(256, 128, 1, 1, { roughness: 0.42 }, x => { const b = x.createLinearGradient(0, 0, 0, 128); b.addColorStop(0, '#F3E3BC'); b.addColorStop(0.5, '#C99A55'); b.addColorStop(1, '#8D7B5E'); x.fillStyle = b; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 46; i++) { x.fillStyle = ['rgba(140,58,20,.5)', 'rgba(94,40,18,.45)', 'rgba(226,150,66,.5)'][i % 3]; x.beginPath(); x.ellipse(rnd(i) * 256, 34 + rnd(i + 60) * 84, 5 + rnd(i + 90) * 17, 3 + rnd(i + 120) * 8, rnd(i) * 3, 0, 7); x.fill(); } });
    for (const [z, k] of [[-0.42, 0], [0.44, 1]]) {
      const f = new THREE.Group(); f.position.set(0.02 + k * 0.05, 0.42, z); f.rotation.set(0.12, 0.12, 0); h.add(f); const b = ball(1, 44), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = (x + 1) / 2, w = Math.pow(sin(Math.min(1, t * 0.86 + 0.09) * PI), 0.75) * (1 - 0.35 * t); p.setXYZ(i, x * 1.28, p.getY(i) * 0.24 * (0.55 + w * 0.6), p.getZ(i) * 0.44 * (0.35 + w)); } b.computeVertexNormals(); put(f, b, skin);
      const t = new THREE.Shape(); t.moveTo(0, -0.09); t.lineTo(0.42, -0.3); t.quadraticCurveTo(0.33, 0, 0.42, 0.3); t.lineTo(0, 0.09); put(f, slab(t, 0.08, 0.02), glaze('#94703E', 0.6), 1.16, 0.02, 0, { r: [PI / 2, 0, 0] });
      const fin = new THREE.Shape(); fin.moveTo(-0.5, 0); fin.quadraticCurveTo(-0.1, 0.24, 0.55, 0.04); fin.lineTo(0.55, 0); put(f, slab(fin, 0.06, 0.02), glaze('#8A6436', 0.6), 0, 0.02, -0.38, { r: [-PI / 2, 0, 0] }); put(f, ball(0.095, 16), glaze('#F6F0DC', 0.3), -0.93, 0.17, 0.06, { s: [1, 0.6, 1] }); put(f, ball(0.055, 12), glaze('#4A2E20', 0.3), -0.93, 0.22, 0.07); put(f, tube([[-0.7, 0.2, -0.16], [-0.62, 0.235, 0], [-0.7, 0.19, 0.18]], 0.02), glaze('#6E3F20')); for (const q of [-0.2, 0.15, 0.5]) put(f, tube([[q - 0.09, 0.2, -0.17], [q, 0.25, 0], [q + 0.08, 0.2, 0.17]], 0.024), glaze('#5A2C16'));
    } return g;
  }
  function gearTangerines() {   // 귤 바구니
    const g = G(), h = foodTop(g, 0.06), weave = drawn(128, 128, 10, 3, { roughness: 0.85, side: THREE.DoubleSide }, x => { x.fillStyle = '#A9713A'; x.fillRect(0, 0, 128, 128); for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { const X = c * 64 + (r % 2) * 32, l = x.createLinearGradient(0, r * 32, 0, r * 32 + 32); l.addColorStop(0, '#B97F43'); l.addColorStop(0.45, '#E3B270'); l.addColorStop(1, '#8F5C2C'); x.fillStyle = l; for (const o of [0, -128]) { x.beginPath(); x.roundRect(X + o + 2, r * 32 + 2, 60, 28, 12); x.fill(); } } });
    put(h, lathe([[0.95, 0.02], [1.08, 0.12], [1.24, 0.4], [1.34, 0.66]], 48), weave); put(h, new THREE.CylinderGeometry(1.0, 0.95, 0.08, seg(36, 18)), glaze('#8F5C2C', 0.9), 0, 0.04, 0); for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; put(h, ball(0.095, 10), glaze(i % 2 ? '#D9A45F' : '#B57A3E', 0.85), cos(a) * 1.35, 0.68, sin(a) * 1.35, { s: [1, 0.85, 1.35], r: [0, -a, 0.35] }); }
    const fruit = (x, y, z, r, i) => { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.set((rnd(i) - 0.5) * 0.7, i, (rnd(i + 7) - 0.5) * 0.7); h.add(q); put(q, ball(r, 26), glaze(['#F58A1C', '#F27A12', '#F7981F'][i % 3], 0.42), 0, 0, 0, { s: [1, 0.86, 1] }); put(q, ball(0.055, 10), glaze('#4F7A34'), 0, r * 0.84, 0, { s: [1, 0.5, 1] }); if (i % 2 === 0) put(q, ball(1, 14), glaze('#3E8A3A', 0.4), 0.19, r * 0.9, 0.04, { s: [0.22, 0.03, 0.1], r: [0, 0.4, 0.22] }); };
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; fruit(cos(a) * 0.88, 0.66, sin(a) * 0.88, 0.37, i); } for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.4; fruit(cos(a) * 0.48, 1.05, sin(a) * 0.48, 0.38, i + 8); } fruit(0, 1.46, 0, 0.4, 14); return g;
  }
  function gearBooks() {   // 책더미
    const g = G(), h = foodTop(g, 0.02), page = glaze('#F6EEDB', 0.9), lineC = glaze('#DCCFB2', 0.9); let y = 0;
    [['#CDA552', 1.9, 1.35, 0.34, 0.12], ['#B98B3E', 1.55, 1.2, 0.26, -0.3], ['#2F6AA8', 1.7, 1.25, 0.32, 0.22], ['#D9623C', 1.62, 1.22, 0.22, -0.12], ['#C9AE6A', 1.45, 1.1, 0.2, 0.34], ['#5E8A44', 1.6, 1.15, 0.24, -0.2], ['#C49A55', 1.4, 1.1, 0.3, 0.42]].forEach(([c, w, d, t, turn], i) => {
      const b = new THREE.Group(), m = glaze(c, 0.6); b.position.set((rnd(i) - 0.5) * 0.16, y + t / 2, (rnd(i + 5) - 0.5) * 0.14); b.rotation.y = turn; h.add(b); put(b, rbox(w - 0.08, t - 0.09, d - 0.1, 0.02), page, 0.03, 0, 0.02); for (const s of [-1, 1]) put(b, rbox(w, 0.055, d, 0.025), m, 0, s * (t / 2 - 0.028), 0); put(b, rbox(0.08, t, d, 0.035), m, -w / 2 + 0.03, 0, 0);
      for (const q of [-0.25, 0, 0.25]) put(b, rbox(w - 0.1, 0.008, 0.012, 0.003), lineC, 0.03, q * (t - 0.1), d / 2 - 0.028); if (i % 2 === 0) for (const s of [-1, 1]) put(b, rbox(0.012, t * 0.99, 0.05, 0.004), glaze('#F4DFA0', 0.4), -w / 2 - 0.012, 0, s * d * 0.3); y += t;
    }); return g;
  }
  function gearSamgyetang() {   // 삼계탕 뚝배기
    const g = G(), h = foodTop(g), pot = glaze('#35343A', 0.42), skin = glaze('#F1CFA0', 0.4), deep = glaze('#DDB27C', 0.45); put(h, lathe([[0.001, 0], [0.85, 0], [0.98, 0.08], [1.36, 0.52], [1.44, 0.8], [1.52, 0.86], [1.5, 0.98], [1.34, 0.98], [1.28, 0.8], [0.001, 0.76]], 48), pot); put(h, new THREE.CylinderGeometry(1.31, 1.29, 0.05, seg(40, 20)), glaze('#F6EBCB', 0.14), 0, 0.84, 0);
    put(h, ball(0.72, 34), skin, 0.02, 1.02, 0, { s: [1.12, 0.78, 0.92] }); put(h, ball(0.46, 24), skin, -0.42, 1.0, 0.02, { s: [1, 0.8, 1.05] }); put(h, pill(0.02, 0.5), deep, -0.2, 1.56, 0, { r: [0, 0, PI / 2 - 0.12] });
    for (const s of [-1, 1]) { put(h, ball(0.33, 20), skin, 0.42, 1.06, s * 0.52, { s: [1.3, 0.85, 0.85], r: [0, s * 0.3, 0.3] }); put(h, tube([[0.66, 1.16, s * 0.46], [0.94, 1.36, s * 0.24], [1.04, 1.44, s * 0.1]], 0.1), skin); put(h, ball(0.13, 14), glaze('#FBF1DC'), 1.08, 1.47, s * 0.08); put(h, ball(0.22, 16), deep, -0.32, 1.02, s * 0.64, { s: [1.5, 0.6, 0.6], r: [0, s * 0.35, 0] }); }
    for (const [x, z] of [[-0.9, 0.72], [0.62, 1.0], [-0.55, -0.98]]) { put(h, ball(0.17, 16), glaze('#8E1F22', 0.25), x, 0.92, z, { s: [1.3, 0.85, 0.95], r: [0, x * 2, 0] }); } for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.4; put(h, donut(0.085, 0.035), glaze('#5FA84A'), cos(a) * 1.08, 0.9, sin(a) * 1.08, { r: [PI / 2 + 0.2, 0, 0] }); }
    const root = glaze('#EAD9A8', 0.6); put(h, tube([[-0.2, 0.93, 0.98], [0.12, 0.99, 0.94], [0.3, 0.94, 0.86]], 0.085), root); for (const k of [0, 1, 2]) put(h, tube([[-0.18, 0.93, 0.98], [-0.42, 0.93, 0.98 + (k - 1) * 0.1], [-0.62, 0.9, 0.9 + (k - 1) * 0.16]], 0.026), root); return g;
  }
  function gearSwirl() {   // 뱅글뱅글 안경
    const g = G(), black = clay('#1B1A22', { roughness: 0.22, envMapIntensity: 1.3 }), y = HEAD - 0.04, lens = drawn(256, 256, 1, 1, { roughness: 0.3 }, x => { x.fillStyle = '#FBFBFD'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#17161D'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 200; i++) { const t = i / 200, a = t * PI * 6.4, r = 6 + t * 98; x.lineTo(128 + cos(a) * r, 128 + sin(a) * r); } x.stroke(); });
    for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(s * 0.54, y, 1.24); f.rotation.y = s * 0.36; g.add(f); put(f, new THREE.CircleGeometry(0.45, seg(44, 24)), lens, 0, 0, 0.03); put(f, new THREE.CylinderGeometry(0.46, 0.46, 0.06, seg(40, 20)), black, 0, 0, -0.03, { r: [PI / 2, 0, 0] }); put(f, donut(0.47, 0.07), black, 0, 0, 0.02); put(g, tube([[s * 0.98, y + 0.12, 1.06], [s * 1.26, y + 0.14, 0.55], [s * 1.31, y + 0.1, -0.1]], 0.07), black); }
    put(g, tube([[-0.13, y + 0.06, 1.39], [0, y + 0.13, 1.43], [0.13, y + 0.06, 1.39]], 0.06), black); return g;
  }
  /* ---------- 손에 드는 것 (옷, 머리, 안경과 같이 쓴다) ---------- */
  const inHand = (g, s = 1, tilt = 0.42) => { const h = new THREE.Group(); h.position.set(s * 1.2, 1.02, 0.32); h.rotation.set(0.12, 0, s * -tilt); g.add(h); return h; }, armed = g => { g.traverse(m => { if (m.isMesh) m.userData.part = 'arm'; }); return g; };
  function gearSwatter() {   // 파리채
    const g = G(), h = inHand(g), green = clay('#35D07A', { roughness: 0.35 }), net = drawn(256, 256, 1, 1, { roughness: 0.4, alphaTest: 0.5, side: THREE.DoubleSide }, x => { x.fillStyle = '#35D07A'; x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'destination-out'; for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) { x.beginPath(); x.roundRect(c * 17 + 4, r * 17 + 4, 11, 11, 3); x.fill(); } });
    put(h, pill(0.075, 1.7), green, 0, 0.55, 0); put(h, pill(0.11, 0.5), green, 0, -0.12, 0); const S = new THREE.Shape(), P = []; for (let i = 0; i <= 28; i++) { const u = i / 28 * 2 - 1; P.push([u * 0.6 + 0, 1.12 - 0.16 * u * u + 0.045 * abs(sin(u * 9))]); } const out = [[-0.14, 0], [-0.5, 0.24], ...P.map(([a, b]) => [a * 0.92, b]), [0.5, 0.24], [0.14, 0]]; out.forEach(([a, b], i) => S[i ? 'lineTo' : 'moveTo'](a, b)); S.closePath();
    const face = new THREE.ShapeGeometry(S), p = face.attributes.position, uv = face.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.2 + 0.5, p.getY(i) / 1.2); put(h, face, net, 0, 1.42, 0); put(h, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(out.map(([a, b]) => V(a, b, 0)), true), 90, 0.045, 7, true), green, 0, 1.42, 0); for (const [a, b] of [[0, 1.05], [-0.36, 0.98], [0.36, 0.98]]) put(h, tube([[a * 0.2, 0.02, 0.01], [a * 0.7, 0.45, 0.02], [a, b, 0.01]], 0.03), green, 0, 1.42, 0); return armed(g);
  }
  function gearScratcher() {   // 효자손
    const g = G(), h = inHand(g), wood = clay('#D9963F', { roughness: 0.45 }), dark = clay('#B87528', { roughness: 0.5 }), W = (y, w) => [w, y]; put(h, lathe([[0.001, -0.62], W(-0.6, 0.12), W(-0.2, 0.14), W(0.06, 0.13), W(0.16, 0.085), W(0.3, 0.12), W(0.8, 0.1), W(1.3, 0.085), W(1.42, 0.06), W(1.5, 0.1), [0.001, 1.52]], 26), wood, 0, 0, 0, { s: [1, 1, 0.62] });
    const hand = new THREE.Shape(); hand.moveTo(-0.09, 0); hand.quadraticCurveTo(-0.2, 0.2, -0.24, 0.5); hand.lineTo(0.24, 0.5); hand.quadraticCurveTo(0.2, 0.2, 0.09, 0); put(h, slab(hand, 0.11, 0.03), wood, 0, 1.46, 0); for (let i = 0; i < 5; i++) put(h, tube([[(i - 2) * 0.1, 0, 0], [(i - 2) * 0.108, 0.16, 0.03], [(i - 2) * 0.11, 0.25, 0.15], [(i - 2) * 0.108, 0.24, 0.27]], 0.046), i % 2 ? dark : wood, 0, 1.92, 0);
    const tag = drawn(64, 192, 1, 1, { roughness: 0.5 }, x => { x.fillStyle = '#D9963F'; x.fillRect(0, 0, 64, 192); x.fillStyle = '#2A1A10'; x.font = '800 54px NanumSquareRound, "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; [...'효자손'].forEach((c, i) => x.fillText(c, 32, 34 + i * 62)); }); put(h, new THREE.PlaneGeometry(0.17, 0.52), tag, 0, 0.62, 0.075); return armed(g);
  }
  function gearPillow(base, lines) {   // 체크 베개
    const g = G(), h = inHand(g, -1, 0), cloth = drawn(256, 256, 2, 1.5, { roughness: 0.9 }, x => { x.fillStyle = base; x.fillRect(0, 0, 256, 256); for (const [at, w, c, o] of lines) { x.fillStyle = c; x.globalAlpha = o; x.fillRect(at, 0, w, 256); x.fillRect(0, at, 256, w); } x.globalAlpha = 1; }), pipe = clay(lines[0][2], { roughness: 0.9 }), k = new THREE.Group(); k.position.set(-0.22, -0.18, 0.12); k.rotation.set(-0.1, -0.35, 0.3); h.add(k);
    for (const f of [1, -1]) { const q = new THREE.PlaneGeometry(1.5, 1.08, 22, 18), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.75, v = p.getY(i) / 0.54, pin = 1 - 0.07 * (1 - u * u) * v * v - 0.07 * (1 - v * v) * u * u; p.setXYZ(i, p.getX(i) * (1 - 0.09 * (1 - v * v)), p.getY(i) * (1 - 0.09 * (1 - u * u)), 0.36 * Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), 0.55) * pin + 0.018 * sin(u * 7 + v * 5) * (1 - u * u)); } q.computeVertexNormals(); put(k, q, cloth, 0, 0, 0, { r: [0, f > 0 ? 0 : PI, 0] }); }
    const e = []; for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let i = 0; i < 6; i++) { const t = i / 6, u = a + (c - a) * t, v = b + (d - b) * t; e.push(V(u * 0.75 * (1 - 0.09 * (1 - v * v)), v * 0.54 * (1 - 0.09 * (1 - u * u)), 0)); } put(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e, true), 70, 0.03, 6, true), pipe); return armed(g);
  }
  function gearCleaner() {   // 빨간 앞치마와 고무장갑
    const g = G(), navy = clay('#27375F', { roughness: 0.8 }), red = clay('#E3261C', { roughness: 0.6 }), glove = clay('#F0436E', { roughness: 0.28, envMapIntensity: 1.1 }), jean = clay('#33435F'), shoe = clay('#5A6068'); coat(g, navy, 0.96, 0.6); legs(g, jean, shoe);
    for (const s of [-1, 1]) { put(g, new THREE.CylinderGeometry(0.27, 0.34, 0.46, seg(24, 12)), navy, s * 0.79, 1.58, 0.05, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, ball(0.275, 16), navy, s * 0.63, 1.8, 0.04, { part: 'arm' }); put(g, pill(0.26, 0.42), glove, s * 0.99, 1.26, 0.06, { r: [0, 0, s * 0.62], part: 'arm' }); put(g, donut(0.28, 0.055), glove, s * 0.86, 1.45, 0.06, { r: [PI / 2, s * -0.62, 0], part: 'arm' }); put(g, ball(0.29, 18), glove, s * 1.16, 1.0, 0.1, { part: 'arm' }); for (let i = -1; i <= 1; i++) put(g, pill(0.085, 0.16), glove, s * 1.24, 0.8, 0.1 + i * 0.15, { r: [0, 0, s * 0.35], part: 'arm' }); put(g, pill(0.08, 0.12), glove, s * 1.04, 0.92, 0.36, { r: [0.8, 0, 0], part: 'arm' }); }
    wrap(g, '#E3261C', [[1.14, 0.34], [1.14, 0.42], [1.09, 0.7], [0.99, 1.0], [0.97, 1.22]], 3.0); wrap(g, '#E3261C', [[0.97, 1.2], [0.96, 1.25], [0.9, 1.5], [0.79, 1.78]], 1.5); put(g, donut(0.97, 0.05), red, 0, 1.2, 0, { r: [PI / 2, 0, 0] });
    for (const s of [-1, 1]) { put(g, tube([[s * 0.5, 1.76, 0.6], [s * 0.52, 2.02, 0.25], [s * 0.5, 1.95, -0.3], [s * 0.4, 1.25, -0.93]], 0.075), red); put(g, ball(1, 14), red, s * 0.2, 1.2, -1.02, { s: [0.22, 0.13, 0.08], r: [0, 0, s * 0.3] }); } const pk = new THREE.Group(); pk.position.set(0, 0.86, 1.1); pk.rotation.x = -0.2; g.add(pk); put(pk, rbox(0.72, 0.3, 0.05, 0.03), clay('#C91D15', { roughness: 0.6 })); return g;
  }
  // 옥춘당(저승캔디): 가운데로 모이는 빨강, 노랑, 분홍 줄, 초록 선, 하양
  let CANDY = null;
  function okchun(g, r) {
    CANDY ??= drawn(512, 512, 1, 1, { roughness: 0.16, envMapIntensity: 1.3 }, x => { x.fillStyle = '#F8FBF6'; x.fillRect(0, 0, 512, 512); const wedge = (a, b, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 380, a, b); x.fill(); }; wedge(1.95, 5.35, '#E8321F'); wedge(5.33, 5.72, '#F9CF1B'); for (let i = 0; i < 6; i++) wedge(5.76 + i * 0.105, 5.795 + i * 0.105, '#F2838C'); wedge(6.4, 6.5, '#17994A');
      x.strokeStyle = 'rgba(248,251,246,.75)'; x.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a = 2.0 + rnd(i) * 3.3, s = 16 + rnd(i + 30) * 16, e = s + 16 + rnd(i + 60) * 46; x.lineWidth = 2 + rnd(i + 90) * 3; x.beginPath(); x.moveTo(256 + cos(a) * s, 256 + sin(a) * s); x.lineTo(256 + cos(a + 0.05) * e, 256 + sin(a + 0.05) * e); x.stroke(); } const c = x.createRadialGradient(256, 256, 4, 256, 256, 58); c.addColorStop(0, 'rgba(248,251,246,1)'); c.addColorStop(1, 'rgba(248,251,246,0)'); x.fillStyle = c; x.fillRect(190, 190, 132, 132); });
    const q = ball(r, 52), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i) / r, Y = p.getY(i) / r, Z = p.getZ(i) / r, d = Math.hypot(X, Z), e = d > 0.001 ? Math.pow(d, 0.72) / d : 1; uv.setXY(i, X * 0.5 + 0.5, 0.5 - Z * 0.5); p.setXYZ(i, X * r * Math.min(e, 1.5), Y * r * 0.36 - (Y > 0 ? 0.07 : -0.07) * r * Math.exp(-d * d * 14), Z * r * Math.min(e, 1.5)); } q.computeVertexNormals(); const h = new THREE.Group(); g.add(h); put(h, q, CANDY); return h;
  }
  function gearOkchun() { const g = G(), h = okchun(g, 1.32); h.position.set(0, HEAD + 1.5, -0.05); h.rotation.set(0.42, 0.15, 0.05); return g; }
  function gearSirutteok() {   // 시루떡 한 덩이
    const g = G(), h = new THREE.Group(), rice = clay('#F6EAE4', { roughness: 0.55 }), bean = clay('#7C4648', { roughness: 0.95 }), bean2 = clay('#94595A', { roughness: 0.95 }), bean3 = clay('#5E3236', { roughness: 0.95 }); h.position.set(0, HEAD + 1.04, -0.06); h.rotation.set(0.12, 0.35, -0.04); g.add(h);
    for (let i = 0; i < 3; i++) { put(h, rbox(1.86, 0.34, 1.5, 0.06), rice, 0, 0.3 + i * 0.5, 0, { r: [0, i * 0.05, 0] }); put(h, rbox(1.94, 0.2, 1.58, 0.08), bean, 0, 0.54 + i * 0.5, 0, { r: [0, i * 0.05, 0] }); } put(h, rbox(1.94, 0.18, 1.58, 0.08), bean, 0, 0.09, 0);
    for (let i = 0; i < 64; i++) put(h, ball(0.075, 9), [bean, bean2, bean3][i % 3], (rnd(i) - 0.5) * 1.8, 1.65, (rnd(i + 70) - 0.5) * 1.44, { s: [1.25, 0.7, 1] }); for (let i = 0; i < 48; i++) { const s = i % 2 ? 1 : -1; if (i % 4 < 2) put(h, ball(0.06, 8), [bean2, bean3][i % 2], (rnd(i + 5) - 0.5) * 1.8, 0.54 + (i % 3) * 0.5, s * 0.79); else put(h, ball(0.06, 8), [bean2, bean3][i % 2], s * 0.97, 0.54 + (i % 3) * 0.5, (rnd(i + 5) - 0.5) * 1.4); } return g;
  }
  function gearYakgwaTop() { const g = G(), h = yakgwa(g, 1.42, 0.62); h.position.set(0, HEAD + 1.42, -0.04); h.rotation.set(-PI / 2 + 0.34, 0, 0.1); return g; }
  const calyx = (h, y, k) => { const leaf = clay('#5E8F3E', { roughness: 0.7 }), dry = clay('#8A7A45', { roughness: 0.8 }); for (let i = 0; i < 4; i++) { const q = new THREE.Group(); q.position.y = y; q.rotation.y = i * PI / 2 + PI / 4; h.add(q); put(q, ball(1, 20), leaf, 0, -0.02 * k, 0.42 * k, { s: [0.34 * k, 0.07 * k, 0.42 * k], r: [0.22, 0, 0] }); put(q, pill(0.02 * k, 0.4 * k), dry, 0, 0.055 * k, 0.4 * k, { r: [PI / 2 + 0.22, 0, 0] }); } put(h, ball(0.2 * k, 16), dry, 0, y + 0.03 * k, 0, { s: [1, 0.6, 1] }); put(h, pill(0.075 * k, 0.2 * k), clay('#6B4A2A'), 0, y + 0.2 * k, 0, { r: [0, 0, 0.25] }); };
  function gearPersimmon() {   // 머리에 얹은 단감
    const g = G(), h = new THREE.Group(), q = ball(1.16, 44), p = q.attributes.position; h.position.set(0, HEAD + 1.72, -0.05); h.rotation.set(0.14, 0.3, -0.06); g.add(h); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), k = 1 + 0.045 * cos(a * 4); p.setXYZ(i, x * k, y * 0.74 - 0.14 * Math.exp(-r * r * 5) * Math.sign(y), z * k); } q.computeVertexNormals(); put(h, q, clay('#F58A1F', { roughness: 0.28, envMapIntensity: 1.1 })); calyx(h, 0.78, 1); return g;
  }
  // 탈의 천: 높이에 따라 색이 바뀐다
  const tall = (o, f) => drawn(256, 256, 1, 1, o, f);
  function gearPersimmonMask() { const g = G(), h = faceMask(g, clay('#F58A1F', { roughness: 0.3, envMapIntensity: 1.1 }), clay('#FBA544', { roughness: 0.4 }), 1.66, 2.3, [1.14, 0.98, 1.08], 0.12, v => { const a = Math.atan2(v.z, v.x), k = 1 + 0.05 * cos(a * 4 + PI) * (1 - abs(v.y) / 1.7); v.x *= k; v.z *= k; v.y -= 0.16 * Math.exp(-(v.x * v.x + v.z * v.z) * 3) * Math.sign(v.y); }); calyx(h, 1.55, 1.35); return g; }
  function gearChestnutMask() {   // 알밤 탈
    const g = G(), skin = tall({ roughness: 0.24, envMapIntensity: 1.2 }, x => { x.fillStyle = '#6E3218'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? 'rgba(150,80,40,.35)' : 'rgba(58,22,10,.35)'; x.fillRect(rnd(i) * 256, 0, 2 + rnd(i + 40) * 6, 256); } x.fillStyle = '#D9B27C'; x.beginPath(); x.moveTo(0, 256); for (let i = 0; i <= 64; i++) x.lineTo(i * 4, 190 + 5 * sin(i / 64 * PI * 6)); x.lineTo(256, 256); x.fill(); x.fillStyle = 'rgba(140,96,54,.6)'; for (let i = 0; i < 90; i++) x.fillRect(rnd(i + 200) * 256, 200 + rnd(i + 300) * 54, 3, 3); });
    faceMask(g, skin, clay('#8A4526', { roughness: 0.35 }), 1.6, 2.28, [1.16, 1.02, 1.04], 0.12, v => { const t = Math.max(0, v.y / 1.6); v.y += 0.62 * Math.pow(t, 5); v.x *= 1 - 0.1 * t * t; }); put(g, new THREE.ConeGeometry(0.09, 0.34, 10), clay('#D9B27C'), 0, HEAD + 2.45, -0.1); return g;
  }
  function gearAcornMask() {   // 도토리 탈
    const g = G(), nut = clay('#C08440', { roughness: 0.26, envMapIntensity: 1.15 }), cap = drawn(128, 128, 9, 4, { roughness: 0.85 }, x => { x.fillStyle = '#5E3B22'; x.fillRect(0, 0, 128, 128); for (let r = 0; r < 3; r++) for (let c = -1; c < 3; c++) { const X = c * 64 + (r % 2) * 32, Y = r * 64 - 8; x.fillStyle = '#8A5C36'; x.beginPath(); x.moveTo(X + 32, Y); x.quadraticCurveTo(X + 66, Y + 30, X + 32, Y + 66); x.quadraticCurveTo(X - 2, Y + 30, X + 32, Y); x.fill(); x.strokeStyle = '#A97A4C'; x.lineWidth = 4; x.stroke(); } });
    faceMask(g, nut, clay('#D29A56', { roughness: 0.35 }), 1.56, 2.26, [1.06, 1.06, 1.04], 0.06, v => { const t = Math.max(0, -v.y / 1.56); v.y -= 0.34 * Math.pow(t, 7); }); const h = new THREE.Group(); h.position.set(0, HEAD + 0.92, -0.16); h.rotation.set(-0.16, 0, 0.07); g.add(h);
    put(h, lathe([[1.4, -0.06], [1.72, -0.02], [1.82, 0.12], [1.76, 0.42], [1.5, 0.82], [1.05, 1.14], [0.5, 1.3], [0.001, 1.34]], 56), cap); put(h, donut(1.74, 0.09), clay('#6E4728', { roughness: 0.85 }), 0, 0.03, 0, { r: [PI / 2, 0, 0] }); put(h, tube([[0, 1.25, 0], [0.05, 1.55, 0], [0.2, 1.8, 0.02]], 0.12), clay('#5E3B22', { roughness: 0.8 })); return g;
  }
  function gearDuvet() {   // 두꺼운 솜이불을 머리부터 두르고 앞에서 비스듬히 여몄다
    const g = G(), white = clay('#FFF7E8', { roughness: 0.8 }), H0 = 0.14, H1 = 2.35;
    // 무늬: 크림색 테두리 안에 빨간 몸판과 마름모 누빔
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const x = cv.getContext('2d'); x.fillStyle = '#FFF7E8'; x.fillRect(0, 0, 1024, 384); x.save(); x.beginPath(); x.roundRect(150, 26, 724, 282, 46); x.fillStyle = '#D9344F'; x.fill(); x.clip();
    x.strokeStyle = '#F7C66A'; x.lineWidth = 7; for (let i = -4; i < 12; i++) { x.beginPath(); x.moveTo(150 + i * 104, 20); x.lineTo(150 + i * 104 + 300, 320); x.moveTo(150 + i * 104 + 300, 20); x.lineTo(150 + i * 104, 320); x.stroke(); } x.restore(); x.strokeStyle = '#3F8F7A'; x.lineWidth = 12; x.beginPath(); x.roundRect(150, 26, 724, 282, 46); x.stroke();
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const cloth = new THREE.MeshPhysicalMaterial({ map, roughness: 0.75, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFE9F0'), envMapIntensity: 0.5, side: THREE.DoubleSide });
    const R = y => 1.68 - 0.1 * Math.pow(Math.max(0, 0.7 - y) / 0.6, 2) - 0.42 * Math.pow(Math.max(0, y - 1.1) / 1.25, 2), mix = (a, b, t) => a + (b - a) * t;
    // u 0은 겉자락 끝, 1은 안자락 끝. v 0은 바닥, 1은 목
    const at = (u, v) => { const y = mix(H0, H1, v), k = Math.pow(1 - v, 0.8), from = mix(-0.55, 0.62, k), to = PI * 2 + mix(0.5, -0.3, k), a = mix(from, to, u), r = R(y) + 0.16 * (1 - smooth(0, 0.35, u)) - 0.08 * smooth(0.8, 1, u) + 0.03 * sin(u * PI * 18) * (1 - v) + 0.05 * sin(v * PI * 4); return [sin(a) * r, y + 0.1 * sin(a * 2 + 1) * (1 - v), cos(a) * r]; };
    const geo = new THREE.PlaneGeometry(1, 1, seg(96, 48), seg(36, 18)), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) + 0.5, p.getY(i) + 0.5)); geo.computeVertexNormals(); { const q = geo.attributes.normal, m = p.count >> 1; if (q.getX(m) * p.getX(m) + q.getZ(m) * p.getZ(m) < 0) { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; geo.computeVertexNormals(); } } put(g, geo, cloth);
    // 솜이 든 두툼한 가장자리
    const edge = (f, n, r) => put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(n + 1)].map((_, i) => V(...f(i / n)))), n * 3, r, seg(14, 8)), white); edge(t => at(0, 1 - t), 12, 0.16); edge(t => at(1, 1 - t), 12, 0.13); edge(t => at(t, 0), 40, 0.15); for (const u of [0, 1]) put(g, ball(u ? 0.13 : 0.16, 14), white, ...at(u, 0));
    // 머리를 덮은 부분: 위가 살짝 뾰족하다
    const open = 2.24, hat = new THREE.SphereGeometry(1.62, seg(60, 30), seg(40, 20), 0, PI * 2, 0, open); hat.rotateX(-PI / 2); const h = hat.attributes.position; for (let i = 0; i < h.count; i++) { const X = h.getX(i), Y = h.getY(i), Z = h.getZ(i), t = Math.max(0, Y / 1.62), far = 1 - smooth(0.5, 1, (Z + 0.2) / 1.2); h.setXYZ(i, X * (1 + 0.04 * (1 - t)) + 0.2 * t * t * t * far, Y + 0.34 * Math.pow(t, 4) * far, Z); snug(h, i, Math.acos(Math.max(-1, Math.min(1, -Z / 1.62))) / open, [1, 1, 1], [0, 0.04, -0.12]); } hat.computeVertexNormals(); put(g, hat, white, 0, HEAD + 0.04, -0.12); faceRim(g, white, 0.3); return g;
  }
  function gearJjinppang() {   // 찐빵 탈: 위로 통통한 빵, 오른쪽 위를 베어 물어 팥이 보인다
    const g = G(), m = clay('#FFFAF0', { roughness: 0.6 }), h = new THREE.Group(), R = 1.72, open = 2.36; h.position.set(0, HEAD + 0.02, -0.1); g.add(h);
    const N = V(0.5, 0.56, 0.66).normalize(), D = 1.62, q = new THREE.SphereGeometry(R, seg(130, 70), seg(90, 48), 0, PI * 2, 0, open); q.rotateX(-PI / 2); const p = q.attributes.position, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      // 옆은 넓적하고 밑은 평평한 네모난 빵 모양. 얼굴 구멍 둘레는 그대로 둔다
      v.fromBufferAttribute(p, i); const near = Math.acos(Math.max(-1, Math.min(1, -v.z / R))) / open, w = 1 - smooth(0.66, 1, near), l = Math.hypot(v.x, v.y) || 1, e = v.y > 0 ? 2.7 : 4, box = 1 / Math.pow(Math.pow(abs(v.x) / l, e) + Math.pow(abs(v.y) / l, e), 1 / e);
      const bx = v.x * box * 1.09 + 0.14, by = v.y * box * (v.y > 0 ? 1.12 : 0.8); v.x += (bx - v.x) * w; v.y += (by - v.y) * w; v.z *= 1 - 0.06 * w; const over = v.dot(N) - D; if (over > 0) v.addScaledVector(N, -over); p.setXYZ(i, v.x, v.y, v.z); snug(p, i, near * 0.98 + 0.02 * smooth(0.9, 1, near), [1, 1, 1], [0, 0.02, -0.1]);
    }
    q.computeVertexNormals(); put(h, q, m); faceRim(g, m);
    // 베어 문 자리의 팥
    const b = new THREE.Group(), bean = clay('#4A1A28', { roughness: 0.7 }), light2 = clay('#6B2B3C', { roughness: 0.6 }); b.position.set(1.02, 1.36, 0.82); b.position.addScaledVector(N, D - b.position.dot(N)); b.quaternion.setFromUnitVectors(V(0, 0, 1), N); h.add(b);
    put(b, ball(0.74, 36), clay('#F3E6CE', { roughness: 0.85 }), 0, 0, 0, { s: [1.02, 0.86, 0.07] }); put(b, donut(0.74, 0.05), clay('#FFFDF8', { roughness: 0.6 }), 0, 0, 0.01, { s: [1.02, 0.86, 1] }); put(b, ball(0.52, 28), bean, 0, 0, 0.03, { s: [1.08, 0.95, 0.3] }); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + 0.3; put(b, ball(0.17 + rnd(i) * 0.09, 14), bean, cos(a) * 0.48, sin(a) * 0.4, 0, { s: [0.9, 0.9, 0.5] }); } for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt(i / 15) * 0.52; put(b, ball(0.09, 10), i % 3 ? light2 : bean, cos(a) * r, sin(a) * r * 0.88, 0.12, { s: [1.35, 0.95, 0.7], r: [0, 0, i] }); } return g;
  }
  function gearEarmuffs() {   // 분홍 털 귀마개
    const g = G(), y = HEAD, band = clay('#EDB4BC', { roughness: 0.9 }), fur = clay('#F2BCC4', { roughness: 1, sheen: 1, sheenColor: new THREE.Color('#FFF0F2') }); put(g, donut(1.42, 0.1, PI), band, 0, y + 0.08, -0.05, { s: [0.98, 1, 1] });
    for (const s of [-1, 1]) { const geo = ball(0.74, 40), a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), yy = a.getY(i), z = a.getZ(i), k = 1 + 0.025 * sin(x * 17 + yy * 13) * sin(z * 15 + yy * 9); a.setXYZ(i, x * k, yy * k, z * k); } geo.computeVertexNormals(); put(g, geo, fur, s * 1.45, y - 0.1, 0.04, { s: [0.8, 1.02, 1.02], r: [0, s * -0.25, 0] }); } return g;
  }
  /* 방울모자: 모양은 하나로 매끈하고, 무늬는 그림(텍스처)으로 입힌다
     [무늬, 바탕, 무늬 색, 셋째 색, 챙, 방울] */
  const POMS = {
    pom1: ['zig', '#1B87CE', '#1260AE', '#1260AE', '#10B4EC', '#10B4EC'], pom2: ['snow', '#FFCB4A', '#FFE2A3', '#FFE2A3', '#FFA043', '#F0803C'], pom3: ['gore', '#F0506A', '#C42E45', '#C42E45', '#F29CC0', '#E27BA8'], pom4: ['band', '#DE6A4A', '#8C524C', '#FBC08C', '#FBC08C', '#EFA06A'],
    pom5: ['dot', '#F0506A', '#CC2340', '#CC2340', '#E64560', '#D93552'], pom6: ['plaid', '#1D9150', '#0A6B2E', '#4DB37B', '#FFC93E', '#F2B233'], pom7: ['band', '#FFA01E', '#F07030', '#FFD45E', '#D42E2E', '#BC2226'], pom8: ['dots', '#46BFAE', '#1F9486', '#1F9486', '#C9624E', '#9A5648'],
    pom9: ['zig', '#3A706E', '#5E9A98', '#C6ECEE', '#00AFC4', '#00909E'], pom10: ['fair', '#F9948E', '#FFD0C0', '#F0646E', '#FFD97A', '#F5BE50'], pom11: ['line', '#7FB2D2', '#3E6E94', '#3E6E94', '#33435C', '#26334A'], pom12: ['gore', '#A5A7A3', '#626462', '#626462', '#4C4D4B', '#34363A'],
    pom13: ['dot', '#0C9A5E', '#2A8050', '#2A8050', '#7CC862', '#4EA050'], pom14: ['plaid', '#4A92E0', '#1E5CB8', '#86BCF4', '#1E64B4', '#154E94'], pom15: ['band', '#3E92DC', '#3692AE', '#8ED2F8', '#DFDCEE', '#C2BADF'], pom16: ['dots', '#B4AAD4', '#8678B0', '#8678B0', '#6A6290', '#4E4676'],
  };
  const pomMats = {};
  function pomLook(k) {
    if (pomMats[k]) return pomMats[k];
    const [kind, a, b, c, brim, pom] = POMS[k], S = 256, sheet = (w, h, rx, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = rx; t.anisotropy = 4; return t; }, cloth = map => new THREE.MeshPhysicalMaterial({ map, roughness: 0.92, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFE9F0'), envMapIntensity: 0.5 });
    // 그림의 아래쪽이 챙, 위쪽이 방울. 좌우는 이어진다
    const wool = sheet(S, S, 4, x => {
      const row = (y, h, q) => { x.fillStyle = q; x.fillRect(0, y, S, h); }, dot = (u, v, r, q) => { x.fillStyle = q; for (const o of [-S, 0, S]) { x.beginPath(); x.ellipse(u + o, v, r, r, 0, 0, 7); x.fill(); } }, zig = (y, h, d, n, q) => { x.fillStyle = q; x.beginPath(); for (let i = 0; i <= n * 2; i++) x.lineTo(i * S / n / 2, y + (i % 2 ? d : 0)); for (let i = n * 2; i >= 0; i--) x.lineTo(i * S / n / 2, y + h + (i % 2 ? d : 0)); x.fill(); };
      row(0, S, a);
      if (kind === 'zig') { zig(52, 34, 26, 2, b); zig(122, b === c ? 34 : 24, 26, 2, c); zig(186, 40, 26, 2, b); }
      if (kind === 'snow') { row(0, 74, b); for (let i = 0; i < 4; i++) dot(i * 64 + 32, 76, 30, b); for (let i = 0; i < 4; i++) dot(i * 64, 146, i % 2 ? 11 : 16, b); row(216, 40, b); for (let i = 0; i < 4; i++) dot(i * 64 + 32, 214, 26, b); }
      if (kind === 'gore') { x.fillStyle = b; for (let i = 0; i < 2; i++) x.fillRect(i * 128 + 36, 0, 56, S); }
      if (kind === 'dot') for (let r = 0; r < 3; r++) for (let i = 0; i < 2; i++) dot(i * 128 + (r % 2 ? 64 : 0) + 32, 66 + r * 76, 30, b);
      if (kind === 'dots') for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) dot(i * 64 + (r % 2 ? 32 : 0) + 16, 30 + r * 42, 13, b);
      if (kind === 'plaid') { x.globalAlpha = 0.6; for (let i = 0; i < 2; i++) { x.fillStyle = b; x.fillRect(i * 128 + 20, 0, 46, S); x.fillRect(0, i * 110 + 52, S, 42); } x.fillStyle = c; for (let i = 0; i < 2; i++) { x.fillRect(i * 128 + 88, 0, 12, S); x.fillRect(0, i * 110 + 114, S, 11); } x.globalAlpha = 1; }
      if (kind === 'line') for (let i = 0; i < 9; i++) row(14 + i * 28, 13, b);
      if (kind === 'band') { row(28, 24, b); row(62, 8, c); row(84, 30, b); row(126, 18, c); row(156, 26, b); row(192, 9, c); row(214, 24, b); }
      if (kind === 'fair') { for (let i = 0; i < 4; i++) dot(i * 64 + 32, 58, 9, c); x.fillStyle = b; x.beginPath(); x.moveTo(0, 138); for (let i = 0; i < 4; i++) { x.lineTo(i * 64 + 32, 76); x.lineTo(i * 64 + 64, 138); } x.fill(); row(138, 12, b); row(172, 18, b); row(208, 8, c); row(226, 16, b); }
    });
    const dark = new THREE.Color(brim).multiplyScalar(0.62), rib = sheet(64, 64, 30, x => { x.fillStyle = brim; x.fillRect(0, 0, 64, 64); x.fillStyle = `#${dark.getHexString()}`; x.globalAlpha = 0.5; x.beginPath(); x.roundRect(22, 20, 20, 32, 9); x.fill(); });
    return pomMats[k] = [cloth(wool), cloth(rib), clay(pom, { roughness: 0.95 })];
  }
  function gearPomHat(k = 'pom1') {
    const [wool, rib, pom] = pomLook(k), g = G(), h = new THREE.Group(); h.position.set(0, HEAD + 0.5, -0.12); h.rotation.set(-0.1, 0, 0.06); g.add(h);
    const dome = [[1.3, 0]]; for (let i = 1; i <= 14; i++) { const a = i / 14 * PI / 2; dome.push([Math.max(0.001, cos(a) * 1.36), 0.12 + sin(a) * 1.3]); } put(h, lathe(dome, 56), wool);
    put(h, lathe([[1.3, -0.16], [1.42, -0.12], [1.47, 0.02], [1.47, 0.24], [1.42, 0.38], [1.32, 0.42], [1.24, 0.3]], 56), rib); put(h, ball(0.44, 32), pom, 0, 1.68, 0); return g;
  }

  const FIELD = 36;   // 눈밭 한 변 (칸)
  function snowField() {
    const g = new THREE.PlaneGeometry(FIELD + 0.6, FIELD + 0.6, 72, 72); g.rotateX(-PI / 2);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), z = a.getZ(i), edge = Math.max(abs(x), abs(z)) / (FIELD / 2);
      a.setY(i, 0.09 * sin(x * 0.9 + 1) * cos(z * 0.8) + 0.05 * sin(x * 2.1 + z * 1.7) + Math.pow(edge, 7) * 0.55);
    }
    g.computeVertexNormals();
    const out = new THREE.Group(); put(out, g, clay(COLOR.snow, { roughness: 0.85 }));
    // 눈 뭉치
    [[16.4, 16.2, 0.9], [15, 16.8, 0.55], [-16.3, 16.4, 0.9], [16.6, -16, 0.8], [-9, 16.6, 0.5], [6, 16.4, 0.45], [16.6, 3.4, 0.5]].forEach(([x, z, r]) => put(out, ball(r, 22), clay(COLOR.snow), x, r * 0.3, z, { s: [1.2, 0.8, 1.1] }));
    return out;
  }

  /* ---------- 5. 배치 ---------- */
  const scene = new THREE.Scene();
  const world = new THREE.Group(); scene.add(world);

  const gltf = new GLTFLoader();
  const made = new Map();
  async function part(name, make, detail = 1) {
    if (MODELS[name]) {
      try {
        const obj = (await gltf.loadAsync(MODELS[name])).scene;
        obj.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
        return obj;
      } catch (err) { console.warn(`${MODELS[name]}을(를) 불러오지 못해 기본 모양을 씁니다.`, err); }
    }
    const key = make.key ?? null;                              // key가 같으면 만들어 둔 모양을 복제
    if (!made.has(key) || key === null) { lod = detail; const g = bake(make()); lod = 1; if (key === null) return g; made.set(key, g); }
    return made.get(key).clone();
  }
  const keyed = (key, make) => Object.assign(() => make(), { key });
  async function place(name, make, x, z, turn = 0, size = 1, y = 0, parent = world, detail = 1) {
    const obj = await part(name, make, detail);
    obj.position.set(x, y, z); obj.rotation.y = turn; obj.scale.setScalar(size);
    parent.add(obj);
    return obj;
  }
  /* 배치. 캐릭터가 지나갈 수 없는 자리는 blocks에 [x, z, 반지름]으로 남긴다. 캐릭터 머리 반지름이 0.7이라, 가는 기둥도 0.8은 돼야 몸이 겹쳐 지나가지 않는다 */
  const HOUSE = 0.78, WALL = -16.3, blocks = [], area = { min: -14, max: 14 };
  const col = { 1: COLOR.house1, 2: COLOR.house2 };
  /* 테두리: 기와집 사이를 돌담으로 잇고, 담 앞에 장독, 담 뒤에 감나무. 변마다 배치가 조금씩 다르다
     [가로, 세로(음수가 바깥), 도는 각도, 모양] */
  const EDGE = [
    { giwa: [[-11.2, -16.5, 0.04, 0], [-3.9, -16.35, -0.05, 1], [3.5, -16.55, 0.04, 2], [10.9, -16.4, -0.04, 0]], pine: [[-0.3, -17.5, 1, 1.0], [-17.2, -17.2, 0, 1.08]], wall: [[-7.55, 0], [-0.2, 1], [7.2, 0], [-15.2, 0], [15.0, 1]], tree: [[-7.5, -17.3, 0, 1.02, 1], [7.3, -17.3, 1, 0.98, 0], [15.7, -17.0, 2, 0.95, 0]], jars: [[-0.2, -14.8, 0], [7.3, -14.75, 1]], straw: [[-7.2, -14.9, 0.5], [-8.1, -14.85, 0.38]], wood: [[14.3, -15.0]] },
    { giwa: [[-10.7, -16.4, 0.05, 2], [-3.3, -16.55, -0.04, 0], [4.0, -16.35, 0.05, 1], [11.4, -16.5, -0.04, 2]], pine: [[-7.1, -17.5, 2, 1.02], [-17.2, -17.2, 3, 1.05]], wall: [[-7.0, 1], [0.35, 0], [7.7, 0], [-14.8, 0], [15.4, 0]], tree: [[0.4, -17.3, 3, 1.04, 1], [7.8, -17.2, 0, 0.96, 0], [-15.4, -17.0, 1, 0.98, 0]], jars: [[-7.0, -14.8, 2], [7.7, -14.8, 3]], straw: [[0.9, -14.85, 0.48]], wood: [[-0.2, -14.95], [-14.2, -15.0]] },
  ];
  // 네 변에 집 4채씩. 카메라 앞을 막는 변은 aim()이 눈 속으로 숨겨서, 어디서 봐도 뒤쪽 8채가 보인다
  const sides = [0, 1, 2, 3].map(s => { const g = new THREE.Group(), a = s * PI / 2; g.rotation.y = a; world.add(g); return { g, nx: -sin(a), nz: -cos(a), up: 1, hide: s > 1 }; });
  const yard = new THREE.Group(); world.add(yard);              // 집 앞마당 물건
  const put3 = (name, make, x, z, turn, size, r) => { if (r) blocks.push([x, z, r]); return place(name, keyed(name + (make.kind ?? ''), make), x, z, turn, size, 0, yard, name === 'tree' ? 0.7 : 0.42); };
  const pile = [jars, () => bundles(1), () => bundles(2)].map((f, k) => Object.assign(() => f(), { kind: k }));
  world.add(bake(snowField()));
  await Promise.all([
    place('giftBox', giftBox, 0, 0, 0, 1.5, -0.6, world, 0.7),
    ...sides.flatMap(({ g }, s) => [
      ...EDGE[s % 2].giwa.map(([x, z, t, k]) => place('house1', keyed('giwa' + k, () => hanok([col[1], col[2], '#EAD9C4'][k], [4.6, 5.2, 4.2][k])), x, z, t, HOUSE, 0, g, 0.5)),
      ...EDGE[s % 2].wall.map(([x, tiled], i) => place('wall', keyed(`wall${tiled}${i % 2}`, () => stoneWall(3.6, tiled, i % 2 * 3 + tiled)), x, -15.8, 0, 0.8, 0, g, 0.36)),
      ...EDGE[s % 2].tree.map(([x, z, k, size, bird]) => place('gam', keyed(`gam${k}${bird}`, () => persimmonTree(k, !!bird)), x, z, k * 1.3 + s, size, 0, g, 0.26)),
      ...EDGE[s % 2].jars.map(([x, z, k]) => place('jars', keyed('crowd' + k, () => jarCrowd(k)), x, z, 0, 0.6, 0, g, 0.45)),
      ...EDGE[s % 2].straw.map(([x, z, size]) => place('straw', keyed('straw', strawStack), x, z, 0, size, 0, g, 0.42)), ...EDGE[s % 2].wood.map(([x, z]) => place('wood', keyed('wood', firewood), x, z, 0.1, 0.62, 0, g, 0.5)),
      ...EDGE[s % 2].pine.map(([x, z, k, size]) => place('pine', keyed('kpine' + k, () => koreanPine(k)), x, z, k + s, size, 0, g, 0.32)),
    ]),
    put3('lamp', lantern, 7.6, 7.6, 0, 0.66, 0.85), put3('lamp', lantern, -7.6, 7.6, 0, 0.66, 0.85), put3('lamp', lantern, 7.6, -7.6, 0, 0.66, 0.85), put3('lamp', lantern, -7.6, -7.6, 0, 0.66, 0.85),
    // 마당 가장자리의 감나무
    put3('gam', Object.assign(() => persimmonTree(2, true), { kind: 'yard' }), -6.3, -12.7, 0.6, 0.98, 0.95),
    // 집 앞마당
    put3('sleigh', feast, -12.4, 3, -PI / 2 + 0.35, 0.8), put3('snowman', gatman, -12.8, 8.8, PI / 2 - 0.2, 0.62, 1), put3('hearth', hearth, -12.7, -3.6, PI / 2, 0.78, 1.55), put3('candyCane', sotdae, -13.4, -8.8, PI / 2, 0.7, 0.8),
    put3('snowman', gatman, 4, -12.9, 0.2, 0.68, 1.05), put3('giftPile', pile[0], -3.4, -13, 0.2, 0.8, 1.4), put3('kennel', kennel, 12.5, -12.3, -PI / 4 + 0.1, 0.82, 1.35), put3('candyCane', sotdae, 8.6, -13.4, 0, 0.7, 0.8), put3('candyCane', sotdae, -9, -13.4, 0, 0.7, 0.8),
    put3('sleigh', feast, 12.6, -3.2, PI / 2 + 0.3, 0.72), put3('giftPile', pile[0], 13, 5.6, -1.4, 0.65, 1.15), put3('candyCane', sotdae, 13.4, 1.4, -PI / 2, 0.7, 0.8),
    put3('snowman', gatman, -4.6, 12.9, PI - 0.3, 0.56, 0.9), put3('giftPile', pile[1], 3, 13, PI, 0.62, 1.1), put3('candyCane', sotdae, 9, 13.4, PI, 0.7, 0.8),
  ]);
  // 재질이 같은 것끼리 한 덩어리로 묶는다. 블렌더 모델이 섞이면 그대로 둔다
  const pack = (g, names) => { if (names.some(n => MODELS[n])) return; const one = bake(g); g.clear(); g.add(...one.children); };
  sides.forEach(({ g }) => pack(g, ['house1', 'house2', 'pine']));
  pack(yard, ['tree', 'giftPile', 'lamp', 'snowman', 'candyCane', 'sleigh']);
  blocks.push([-12.6, -4.9, 1.2], [-12.6, -2.3, 1.2], [11.6, -11.4, 0.9], [-12.4, 3, 1.5], [-12, 1.6, 1.2], [-12.8, 4.4, 1.2], [12.6, -3.2, 1.4], [12.2, -1.9, 1.1], [13, -4.5, 1.1]);
  const showGifts = new THREE.Group(); world.add(showGifts);   // S01의 마당 선물. S02에서는 집을 수 있는 선물로 바뀐다
  for (const [c, r, x, z, t, k] of [['#D62B3C', '#C01F30', 3.4, 2.6, 0.9, 1.5], ['#4D8FE0', '#2F69BE', 5.2, 1.4, 0.5, 1.3], ['#7DBB3C', '#5E9B26', 0.4, 4.4, 1.0, 1.3], ['#F79A5B', '#EE7422', -1.6, 2.4, 0.7, 1.4]]) {
    const p = bake(luckyPouch(c, r)); p.position.set(x, 0.05, z); p.rotation.y = t; p.scale.setScalar(k); showGifts.add(p);
  }
  // S04 무궁화꽃: 모여야 하는 전구 원과 트리 꼭대기의 술래
  let RING = 6.2; const RING0 = RING, ring = new THREE.Group(); ring.visible = false; world.add(ring);
  {
    const glow = (a, b, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 72), new THREE.MeshBasicMaterial({ color: COLOR.gold, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = 0.17; ring.add(m); return m; };
    glow(0.1, RING, 0.16); glow(RING - 0.14, RING + 0.14, 0.75);
    const wire = new THREE.Group(); lod = 0.5;
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; put(wire, ball(0.2, 14), light(BULBS[i % 4], 2.4), cos(a) * RING, 0.27, sin(a) * RING); }
    lod = 1; ring.add(bake(wire));
  }
  const tagger = new THREE.Group(), angry = new THREE.Group(); tagger.visible = false; tagger.position.set(0, 0.05, 0); tagger.scale.setScalar(1.05); world.add(tagger);
  tagger.add(await part('snowman', keyed('tagger', gatman), 0.7), angry);
  for (const s of [-1, 1]) { put(angry, ball(0.2, 16), light('#FF3048', 2.6), s * 0.32, 2.92, 0.83); put(angry, pill(0.06, 0.34), clay(COLOR.navy), s * 0.34, 3.2, 0.86, { r: [0, 0, PI / 2 - s * 0.4] }); }

  // S05 뒷줄이 올라서는 단상. 1칸 너비로 만들고 인원에 맞춰 늘린다
  const STEP = 1.35, stand = new THREE.Group(); stand.visible = false; world.add(stand);
  { const g = new THREE.Group(); put(g, rbox(1, STEP, 1.5, 0.12), clay(COLOR.box), 0, STEP / 2, 0); put(g, rbox(1.004, 0.24, 1.6, 0.1), clay(COLOR.boxRim), 0, STEP - 0.1, 0); stand.add(bake(g)); }
  const stand2 = stand.clone(); stand2.scale.y = 2; world.add(stand2);
  const standBow = bake((() => { const g = new THREE.Group(), rb = clay(COLOR.gold, { roughness: 0.42 }); put(g, rbox(0.42, STEP + 0.03, 1.64, 0.08), rb, 0, STEP / 2, 0); for (const s of [-1, 1]) put(g, donut(0.3, 0.12), rb, s * 0.36, STEP * 0.62, 0.86, { r: [0, 0, s * 0.45], s: [1.2, 0.85, 1] }); put(g, ball(0.19, 16), rb, 0, STEP * 0.6, 0.9); return g; })()); standBow.visible = false; world.add(standBow);

  /* 얼음썰매 시상대와 트로피. 처음 쓸 때 만든다 */
  const PODIUM = { wide: 2.15, high: [1.25, 0.85, 0.5] }, METAL = [['#FFC53D', '#E09A12'], ['#DCE3EE', '#A9B4C6'], ['#D98A4E', '#A85F2C']], cups = [];
  const numeral = (text, ink, back) => drawn(128, 128, 1, 1, { roughness: 0.6 }, x => { x.fillStyle = back; x.fillRect(0, 0, 128, 128); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 104px NanumSquareRound, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; x.fillText(text, 64, 70); });
  let podium = null;
  function makePodium() {
    const g = new THREE.Group(), white = clay(COLOR.snow), w = PODIUM.wide;
    [0, -w, w].forEach((x, i) => { const h = PODIUM.high[i]; put(g, rbox(w - 0.02, h, 1.8, 0.1), white, x, h / 2, 0); put(g, rbox(w + 0.02, 0.18, 1.9, 0.08), clay(METAL[i][0], { roughness: 0.4 }), x, h - 0.08, 0); const s = Math.min(0.72, h * 0.66); put(g, new THREE.PlaneGeometry(s, s), numeral(i + 1, METAL[i][1], '#FFFFFF'), x, (h - 0.17) / 2, 0.915); });
    const o = bake(g); world.add(o); return o;
  }
  function trophy(rank) {
    return cups[rank] ??= (() => {
      const g = new THREE.Group(), [c, d] = METAL[rank - 1], m = shiny(c), dark = shiny(d);
      put(g, rbox(0.78, 0.2, 0.62, 0.05), clay('#3A3050'), 0, 0.1, 0); put(g, rbox(0.56, 0.14, 0.46, 0.05), dark, 0, 0.26, 0);
      put(g, new THREE.CylinderGeometry(0.09, 0.2, 0.3, 24), m, 0, 0.46, 0); put(g, ball(0.14, 18), dark, 0, 0.6, 0);
      const line = [[0.02, 0.62], [0.24, 0.68], [0.42, 0.86], [0.5, 1.12], [0.53, 1.42], [0.57, 1.46], [0.53, 1.5], [0.46, 1.46], [0.4, 1.1], [0.02, 0.9]]; put(g, new THREE.LatheGeometry(line.map(([a, b]) => new THREE.Vector2(a, b)), 40), m);
      for (const s of [-1, 1]) put(g, tube([[s * 0.5, 1.34, 0], [s * 0.82, 1.36, 0], [s * 0.84, 1.06, 0], [s * 0.42, 0.88, 0]], 0.065), m);
      put(g, new THREE.CircleGeometry(0.27, 32), numeral(rank, d, '#FFFFFF'), 0, 1.14, 0.535); return bake(g);
    })();
  }

  const S01_SIZE = 1.2, S02_SIZE = 0.56;   // 캐릭터 크기. S01은 옷이 보여야 해서 조금 크게
  // 카메라가 위에서 보므로 살짝 올려다보게 한다
  const people = await Promise.all([
    place('cat', () => gearHanbokM(person({ shirt: COLOR.white, hair: COLOR.hairDark, face: 'flat' })), -4.6, 8.2, PI / 4 + 0.18, S01_SIZE, 0.05),
    place('bin', () => gearBeggar(person({ shirt: COLOR.white, hair: null, face: 'sad' })), 2.4, 7.4, PI / 4 - 0.05, S01_SIZE, 0.05),
    place('princess', () => gearHanbokF(person({ shirt: COLOR.white, hair: COLOR.hairDark, face: 'flat' })), 9.4, 3.2, PI / 4 - 0.28, S01_SIZE, 0.05),
    place('granny', wearGranny, 7.4, 10.2, PI / 4 + 0.12, S01_SIZE, 0.05),
  ]);

  people.forEach(p => { p.rotation.order = 'YXZ'; p.rotation.x = -0.13; });

  // 바닥: 배경과 같은 색에 그림자만 보인다
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShadowMaterial({ color: '#1E2148', opacity: 0.42 }));
  floor.rotation.x = -PI / 2; floor.position.y = -12.02; floor.receiveShadow = true; scene.add(floor);

  // 눈송이
  const SNOW = 240, flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 6, 4), light('#FFFFFF', 0.95), SNOW), seeds = [];
  for (let i = 0; i < SNOW; i++) seeds.push([(Math.random() - 0.5) * 52, Math.random() * 26, (Math.random() - 0.5) * 52, 0.6 + Math.random() * 0.8, Math.random() * 6]);
  flakes.frustumCulled = false; scene.add(flakes);

  // 조명
  const sun = new THREE.DirectionalLight(LOOK.sun.color, LOOK.sun.power);
  sun.position.set(...LOOK.sun.from).multiplyScalar(1.6); sun.castShadow = true;
  { const n = matchMedia('(pointer: coarse)').matches ? 1024 : 2048; sun.shadow.mapSize.set(n, n); } sun.shadow.radius = LOOK.shadowBlur; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 });
  const sky = new THREE.HemisphereLight(LOOK.sky.color, LOOK.sky.ground, LOOK.sky.power), lampLights = [];
  scene.add(sun, sun.target, sky);
  for (const [x, y, z, k] of [[7.6, 2.4, 7.6, 0.6], [-7.6, 2.4, 7.6, 0.6], [7.6, 2.4, -7.6, 0.6], [-7.6, 2.4, -7.6, 0.6]]) {
    const p = new THREE.PointLight(LOOK.lamps.color, LOOK.lamps.power * k, 13, 2); p.position.set(x, y, z); world.add(p); lampLights.push([p, k]);
  }

  const fire = new THREE.PointLight('#FF7A2E', 9, 6, 2); fire.position.set(-11.2, 0.8, -3.6); world.add(fire);           // 아궁이 불빛

  /* ---------- 6. 화면 그리기 ---------- */
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  stage.prepend(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(20, 1, 10, 200);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: matchMedia('(pointer: coarse)').matches ? 2 : 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 4, 4);
  ao.updateGtaoMaterial({ radius: LOOK.ao.radius, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  ao.blendIntensity = LOOK.ao.strength;
  { const paint = ao.render.bind(ao); ao.render = (...a) => { const b = scene.background; scene.background = null; paint(...a); scene.background = b; }; }     // 하늘 그림이 그늘 계산에 끼어들지 않게
  composer.addPass(ao);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold));
  composer.addPass(new OutputPass());

  /* 카메라: S01은 상자 전체, S02는 캐릭터 가까이. zoom이 0 → 1로 가면서 이어진다 */
  const EL = 0.56, view = { zoom: 0, goal: 0, follow: V(0, 1.6, 0), yaw: 0, yawGoal: 0, tilt: EL, tiltGoal: EL, near: 1, nearGoal: 1 }, S01_TARGET = V(0, -1.6, 0), target = V(0, 0, 0);
  let W = 1, Hh = 1;
  function aim() {
    const wide = window.innerWidth >= 1024, content = Math.min(W - 64, 1148), left = (W - content) / 2 + 432;
    const areaW = wide ? Math.min(W - left - 16, 1100) : W;
    const px1 = Math.min(areaW / 58, Hh / 59), cx1 = wide ? left + areaW / 2 : W / 2;   // 1칸이 차지할 픽셀, 가운데 위치
    const px2 = Math.max(Math.min(W / 29, Hh / 19), 16) * view.near;
    const k = view.zoom * view.zoom * (3 - 2 * view.zoom), mix = (a, b) => a + (b - a) * k;
    const dist = Hh / (px1 * Math.pow(px2 / px1, k)) / 2 / Math.tan(camera.fov * PI / 360), el = mix(EL, view.tilt), a = PI / 4 + view.yaw * k;
    target.lerpVectors(S01_TARGET, view.follow, k);
    camera.position.set(cos(el) * dist * sin(a), sin(el) * dist, cos(el) * dist * cos(a)).add(target);
    camera.near = Math.max(1, dist - 70); camera.far = dist + 160; camera.aspect = W / Hh;
    camera.lookAt(target);
    camera.setViewOffset(W, Hh, W / 2 - mix(cx1, W / 2), 0, W, Hh);
    camera.updateMatrixWorld();
    for (const s of sides) { const d = s.nx * sin(a) + s.nz * cos(a); if (d > 0.42) s.hide = true; else if (d < 0.28) s.hide = false; }
  }
  // 카메라를 가리는 변의 집은 눈 속으로 쏙 들어간다
  function moveSides(dt) {
    for (const s of sides) {
      const to = s.hide ? 0 : 1; if (s.up === to) continue;
      s.up = calm.matches ? to : to > s.up ? Math.min(1, s.up + dt * 4) : Math.max(0, s.up - dt * 5);
      s.g.visible = s.up > 0.02; s.g.scale.y = Math.max(0.02, s.up * s.up * (3 - 2 * s.up));
    }
  }

  // 느린 컴퓨터에서는 해상도 → AO → 블룸 순서로 줄인다
  const bloom = composer.passes[2];
  let quality = 0, slow = 0, frames = 0;
  const phone = matchMedia('(pointer: coarse)').matches;      // 폰과 태블릿은 뜨거워지지 않게 처음부터 가볍게: 구석 그늘을 끄고 해상도를 조금 낮춘다
  function setQuality(q) { quality = q; ao.enabled = q < 2 && !phone; bloom.enabled = q < 3; resize(); }
  ao.enabled = !phone;
  function resize() {
    W = Math.max(stage.clientWidth, 1); Hh = Math.max(stage.clientHeight, 1);
    const ratio = quality ? Math.min(window.devicePixelRatio, 1) : Math.min(window.devicePixelRatio, phone ? 1.25 : 1.5);
    renderer.setPixelRatio(ratio); renderer.setSize(W, Hh, false);
    composer.setPixelRatio(ratio); composer.setSize(W, Hh);
    aim();
  }

  /* ---------- 7. S02에서 쓰는 것 (game.js가 부른다) ---------- */
  const GEAR = { hanbokM: gearHanbokM, hanbokF: gearHanbokF, beggar: gearBeggar, gat: gearGat, tteokguk: gearTteokguk, okchun: gearOkchun, yakgwa: gearYakgwa, tiger: gearTiger, magpie: gearMagpie, longBlack: () => gearLongPadding('#25262F', '#14151B', '#B98F68', '#F2F0EC'), shortPad: () => gearShortPadding('#F6EFE2', '#E4D9C6', '#F6EFE2', '#CFC2AC'), shortBlue: () => gearShortPadding('#2E9FD2', '#EE3328', '#EE3328', '#EE3328'), shortOrange: () => gearShortPadding('#EA6A22', '#7A7876', '#F5A23C', '#3A2E2C'), tracksuit: gearTracksuit, gimbap: gearGimbap, earmuffs: gearEarmuffs, mug: gearMug, galbi: gearGalbi, fish: gearFish, tangerines: gearTangerines, books: gearBooks, samgyetang: gearSamgyetang, swirl: gearSwirl, swatter: gearSwatter, scratcher: gearScratcher, pillowRed: () => gearPillow('#F6EFE0', [[20, 34, '#C8324A', 0.5], [74, 8, '#C8324A', 0.8], [148, 34, '#C8324A', 0.5], [202, 8, '#C8324A', 0.8]]), pillowYellow: () => gearPillow('#EBC55E', [[24, 26, '#FFF9E6', 0.8], [62, 7, '#8E8A86', 0.7], [152, 26, '#FFF9E6', 0.8], [190, 7, '#8E8A86', 0.7]]), cleaner: gearCleaner, bungeo: gearBungeo, jjinppang: gearJjinppang, sirutteok: gearSirutteok, yakgwaTop: gearYakgwaTop, persimmon: gearPersimmon, persimmonMask: gearPersimmonMask, chestnutMask: gearChestnutMask, acornMask: gearAcornMask, apple: gearApple, cherry: gearCherry, duvet: gearDuvet, cabbage: gearCabbage, jar: gearKimchiJar, bear: gearBear, rabbit: gearRabbit, pajamaPink: gearPajamaPink, pajamaYellow: gearPajamaYellow, eunuch: gearEunuch, lady: gearCourtLady,
    cat: gearCat, bin: gearBin, fedora: gearFedora, perm: gearPerm, vest: gearVest, dress: gearDressOnly, snowman: gearSnowman, toilet: gearToilet, bald: gearBald, ribbon: gearRibbon, nest: gearNest, plant: gearPlant, noodle: gearNoodle, files: gearFiles, socks: gearSocks, blanket: gearBlanket, rice: gearRice, egg: gearEgg, popcorn: gearPopcorn, skeleton: gearSkeleton, sheep: gearSheep, glasses: gearGlasses, shades: gearShades };
  // 옷은 처음 필요할 때 만들고, 화면이 뜬 뒤 틈틈이 나머지를 만들어 둔다 (처음 불러오는 시간을 줄인다)
  [BONE, BONE_ON, BOLT, STEM, FLAME].forEach(m => KEEP.add(m));
  const gearModels = {}; let pomHat = null;
  const dress = make => { const was = lod; lod = 0.6; rimmed = false; const g = bake(make(), true); g.userData.snug = rimmed; lod = was; return g; };
  function gearModel(k) {
    if (gearModels[k]) return gearModels[k];
    if (POMS[k]) { pomHat ??= dress(() => gearPomHat('pom1')); const from = pomLook('pom1').map(soft), one = pomHat.clone(); one.traverse(m => { const i = from.indexOf(m.material); if (i >= 0) m.material = soft(pomLook(k)[i]); }); return gearModels[k] = one; }     // 방울모자는 무늬만 바꾼다
    const g = gearModels[k] = dress(GEAR[k]); if (k === 'skeleton') g.traverse(m => { if (m.material === BOLT) m.visible = false; }); return g;
  }
  { const rest = ['beggar', ...Object.keys(GEAR), ...Object.keys(POMS)], next = () => { const k = rest.shift(); if (!k) return; gearModel(k); setTimeout(next, 60); }; setTimeout(next, 1500); }

  /* 얼음 덩어리: 눈싸움에서 하트가 다 떨어지면 갇힌다 */
  const ICE = (() => {
    const out = new THREE.Group(), w = 3.5, d = 3.3, h = 5.7, N = 6, rings = [[0, 1.12], [h * 0.42, 1.2], [h * 0.86, 1.02], [h, 0.62]], P = [];
    rings.forEach(([y, k], q) => { for (let i = 0; i < N; i++) { const a = i / N * PI * 2 + q * 0.32, r = k * (0.94 + rnd(i * 7 + q * 31) * 0.12); P.push(V(cos(a) * r * w / 2, y + (q === 1 || q === 2 ? (rnd(i + q * 17) - 0.5) * 0.5 : 0), sin(a) * r * d / 2)); } });
    const tri = [], at = (q, i) => P[q * N + (i + N) % N];
    for (let q = 0; q < 3; q++) for (let i = 0; i < N; i++) tri.push([at(q, i), at(q + 1, i), at(q, i + 1)], [at(q, i + 1), at(q + 1, i), at(q + 1, i + 1)]);
    for (let i = 1; i < N - 1; i++) tri.push([at(3, 0), at(3, i + 1), at(3, i)]);
    const make = list => { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(list.flat().flatMap(p => [p.x, p.y, p.z]), 3)); f.computeVertexNormals(); return f; };
    const body = make(tri), base = { color: '#7FD0F2', roughness: 0.08, transparent: true, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0.06, depthWrite: false };
    const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; out.add(m); return m; };
    add(body, new THREE.MeshPhysicalMaterial({ ...base, opacity: 0.4, side: THREE.BackSide }), 1); add(body, new THREE.MeshPhysicalMaterial({ ...base, opacity: 0.24 }), 3);
    const pale = tri.filter((_, i) => rnd(i * 3 + 5) > 0.68), deep = tri.filter((_, i) => rnd(i * 3 + 5) < 0.25), tint = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
    add(make(pale), tint('#FFFFFF', 0.18), 4); add(make(deep), tint('#2C93C9', 0.14), 4);
    // 모서리는 하얗게 한 덩어리로 합친다
    const rods = [], rod = (a, b) => { const g = new THREE.CylinderGeometry(0.032, 0.032, a.distanceTo(b), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); const c = a.clone().add(b).multiplyScalar(0.5); g.translate(c.x, c.y, c.z); rods.push(g); };
    for (let q = 0; q < 4; q++) for (let i = 0; i < N; i++) { if (q) rod(at(q, i), at(q, i + 1)); if (q < 3) rod(at(q, i), at(q + 1, i)); }
    add(mergeGeometries(rods), tint('#F2FCFF', 0.5), 5);
    const snow = new THREE.Group(); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; put(snow, ball(0.42 + rnd(i) * 0.25, 14), clay(COLOR.snow), cos(a) * w * 0.55, 0.02, sin(a) * d * 0.55, { s: [1.2, 0.5, 1] }); } out.add(...bake(snow).children);
    return out;
  })();
  // 언 얼굴: 동그란 눈, 벌린 입
  const COLD = (() => { const g = new THREE.Group(), ink = clay(COLOR.navy, { roughness: 0.3 }); for (const s of [-1, 1]) { put(g, ball(0.27, 20), clay('#FFFFFF', { roughness: 0.3 }), s * 0.42, HEAD + 0.02, 1.06, { s: [1, 1.15, 0.5] }); put(g, ball(0.09, 12), ink, s * 0.36, HEAD + 0.02, 1.2); } put(g, ball(0.25, 20), clay('#7A2340'), 0, HEAD - 0.5, 1.02, { s: [0.95, 1.05, 0.4] }); put(g, ball(0.14, 14), clay(COLOR.cheek), 0, HEAD - 0.62, 1.09, { s: [1, 0.6, 0.35] }); return bake(g); })();
  // 팀 표시: 발밑의 동그라미
  const TEAM = ['', '#E0294A', '#FFB21F', '#4FD6A4'].map(c => c && (() => { const g = new THREE.Group(); put(g, new THREE.CircleGeometry(1.75, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0, 0, { r: [-PI / 2, 0, 0] }); put(g, new THREE.TorusGeometry(1.75, 0.14, 8, 48), new THREE.MeshBasicMaterial({ color: c }), 0, 0.03, 0, { r: [PI / 2, 0, 0] }); return g; })());
  const faints = new Map();
  function faint(mat) { if (!faints.has(mat)) { const c = mat.clone(); c.transparent = true; c.opacity = 0.45; faints.set(mat, c); } return faints.get(mat); }
  // 머리를 다 감싸는 옷, 머리카락이 따로 있는 옷을 입으면 원래 머리카락은 숨긴다 (절할 때 뚫고 나오지 않게)
  const OWNHAIR = ['bald', 'beggar', 'lady', 'crawl', 'toddle'], tuck = (hair, worn) => { hair.visible = !worn.some(g => g.userData.snug && !g.userData.bare || OWNHAIR.includes(g.userData.kind)); };
  /* 지폐 더미: 다 쓸어 담은 사람의 발치에 쌓인다. 띠지로 묶은 다발과 흩어진 낱장 */
  const LOOT = (() => {
    const g = new THREE.Group(), note = clay('#5FAE7B', { roughness: 0.75 }), pale = clay('#8CCBA0', { roughness: 0.75 }), side = clay('#DCEBDD', { roughness: 0.9 }), band = clay('#FFF6E0', { roughness: 0.7 }), mark = clay('#3F8A5B', { roughness: 0.7 });
    const pack = (x, y, z, turn, i) => { const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.set((rnd(i) - 0.5) * 0.12, turn, (rnd(i + 3) - 0.5) * 0.12); g.add(b); put(b, rbox(0.74, 0.2, 0.4, 0.02), side); for (const s of [-1, 1]) { put(b, rbox(0.75, 0.035, 0.41, 0.012), i % 3 ? note : pale, 0, s * 0.095, 0); put(b, new THREE.CylinderGeometry(0.085, 0.085, 0.012, 16), mark, 0.22, s * 0.114, 0); } put(b, rbox(0.17, 0.235, 0.425, 0.012), band, -0.06, 0, 0); };
    let i = 0; const heap = (cx, cz, layers) => layers.forEach((spots, l) => spots.forEach(([x, z]) => { pack(cx + x + (rnd(i) - 0.5) * 0.1, 0.13 + l * 0.215, cz + z + (rnd(i + 9) - 0.5) * 0.08, (rnd(i + 20) - 0.5) * 1.1, i); i++; }));
    const big = [[[-0.42, -0.3], [0.4, -0.32], [-0.45, 0.15], [0.42, 0.13], [0, 0.5], [-0.75, 0.42]], [[-0.3, -0.22], [0.42, -0.15], [0.02, 0.2]], [[-0.32, -0.15], [0.4, -0.08], [0.04, 0.12]], [[-0.18, -0.1], [0.3, -0.08]], [[-0.1, -0.08], [0.24, 0]], [[0.06, -0.06]], [[0.05, -0.05]]], low = [[[-0.5, 0], [0.36, 0.02], [-0.06, 0.4], [-0.4, -0.38], [0.4, -0.4]], [[-0.3, -0.1], [0.3, -0.08], [0, 0.2]], [[0, 0]]];
    heap(-1.45, 0.75, big); heap(1.5, 0.7, big); heap(-0.55, 1.5, low); heap(0.62, 1.55, low); heap(-1.2, -0.45, low); heap(1.25, -0.5, low);
    for (let k = 0; k < 26; k++) { const a = k * 2.4, r = 1.5 + rnd(k) * 1.15, q = new THREE.Group(); q.position.set(cos(a) * r, 0.05 + rnd(k + 5) * 0.03, 0.6 + sin(a) * r * 0.75); q.rotation.set((rnd(k + 2) - 0.5) * 0.25, a, (rnd(k + 8) - 0.5) * 0.25); g.add(q); put(q, rbox(0.72, 0.025, 0.38, 0.008), k % 3 ? note : pale); put(q, new THREE.CylinderGeometry(0.085, 0.085, 0.034, 14), mark, 0.18, 0, 0); }
    lod = 0.6; const out = bake(g); lod = 1; return out;
  })();
  /* 압류 딱지: 파산하면 입던 옷 위에 붙는다. 옷마다 모양이 다르니 앞, 뒤, 옆에서 광선을 쏘아 닿은 자리에 붙인다 */
  const SEAL = drawn(192, 240, 1, 1, { roughness: 0.6, side: THREE.DoubleSide }, x => { x.fillStyle = '#FFF8EC'; x.fillRect(0, 0, 192, 240); x.fillStyle = '#D9202C'; x.fillRect(9, 9, 174, 222); x.strokeStyle = '#FFF8EC'; x.lineWidth = 4; x.strokeRect(19, 19, 154, 202); x.fillStyle = '#FFF8EC'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 78px NanumSquareRound, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; x.fillText('압류', 96, 100); x.font = '700 21px NanumSquareRound, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; x.fillText('손대지 마시오', 96, 176); });
  const SPOTS = [[0.16, HEAD + 0.74, 0, 1, 0.62, -0.16], [-0.3, 1.28, 0, 1, 0.86, 0.18], [0.24, 1.3, 0, -1, 0.9, 0.14], [-0.3, HEAD + 0.4, 0, -1, 0.95, -0.2]], prober = new THREE.Raycaster();   // [가로, 높이, -, 앞뒤, 크기, 기울기]
  function sealsFor(root, body) {
    const out = new THREE.Group(); root.updateWorldMatrix(true, true); const inv = body.matrixWorld.clone().invert(), dir = V(0, 0, 0), from = V(0, 0, 0);
    for (const [x, y, , side, size, tilt] of SPOTS) {
      from.set(x, y, side * 7).applyMatrix4(body.matrixWorld); dir.set(0, 0, -side).transformDirection(body.matrixWorld); prober.set(from, dir); prober.far = 30;
      const hit = prober.intersectObject(body, true).find(h => { for (let o = h.object; o && o !== body; o = o.parent) if (!o.visible) return false; return !h.object.userData.seal; }); if (!hit) continue;
      const at = hit.point.clone().applyMatrix4(inv), n = hit.face.normal.clone(); if (n.z * side < 0) n.negate(); n.lerp(V(0, 0, side), 0.45).normalize(); at.addScaledVector(n, 0.07);
      const g = new THREE.PlaneGeometry(size, size * 1.25, 4, 5); g.rotateZ(tilt); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.pow(p.getY(i) / size - 0.5, 2) - 0.12 * p.getX(i) * p.getX(i)); g.computeVertexNormals();
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), side > 0 ? n : V(-n.x, n.y, -n.z))); if (side < 0) g.rotateY(PI); g.translate(at.x, at.y, at.z); addFolds(g); const m = new THREE.Mesh(g, SEAL); m.userData.seal = true; m.castShadow = true; out.add(m);
    }
    return out;
  }
  /* ---------- 애기 옷: 기는 애기(crawl), 걸음마 애기(toddle) ----------
     다른 옷처럼 몸 위에 입히지 않고 몸을 통째로 바꾼다. 팔, 다리, 몸통, 머리가 따로 움직인다
     face: 머리가 원래 자리에서 옮겨 간 만큼 (어지러운 눈, 언 얼굴을 맞출 때 쓴다) */
  const BABY = { crawl: { size: 0.9, face: V(0, -0.72, 1.0) }, toddle: { size: 0.9, face: V(0, 0, 0) } }, babyParts = {};
  const argyle = (rx, ry) => drawn(128, 128, rx, ry, { roughness: 0.9 }, x => {
    x.fillStyle = '#FFF8EC'; x.fillRect(0, 0, 128, 128);
    const dia = (cx, cy, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx, cy - 27); x.lineTo(cx + 27, cy); x.lineTo(cx, cy + 27); x.lineTo(cx - 27, cy); x.closePath(); x.fill(); };
    for (const [cx, cy, c] of [[32, 32, '#9FD8C4'], [96, 96, '#9FD8C4'], [96, 32, '#FFC49B'], [32, 96, '#FFC49B']]) dia(cx, cy, c);
  });
  const stripes = ry => drawn(8, 64, 1, ry, { roughness: 0.92 }, x => { x.fillStyle = '#FFF8EE'; x.fillRect(0, 0, 8, 64); x.fillStyle = '#2E3560'; x.fillRect(0, 24, 8, 13); });
  const rings = rx => drawn(64, 8, rx, 1, { roughness: 0.92 }, x => { x.fillStyle = '#FFF8EE'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#2E3560'; x.fillRect(24, 0, 13, 8); });      // 팔에 두르는 가로줄
  // 목에 두르는 턱받이. 아래로 갈수록 앞으로 나와 배 위에 얹힌다
  function bib(g, y, z, w, h, mat, edge, lean) {
    const b = G(); b.position.set(0, y, z); b.rotation.x = lean; g.add(b); const N = 40, at = (a, k) => { const x = sin(a) * w * k, v = -h * 0.5 + cos(a) * h * 0.5 * k; return [x, v, 0.12 - x * x * 0.42]; };
    const pos = []; for (let r = 0; r < 6; r++) for (let i = 0; i < N; i++) { const p = [[i, r], [i, r + 1], [i + 1, r], [i + 1, r], [i, r + 1], [i + 1, r + 1]]; for (const [q, u] of p) pos.push(...at(-q / N * PI * 2, u / 6)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); put(b, geo, mat);
    const ring = Array.from({ length: N }, (_, i) => V(...at(i / N * PI * 2, 1))); put(b, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 60, 0.05, 8, true), edge); return b;
  }
  function babyShape(kind) {
    if (babyParts[kind]) return babyParts[kind];
    const was = lod; lod = 0.75; const skin = clay(COLOR.skin, { roughness: 0.6 }), out = {}, piece = (name, make) => { const g = G(); make(g); out[name] = bake(g); };
    if (kind === 'crawl') {
      const big = argyle(6, 4), small = argyle(3, 2), yellow = clay('#FFD23F', { roughness: 0.85 });
      // 몸통: 엉덩이가 회전축
      piece('trunk', g => { put(g, pill(0.74, 1.05), big, 0, 0.02, 0.72, { r: [PI / 2, 0, 0] }); put(g, ball(0.95, 32), big, 0, 0.08, -0.02, { s: [1.04, 0.95, 0.95] }); put(g, donut(0.5, 0.17), yellow, 0, 0.42, 1.55, { r: [PI / 2 - 0.5, 0, 0] }); put(g, slab(polygon([[-0.62, 0.1], [0.62, 0.1], [0, -0.95]]), 0.16, 0.07), yellow, 0, 0.32, 2.03, { r: [-0.12, 0, 0] }); });
      for (const s of [-1, 1]) {
        piece('arm' + s, g => { put(g, tube([[0, 0.05, 0], [s * 0.12, -0.4, 0.04], [s * 0.2, -0.86, 0.1]], 0.27), small); put(g, donut(0.22, 0.07), yellow, s * 0.21, -0.86, 0.1, { r: [PI / 2, 0, 0] }); put(g, ball(0.27, 18), skin, s * 0.22, -1.02, 0.24, { s: [1, 0.62, 1.25] }); });
        piece('leg' + s, g => { put(g, tube([[0, 0.05, 0], [s * 0.14, -0.4, 0.22], [s * 0.18, -0.68, 0.05], [s * 0.16, -0.72, -0.45], [s * 0.12, -0.7, -0.9]], 0.33), small); put(g, ball(0.34, 20), clay('#FFF8EC', { roughness: 0.9 }), s * 0.12, -0.66, -1.12, { s: [0.9, 0.85, 1.15] }); });
      }
    } else {
      const big = stripes(9), arm = rings(6), leg = stripes(7), cream = clay('#FFF8EE', { roughness: 0.92 }), navy = clay('#2E3560', { roughness: 0.8 });
      // 몸통: 목이 회전축. 아래로 갈수록 통통하고 기저귀 때문에 엉덩이가 빵빵하다
      piece('trunk', g => {
        put(g, lathe([[0.001, -1.5], [0.6, -1.48], [0.98, -1.25], [1.1, -0.92], [1.02, -0.58], [0.8, -0.24], [0.52, 0], [0.001, 0.08]], 44), big); put(g, ball(0.7, 24), cream, 0, -1.02, -0.52, { s: [1.25, 0.9, 0.9] });
        const b = bib(g, 0.12, 0.62, 0.72, 1.12, clay('#FFFDF8', { roughness: 1 }), navy, -0.42);
        put(b, ball(0.13, 18), clay('#FF9A2E', { roughness: 0.6 }), 0.3, -0.78, 0.13, { s: [1.05, 0.9, 0.4] }); put(b, ball(0.06, 10), clay('#4FA25A'), 0.34, -0.65, 0.13, { s: [1.5, 0.6, 0.5], r: [0, 0, 0.5] });       // 귤 자수
      });
      for (const s of [-1, 1]) {
        piece('leg' + s, g => { put(g, pill(0.38, 0.36), leg, 0, -0.28, 0); put(g, donut(0.34, 0.07), cream, 0, -0.52, 0, { r: [PI / 2, 0, 0] }); put(g, ball(0.38, 20), skin, 0, -0.66, 0.13, { s: [0.92, 0.6, 1.28] }); });
        piece('arm' + s, g => { put(g, tube([[s * -0.12, -0.12, 0], [s * 0.5, 0.05, 0.03], [s * 1.0, 0.52, 0.08], [s * 1.24, 1.14, 0.1]], 0.31), arm); put(g, donut(0.27, 0.08), cream, s * 1.26, 1.2, 0.1, { r: [PI / 2, 0, s * -0.3] }); put(g, ball(0.32, 20), skin, s * 1.33, 1.46, 0.12, { s: [0.95, 1.05, 0.9] }); });
      }
    }
    lod = was; return babyParts[kind] = out;
  }
  // 머리: 얼굴과 머리색은 그 사람 그대로, 입에는 쪽쪽이. 회전축은 머리 한가운데
  function babyHead(kind, look) {
    const g = G(), h = G(); h.position.y = -HEAD; g.add(h); const skin = clay(COLOR.skin, { roughness: 0.6 }), ink = clay(COLOR.navy, { roughness: 0.3 }), hm = clay(look.hair, { roughness: 0.55 }), y = HEAD;
    put(h, ball(1.2, 44), skin, 0, y, 0, { s: [1.06, 0.95, 0.97] });
    for (const s of [-1, 1]) {
      put(h, ball(0.17, 16), skin, s * 1.24, y - 0.14, 0); put(h, ball(0.25, 18), clay('#FF9C8F'), s * 0.74, y - 0.36, 0.86, { s: [1, 0.72, 0.3], r: [0, s * 0.68, 0] });
      if (look.face === 'smile') put(h, donut(0.14, 0.045, PI), ink, s * 0.44, y - 0.1, 1.09, { r: [0, s * 0.32, 0] });
      else if (look.face === 'flat') put(h, pill(0.05, 0.22), ink, s * 0.44, y - 0.06, 1.09, { r: [0, s * 0.32, PI / 2] });
      else { put(h, ball(0.13, 16), ink, s * 0.44, y - 0.06, 1.06, { s: [0.85, 1.15, 0.5] }); put(h, ball(0.042, 8), light('#FFFFFF', 1), s * 0.44 + 0.04, y, 1.135); }
    }
    hairdo(look.hair, h);
    if (kind === 'crawl') {      // 머리꼭지에 묶은 머리와 노란 리본
      const yellow = clay('#FFD23F', { roughness: 0.7 }), t = G(); t.position.set(0, y + 1.32, -0.12); t.rotation.set(0.1, 0, 0.12); h.add(t); put(t, ball(0.36, 22), hm, 0, 0.42, 0);
      for (const s of [-1, 1]) put(t, ball(1, 20), yellow, s * 0.4, 0.1, 0.16, { s: [0.38, 0.27, 0.16], r: [0, 0, s * 0.28] }); put(t, ball(0.15, 16), yellow, 0, 0.08, 0.24);
    } else {                      // 골지 왕리본 머리띠
      const c = clay('#F7EBD6', { roughness: 0.95 }), d = clay('#E6D3B5', { roughness: 0.95 }), r = G(); put(h, donut(1.3, 0.13), c, 0, y + 0.36, -0.14, { r: [PI / 2 - 0.62, 0, 0], s: [1.0, 1.0, 1.5] }); r.position.set(0, y + 1.26, 0.7); r.rotation.x = -0.45; r.scale.setScalar(1.12); h.add(r);
      for (const s of [-1, 1]) { put(r, ball(1, 28), c, s * 0.62, 0.02, 0, { s: [0.6, 0.5, 0.24], r: [0, 0, s * 0.3] }); const w = G(); w.position.set(s * 0.62, 0.02, 0); w.rotation.z = s * 0.3; r.add(w); for (let i = 0; i < 6; i++) { const x = 0.24 + i * 0.16, q = (x - 0.62) / 0.6, k = Math.sqrt(Math.max(0.05, 1 - q * q)); { const u = s * (x - 0.62); put(w, tube([[u, 0.46 * k, 0.05], [u, 0.26 * k, 0.21 * k], [u, 0.02, 0.25 * k], [u, -0.24 * k, 0.21 * k], [u, -0.46 * k, 0.05]], 0.022), d); } } }
      put(r, rbox(0.3, 0.44, 0.34, 0.12), c, 0, 0.02, 0.06);
    }
    return g;
  }
  function binky(kind) {      // 쪽쪽이
    const g = G(), a = clay(kind === 'crawl' ? '#6FCFB4' : '#FF8FA8', { roughness: 0.35 }), b = clay('#FFF8EC', { roughness: 0.35 });
    put(g, ball(1, 26), a, 0, 0, 0, { s: [0.37, 0.27, 0.09] }); put(g, ball(0.13, 16), b, 0, 0, 0.09, { s: [1, 1, 0.7] }); put(g, donut(0.17, 0.045), b, 0, -0.13, 0.17, { r: [-0.35, 0, 0] }); return g;
  }
  function babyRig(kind, look) {
    const was = lod, shape = babyShape(kind), g = G(), b = G(), hips = G(), size = BABY[kind].size; b.scale.setScalar(size); g.add(b); const add = (to, name, x, y, z) => { const p = shape[name].clone(); p.position.set(x, y, z); to.add(p); return p; };
    lod = 0.75; const head = G(); head.add(bake(babyHead(kind, look))); const pac = bake(binky(kind)); pac.position.set(0, -0.46, 1.13); head.add(pac); lod = was;
    const rig = { kind, g, b, head, pac, hips, bow: 0, kneel: 0, face: BABY[kind].face, size }, crawl = kind === 'crawl';
    b.add(head); b.add(hips);
    if (crawl) { head.position.set(0, HEAD + rig.face.y, rig.face.z); hips.position.set(0, 1.12, -1.0); add(hips, 'trunk', 0, 0, 0); rig.arms = [-1, 1].map(s => add(b, 'arm' + s, s * 0.56, 1.2, 0.62)); rig.legs = [-1, 1].map(s => add(b, 'leg' + s, s * 0.46, 1.04, -0.95)); }
    else { head.position.set(0, HEAD, 0); hips.position.set(0, 2.08, 0); add(hips, 'trunk', 0, 0, 0); rig.legs = [-1, 1].map(s => add(hips, 'leg' + s, s * 0.48, -1.18, 0)); rig.arms = [-1, 1].map(s => add(b, 'arm' + s, s * 0.56, 1.86, 0)); }
    for (const p of [...rig.arms, ...rig.legs]) p.userData.at = p.position.clone(); head.userData.at = head.position.clone(); moveBaby(rig, 0, 0, 0); return rig;
  }
  // walk: 걸은 만큼 늘어나는 값, go: 0 서 있음 ~ 1 걷는 중, now: 쪽쪽 빠는 시계
  function moveBaby(r, walk, go, now) {
    const down = r.bow, suck = Math.pow(Math.max(0, sin(now * 5.5)), 2) * (sin(now * 0.9) > -0.35 ? 1 : 0); r.pac.position.z = 1.13 - suck * 0.06; r.pac.scale.set(1 + suck * 0.05, 1 + suck * 0.05, 1);
    if (r.kind === 'crawl') {
      // 왼팔과 오른다리, 오른팔과 왼다리가 번갈아 나간다
      const step = (p, f, reach) => { const at = p.userData.at; p.rotation.x = cos(f) * reach * go; p.position.set(at.x, at.y + Math.max(0, sin(f)) * 0.2 * go, at.z); };
      step(r.arms[0], walk, 0.5); step(r.arms[1], walk + PI, 0.5); step(r.legs[0], walk + PI, 0.3); step(r.legs[1], walk, 0.3);
      r.hips.rotation.set(0.3 * down, sin(walk) * 0.09 * go, sin(walk) * 0.1 * go); r.hips.position.y = 1.12 + abs(sin(walk)) * 0.05 * go;
      const at = r.head.userData.at; r.head.position.set(at.x + sin(walk) * 0.05 * go, at.y + abs(sin(walk)) * 0.07 * go - down * 0.95, at.z + down * 0.35); r.head.rotation.set(down * 0.75, 0, sin(walk) * 0.06 * go);
      r.arms.forEach(p => { p.rotation.x -= down * 0.95; p.position.y -= down * 0.4; });
    } else {
      // 얼굴과 만세한 팔은 그대로, 목 아래만 추처럼 좌우로 흔들린다
      const s = sin(walk), hop = k => Math.max(0, k) * 0.24 * go; r.hips.rotation.set(0, s * 0.2 * go, s * 0.27 * go);
      r.legs.forEach((p, i) => { const k = i ? s : -s, at = p.userData.at; p.position.set(at.x, at.y + hop(k), at.z + cos(walk) * (i ? 1 : -1) * 0.16 * go); p.rotation.set(-hop(k) * 1.2, 0, -s * 0.2 * go); });
      // 큰절은 앞으로 철퍼덕 엎드린다
      const lie = down * PI * 0.47; r.b.rotation.x = lie; r.b.position.set(0, down * 0.88, -down * 0.7); r.hips.position.y = 2.08 - r.kneel * 0.12;
    }
  }

  // 캐릭터 한 명. root는 위치와 방향, body는 통통 튀는 움직임
  function makeActor(look) {
    const root = new THREE.Group(), body = new THREE.Group();
    lod = 0.7; root.add(body); body.add(bake(person({ ...look, hair: null }), true)); const hair = bake(hairdo(look.hair), true); body.add(hair); lod = 1; root.scale.setScalar(S02_SIZE); root.visible = false;
    world.add(root);
    const plain = body.children[0]; let baby = null;            // baby: 애기 옷을 입은 동안의 몸. 원래 몸(plain)은 숨긴다
    let seat = null;                                            // 얼음썰매: 앉은 썰매와 꼬챙이
    let cup = null, cheer = 0; let worn = [], dizzy = null, seals = null, sealed = '', loot = null, ice = null, cold = null, marks = [], marked = 0;
    return {
      root, body,
      // 발치의 지폐 더미. size는 상금이 클수록 커진다
      rich(on, size = 1) { if (on && !loot) { loot = LOOT.clone(); root.add(loot); } if (loot) { loot.visible = on; loot.scale.setScalar(size); } },
      // 압류 딱지. 옷이 바뀌면 새 옷에 맞춰 다시 붙인다
      seize(on) { const key = on ? 'x' + worn.map(g => g.userData.kind).join() : ''; if (key === sealed) return; sealed = key; if (seals) { body.remove(seals); seals.children.forEach(m => m.geometry.dispose()); seals = null; } if (!on) return; this.bend(0, 0); worn.forEach(g => g.scale.set(1, 1, 1)); seals = sealsFor(root, body); body.add(seals); },
      // 큰절: kneel 0~1 무릎 꿇기, bow 0~1 머리 대기
      bend(kneel, bow) { if (baby) { baby.kneel = kneel; baby.bow = bow; } body.traverse(m => { const f = m.morphTargetInfluences; if (f?.length) { f[0] = kneel; f[1] = bow; f[2] = cheer * (1 - Math.max(kneel, bow)); } }); if (cup) cup.visible = kneel < 0.1; },
      // 시상대: 1, 2, 3등이 트로피를 들고 만세. 0이면 내려놓는다. left는 왼손에 들기
      award(rank, left = false) {
        if (cup) { body.remove(cup); cup = null; } cheer = rank ? 1 : 0; this.bend(0, 0); if (!rank) return;
        const s = left ? -1 : 1; cup = trophy(rank).clone(); body.add(cup); if (baby) cup.position.set(1.7, 0, 0.9); else { cup.position.set(s * 1.42, 2.62, 0.6); cup.rotation.z = s * -0.12; cup.scale.setScalar(1.3); }
      },
      // 얼음썰매에 태우기. poke는 꼬챙이를 젓는 정도 (0 앞 → 1 뒤)
      sit(on) {
        if (on && !seat) { const { deck, stick } = sledge(), g = new THREE.Group(), arms = [-1, 1].map(s => { const a = stick.clone(); a.position.set(s * 1.5, 1.95, 0.35); a.userData.s = s; g.add(a); return a; }); g.add(deck.clone()); root.add(g); seat = { g, arms }; }
        if (seat) seat.g.visible = on; this.bend(on ? 1 : 0, 0);
      },
      poke(k) { seat?.arms.forEach(a => a.rotation.set(-0.75 + 1.55 * k, 0, a.userData.s * 0.16)); },
      // 어지러움 표시. 처음 맞을 때 한 번만 만든다. mask는 해골 가면처럼 얼굴이 앞으로 나온 경우
      spin(on, dt = 0, lift = 0, mask = false) {
        if (on && !dizzy) { const eyes = [-1, 1].map(s => { const e = eyeModel.clone(); e.userData.s = s; body.add(e); return e; }), halo = haloModel.clone(); body.add(halo); dizzy = { eyes, halo }; }
        if (!dizzy) return;
        dizzy.halo.visible = !!on; const f = baby?.face, k = baby?.size ?? 1; dizzy.halo.position.set(0, f ? (HEAD + f.y + 1.75) * k : HEAD + 1.65 + lift, f ? f.z * k : 0); dizzy.halo.rotation.y += dt * 3.2;
        dizzy.eyes.forEach(e => { e.visible = !!on; e.position.set(e.userData.s * 0.43 * k, f ? (HEAD - 0.05 + f.y) * k : HEAD - 0.05, f ? (1.2 + f.z) * k : mask ? 1.52 : 1.17); e.rotation.set(0, e.userData.s * 0.3, e.rotation.z + dt * 7 * e.userData.s); });
      },
      // lift: 머리 위에 쌓을 높이, fat: 온몸 옷 위에 겹칠 때 키우는 배율
      wear(kind, lift = 0, fat = 1) { if (BABY[kind]) baby = babyRig(kind, look); plain.visible = !baby; const g = BABY[kind] ? baby.g : gearModel(kind).clone(); g.position.y = lift; g.userData.pop = 0; g.userData.fat = fat; g.userData.kind = kind; body.add(g); worn.push(g); hideTops(worn); tuck(hair, worn); },
      takeOff(kind) { if (baby?.kind === kind) { baby = null; plain.visible = true; } worn = worn.filter(g => g.userData.kind !== kind || (body.remove(g), false)); hideTops(worn); tuck(hair, worn); },
      // 체리: 짝과 이어지면 반쪽 꼭지를 숨긴다
      halfStem(on) { for (const g of worn) g.traverse(m => { if (m.material === STEM) m.visible = on; }); },
      // 감전: on이 0보다 크면 뼈가 빛나고 번개가 보인다
      zap(on) { for (const g of worn) g.traverse(m => { if (m.material === BONE || m.material === BONE_ON) m.material = on ? BONE_ON : BONE; else if (m.material === BOLT) m.visible = !!on; }); },
      // 얼음에 갇히기. high는 머리 위로 올라온 높이, face는 놀란 얼굴을 보일지
      freeze(on, high = 0, face = true) {
        if (on && !ice) { ice = ICE.clone(); cold = COLD.clone(); root.add(ice); body.add(cold); }
        if (!ice) return; ice.visible = on; cold.visible = on && face; const f = baby?.face, k = baby?.size ?? 1; cold.scale.setScalar(k); cold.position.set(0, f ? f.y * k : 0, f ? f.z * k + 0.04 : 0); ice.scale.set(0.92, (4.45 + high) / 5.7, baby?.kind === 'crawl' ? 1.3 : 0.92);       // 머리 바로 위까지만 덮는다
      },
      // 팀 동그라미. 0이면 없음
      mark(team) { if (team === marked) return; marked = team; if (team) { marks[team] ??= TEAM[team].clone(); root.add(marks[team]); marks[team].position.y = 0.05; } marks.forEach((m, i) => { m.visible = i === team; }); },
      // 구경하는 사람은 반투명하게. 재질은 여럿이 함께 쓰므로 투명한 복사본으로 바꿔 끼운다
      see(on) { body.traverse(m => { if (!m.isMesh) return; const u = m.userData; if (on && !u.solid) { u.solid = m.material; m.material = faint(m.material); m.castShadow = false; } else if (!on && u.solid) { m.material = u.solid; u.solid = null; m.castShadow = !m.material.isMeshBasicMaterial; } }); },
      // 애기 옷을 입었을 때만: 팔다리를 움직인다
      crawl(walk, go, now) { if (baby) moveBaby(baby, walk, go, calm.matches ? 0 : now); },
      undress() { baby = null; plain.visible = true; worn.forEach(g => body.remove(g)); worn = []; hair.visible = true; },
      grow(dt) { for (const g of worn) if (g.userData.pop < 1) { const p = g.userData.pop = Math.min(1, g.userData.pop + dt * 2.6); const s = Math.max(0.01, 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2)), f = g.userData.fat; g.scale.set(s * f, s, s * f); } },
    };
  }

  // 여는 선물: 복주머니 네 가지 색
  const pickups = [['#D62B3C', '#C01F30'], ['#4D8FE0', '#2F69BE'], ['#7DBB3C', '#5E9B26'], ['#F79A5B', '#EE7422']].map(([c, r]) => {
    lod = 0.8; const g = new THREE.Group(), one = bake(luckyPouch(c, r)); one.scale.set(0.74, 0.86, 0.74); g.add(one); lod = 1; g.visible = false; world.add(g); return g;
  });
  for (let i = 0; pickups.length < 20; i++) { const g = pickups[i].clone(); world.add(g); pickups.push(g); }

  /* 얼음썰매 저수지 (sled.js). 처음 쓸 때 만들고, 마을에서 멀리 떨어져 있어 평소에는 안 보인다 */
  const kit = { THREE, world, put, clay, light, shiny, rbox, ball, tube, bake, COLOR, drawn, detail(q, f) { const was = lod; lod = q; const r = f(); lod = was; return r; } }, props = {};
  const PROPS = { house0: [() => hanok(COLOR.house1, 4.6), 0.4], house1: [() => hanok(COLOR.house2, 5.2), 0.4], house2: [() => hanok('#EAD9C4', 4.2), 0.4], pine0: [() => koreanPine(0), 0.32], pine1: [() => koreanPine(1), 0.32], pine2: [() => koreanPine(2), 0.32], gam: [() => persimmonTree(1, true), 0.26], lamp: [lantern, 0.4], jars: [() => jarCrowd(1), 0.4], straw: [strawStack, 0.4], flag: [sotdae, 0.4], gat: [gatman, 0.5] };
  kit.make = k => props[k] ??= kit.detail(PROPS[k][1], () => bake(PROPS[k][0]()));
  let track = null, racing = false; const sled = {
    step() { track ??= window.Sled.build(kit); return track.step(); },
    show(list) { track ??= window.Sled.build(kit); track.ready(); track.lay(list); track.group.visible = racing = true; },
    hide() { if (track) track.group.visible = false; racing = false; },
  };
  // 썰매 축구 빙판 (goal.js)
  let pitch = null; const rink = {
    step() { pitch ??= window.Goal.build(kit); return pitch.step(); },
    show() { pitch ??= window.Goal.build(kit); pitch.ready(); pitch.group.visible = racing = true; },
    hide() { if (pitch) pitch.group.visible = false; },
    place(x, z) { pitch?.place(x, z); },
  };
  // 집으로 코스 (home.js)
  let trail = null, petal = null; const snowy = flakes.material, home = {
    make() { return trail ??= window.Home.build(kit); }, step() { return this.make().step(); }, crate() { return this.make().crate(); },
    show() { this.make().ready(); trail.group.visible = racing = true; if (!petal) { petal = flakes.material.clone(); petal.color.set('#FFB4CF'); } flakes.material = petal; }, hide() { if (trail) trail.group.visible = false; flakes.material = snowy; }, update(...a) { trail?.update(...a); },
  };
  let SLEDGE = null; const sledge = () => SLEDGE ??= window.Sled.sledge(kit);

  const dummy = new THREE.Object3D();
  /* 던지는 새해 간식 4종. 번호 2는 비어 있다 (가래떡을 뺀 자리), 5는 눈덩이 */
  function snack(kind) {
    const g = new THREE.Group();
    if (kind === 0) yakgwa(g, 1.15, 0.6);
    if (kind === 1) { okchun(g, 1.2); }
    if (kind === 3) soupBowl(g, 0.8).position.y = -0.5;
    if (kind === 4) { put(g, ball(1, 26), clay('#F28A1E', { roughness: 0.4 }), 0, 0, 0, { s: [1.08, 0.88, 1.08] }); put(g, ball(0.3, 12), clay('#4FA25A'), 0.15, 0.92, 0, { s: [1.4, 0.2, 0.7] }); }
    return g;
  }
  function snowball() { const g = new THREE.Group(), m = clay('#FFFFFF', { roughness: 0.95 }); put(g, ball(0.95, 22), m); for (let i = 0; i < 12; i++) { const y = 1 - (i + 0.5) / 6, q = Math.sqrt(1 - y * y), a = i * 2.39996; put(g, ball(0.36, 10), m, cos(a) * q * 0.7, y * 0.7, sin(a) * q * 0.7); } return g; }
  lod = 0.7; const balls = [...[0, 1, 2, 3, 4].map(k => bake(snack(k))), bake(snowball())]; lod = 1; balls[5].scale.setScalar(0.81);
  const flying = Array.from({ length: 26 }, () => { const g = new THREE.Group(); g.visible = false; g.scale.setScalar(0.42); balls.forEach(b => g.add(b.clone())); world.add(g); return g; });

  /* 별가루: 빠르게 퍼졌다가 반짝이며 천천히 내려앉는다 */
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, q = i % 2 ? 0.42 : 1; starShape[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); } starShape.closePath();
  const DUST = 600, dustMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide }), dust = new THREE.InstancedMesh(new THREE.ShapeGeometry(starShape), dustMat, DUST), motes = Array.from({ length: DUST }, () => ({ life: 0 }));
  const dustColors = [['#FFD45C', 2.2], ['#FFF3C4', 1.9], ['#FF7FA6', 2], ['#FFFFFF', 1.6], ['#9BE8FF', 1.7]].map(([c, k]) => new THREE.Color(c).multiplyScalar(k));
  for (let i = 0; i < DUST; i++) dust.setColorAt(i, dustColors[i % 5]);
  dust.frustumCulled = false; world.add(dust); let nextMote = 0;
  const puffs = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(ball(1, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE9A8').multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.userData.t = 1; world.add(m); return m; }); let nextPuff = 0;
  function pop(x, y, z) {
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * PI * 2, b = Math.acos(Math.random() * 1.7 - 0.7), s = 2.5 + Math.random() * 6;
      motes[nextMote] = { life: 1, long: 0.9 + Math.random() * 1.1, p: V(x, y, z), v: V(sin(b) * cos(a) * s, cos(b) * s + 1.5, sin(b) * sin(a) * s), size: 0.08 + Math.random() * Math.random() * 0.24, spin: Math.random() * 6, r: Math.random() * 6 };
      nextMote = (nextMote + 1) % DUST;
    }
    const m = puffs[nextPuff++ % puffs.length]; m.position.set(x, y, z); m.userData.t = 0; m.visible = true;
  }
  // 눈덩이가 부서진다. white가 아니면 별가루도 조금
  function puff(x, y, z, sparkle = false) {
    for (let i = 0; i < (sparkle ? 50 : 16); i++) { const a = Math.random() * PI * 2, s = 1 + Math.random() * 3; motes[nextMote] = { life: 1, long: 0.4 + Math.random() * 0.5, p: V(x, y, z), v: V(cos(a) * s, 1 + Math.random() * 2.5, sin(a) * s), size: 0.06 + Math.random() * 0.12, spin: Math.random() * 6, r: Math.random() * 6 }; nextMote = (nextMote + 1) % DUST; }
    const m = puffs[nextPuff++ % puffs.length]; m.position.set(x, y, z); m.userData.t = 0; m.visible = true;
  }
  // 썰매 뒤로 튀는 얼음 가루
  function spray(x, z, n = 3) { for (let i = 0; i < n; i++) { motes[nextMote] = { life: 1, long: 0.35 + Math.random() * 0.35, p: V(x + (Math.random() - 0.5) * 1.1, 0.15, z), v: V((Math.random() - 0.5) * 3, 1 + Math.random() * 2.2, 1.5 + Math.random() * 2), size: 0.05 + Math.random() * 0.09, spin: Math.random() * 6, r: Math.random() * 6 }; nextMote = (nextMote + 1) % DUST; } }
  let dusty = true;
  function moveDust(dt) {
    puffs.forEach(m => { if (m.userData.t >= 1) { m.visible = false; return; } m.userData.t += dt / 0.32; const k = Math.min(1, m.userData.t); m.scale.setScalar(0.25 + 0.85 * (1 - (1 - k) * (1 - k))); m.material.opacity = 0.34 * (1 - k) * (1 - k); });
    const any = motes.some(f => f.life > 0); if (!any && !dusty) return; dusty = any;
    motes.forEach((f, i) => {
      if (f.life > 0) {
        f.life -= dt / f.long; const drag = Math.exp(-dt * 3.4); f.v.multiplyScalar(drag); f.v.y -= 2.6 * dt; f.p.addScaledVector(f.v, dt); if (f.p.y < 0.12) { f.p.y = 0.12; f.v.multiplyScalar(0.6); }
        dummy.position.copy(f.p); dummy.quaternion.copy(camera.quaternion); dummy.rotateZ(f.r + f.spin * f.life); dummy.scale.setScalar(Math.max(0, f.size * Math.min(1, f.life * 2.2) * (0.72 + 0.28 * sin(f.life * 26 + f.r))));
      } else dummy.scale.setScalar(0);
      dummy.updateMatrix(); dust.setMatrixAt(i, dummy.matrix);
    });
    dust.instanceMatrix.needsUpdate = true;
  }

  /* 체리 꼭지: 두 머리 위에서 올라가 한 점에서 만난다 */
  const TWIGS = 24, twigs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 8), STEM, TWIGS), knot = new THREE.Group(), UP = V(0, 1, 0), qa = V(0, 0, 0), qb = V(0, 0, 0), qc = V(0, 0, 0);
  twigs.frustumCulled = false; twigs.castShadow = true; twigs.visible = knot.visible = false; { const g = new THREE.Group(); put(g, ball(0.1, 12), STEM); for (const s of [-1, 1]) put(g, ball(1, 18), clay('#6FA84A', { roughness: 0.4 }), s * 0.36, 0.05, 0, { s: [0.36, 0.05, 0.17], r: [0, 0, s * 0.25] }); knot.add(bake(g)); } world.add(twigs, knot);
  function stem(a, b) {
    twigs.visible = knot.visible = !!a; if (!a) return;
    // 꼭지는 체리 탈의 움푹한 자리에서 나온다. 걸을 때 몸이 기울고 통통 튀는 것까지 그대로 따라간다 (foot: 꽂힌 자리, lean: 꼭지가 뻗는 쪽)
    const spots = [a, b].map(o => { const foot = world.worldToLocal(o.body.localToWorld(V(0, HEAD + 1.13, -0.12))), up = world.worldToLocal(o.body.localToWorld(V(0, HEAD + 2.13, -0.12))).sub(foot).normalize(); return { foot, lean: foot.clone().addScaledVector(up, 1.25) }; });
    const [p, q] = spots.map(s => s.foot), mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, my = Math.max(p.y, q.y) + 1.5, half = TWIGS / 2;
    spots.forEach(({ foot, lean }, s) => { const at = (k, out) => { const u = 1 - k; return out.set(u * u * foot.x + 2 * u * k * lean.x + k * k * mx, u * u * foot.y + 2 * u * k * lean.y + k * k * my, u * u * foot.z + 2 * u * k * lean.z + k * k * mz); };
      for (let i = 0; i < half; i++) { at(i / half, qa); at((i + 1) / half, qb); dummy.position.addVectors(qa, qb).multiplyScalar(0.5); qc.subVectors(qb, qa); const l = qc.length(); dummy.quaternion.setFromUnitVectors(UP, qc.normalize()); dummy.scale.set(1, l * 1.08, 1); dummy.updateMatrix(); twigs.setMatrixAt(s * half + i, dummy.matrix); } });
    twigs.instanceMatrix.needsUpdate = true; dummy.rotation.set(0, 0, 0); knot.position.set(mx, my, mz); knot.rotation.y = -Math.atan2(q.z - p.z, q.x - p.x);
  }

  /* UFO: 외계인 옷을 입은 사람을 데리러 온다. 움직임은 game.js의 tickUfo */
  const ufo = new THREE.Group(); ufo.visible = false; world.add(ufo);
  lod = 0.7; ufo.add(bake((() => {
    const g = new THREE.Group(), metal = clay('#B9B4DC', { roughness: 0.22, metalness: 0.45, envMapIntensity: 1.5 });
    put(g, lathe([[0.001, -0.34], [0.7, -0.34], [0.95, -0.22], [1.9, 0], [2.0, 0.08], [1.9, 0.17], [1.1, 0.42], [0.95, 0.5], [0.001, 0.5]], 48), metal); put(g, donut(1.0, 0.07), clay(COLOR.gold, { roughness: 0.3 }), 0, 0.47, 0, { r: [PI / 2, 0, 0] });
    put(g, new THREE.SphereGeometry(0.92, 28, 14, 0, PI * 2, 0, PI / 2), clay('#9FE3EE', { roughness: 0.08, envMapIntensity: 1.8 }), 0, 0.46, 0, { s: [1, 0.85, 1] }); put(g, new THREE.CylinderGeometry(0.62, 0.62, 0.06, 28), light('#B6FF8A', 1.6), 0, -0.36, 0);
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; put(g, ball(0.13, 12), light(BULBS[i % 4], 2), cos(a) * 1.55, 0.29, sin(a) * 1.55); } return g;
  })())); lod = 1;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.5, 1, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#8DFF7A', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); beam.renderOrder = 2; ufo.add(beam);
  // power 0~1: 빛기둥 밝기. 빛은 바닥까지 닿는다
  function flyUfo(x, y, z, turn, power) { ufo.visible = true; ufo.position.set(x, y, z); ufo.rotation.y = turn; const h = y - 0.5; beam.visible = power > 0.01; beam.material.opacity = 0.26 * power; beam.scale.set(1, h, 1); beam.position.y = -0.36 - h / 2; }

  /* 튀는 팝콘 */
  const KERNELS = 60, corn = (() => { const g = new THREE.Group(); lod = 0.7; kernel(g, 0, 0, 0, 1, 3); lod = 1; return mergeGeometries(bake(g).children.map(m => m.geometry)); })(), corns = new THREE.InstancedMesh(corn, clay('#FFEDB0', { roughness: 0.8 }), KERNELS), hop = Array.from({ length: KERNELS }, () => ({ life: 0 })); let nextCorn = 0, corny = true;
  corns.frustumCulled = false; corns.castShadow = true; world.add(corns);
  function crumbs(x, y, z, n, power = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, s = (0.6 + Math.random()) * power; hop[nextCorn] = { life: 2.2, p: V(x, y, z), v: V(cos(a) * s, 2.2 + Math.random() * 1.8 * power, sin(a) * s), r: Math.random() * 6 }; nextCorn = (nextCorn + 1) % KERNELS; } }
  function moveCorn(dt) {
    const any = hop.some(f => f.life > 0); if (!any && !corny) return; corny = any;
    hop.forEach((f, i) => { if (f.life > 0) { f.life -= dt; f.v.y -= 11 * dt; f.p.addScaledVector(f.v, dt); if (f.p.y < 0.13) { f.p.y = 0.13; f.v.set(f.v.x * 0.4, Math.abs(f.v.y) * 0.32, f.v.z * 0.4); } dummy.position.copy(f.p); dummy.rotation.set(f.r + f.life * 3, f.r, f.life * 2); dummy.scale.setScalar(0.62 * Math.min(1, Math.max(0, f.life) * 2.5)); } else dummy.scale.setScalar(0); dummy.updateMatrix(); corns.setMatrixAt(i, dummy.matrix); });
    corns.instanceMatrix.needsUpdate = true;
  }

  /* 어지러움: 뱅글뱅글 도는 눈과 머리 위를 도는 별 */
  const spiral = () => { const p = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * PI * 5, d = 0.03 + i / 30 * 0.22; p.push([cos(a) * d, sin(a) * d, 0.03]); } const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(0.29, 0.29, 0.04, 26), clay(COLOR.white), 0, 0, 0, { r: [PI / 2, 0, 0] }); put(g, tube(p, 0.028), clay(COLOR.navy)); return bake(g); };
  const eyeModel = spiral(), haloModel = (() => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; put(g, slab(starShape, 0.5, 0.16), light(COLOR.gold, 1.35), cos(a) * 1.35, 0, sin(a) * 1.35, { r: [0, -a + PI / 2, 0], s: 0.3 }); const p = []; for (let k = 0; k <= 22; k++) { const q = k / 22 * PI * 6; p.push([cos(a + 1.05) * 1.35 + cos(q) * 0.2 * (1 - k / 34), k * 0.026 - 0.2, sin(a + 1.05) * 1.35 + sin(q) * 0.2 * (1 - k / 34)]); } put(g, tube(p, 0.03), clay(COLOR.navy)); } return bake(g); })();

  // 선물이 터질 때 날리는 색종이
  const BITS = 90, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.05, 0.3), new THREE.MeshStandardMaterial({ roughness: 0.6 }), BITS), fly = Array.from({ length: BITS }, () => ({ life: 0 }));
  let nextBit = 0;
  bits.frustumCulled = false; bits.castShadow = true; world.add(bits);
  const paper = [COLOR.gold, COLOR.box, COLOR.mint, COLOR.white, COLOR.dress].map(c => new THREE.Color(c));
  for (let i = 0; i < BITS; i++) bits.setColorAt(i, paper[i % 5]);
  function burst(x, y, z) {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * PI * 2, s = 1 + Math.random() * 2.5;
      fly[nextBit] = { life: 1.6, p: V(x, y, z), v: V(cos(a) * s, 5 + Math.random() * 5, sin(a) * s), r: Math.random() * 6 };
      nextBit = (nextBit + 1) % BITS;
    }
  }
  function moveBits(dt) {
    fly.forEach((f, i) => {
      if (f.life > 0) { f.life -= dt; f.v.y -= 13 * dt; f.p.addScaledVector(f.v, dt); if (f.p.y < 0.1) { f.p.y = 0.1; f.v.set(0, 0, 0); } dummy.position.copy(f.p); dummy.rotation.set(f.r + f.life * 6, f.r, f.life * 5); dummy.scale.setScalar(Math.min(1, Math.max(f.life, 0) * 3)); }
      else dummy.scale.setScalar(0);
      dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
  }

  /* 세뱃돈: 뺏긴 사람한테서 뺏은 사람에게 날아간다. to가 없으면 하늘에서 흩날린다 */
  const NOTES = 160, notes = new THREE.InstancedMesh((() => { const g = new THREE.Group(); put(g, new THREE.BoxGeometry(0.62, 0.035, 0.32), clay('#5FAE7B', { roughness: 0.7 })); put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.045, 14), clay('#5FAE7B', { roughness: 0.7 })); return mergeGeometries([...g.children].map(m => { const q = m.geometry.toNonIndexed(); return q; })); })(), clay('#5FAE7B', { roughness: 0.7 }), NOTES), bills = Array.from({ length: NOTES }, () => ({ t: 9 })); let nextBill = 0, billy = true;
  notes.frustumCulled = false; notes.castShadow = true; world.add(notes);
  function cash(from, to, n = 1) {
    for (let i = 0; i < n; i++) { bills[nextBill] = { t: -i * 0.05, len: to ? 0.75 : 2.6, to, x: from.x + (Math.random() - 0.5) * (to ? 0.3 : 5), y: to ? 1.5 : 6 + Math.random() * 3, z: from.z + (Math.random() - 0.5) * (to ? 0.3 : 5), r: Math.random() * 6, w: 0.6 + Math.random() * 0.8 }; nextBill = (nextBill + 1) % NOTES; }
  }
  function moveCash(dt) {
    const any = bills.some(b => b.t < 1); if (!any && !billy) return; billy = any;
    bills.forEach((b, i) => {
      if (b.t >= 1) dummy.scale.setScalar(0);
      else {
        b.t += dt / b.len; const k = Math.max(0, Math.min(1, b.t)); dummy.scale.setScalar(b.t < 0 ? 0 : Math.min(1, (1 - k) * 6 + 0.25) * 1.15);
        if (b.to) dummy.position.set(b.x + (b.to.x - b.x) * k, b.y + sin(k * PI) * 2.2, b.z + (b.to.z - b.z) * k); else dummy.position.set(b.x + sin(k * 9 * b.w + b.r) * 0.6, b.y * (1 - k) + 0.1, b.z + cos(k * 7 * b.w + b.r) * 0.5);
        dummy.rotation.set(sin(k * 8 + b.r) * 0.9, b.r + k * 5, cos(k * 7 + b.r) * 0.9);
      }
      dummy.updateMatrix(); notes.setMatrixAt(i, dummy.matrix);
    });
    notes.instanceMatrix.needsUpdate = true; dummy.rotation.set(0, 0, 0);
  }

  // 선물 카드에 넣을 그림: 그 옷을 입은 모습을 찍는다
  const photos = {}; let studio = null, studioBody = null;
  function photo(k) {
    if (photos[k]) return photos[k];
    if (!studio) {
      const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 60), key = new THREE.DirectionalLight(LOOK.sun.color, 2), cv = document.createElement('canvas');
      s.background = new THREE.Color(COLOR.navyLight).addScalar(0.02); s.environment = scene.environment; s.environmentIntensity = 0.4;
      key.position.set(-4, 7, 8); s.add(key, new THREE.HemisphereLight(LOOK.sky.color, LOOK.sky.ground, 1.2), studioBody = bake(person({ shirt: COLOR.white, hair: null, face: 'flat' })));
      const hair = bake(hairdo(COLOR.hairBrown)); s.add(hair);
      cam.position.set(1.8, 4.6, 19.5); cam.lookAt(0, 3, 0); cv.width = cv.height = 320; studio = { s, cam, cv, hair };
    }
    const { s, cam, cv, hair } = studio, g = new THREE.Group().add(BABY[k] ? babyRig(k, { hair: COLOR.hairBrown, face: 'dot' }).g : gearModel(k).clone()), high = new THREE.Box3().setFromObject(g).max.y, back = Math.max(1, (high + 0.3) / 6.1); if (k === 'popcorn') g.add(gearModel('glasses').clone()); s.add(g);
    const above = ['toilet', 'nest', 'plant', 'rice', 'egg', 'noodle', 'files', 'bald', 'mug', 'gimbap', 'galbi', 'fish', 'tangerines', 'samgyetang', 'okchun', 'yakgwaTop'].includes(k) ? 8 : 0; studioBody.visible = !BABY[k]; if (k === 'crawl') { g.rotation.y = -0.6; g.position.y = 0.9; } else if (k === 'toddle') g.position.y = 0.5; hair.visible = !OWNHAIR.includes(k) && !gearModel(k).userData.snug;                               // 담긴 것이 보이게 위에서 찍는다
    cam.position.set(1.8, 3 * back + 1.6 + above, 19.5 * back - above * 0.2); cam.lookAt(0, 3 * back, 0);   // 높이 쌓인 소품도 잘리지 않게
    renderer.setPixelRatio(1); renderer.setSize(320, 320, false); renderer.render(s, cam);
    cv.getContext('2d').drawImage(renderer.domElement, 0, 0, 320, 320); s.remove(g); resize();
    return photos[k] = cv.toDataURL('image/png');
  }

  // 시간: 0 저녁 → 1 밤이 되는 중 → 2 깊은 밤. 4초에 걸쳐 바뀐다 (design.md 2-3)
  const HOURS = [
    { ray: '#D6DCFF', sun: 1.45, sky: 0.98, lamps: 21, bloom: 0.36 },              // 보름달 밤
    { ray: '#FFC489', sun: 1.85, sky: 0.92, lamps: 11, bloom: 0.3 },               // 해돋이
    { ray: '#FFE3BE', sun: 2.05, sky: 1.05, lamps: 4, bloom: 0.28 },               // 아침
  ].map(h => ({ ...h, ray: new THREE.Color(h.ray) }));
  let hour = 0, hourGoal = 0; sun.color.copy(HOURS[0].ray); sun.intensity = HOURS[0].sun; sky.intensity = HOURS[0].sky; bloom.strength = HOURS[0].bloom; lampLights.forEach(([p, m]) => p.intensity = HOURS[0].lamps * m);
  function moveHour(dt, jump) {
    if (hour === hourGoal) return;
    const step = jump ? 9 : dt / 4; hour = hour < hourGoal ? Math.min(hourGoal, hour + step) : Math.max(hourGoal, hour - step);
    const i = Math.min(1, Math.floor(hour)), k = hour - i, A = HOURS[i], B = HOURS[i + 1], mix = n => A[n] + (B[n] - A[n]) * k;
    sun.intensity = mix('sun'); sun.color.lerpColors(A.ray, B.ray, k); sky.intensity = mix('sky'); bloom.strength = mix('bloom');
    lampLights.forEach(([p, m]) => p.intensity = mix('lamps') * m);
  }

  const SMOKE = s => [-12.7 - 0.78, 2.02, -3.6 - s * 0.32];                    // 굴뚝 자리
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = { x: 0, y: 0 }, m4 = new THREE.Matrix4(), ray = new THREE.Raycaster(), ground = new THREE.Plane(V(0, 1, 0), 0), tmp = V(0, 0, 0);
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; });

  let playing = false, onTick = null, now = 0, odd = false;
  /* 하늘: 보름달 뜬 밤 → 해돋이 → 아침. 먼 산과 별까지 한 장으로 그려 배경에 깐다 */
  const skyBox = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), skyScene = new THREE.Scene(), skyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), lin = c => new THREE.Color(c);
  const skyMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: {
    hour: { value: 0 }, time: { value: 0 }, yaw: { value: 0 }, aspect: { value: 1.6 }, near: { value: 0 },
    top: { value: ['#182150', '#8279BE', '#7FA9E2'].map(lin) }, mid: { value: ['#34427F', '#E79AA0', '#C7D3EC'].map(lin) }, low: { value: ['#5A68A6', '#FFBE84', '#FFE0BC'].map(lin) }, hill: { value: ['#141B45', '#75568C', '#7C94C2'].map(lin) },
  }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `
    varying vec2 u; uniform float hour, time, yaw, aspect, near; uniform vec3 top[3], mid[3], low[3], hill[3];
    vec3 at(vec3 a, vec3 b, vec3 c) { return hour < 1.0 ? mix(a, b, hour) : mix(b, c, hour - 1.0); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float ridge(float x, float s) { return sin(x * 2.1 + s) * 0.5 + sin(x * 4.7 + s * 2.3) * 0.25 + sin(x * 11.3 + s * 5.0) * 0.09 + noise(vec2(x * 26.0, s)) * 0.09; }
    void main() {
      vec2 p = vec2((u.x - 0.5) * aspect, u.y); float x = p.x + yaw * 0.55, h = mix(0.5, 0.6, near);
      vec3 T = at(top[0], top[1], top[2]), M = at(mid[0], mid[1], mid[2]), L = at(low[0], low[1], low[2]), H = at(hill[0], hill[1], hill[2]);
      vec3 c = mix(L, M, smoothstep(h, h + 0.17, u.y)); c = mix(c, T, smoothstep(h + 0.12, 1.02, u.y));
      float night = 1.0 - smoothstep(0.15, 0.8, hour);
      vec2 g = vec2(x, u.y) * 62.0, cell = floor(g), q = fract(g) - 0.5; float k = hash(cell); q -= (vec2(hash(cell + 3.0), hash(cell + 7.0)) - 0.5) * 0.6;
      c += night * step(0.9, k) * smoothstep(0.09, 0.0, length(q)) * (0.55 + 0.45 * sin(time * 1.7 + k * 90.0)) * smoothstep(h + 0.05, h + 0.2, u.y) * 1.1;
      float cl = smoothstep(0.52, 0.85, noise(vec2(x * 2.4 + time * 0.006, u.y * 11.0)) * 0.65 + noise(vec2(x * 6.0, u.y * 24.0)) * 0.35); c = mix(c, mix(M * 1.12, vec3(1.0, 0.86, 0.74), smoothstep(0.3, 1.0, hour)), cl * 0.38 * smoothstep(h, h + 0.12, u.y));
      vec2 spot = vec2(mix(0.36, -0.405, near) * aspect, 0.0);
      vec2 m = p - vec2(spot.x, 0.845 + near * 0.045 - smoothstep(0.0, 0.7, hour) * 0.4); float d = length(m), r = 0.07;
      float sea = smoothstep(0.42, 0.72, noise(m * 30.0 + 5.0) * 0.7 + noise(m * 70.0) * 0.3) * 0.3; c = mix(c, vec3(1.0, 0.92, 0.7) * (1.0 - sea), night * smoothstep(r + 0.0025, r - 0.0025, d)); c += night * vec3(0.85, 0.82, 0.7) * exp(-max(0.0, d - r) * 17.0) * 0.3;
      float rise = smoothstep(0.35, 1.0, hour) * 0.115 + smoothstep(1.0, 2.0, hour) * 0.16 * (1.0 - near * 0.75); vec2 s = p - vec2(spot.x, h - 0.03 + rise + near * 0.19); d = length(s); float day = smoothstep(0.25, 0.7, hour);
      float ray = 0.5 + 0.5 * sin(atan(s.y, s.x) * 14.0 + time * 0.12); c += day * vec3(1.0, 0.62, 0.3) * (exp(-d * 5.0) * 0.55 + exp(-d * 13.0) * 0.5 + ray * exp(-d * 9.0) * 0.12); c = mix(c, vec3(2.3, 1.75, 1.05), day * smoothstep(0.066, 0.06, d));
      for (int i = 0; i < 3; i++) { float f = float(i), y = h - 0.05 * f + 0.02 + ridge(x * (1.0 + f * 0.35), 1.7 + f * 4.1) * (0.075 - f * 0.012); float e = smoothstep(y + 0.0025, y - 0.0025, u.y); vec3 w = mix(H, L, 0.5 - f * 0.22); w = mix(w, vec3(1.0, 0.97, 0.98) * (0.4 + 0.6 * smoothstep(0.2, 1.0, hour)), smoothstep(0.02, 0.0, y - u.y) * (0.1 + 0.22 * smoothstep(0.2, 1.0, hour))); w = mix(w, mix(L, M, 0.35), smoothstep(0.02, 0.2, y - u.y)); c = mix(c, w, e); }
      gl_FragColor = vec4(c, 1.0);
    }` });
  skyScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat)); scene.background = skyBox.texture;
  function drawSky() {
    const w = Math.max(2, Math.min(1280, Math.round(W * 0.75))), h = Math.max(2, Math.round(w * Hh / W)); if (skyBox.width !== w || skyBox.height !== h) skyBox.setSize(w, h);
    const v = skyMat.uniforms; v.hour.value = hour; v.time.value = calm.matches ? 0 : now; v.yaw.value = view.yaw * view.zoom; v.aspect.value = W / Hh; v.near.value = view.zoom * view.zoom * (3 - 2 * view.zoom);
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(skyBox); renderer.render(skyScene, skyCam); renderer.setRenderTarget(was);
  }
  /* 아궁이 굴뚝의 연기 */
  const smokes = Array.from({ length: 14 }, (_, i) => { const m = new THREE.Mesh(ball(1, 14), new THREE.MeshBasicMaterial({ color: '#F1EEF2', transparent: true, opacity: 0, depthWrite: false })); m.userData = { t: i / 14, k: i % 2 }; world.add(m); return m; });
  function moveSmoke(dt) { for (const m of smokes) { const u = m.userData; u.t = (u.t + dt * 0.2) % 1; const s = u.k ? 1 : -1, [x, y, z] = SMOKE(s); m.position.set(x + sin(u.t * 5 + s) * 0.14 + u.t * 0.7, y + u.t * 3.1, z + cos(u.t * 4) * 0.1); m.scale.setScalar(0.12 + u.t * 0.42); m.material.opacity = 0.42 * Math.min(1, u.t * 7) * (1 - u.t); } }
  sun.shadow.autoUpdate = false; let beat = 0;
  function draw(dt) {
    now += dt;
    const turn = playing || calm.matches ? 0 : mouse.x * 0.16;            // S01에서만 마우스를 따라 돈다
    world.rotation.y += (turn - world.rotation.y) * Math.min(1, dt * 3);
    if (!playing && !calm.matches) people.forEach((p, i) => {
      p.position.y = 0.05 + Math.max(0, sin(now * 2.2 + i * 1.7)) * 0.22;
      p.rotation.z = sin(now * 1.1 + i * 1.7) * 0.035;
    });
    if (view.zoom !== view.goal) view.zoom = calm.matches ? view.goal : view.goal > view.zoom ? Math.min(1, view.zoom + dt / 1.4) : Math.max(0, view.zoom - dt / 1.4);
    const ease = calm.matches ? 1 : Math.min(1, dt * 12);
    view.yaw += (view.yawGoal - view.yaw) * ease; view.tilt += (view.tiltGoal - view.tilt) * ease; view.near += (view.nearGoal - view.near) * ease;
    { const x = racing ? Math.round(view.follow.x / 6) * 6 : 0, z = racing ? Math.round(view.follow.z / 6) * 6 : 0; if (sun.target.position.x !== x || sun.target.position.z !== z) { sun.target.position.set(x, 0, z); sun.position.set(LOOK.sun.from[0] * 1.6 + x, LOOK.sun.from[1] * 1.6, LOOK.sun.from[2] * 1.6 + z); floor.position.x = flakes.position.x = x; floor.position.z = flakes.position.z = z; } }      // 얼음썰매에서는 해, 그림자, 눈송이가 따라간다
    aim(); moveSides(dt); moveHour(dt); if (!phone || view.zoom !== view.goal || beat % 4 === 0) drawSky(); moveSmoke(calm.matches ? 0 : dt); fire.intensity = 9 + (calm.matches ? 0 : sin(now * 9) * 1.4 + sin(now * 14.3) * 0.9);
    if (!calm.matches || !playing) seeds.forEach(([x, y, z, v, o], i) => flakes.setMatrixAt(i, m4.makeTranslation(x + sin(now * 0.5 + o) * 0.8, 22 - ((y + now * v) % 26), z)));
    flakes.instanceMatrix.needsUpdate = true;
    moveBits(dt); moveCash(dt); moveDust(dt); moveCorn(dt); if (!calm.matches) FLAME.color.setRGB(1, 0.43, 0.045).multiplyScalar(2.4 + sin(now * 5) * 0.22 + sin(now * 8.3) * 0.14);   // 촛불은 부드럽게 일렁인다
    onTick?.(dt, now);
    beat++; if (phone ? beat % 3 === 0 : odd = !odd) sun.shadow.needsUpdate = true;                         // 그림자는 두 장에 한 번만 새로 그린다
    composer.render();
  }
  const clock = new THREE.Clock();
  /* 발열을 줄이려고 그리는 횟수를 묶는다. 마을 안은 1초에 60장, 입장 화면은 30장까지 */
  let due = 0;                                                            // 폰은 뜨거워지지 않게 마을에서도 놀이에서도 1초에 30장만 그린다
  function loop(t) {
    const busy = playing || view.zoom !== view.goal;
    if (t < due - 2) return;
    const full = busy && !phone; due = Math.max(due + 1000 / (full ? 60 : 30), t);
    const real = clock.getDelta();
    if (real < 2 && ++frames > 20 && quality < 3) {                      // 처음 20장은 준비 시간이라 재지 않는다
      slow = real > (full ? 0.034 : 0.05) ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45) { slow = 0; frames = 0; setQuality(quality + (phone && quality === 1 ? 2 : 1)); }
    }
    draw(Math.min(real, 0.1));
  }
  function start() {
    if (calm.matches && !playing) { renderer.setAnimationLoop(null); view.zoom = view.goal = 0; draw(0.001); }
    else { clock.getDelta(); renderer.setAnimationLoop(loop); }
  }

  sides.forEach(s => { if (s.hide) { s.up = 0; s.g.visible = false; } });
  resize(); start();
  new ResizeObserver(() => { resize(); if (calm.matches && !playing) draw(0.001); }).observe(stage);
  calm.addEventListener('change', start);
  stage.classList.add('is-ready');

  return {
    COLOR, sled, rink, home, spray, flying, cash, pop, puff, stem, crumbs, flyUfo, hideUfo() { ufo.visible = false; }, blocks, area, size: S02_SIZE, photo, pickups, makeActor, burst, calm, hats(f) { hatOf = f; },
    follow: view.follow,
    tick(fn) { onTick = fn; },
    get RING() { return RING; }, set fill(o) { ring.children[0].material.opacity = o; }, ring, tagger, angry,
    setRing(r) { RING = r; ring.scale.set(r / RING0, 1, r / RING0); },   // 사람이 많으면 전구 원을 넓힌다
    setHour(h, jump) { hourGoal = h; if (jump) moveHour(0, true); },
    // 카메라를 이 방향으로 돌린다 (가까운 쪽으로)
    faceTo(angle, near = 1) { let d = (angle - PI / 4 - view.yawGoal) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; view.yawGoal += d; view.nearGoal = near; view.tiltGoal = EL; },
    // 카메라: 돌리기, 기울이기, 확대. facing은 카메라가 있는 방향
    look(turn, tilt = 0) { view.yawGoal += turn; view.tiltGoal = Math.min(1.15, Math.max(0.3, view.tiltGoal + tilt)); },
    zoom(times) { view.nearGoal = Math.min(2.2, Math.max(0.6, view.nearGoal * times)); },
    get facing() { return PI / 4 + view.yaw; },
    enter() { playing = true; view.goal = 1; view.yaw = view.yawGoal = 0; view.tilt = view.tiltGoal = EL; view.near = view.nearGoal = 1; people.forEach(p => p.visible = false); showGifts.visible = false; start(); },
    leave() { sled.hide(); rink.hide(); home.hide(); hourGoal = 0; moveHour(0, true); ring.visible = tagger.visible = false; playing = false; view.goal = 0; people.forEach(p => p.visible = true); showGifts.visible = true; start(); },
    // 단체사진: 카메라를 고정하고, 4:3으로 한 장 찍어 캔버스로 돌려준다
    frame(angle, near, tilt) { let d = (angle - PI / 4 - view.yawGoal) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; view.yawGoal += d; view.nearGoal = near; view.tiltGoal = tilt; },
    STEP,
    // level 1은 둘째 줄, 2는 셋째 줄(두 배 높이). wide가 0이면 모두 치운다
    platform(x, z, angle, wide, level = 1, high = level) {
      if (!wide) { stand.visible = stand2.visible = standBow.visible = false; if (podium) podium.visible = false; return; }
      const list = level === 2 ? [stand2] : [stand, standBow];
      for (const o of list) { o.visible = o !== standBow || high === level; o.position.set(x, 0.05, z); o.rotation.y = angle; } list[0].scale.x = wide; if (level === 1) stand.scale.y = standBow.scale.y = high; else stand2.scale.y = high;
    },
    // 얼음썰매 시상대. 가운데 1등, 왼쪽 2등, 오른쪽 3등
    podium(x, z, angle) { podium ??= makePodium(); podium.visible = true; podium.position.set(x, 0.05, z); podium.rotation.y = angle; }, PODIUM,
    snap(w, h) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; W = w; Hh = h;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); composer.setPixelRatio(1); composer.setSize(w, h); aim(); drawSky(); sun.shadow.needsUpdate = true; flakes.visible = false; composer.render(); flakes.visible = true;   // 눈송이가 얼굴을 가리지 않게
      c.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h); resize(); return c;
    },
    // 3D 위치 → 화면 px
    toScreen(x, y, z) { tmp.set(x, y, z).applyMatrix4(world.matrixWorld).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * Hh, depth: tmp.z }; },
    // 화면 px → 눈밭 위 위치
    toGround(px, py) { ray.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / Hh * 2 }, camera); const p = ray.ray.intersectPlane(ground, V(0, 0, 0)); return p && world.worldToLocal(p); },
  };
})();
