/* 크리스마스 마을 · 3D 장면 (Three.js r170)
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
    bg: '#556899', snow: '#F8F9FB', snowShade: '#E9E2F0',
    house1: '#E59BA2', house2: '#D84C93', door: '#3F8F7A', window: '#FFC65C',
    box: '#D6336C', boxRim: '#F28DB2', gold: '#FFC65C', goldDeep: '#F3A65A',
    tree: '#3E9C80', pine: '#5BAA93', trunk: '#6B4A63', navy: '#2B2F5A', navyLight: '#3D4275', mint: '#8FE3BF', white: '#FFFFFF',
    skin: '#FFDCC8', cheek: '#F58FA8', hairDark: '#4A3350', hairBrown: '#8C5A48', hairGray: '#B3ADC6',
    metal: '#A9B4CC', metalDark: '#7F8BAA', cat: '#F3A65A', catLine: '#C9742F', vest: '#8E3F8F', dress: '#A9D3F5',
  };

  /* ---------- 3. 빛과 효과 ---------- */
  const LOOK = {
    sun: { color: '#FFDDB0', power: 1.75, from: [-15, 25, 13] },   // 따뜻한 주광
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
  function bake(group) {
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
      if (!byMat.has(m.material)) byMat.set(m.material, []);
      byMat.get(m.material).push(g);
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
    h.traverse(m => { if (!m.isMesh) return; const key = m.material.uuid + face; if (!topMats.has(key)) { const c = m.material.clone(); topMats.set(key, c); TOPS.set(c, face ? 2 : 1); } m.material = topMats.get(key); }); g.add(h);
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
      put(g, pill(0.27, 0.35), clay(pants), s * 0.33, 0.55, 0);
      put(g, ball(0.36, 20), clay(COLOR.navy, { roughness: 0.4 }), s * 0.34, 0.22, 0.12, { s: [0.95, 0.66, 1.3] });
      put(g, pill(0.23, 0.55), clay(sleeve), s * 0.86, 1.42, 0.05, { r: [0, 0, s * 0.62] });
      put(g, ball(0.23, 18), skin, s * 1.13, 1.05, 0.08);
    }
    put(g, new THREE.LatheGeometry([[0.001, 0.72], [0.66, 0.72], [0.8, 0.84], [0.76, 1.3], [0.6, 1.8], [0.42, 2.05], [0.001, 2.1]].map(p => new THREE.Vector2(...p)), 36), clay(shirt));
    put(g, ball(1.2, 44), skin, 0, HEAD, 0, { s: [1.04, 0.95, 0.96] });
    for (const s of [-1, 1]) {
      put(g, ball(0.17, 16), skin, s * 1.22, HEAD - 0.12, 0);
      put(g, ball(0.2, 18), clay(COLOR.cheek), s * 0.68, HEAD - 0.36, 0.86, { s: [1, 0.66, 0.3], r: [0, s * 0.65, 0] });
      if (face === 'flat') put(g, pill(0.05, 0.24), ink, s * 0.4, HEAD - 0.06, 1.1, { r: [0, s * 0.32, PI / 2] });
      if (face === 'dot') { put(g, ball(0.125, 16), ink, s * 0.4, HEAD - 0.06, 1.07, { s: [0.85, 1.15, 0.5] }); put(g, ball(0.04, 8), light('#FFFFFF', 1), s * 0.4 + 0.04, HEAD, 1.14); }
      if (face === 'smile') put(g, donut(0.14, 0.045, PI), ink, s * 0.42, HEAD - 0.12, 1.09, { r: [0, s * 0.32, 0] });
    }
    if (face === 'flat') put(g, pill(0.04, 0.15), ink, 0, HEAD - 0.42, 1.09, { r: [0, 0, PI / 2] });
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
  const sleeves = (g, mat, mitt) => { for (const s of [-1, 1]) { put(g, pill(0.29, 0.5), mat, s * 0.87, 1.42, 0.05, { r: [0, 0, s * 0.62] }); if (mitt) put(g, ball(0.29, 18), mitt, s * 1.14, 1.04, 0.08); } };
  const legs = (g, mat, shoe) => { for (const s of [-1, 1]) { put(g, pill(0.32, 0.32), mat, s * 0.34, 0.58, 0); if (shoe) put(g, ball(0.42, 20), shoe, s * 0.35, 0.25, 0.13, { s: [0.95, 0.66, 1.3] }); } };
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
    topPart(g, g => {
      [[-0.86, -0.32, 0.72, 0.3], [-0.66, -0.66, 0.84, 0.36], [-0.34, -0.9, 0.95, 0.4], [0, -1.02, 0.98, 0.44], [0.34, -0.9, 0.95, 0.4], [0.66, -0.66, 0.84, 0.36], [0.86, -0.32, 0.72, 0.3]].forEach(([x, y, z, r]) => put(g, ball(r, 18), fur, x, HEAD + y, z));
      for (const s of [-1, 1]) put(g, ball(0.27, 18), fur, s * 0.24, HEAD - 0.33, 1.17, { s: [1.25, 0.62, 0.6], r: [0, 0, -s * 0.28] });
    }, true);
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
    topPart(g, g => { for (const s of [-1, 1]) { put(g, new THREE.ConeGeometry(0.34, 1.15, seg(18, 9)), clay(COLOR.skin, { roughness: 0.6 }), s * 1.58, HEAD + 0.14, -0.02, { r: [0, 0, -s * 1.15], s: [1, 1, 0.42] }); put(g, new THREE.ConeGeometry(0.19, 0.75, seg(14, 8)), clay(COLOR.cheek), s * 1.52, HEAD + 0.12, 0.1, { r: [0, 0, -s * 1.15], s: [1, 1, 0.3] }); }
    droopHat(g, green, dark, dark, 1.9); });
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
  // 몸이 통째로 들어간 왕양말. 팔만 입구 밖으로 걸친다. SOCKARM은 입은 사람의 옷 색으로 바꿔 끼운다 (makeActor의 wear)
  const SOCKARM = clay(COLOR.white, { roughness: 0.66 });
  function gearSocks() {
    const g = G(), sock = new THREE.Group(); sock.rotation.y = -0.75; g.add(sock);
    const base = clay('#FFF1DF', { roughness: 0.95 }), red = clay('#E4472B', { roughness: 0.95 }), orange = clay('#FFA03A', { roughness: 0.95 });
    // 입구에서 발끝까지 자른 단면들: [발등 쪽 z, y, 뒤꿈치 쪽 z, y, 반쪽 너비]. 발목에서는 단면이 부채처럼 돈다
    const cuts = [[1.3, 1.92, -1.3, 1.92, 1.42], [1.24, 1.68, -1.26, 1.66, 1.4], [1.18, 1.44, -1.24, 1.38, 1.38], [1.16, 1.26, -1.3, 0.98, 1.38], [1.24, 1.14, -1.3, 0.5, 1.38], [1.36, 1.08, -0.92, 0.09, 1.34], [1.52, 1.05, -0.1, 0, 1.3], [1.74, 1.02, 0.9, 0, 1.24], [2.02, 0.96, 1.7, 0, 1.14], [2.3, 0.84, 2.16, 0.04, 0.95], [2.5, 0.66, 2.44, 0.18, 0.6], [2.56, 0.44, 2.56, 0.4, 0.02]];
    const last = cuts.length - 1, cut = t => { t = Math.min(last, Math.max(0, t)); const i = Math.min(last - 1, Math.floor(t)), f = t - i, P = k => cuts[Math.min(last, Math.max(0, k))]; return cuts[0].map((_, c) => { const a = P(i - 1)[c], b = P(i)[c], d = P(i + 1)[c], e = P(i + 2)[c]; return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f); }); };
    const at = (t, v) => { const [iz, iy, oz, oy, w] = cut(t), c = cos(v), k = Math.sign(c) * Math.pow(abs(c), 0.86); return V(sin(v) * Math.max(0.01, w), Math.max(0.02, (iy + oy) / 2 + (iy - oy) / 2 * k), (iz + oz) / 2 + (iz - oz) / 2 * k); };
    // 띠: 손으로 그은 줄처럼 살짝 구불거린다
    const wave = (k, v) => k === 0 || k === last ? k : k + sin(v * 2 + k * 1.7) * 0.09 + sin(v * 3 + k) * 0.05;
    const marks = [[0, base], [0.5, red], [0.92, base], [1.22, orange], [1.64, base], [1.92, red], [2.36, base], [3.1, orange], [3.6, base], [3.95, red], [4.55, base], [6.5, orange], [7.2, base], [last, null]], AROUND = 44;
    for (let b = 0; b < marks.length - 1; b++) {
      const [k0, mat] = marks[b], k1 = marks[b + 1][0], rows = Math.max(1, Math.ceil((k1 - k0) * 3.5)), pos = [], nor = [];
      const T = (r, v) => { const a = wave(k0, v), z = wave(k1, v); return a + (z - a) * r / rows; }, N = (t, v) => { if (t > last - 0.12) return V(0, 0, 1); const e = 0.02, t0 = Math.min(last - 0.06, t); return at(t0, v + e).sub(at(t0, v - e)).cross(at(t0 + e, v).sub(at(t0 - e, v))).normalize().negate(); };
      const add = (r, a) => { const v = a / AROUND * PI * 2, t = T(r, v), p = at(t, v), n = N(t, v); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); };
      for (let r = 0; r < rows; r++) for (let a = 0; a < AROUND; a++) { add(r, a); add(r + 1, a); add(r, a + 1); add(r, a + 1); add(r + 1, a); add(r + 1, a + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); put(sock, geo, mat);
    }
    put(sock, donut(1.32, 0.15), base, 0, 1.92, 0, { r: [PI / 2, 0, 0], s: [1.06, 0.97, 1] });                                     // 도톰한 입구
    put(sock, new THREE.CylinderGeometry(1.3, 1.3, 0.04, seg(40, 20)), clay('#D9B49A', { roughness: 1 }), 0, 1.78, 0, { s: [1.06, 1, 0.97] });       // 안쪽
    // 입구에 걸친 팔
    for (const s of [-1, 1]) { put(g, tube([[s * 0.5, 1.9, 0.1], [s * 0.98, 2.16, 0.22], [s * 1.42, 2.16, 0.34], [s * 1.66, 1.84, 0.42], [s * 1.68, 1.5, 0.44]], 0.25), SOCKARM); put(g, ball(0.27, 18), clay(COLOR.skin, { roughness: 0.6 }), s * 1.68, 1.36, 0.45); }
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
    topPart(g, h => put(h, donut(0.74, 0.09), light(COLOR.gold, 1.5), 0, HEAD + 1.85, -0.1, { r: [PI / 2 - 0.12, 0, 0] }));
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
    const g = new THREE.Group(), H = 8.6, S = 25.8, T = 0.9, wall = clay(COLOR.box, { roughness: 0.55 }), rim = clay(COLOR.boxRim), rb = clay(COLOR.gold, { roughness: 0.42 }), in2 = clay(COLOR.goldDeep, { roughness: 0.5 }), dot = clay('#F47FA9');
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

  /* ---------- 겨울 옷 (새해 마을과 같은 것) ---------- */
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
  // 탈과 이불의 얼굴 구멍을 머리에 딱 붙인다. t는 구멍 가장자리(1)에 가까운 정도, s와 o는 붙일 그룹의 크기와 위치(머리 중심 기준)
  const RIM = a => [cos(a) * 1.13, sin(a) * 1.04, 0.74 + 0.17 * Math.max(0, sin(a))];
  function snug(p, i, t, s = [1, 1, 1], o = [0, 0, 0]) { const k = Math.min(1, Math.max(0, (t - 0.68) / 0.32)), e = k * k * (3 - 2 * k); if (!e) return; const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = RIM(Math.atan2(y * s[1] + o[1], x * s[0] + o[0])); p.setXYZ(i, x + ((r[0] - o[0]) / s[0] - x) * e, y + ((r[1] - o[1]) / s[1] - y) * e, z + ((r[2] - o[2]) / s[2] - z) * e); }
  let rimmed = false;                                        // 방금 만든 옷에 얼굴 테두리가 있는지
  const faceRim = (g, mat, r = 0.27) => (rimmed = true, put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(40)].map((_, i) => { const [x, y, z] = RIM(i / 40 * PI * 2); return V(x, HEAD + y, z); }), true), seg(80, 40), r, seg(14, 9), true), mat));
  // 얼굴이 뚫린 탈. s는 찌그러뜨리는 비율
  function faceMask(g, mat, rim, R, open, s, cy = 0) { const q = new THREE.SphereGeometry(R, seg(72, 40), seg(48, 28), 0, PI * 2, 0, open); q.rotateX(-PI / 2); const p = q.attributes.position; for (let i = 0; i < p.count; i++) snug(p, i, Math.acos(Math.max(-1, Math.min(1, -p.getZ(i) / R))) / open, s, [0, cy, -0.1]); q.computeVertexNormals(); const h = new THREE.Group(); h.position.set(0, HEAD + cy, -0.1); h.scale.set(...s); g.add(h); put(h, q, mat); faceRim(g, rim); return h; }
  function gearBungeo() {   // 붕어빵 탈: 머리는 왼쪽, 꼬리는 오른쪽
    const g = G(), m = clay('#EDA43C', { roughness: 0.75 }), deep = clay('#B8702A', { roughness: 0.7 }), h = faceMask(g, m, clay('#F4BA5C'), 1.52, 2.22, [1.2, 1.06, 1], 0.12), on = (u, v) => { const z = cos(u) * cos(v), q = new THREE.BufferAttribute(new Float32Array([sin(u) * cos(v), sin(v), z].map(c => c * 1.53)), 3); snug(q, 0, Math.acos(Math.max(-1, Math.min(1, -z))) / 2.22, [1.2, 1.06, 1], [0, 0.12, -0.1]); return [q.getX(0), q.getY(0), q.getZ(0)]; };
    put(h, ball(0.62, 24), m, -1.18, 0.12, 0.45, { s: [1.05, 0.95, 0.95] }); put(h, donut(0.2, 0.07), deep, -1.68, 0.08, 0.78, { r: [0, -0.95, 0], s: [0.8, 1.2, 1] });
    put(h, ball(0.27, 20), clay('#FFF3D8'), ...on(-1.12, 0.92), { s: [1, 1, 0.75], r: [-0.4, -0.4, 0] }); put(h, ball(0.15, 16), clay('#3A2418', { roughness: 0.3 }), ...on(-1.12, 0.92).map((v, i) => v + [-0.04, 0.03, 0.17][i]));
    const fin = new THREE.Shape(); fin.moveTo(-0.75, 0); fin.quadraticCurveTo(-0.55, 0.75, 0.2, 0.72); fin.quadraticCurveTo(0.7, 0.62, 0.8, 0); put(h, slab(fin, 0.3, 0.12), m, 0.1, 1.38, -0.15); for (const x of [-0.25, 0.1, 0.42]) put(h, pill(0.03, 0.34), deep, x + 0.08, 1.72, 0.02, { r: [0, 0, -0.2] });
    const tail = new THREE.Shape(); tail.moveTo(0, -0.28); tail.quadraticCurveTo(0.5, -0.5, 0.95, -1.0); tail.quadraticCurveTo(1.3, -0.5, 0.95, 0); tail.quadraticCurveTo(1.3, 0.5, 0.95, 1.0); tail.quadraticCurveTo(0.5, 0.5, 0, 0.28); put(h, slab(tail, 0.36, 0.14), m, 1.32, 0.1, 0.05, { r: [0, -0.25, 0] }); for (const s of [-1, 0, 1]) put(h, pill(0.03, 0.42), deep, 1.95, 0.1 + s * 0.38, 0.38, { r: [0, 0, PI / 2 + s * 0.55] });
    // 비늘과 옆지느러미
    for (const [u, v] of [[0.25, 1.2], [0.85, 1.05], [1.22, 0.72], [1.4, 0.3], [1.4, -0.12], [1.32, -0.55], [1.78, 0.55], [1.85, 0.08], [1.8, -0.4]]) { const p = []; for (let k = -4; k <= 4; k++) { const a = k / 4 * 1.2; p.push(on(u + 0.14 * cos(a), v + 0.17 * sin(a)).map(q => q * 1.005)); } put(h, tube(p, 0.032), deep); } put(h, ball(0.42, 18), m, -0.72, -1.15, 0.75, { s: [1.1, 0.7, 0.3], r: [0.6, -0.4, 0.5] }); return g;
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

  /* ---------- 파자마와 손에 드는 것 (새해 마을과 같은 것) ---------- */
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  function bowTie(g, mat, x, y, z, long = 0.7, k = 1) { for (const s of [-1, 1]) put(g, ball(1, 14), mat, x + s * 0.17 * k, y + 0.02, z, { s: [0.19 * k, 0.085 * k, 0.07], r: [0, 0, s * 0.25] }); put(g, ball(0.075 * k, 12), mat, x, y, z + 0.04); for (const [d, l] of [[-0.05, long], [0.09, long * 0.8]]) put(g, tube([[x + d, y, z + 0.02], [x + d * 1.6, y - l * 0.5, z + 0.12], [x + d * 2, y - l, z + 0.26]], 0.055 * k), mat); }
  /* 그림으로 만드는 천: 깅엄 체크, 북슬북슬한 털 */
  const drawn = (w, h, rx, ry, o, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.85, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFE9F0'), envMapIntensity: 0.5, ...o }); };
  const gingham = (c, rx, ry) => drawn(64, 64, rx, ry, {}, x => { x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 64, 64); x.fillStyle = c; x.globalAlpha = 0.55; x.fillRect(0, 0, 32, 64); x.fillRect(0, 0, 64, 32); });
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
  /* ---------- 손에 드는 것 (옷, 머리, 안경과 같이 쓴다) ---------- */
  const inHand = (g, s = 1, tilt = 0.42) => { const h = new THREE.Group(); h.position.set(s * 1.2, 1.02, 0.32); h.rotation.set(0.12, 0, s * -tilt); g.add(h); return h; }, armed = g => { g.traverse(m => { if (m.isMesh) m.userData.part = 'arm'; }); return g; };
  function gearSwirl() {   // 뱅글뱅글 안경
    const g = G(), black = clay('#1B1A22', { roughness: 0.22, envMapIntensity: 1.3 }), y = HEAD - 0.04, lens = drawn(256, 256, 1, 1, { roughness: 0.3 }, x => { x.fillStyle = '#FBFBFD'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#17161D'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 200; i++) { const t = i / 200, a = t * PI * 6.4, r = 6 + t * 98; x.lineTo(128 + cos(a) * r, 128 + sin(a) * r); } x.stroke(); });
    for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(s * 0.54, y, 1.24); f.rotation.y = s * 0.36; g.add(f); put(f, new THREE.CircleGeometry(0.45, seg(44, 24)), lens, 0, 0, 0.03); put(f, new THREE.CylinderGeometry(0.46, 0.46, 0.06, seg(40, 20)), black, 0, 0, -0.03, { r: [PI / 2, 0, 0] }); put(f, donut(0.47, 0.07), black, 0, 0, 0.02); put(g, tube([[s * 0.98, y + 0.12, 1.06], [s * 1.26, y + 0.14, 0.55], [s * 1.31, y + 0.1, -0.1]], 0.07), black); }
    put(g, tube([[-0.13, y + 0.06, 1.39], [0, y + 0.13, 1.43], [0.13, y + 0.06, 1.39]], 0.06), black); return g;
  }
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
  scene.background = new THREE.Color(COLOR.bg).addScalar(0.04);   // 톤매핑이 어둡게 만드는 만큼 더해 CSS 배경색과 맞춘다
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
  const HOUSE = 0.65, WALL = -16.3, blocks = [], area = { min: -14, max: 14 };
  const col = { 1: COLOR.house1, 2: COLOR.house2 };
  const row = [-12.4, -6.2, 0, 6.2, 12.4];
  const kinds = [
    [[2, 5, 2.6, 1], [1, 4.2, 2.7, 0], [2, 4.5, 2.5, 0], [1, 5.2, 2.7, 1], [2, 3.8, 2.7, 1]],
    [[1, 4.6, 2.7, 0], [2, 3.9, 2.5, 1], [1, 5.3, 2.8, 1], [2, 4.4, 2.7, 0], [1, 3.9, 2.6, 0]],
  ];
  // 네 변에 집 5채씩. 카메라 앞을 막는 변은 aim()이 눈 속으로 숨겨서, 어디서 봐도 뒤쪽 10채가 보인다
  const sides = [0, 1, 2, 3].map(s => { const g = new THREE.Group(), a = s * PI / 2; g.rotation.y = a; world.add(g); return { g, nx: -sin(a), nz: -cos(a), up: 1, hide: s > 1 }; });
  const yard = new THREE.Group(); world.add(yard);              // 집 앞마당 물건
  const put3 = (name, make, x, z, turn, size, r) => { if (r) blocks.push([x, z, r]); return place(name, keyed(name + (make.kind ?? ''), make), x, z, turn, size, 0, yard, name === 'tree' ? 0.7 : 0.42); };
  const pile = [0, 1, 2].map(k => Object.assign(() => giftPile(k), { kind: k }));
  world.add(bake(snowField()));
  await Promise.all([
    place('giftBox', giftBox, 0, 0, 0, 1.5, -0.6, world, 0.7),
    ...sides.flatMap(({ g }, s) => [
      ...kinds[s % 2].map(([k, h, roof, twin], i) => place('house' + k, keyed(`house${s % 2}${i}`, () => house(col[k], { w: 4.1, h, roof, twin: !!twin })), row[i], WALL, 0, HOUSE, 0, g, 0.5)),
      ...[[-16.1, -16.1, 1.05], [-9.4, -16.2, 0.85], [-3.2, -16.4, 0.65], [3.2, -16.2, 0.9], [9.2, -16.3, 0.7]].map(([x, z, size], i) => place('pine', keyed('pine', pine), x, z, i + s, size, 0, g, 0.42)),
    ]),
    put3('tree', tree, 0, 0, 0, 0.62, 2.6),
    // 트리 둘레
    put3('giftPile', pile[0], -2.9, -2.2, 0.6, 0.7, 1.2), put3('giftPile', pile[1], 3.3, -1.7, -0.5, 0.62, 1.1), put3('giftPile', pile[2], -1.6, 3.4, 0.2, 0.6, 1.1),
    put3('lamp', lamp, 7.6, 7.6, 0, 0.66, 0.85), put3('lamp', lamp, -7.6, 7.6, 0, 0.66, 0.85), put3('lamp', lamp, 7.6, -7.6, 0, 0.66, 0.85), put3('lamp', lamp, -7.6, -7.6, 0, 0.66, 0.85),
    // 집 앞마당
    put3('sleigh', sleigh, -12.4, 3, -PI / 2 + 0.35, 0.8), put3('snowman', snowman, -12.8, 8.8, PI / 2 - 0.2, 0.62, 1), put3('giftPile', pile[1], -13, -3.6, 1.3, 0.75, 1.3), put3('candyCane', candyCane, -13.4, -8.8, PI / 2, 0.7, 0.8),
    put3('snowman', snowman, 4, -12.9, 0.2, 0.68, 1.05), put3('giftPile', pile[0], -3.4, -13, 0.2, 0.8, 1.4), put3('giftPile', pile[2], 12.4, -12.4, -0.5, 0.7, 1.2), put3('candyCane', candyCane, 8.6, -13.4, 0, 0.7, 0.8), put3('candyCane', candyCane, -9, -13.4, 0, 0.7, 0.8),
    put3('sleigh', sleigh, 12.6, -3.2, PI / 2 + 0.3, 0.72), put3('giftPile', pile[0], 13, 5.6, -1.4, 0.65, 1.15), put3('candyCane', candyCane, 13.4, 1.4, -PI / 2, 0.7, 0.8),
    put3('snowman', snowman, -4.6, 12.9, PI - 0.3, 0.56, 0.9), put3('giftPile', pile[1], 3, 13, PI, 0.62, 1.1), put3('candyCane', candyCane, 9, 13.4, PI, 0.7, 0.8),
  ]);
  // 재질이 같은 것끼리 한 덩어리로 묶는다. 블렌더 모델이 섞이면 그대로 둔다
  const pack = (g, names) => { if (names.some(n => MODELS[n])) return; const one = bake(g); g.clear(); g.add(...one.children); };
  sides.forEach(({ g }) => pack(g, ['house1', 'house2', 'pine']));
  pack(yard, ['tree', 'giftPile', 'lamp', 'snowman', 'candyCane', 'sleigh']);
  blocks.push([-12.4, 3, 1.5], [-12, 1.6, 1.2], [-12.8, 4.4, 1.2], [12.6, -3.2, 1.4], [12.2, -1.9, 1.1], [13, -4.5, 1.1]);
  const showGifts = new THREE.Group(); world.add(showGifts);   // S01의 마당 선물. S02에서는 집을 수 있는 선물로 바뀐다
  for (const [w, h, c, r, x, z, t] of [[1.5, 1.3, COLOR.house2, COLOR.gold, 3.4, 2.6, 0.3], [1.2, 1, COLOR.dress, COLOR.box, 4.6, 1.2, -0.2]]) {
    const p = bake(present(w, h, c, r)); p.position.set(x, 0.05, z); p.rotation.y = t; showGifts.add(p);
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
  const tagger = new THREE.Group(), angry = new THREE.Group(); tagger.visible = false; tagger.position.set(0, 8.25, 0); tagger.scale.setScalar(0.72); world.add(tagger);
  tagger.add(await part('snowman', keyed('tagger', snowman), 0.7), angry);
  for (const s of [-1, 1]) { put(angry, ball(0.2, 16), light('#FF3048', 2.6), s * 0.32, 2.92, 0.83); put(angry, pill(0.06, 0.34), clay(COLOR.navy), s * 0.34, 3.2, 0.86, { r: [0, 0, PI / 2 - s * 0.4] }); }

  // S05 뒷줄이 올라서는 단상. 1칸 너비로 만들고 인원에 맞춰 늘린다
  const STEP = 1.35, stand = new THREE.Group(); stand.visible = false; world.add(stand);
  { const g = new THREE.Group(); put(g, rbox(1, STEP, 1.5, 0.12), clay(COLOR.box), 0, STEP / 2, 0); put(g, rbox(1.004, 0.24, 1.6, 0.1), clay(COLOR.boxRim), 0, STEP - 0.1, 0); stand.add(bake(g)); }
  const stand2 = stand.clone(); stand2.scale.y = 2; world.add(stand2);
  const standBow = bake((() => { const g = new THREE.Group(), rb = clay(COLOR.gold, { roughness: 0.42 }); put(g, rbox(0.42, STEP + 0.03, 1.64, 0.08), rb, 0, STEP / 2, 0); for (const s of [-1, 1]) put(g, donut(0.3, 0.12), rb, s * 0.36, STEP * 0.62, 0.86, { r: [0, 0, s * 0.45], s: [1.2, 0.85, 1] }); put(g, ball(0.19, 16), rb, 0, STEP * 0.6, 0.9); return g; })()); standBow.visible = false; world.add(standBow);

  const S01_SIZE = 1.2, S02_SIZE = 0.56;   // 캐릭터 크기. S01은 옷이 보여야 해서 조금 크게
  // 카메라가 위에서 보므로 살짝 올려다보게 한다
  const people = await Promise.all([
    place('cat', wearCat, -4.6, 8.2, PI / 4 + 0.18, S01_SIZE, 0.05),
    place('bin', wearBin, 2.4, 7.4, PI / 4 - 0.05, S01_SIZE, 0.05),
    place('princess', wearPrincess, 9.4, 3.2, PI / 4 - 0.28, S01_SIZE, 0.05),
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
  scene.add(sun, sky);
  for (const [x, y, z, k] of [[0.4, 3, 3.6, 0.4], [3.6, 3, -0.4, 0.4], [-3.2, 3, -3, 0.4], [7.6, 2.4, 7.6, 0.6], [-7.6, 2.4, 7.6, 0.6], [7.6, 2.4, -7.6, 0.6], [-7.6, 2.4, -7.6, 0.6]]) {
    const p = new THREE.PointLight(LOOK.lamps.color, LOOK.lamps.power * k, 13, 2); p.position.set(x, y, z); world.add(p); lampLights.push([p, k]);
  }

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
  const GEAR = { cat: gearCat, bin: gearBin, fedora: gearFedora, perm: gearPerm, carrot: gearCarrot, rudolph: gearRudolph, wreath: gearWreath, cane: gearCane, vest: gearVest, box: gearBox, lights: gearLights,
    dress: gearDressOnly, santa: gearSanta, fairy: gearFairy, elf: gearElf, snowman: gearSnowman, tree: gearTree, skeleton: gearSkeleton, mug: gearMug, santahat: gearSantaHat, bald: gearBald, ribbon: gearRibbon, nest: gearNest, plant: gearPlant, noodle: gearNoodle, files: gearFiles, basket: gearBasket, socks: gearSocks, blanket: gearBlanket, rice: gearRice, egg: gearEgg, berrycake: () => gearCake(false, false), berrychoco: () => gearCake(true, false), candlecake: () => gearCake(false, true), candlechoco: () => gearCake(true, true), apple: gearApple, cherry: gearCherry, popcorn: gearPopcorn, toilet: gearToilet, ginger: gearGinger, angel: gearAngel, sheep: gearSheep, alien: gearAlien, ghost: gearGhost, udon: gearUdon, glasses: gearGlasses, shades: gearShades,
    longBlack: () => gearLongPadding('#25262F', '#14151B', '#B98F68', '#F2F0EC'), bungeo: gearBungeo, swirl: gearSwirl, pajamaPink: gearPajamaPink, pajamaYellow: gearPajamaYellow, swatter: gearSwatter, scratcher: gearScratcher, pillowRed: () => gearPillow('#F6EFE0', [[20, 34, '#C8324A', 0.5], [74, 8, '#C8324A', 0.8], [148, 34, '#C8324A', 0.5], [202, 8, '#C8324A', 0.8]]), pillowYellow: () => gearPillow('#EBC55E', [[24, 26, '#FFF9E6', 0.8], [62, 7, '#8E8A86', 0.7], [152, 26, '#FFF9E6', 0.8], [190, 7, '#8E8A86', 0.7]]) };
  const gearModels = {};
  for (const [k, make] of Object.entries(GEAR)) { rimmed = false; gearModels[k] = await part('gear' + k[0].toUpperCase() + k.slice(1), () => make(), 0.6); gearModels[k].userData.snug = rimmed; }
  // 방울모자는 한 번만 만들고 무늬만 바꾼다
  { lod = 0.6; const hat = bake(gearPomHat('pom1')), from = pomLook('pom1'); lod = 1; for (const k of Object.keys(POMS)) { const one = gearModels[k] = hat.clone(); one.traverse(m => { const i = from.indexOf(m.material); if (i >= 0) m.material = pomLook(k)[i]; }); } }
  gearModels.skeleton.traverse(m => { if (m.material === BOLT) m.visible = false; });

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
  // 얼굴에 붙는 모자를 쓰면 앞머리가 뚫고 나오지 않게 머리카락을 안으로 누른다
  const tuck = (hair, on) => { const k = on ? 0.88 : 1; hair.scale.setScalar(k); hair.position.y = (HEAD - 0.06) * (1 - k); };
  // 원래 머리카락을 숨기는 옷: 머리 모양이 따로 있거나(bald), 머리까지 다 덮는다(ghost)
  const NOHAIR = ['bald', 'ghost'];
  // 캐릭터 한 명. root는 위치와 방향, body는 통통 튀는 움직임
  function makeActor(look) {
    const root = new THREE.Group(), body = new THREE.Group();
    lod = 0.7; root.add(body); body.add(bake(person({ ...look, hair: null }))); const hair = bake(hairdo(look.hair)); body.add(hair); lod = 1; root.scale.setScalar(S02_SIZE); root.visible = false;
    world.add(root);
    let worn = [], dizzy = null, ice = null, cold = null, marks = [], marked = 0;
    return {
      root, body,
      // 어지러움 표시. 처음 맞을 때 한 번만 만든다. mask는 해골 가면처럼 얼굴이 앞으로 나온 경우
      spin(on, dt = 0, lift = 0, mask = false) {
        if (on && !dizzy) { const eyes = [-1, 1].map(s => { const e = eyeModel.clone(); e.userData.s = s; body.add(e); return e; }), halo = haloModel.clone(); body.add(halo); dizzy = { eyes, halo }; }
        if (!dizzy) return;
        dizzy.halo.visible = !!on; dizzy.halo.position.y = HEAD + 1.65 + lift; dizzy.halo.rotation.y += dt * 3.2;
        dizzy.eyes.forEach(e => { e.visible = !!on; e.position.set(e.userData.s * 0.43, HEAD - 0.05, mask ? 1.52 : 1.17); e.rotation.set(0, e.userData.s * 0.3, e.rotation.z + dt * 7 * e.userData.s); });
      },
      // lift: 머리 위에 쌓을 높이, fat: 온몸 옷 위에 겹칠 때 키우는 배율
      wear(kind, lift = 0, fat = 1) { const g = gearModels[kind].clone(); g.position.y = lift; g.userData.pop = 0; g.userData.fat = fat; g.userData.kind = kind; if (kind === 'socks') g.traverse(m => { if (m.material === SOCKARM) m.material = clay(look.sleeve ?? look.shirt); }); body.add(g); worn.push(g); if (NOHAIR.includes(kind)) hair.visible = false; hideTops(worn); tuck(hair, worn.some(w => w.userData.snug && !w.userData.bare)); },
      takeOff(kind) { worn = worn.filter(g => g.userData.kind !== kind || (body.remove(g), false)); if (NOHAIR.includes(kind)) hair.visible = true; hideTops(worn); tuck(hair, worn.some(w => w.userData.snug && !w.userData.bare)); },
      // 체리: 짝과 이어지면 반쪽 꼭지를 숨긴다
      halfStem(on) { for (const g of worn) g.traverse(m => { if (m.material === STEM) m.visible = on; }); },
      // 감전: on이 0보다 크면 뼈가 빛나고 번개가 보인다
      zap(on) { for (const g of worn) g.traverse(m => { if (m.material === BONE || m.material === BONE_ON) m.material = on ? BONE_ON : BONE; else if (m.material === BOLT) m.visible = !!on; }); },
      // 얼음에 갇히기. high는 머리 위로 올라온 높이, face는 놀란 얼굴을 보일지
      freeze(on, high = 0, face = true) {
        if (on && !ice) { ice = ICE.clone(); cold = COLD.clone(); root.add(ice); body.add(cold); }
        if (!ice) return; ice.visible = on; cold.visible = on && face; ice.scale.set(0.92, (4.45 + high) / 5.7, 0.92);       // 머리 바로 위까지만 덮는다
      },
      // 팀 동그라미. 0이면 없음
      mark(team) { if (team === marked) return; marked = team; if (team) { marks[team] ??= TEAM[team].clone(); root.add(marks[team]); marks[team].position.y = 0.05; } marks.forEach((m, i) => { m.visible = i === team; }); },
      // 구경하는 사람은 반투명하게. 재질은 여럿이 함께 쓰므로 투명한 복사본으로 바꿔 끼운다
      see(on) { body.traverse(m => { if (!m.isMesh) return; const u = m.userData; if (on && !u.solid) { u.solid = m.material; m.material = faint(m.material); m.castShadow = false; } else if (!on && u.solid) { m.material = u.solid; u.solid = null; m.castShadow = !m.material.isMeshBasicMaterial; } }); },
      undress() { worn.forEach(g => body.remove(g)); worn = []; hair.visible = true; tuck(hair, false); },
      grow(dt) { for (const g of worn) if (g.userData.pop < 1) { const p = g.userData.pop = Math.min(1, g.userData.pop + dt * 2.6); const s = Math.max(0.01, 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2)), f = g.userData.fat; g.scale.set(s * f, s, s * f); } },
    };
  }

  const pickups = [[COLOR.house2, COLOR.gold], [COLOR.door, COLOR.white], [COLOR.dress, COLOR.box], [COLOR.gold, COLOR.box], [COLOR.white, COLOR.box], [COLOR.box, COLOR.white], [COLOR.house1, COLOR.door], [COLOR.navyLight, COLOR.gold]].map(([c, r]) => {
    lod = 0.6; const g = new THREE.Group(); g.add(bake(present(1.15, 1, c, r))); lod = 1; g.visible = false; world.add(g); return g;
  });
  for (let i = 0; pickups.length < 20; i++) { const g = pickups[i].clone(); world.add(g); pickups.push(g); }

  const dummy = new THREE.Object3D();
  /* 던지는 오너먼트 5종 */
  function ornament(kind) {
    const g = new THREE.Group(), red = clay('#D4213A', { roughness: 0.12, envMapIntensity: 1.8 }), white = clay('#FBF6EE', { roughness: 0.3, envMapIntensity: 1 }), gold = clay('#E9B64A', { roughness: 0.2, metalness: 0.6, envMapIntensity: 1.6 });
    if (kind === 0) put(g, ball(1, 30), red);
    if (kind === 1) { put(g, ball(0.97, 26), gold); for (let i = 0; i < 130; i++) { const y = 1 - (i + 0.5) / 65, q = Math.sqrt(1 - y * y), a = i * 2.39996; put(g, new THREE.OctahedronGeometry(0.075), i % 5 ? gold : light('#FFE9A8', 1.5), cos(a) * q, y, sin(a) * q, { r: [i, i * 2, 0] }); } }
    if (kind === 2) for (let i = 0; i < 10; i++) put(g, new THREE.SphereGeometry(1, 5, 20, i * PI / 5, PI / 5), i % 2 ? white : red);
    if (kind === 3) { put(g, ball(1, 30), white); for (let k = 0; k < 4; k++) { const q = new THREE.Group(); q.rotation.y = k * PI / 2; g.add(q); const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI * 4.6, d = 0.08 + i / 26 * 0.56, x = cos(a) * d, y = sin(a) * d; p.push([x, y, Math.sqrt(Math.max(0.05, 1.02 - x * x - y * y))]); } put(q, tube(p, 0.05), red); } }
    if (kind === 4) { put(g, ball(1, 30), gold); for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 13, q = Math.sqrt(1 - y * y), a = i * 2.39996; put(g, ball(0.19, 10), i % 3 ? red : white, cos(a) * q * 0.94, y * 0.94, sin(a) * q * 0.94, { s: [1, 1, 1] }); } }
    put(g, new THREE.CylinderGeometry(0.24, 0.27, 0.26, 14), gold, 0, 1.06, 0); put(g, donut(0.14, 0.04), gold, 0, 1.3, 0);
    return g;
  }
  // 눈싸움에서 던지는 눈덩이 (다섯 번째 칸). 살짝 울퉁불퉁하다
  function snowball() { const g = new THREE.Group(), m = clay('#FFFFFF', { roughness: 0.95 }); put(g, ball(0.95, 22), m); for (let i = 0; i < 12; i++) { const y = 1 - (i + 0.5) / 6, q = Math.sqrt(1 - y * y), a = i * 2.39996; put(g, ball(0.36, 10), m, cos(a) * q * 0.7, y * 0.7, sin(a) * q * 0.7); } return g; }
  lod = 0.7; const balls = [...[0, 1, 2, 3, 4].map(k => bake(ornament(k))), bake(snowball())]; lod = 1;
  const flying = Array.from({ length: 26 }, () => { const g = new THREE.Group(); g.visible = false; g.scale.setScalar(0.34); balls.forEach(b => g.add(b.clone())); world.add(g); return g; });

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

  // 선물 카드에 넣을 그림: 그 옷을 입은 모습을 찍는다
  const photos = {}; let studio = null;
  function photo(k) {
    if (photos[k]) return photos[k];
    if (!studio) {
      const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 60), key = new THREE.DirectionalLight(LOOK.sun.color, 2), cv = document.createElement('canvas');
      s.background = new THREE.Color(COLOR.navyLight).addScalar(0.02); s.environment = scene.environment; s.environmentIntensity = 0.4;
      key.position.set(-4, 7, 8); s.add(key, new THREE.HemisphereLight(LOOK.sky.color, LOOK.sky.ground, 1.2), bake(person({ shirt: COLOR.white, hair: null, face: 'flat' })));
      const hair = bake(hairdo(COLOR.hairBrown)); s.add(hair);
      cam.position.set(1.8, 4.6, 19.5); cam.lookAt(0, 3, 0); cv.width = cv.height = 320; studio = { s, cam, cv, hair };
    }
    const { s, cam, cv, hair } = studio, g = new THREE.Group().add(gearModels[k].clone()), high = new THREE.Box3().setFromObject(g).max.y, back = Math.max(1, (high + 0.3) / 6.1); if (k === 'popcorn') g.add(gearModels.glasses.clone()); s.add(g);
    const above = ['mug', 'toilet', 'nest', 'plant', 'rice', 'egg', 'noodle', 'files', 'basket', 'bald'].includes(k) ? 8 : 0; hair.visible = !NOHAIR.includes(k); tuck(hair, gearModels[k].userData.snug);                               // 담긴 것이 보이게 위에서 찍는다
    cam.position.set(1.8, 3 * back + 1.6 + above, 19.5 * back - above * 0.2); cam.lookAt(0, 3 * back, 0);   // 높이 쌓인 소품도 잘리지 않게
    renderer.setPixelRatio(1); renderer.setSize(320, 320, false); renderer.render(s, cam);
    cv.getContext('2d').drawImage(renderer.domElement, 0, 0, 320, 320); s.remove(g); resize();
    return photos[k] = cv.toDataURL('image/png');
  }

  // 시간: 0 저녁 → 1 밤이 되는 중 → 2 깊은 밤. 4초에 걸쳐 바뀐다 (design.md 2-3)
  const HOURS = [
    { bg: COLOR.bg, sun: LOOK.sun.power, sky: LOOK.sky.power, lamps: LOOK.lamps.power, bloom: LOOK.bloom.strength },
    { bg: '#40467B', sun: 1.35, sky: 0.85, lamps: 18, bloom: 0.36 },
    { bg: '#2A245C', sun: 0.95, sky: 0.75, lamps: 24, bloom: 0.42 },
  ].map(h => ({ ...h, bg: new THREE.Color(h.bg).addScalar(0.04) }));
  let hour = 0, hourGoal = 0;
  function moveHour(dt, jump) {
    if (hour === hourGoal) return;
    const step = jump ? 9 : dt / 4; hour = hour < hourGoal ? Math.min(hourGoal, hour + step) : Math.max(hourGoal, hour - step);
    const i = Math.min(1, Math.floor(hour)), k = hour - i, A = HOURS[i], B = HOURS[i + 1], mix = n => A[n] + (B[n] - A[n]) * k;
    scene.background.lerpColors(A.bg, B.bg, k); sun.intensity = mix('sun'); sky.intensity = mix('sky'); bloom.strength = mix('bloom');
    lampLights.forEach(([p, m]) => p.intensity = mix('lamps') * m);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = { x: 0, y: 0 }, m4 = new THREE.Matrix4(), ray = new THREE.Raycaster(), ground = new THREE.Plane(V(0, 1, 0), 0), tmp = V(0, 0, 0);
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; });

  let playing = false, onTick = null, now = 0, odd = false;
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
    aim(); moveSides(dt); moveHour(dt);
    if (!calm.matches || !playing) seeds.forEach(([x, y, z, v, o], i) => flakes.setMatrixAt(i, m4.makeTranslation(x + sin(now * 0.5 + o) * 0.8, 22 - ((y + now * v) % 26), z)));
    flakes.instanceMatrix.needsUpdate = true;
    moveBits(dt); moveDust(dt); moveCorn(dt); if (!calm.matches) FLAME.color.setRGB(1, 0.43, 0.045).multiplyScalar(2.4 + sin(now * 5) * 0.22 + sin(now * 8.3) * 0.14);   // 촛불은 부드럽게 일렁인다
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
    COLOR, flying, pop, puff, stem, crumbs, flyUfo, hideUfo() { ufo.visible = false; }, blocks, area, size: S02_SIZE, photo, pickups, makeActor, burst, calm, hats(f) { hatOf = f; },
    follow: view.follow,
    tick(fn) { onTick = fn; },
    get RING() { return RING; }, ring, tagger, angry,
    setRing(r) { RING = r; ring.scale.set(r / RING0, 1, r / RING0); },   // 사람이 많으면 전구 원을 넓힌다
    setHour(h) { hourGoal = h; },
    // 카메라를 이 방향으로 돌린다 (가까운 쪽으로)
    faceTo(angle, near = 1) { let d = (angle - PI / 4 - view.yawGoal) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; view.yawGoal += d; view.nearGoal = near; view.tiltGoal = EL; },
    // 카메라: 돌리기, 기울이기, 확대. facing은 카메라가 있는 방향
    look(turn, tilt = 0) { view.yawGoal += turn; view.tiltGoal = Math.min(1.15, Math.max(0.3, view.tiltGoal + tilt)); },
    zoom(times) { view.nearGoal = Math.min(2.2, Math.max(0.6, view.nearGoal * times)); },
    get facing() { return PI / 4 + view.yaw; },
    enter() { playing = true; view.goal = 1; view.yaw = view.yawGoal = 0; view.tilt = view.tiltGoal = EL; view.near = view.nearGoal = 1; people.forEach(p => p.visible = false); showGifts.visible = false; start(); },
    leave() { hourGoal = 0; moveHour(0, true); ring.visible = tagger.visible = false; playing = false; view.goal = 0; people.forEach(p => p.visible = true); showGifts.visible = true; start(); },
    // 단체사진: 카메라를 고정하고, 4:3으로 한 장 찍어 캔버스로 돌려준다
    frame(angle, near, tilt) { let d = (angle - PI / 4 - view.yawGoal) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; view.yawGoal += d; view.nearGoal = near; view.tiltGoal = tilt; },
    STEP,
    // level 1은 둘째 줄, 2는 셋째 줄(두 배 높이). wide가 0이면 모두 치운다
    platform(x, z, angle, wide, level = 1) {
      if (!wide) { stand.visible = stand2.visible = standBow.visible = false; return; }
      const list = level === 2 ? [stand2] : [stand, standBow];
      for (const o of list) { o.visible = true; o.position.set(x, 0.05, z); o.rotation.y = angle; } list[0].scale.x = wide;
    },
    snap(w, h) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; W = w; Hh = h;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); composer.setPixelRatio(1); composer.setSize(w, h); aim(); sun.shadow.needsUpdate = true; flakes.visible = false; composer.render(); flakes.visible = true;   // 눈송이가 얼굴을 가리지 않게
      c.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h); resize(); return c;
    },
    // 3D 위치 → 화면 px
    toScreen(x, y, z) { tmp.set(x, y, z).applyMatrix4(world.matrixWorld).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * Hh, depth: tmp.z }; },
    // 화면 px → 눈밭 위 위치
    toGround(px, py) { ray.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / Hh * 2 }, camera); const p = ray.ray.intersectPlane(ground, V(0, 0, 0)); return p && world.worldToLocal(p); },
  };
})();
