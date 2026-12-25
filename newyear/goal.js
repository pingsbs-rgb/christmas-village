/* 새해 마을 · 썰매 축구 (둥근 빙판과 골대 두 개)
   규칙(RULE), 빙판 모양(shore), 공(roll), 3D(build)를 맡는다. 진행과 판정은 game.js의 "썰매 축구" 부분
   딸기팀(1)은 앞쪽 A 골대(+z), 귤팀(2)은 뒤쪽 B 골대(-z)를 지킨다. 저수지와 같은 자리를 쓰고 한 번에 하나만 보인다 */
window.Goal = (() => {
  const RULE = {
    cz: -160, W: 18, L: 22,             // 빙판 가운데 z, 반 너비, 반 길이 (칸)
    line: 21.3, mouth: 5, deep: 2.6,  // 골라인까지, 골대 반 너비, 그물 깊이
    win: 2,                             // 먼저 이만큼 넣으면 이긴다. 시간 제한은 없다
    ball: 1.05, slide: 0.38, fast: 25,  // 공 반지름, 저절로 느려지는 정도, 가장 빠를 때
    hit: 1.5, kick: 9.5, reach: 2.9,    // 썰매에 부딪힌 공이 튀는 정도, 밀기로 차는 세기, 찰 수 있는 거리
    // 축구에서만 쓰는 썰매 힘. 몇 번만 밀어도 멀리 간다: 미는 힘, 가장 빠를 때, 저절로 느려지는 정도(기본, 빠를수록), 옆 미끄러짐, 빙글 도는 충돌 세기
    ride: { push: 3.1, top: 14, drag: 0.15, air: 0.07, side: 2.2, turn: [9, 4.6], slam: 5.6 },
    cheer: 2.6, ready: 2.4,             // 골 넣고 좋아하는 시간, 다시 시작하기 전 (초)
  };
  const N = 2.6, { abs, sin, cos, PI, hypot, min, max } = Math;
  function shore(x, z) { return Math.pow(abs(x / RULE.W) ** N + abs((z - RULE.cz) / RULE.L) ** N, 1 / N); }
  const posts = [-1, 1].flatMap(s => [-1, 1].map(e => ({ k: 'post', x: e * RULE.mouth, z: RULE.cz + s * RULE.line, r: 0.3 })));

  // 공 하나를 dt만큼 굴린다. 부딪힌 세기를 돌려준다
  function roll(b, dt) {
    let hit = 0; const v = hypot(b.vx, b.vz), k = v > RULE.fast ? RULE.fast / v : 1, slow = Math.exp(-RULE.slide * dt) * k; b.vx *= slow; b.vz *= slow; b.x += b.vx * dt; b.z += b.vz * dt;
    const bounce = (nx, nz, e) => { const w = b.vx * nx + b.vz * nz; if (w < 0) { b.vx -= nx * w * (1 + e); b.vz -= nz * w * (1 + e); hit = max(hit, -w); } };
    for (const p of posts) { const dx = b.x - p.x, dz = b.z - p.z, d = hypot(dx, dz) || 0.01, r = p.r + RULE.ball; if (d < r) { b.x = p.x + dx / d * r; b.z = p.z + dz / d * r; bounce(dx / d, dz / d, 0.8); } }
    const dz = b.z - RULE.cz, side = Math.sign(dz) || 1;
    if (abs(b.x) < RULE.mouth - 0.3 && abs(dz) > RULE.line - 1.6) {         // 골대 안. 그물에 닿으면 힘이 빠진다
      const in1 = abs(dz) > RULE.line, wide = RULE.mouth - RULE.ball + 0.2, far = RULE.line + RULE.deep - RULE.ball; if (in1 && abs(b.x) > wide) { b.x = Math.sign(b.x) * wide; b.vx *= -0.2; } if (abs(dz) > far) { b.z = RULE.cz + side * far; b.vz *= -0.15; b.vx *= 0.5; }
      return hit;
    }
    const q = shore(b.x, b.z), edge = 0.945; if (q > edge) { const e = 0.05, gx = shore(b.x + e, b.z) - q, gz = shore(b.x, b.z + e) - q, l = hypot(gx, gz) || 1, over = (q - edge) * e / l; b.x -= gx / l * over; b.z -= gz / l * over; bounce(-gx / l, -gz / l, 0.78); }
    if (q > 0.84) { b.vx -= b.x * 0.09 * dt; b.vz -= dz * 0.09 * dt; }            // 가장자리에 박혀 있지 않게 살짝 안으로
    return hit;
  }

  function build(kit) {
    const { THREE, world, put, clay, rbox, ball, tube, bake, detail, COLOR, make } = kit, group = new THREE.Group(); world.add(group);
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), rnd = i => { const v = sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }, smooth = v => { v = min(1, max(0, v)); return v * v * (3 - 2 * v); };
    const X = 40, D = 44, TEAM = ['#E0294A', '#FFB21F'], snow = clay(COLOR.snow, { roughness: 0.85 });
    // 골대 뒤 그물 자리도 얼음 높이로 판다
    const pit = (x, z) => { const d = abs(z - RULE.cz); return max((abs(x) - RULE.mouth - 0.3) / 6, (d - RULE.line - RULE.deep - 0.2) / 6) + 1; };
    const hill = (x, z) => { const q = min(shore(x, z), pit(x, z)) - 1; return -0.4 + smooth((q + 0.045) / 0.09) * 0.8 + smooth((q - 0.05) / 0.4) * (1 + 0.6 * sin(x * 0.2 + 1) * cos(z * 0.23)); };
    const at = (deg, out) => { const t = deg * PI / 180, u = cos(t), v = sin(t), k = 1 / Math.pow(abs(u) ** N + abs(v) ** N, 1 / N), l = hypot(u * RULE.W, v * RULE.L); return [u * k * RULE.W + u * RULE.W / l * out, RULE.cz + v * k * RULE.L + v * RULE.L / l * out]; };
    function land() {
      const g = new THREE.PlaneGeometry(X * 2, D * 2, 180, 200); g.rotateX(-PI / 2); g.translate(0, 0, RULE.cz); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i))); g.computeVertexNormals();
      const o = new THREE.Group(); put(o, g, snow); put(o, box(X * 2 + 0.2, 4, D * 2 + 0.2), clay(COLOR.box), 0, -2.65, RULE.cz); put(o, box(X * 2 + 1, 0.9, D * 2 + 1), clay(COLOR.boxRim), 0, -0.75, RULE.cz); group.add(bake(o));
    }
    // 얼음판: 가운데 선, 가운데 원, 골대 앞 칸
    function pond() {
      const S = 21, w = 44, h = 52, mat = kit.drawn(w * S, h * S, 1, 1, { roughness: 0.16, envMapIntensity: 1.5, sheen: 0 }, c => {
        const cx = w * S / 2, cy = h * S / 2, g = c.createRadialGradient(cx, cy, 40, cx, cy, 560); g.addColorStop(0, '#79C2E8'); g.addColorStop(1, '#BFE5F6'); c.fillStyle = g; c.fillRect(0, 0, w * S, h * S);
        for (const s of [-1, 1]) { const t = c.createLinearGradient(0, cy + s * 9 * S, 0, cy + s * 24 * S); t.addColorStop(0, 'rgba(255,255,255,0)'); t.addColorStop(1, s > 0 ? 'rgba(224,41,74,0.34)' : 'rgba(255,170,30,0.42)'); c.fillStyle = t; c.fillRect(0, s > 0 ? cy + 9 * S : 0, w * S, cy - 9 * S); }
        c.lineCap = 'round'; for (let i = 0; i < 70; i++) { const a = rnd(i + 400) * w * S, b = rnd(i + 500) * h * S, l = 50 + rnd(i + 600) * 170, k = (rnd(i + 700) - 0.5) * 120; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.4; for (const q of [0, 7]) { c.beginPath(); c.moveTo(a, b + q); c.quadraticCurveTo(a + l / 2, b + k + q, a + l, b + k * 0.4 + q); c.stroke(); } }
        c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, cy); c.lineTo(w * S, cy); c.stroke(); c.beginPath(); c.arc(cx, cy, 4.6 * S, 0, 7); c.stroke(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(cx, cy, 9, 0, 7); c.fill();
        [TEAM[0], TEAM[1]].forEach((col, i) => { const s = i ? -1 : 1, y = cy + s * RULE.line * S; c.lineWidth = 9; c.strokeStyle = col; c.beginPath(); c.moveTo(cx - RULE.mouth * S, y); c.lineTo(cx + RULE.mouth * S, y); c.stroke(); c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.arc(cx, y, 6.4 * S, i ? 0 : PI, i ? PI : 2 * PI); c.stroke(); });
      });
      const g = new THREE.PlaneGeometry(w, h); g.rotateX(-PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(0, 0.05, RULE.cz); m.receiveShadow = true; group.add(m);
    }
    function goals() {
      const o = new THREE.Group(), M = RULE.mouth, H = 2.7, net = clay('#FFFFFF', { roughness: 0.9 });
      [1, -1].forEach((s, i) => {
        const z = RULE.cz + s * RULE.line, back = z + s * RULE.deep, pole = clay(TEAM[i], { roughness: 0.4 }), up = H * 0.62;
        for (const e of [-1, 1]) { put(o, new THREE.CylinderGeometry(0.2, 0.2, H, 14), pole, e * M, H / 2, z); put(o, ball(0.3, 14), snow, e * M, H + 0.08, z, { s: [1.1, 0.7, 1.1] }); put(o, tube([[e * M, H, z], [e * M, up, back]], 0.09), pole); put(o, tube([[e * M, up, back], [e * M, 0.05, back]], 0.09), pole); }
        put(o, tube([[-M, H, z], [M, H, z]], 0.2), pole); put(o, tube([[-M, up, back], [M, up, back]], 0.09), pole);
        for (let k = 1; k < 12; k++) { const x = -M + k * M * 2 / 12; put(o, tube([[x, H, z], [x, up, back]], 0.022), net); put(o, tube([[x, up, back], [x, 0.05, back]], 0.022), net); }
        for (let k = 1; k < 4; k++) { const t = k / 4, y = H + (up - H) * t, d = z + s * RULE.deep * t; put(o, tube([[-M, y, d], [M, y, d]], 0.022), net); put(o, tube([[-M, up * t, back], [M, up * t, back]], 0.022), net); for (const e of [-1, 1]) { put(o, tube([[e * M, 0.05, d], [e * M, y, d]], 0.022), net); put(o, tube([[e * M, up * t, z], [e * M, up * t, back]], 0.022), net); } }
      });
      group.add(bake(o));
    }
    // 둘레의 마을 물건. 양쪽 끝(카메라가 서는 쪽)에는 낮은 것만 둔다
    function props(part) {
      const g = new THREE.Group(), add = (name, deg, out, size, turn = 0) => { const [x, z] = at(deg, out), c = make(name).clone(); c.position.set(x, hill(x, z) - 0.05, z); c.scale.setScalar(size); c.rotation.y = turn; g.add(c); };
      const side = part ? 180 : 0, face = part ? PI / 2 : -PI / 2;
      for (const [d, out, name, size] of [[-38, 5, 'pine0', 0.9], [-26, 5.6, 'house0', 0.85], [-14, 4.6, 'gam', 0.9], [-3, 6, 'house1', 0.85], [9, 4.6, 'jars', 0.6], [19, 5.6, 'pine1', 0.95], [30, 5.4, 'house2', 0.8], [41, 5, 'gam', 0.8]]) add(name, d + side, out, size, /house|jars/.test(name) ? face : d);
      for (const d of [-44, -20, 4, 26, 46]) add('lamp', d + side, 1.7, 0.66, face);
      for (const [d, name, size] of [[56, 'straw', 0.5], [66, 'gat', 0.55], [-54, 'gat', 0.55], [-66, 'straw', 0.45]]) add(name, d + side, 2.6, size, (d > 0) === !part ? PI : 0);
      group.add(bake(g));
    }
    const jobs = [land, pond, goals, () => props(0), () => props(1)], step = () => { const f = jobs.shift(); if (f) detail(0.5, f); return !!f; };
    /* 축구공: 검은 오각형 12장, 흰 육각형 20장. 이음새는 살짝 파여 있다
       방향 하나에서 가장 바깥에 있는 면이 그 자리의 조각이고, 둘째 면과 차이가 작으면 이음새다 */
    const t = (1 + Math.sqrt(5)) / 2, unit = v => { const l = hypot(...v); return v.map(k => k / l); }, five = [[0, 1, t], [0, 1, -t], [0, -1, t], [0, -1, -t], [1, t, 0], [1, -t, 0], [-1, t, 0], [-1, -t, 0], [t, 0, 1], [t, 0, -1], [-t, 0, 1], [-t, 0, -1]].map(unit), i1 = 1 / t;
    const six = [...[-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z]))), ...[-1, 1].flatMap(p => [-1, 1].flatMap(q => [[p * i1, 0, q * t], [0, q * t, p * i1], [q * t, p * i1, 0]]))].map(unit);
    const panel = (x, y, z) => { let one = -9, two = -9, black = false; const look = (n, d, k) => { const s = (x * n[0] + y * n[1] + z * n[2]) / d; if (s > one) { two = one; one = s; black = k; } else if (s > two) two = s; }; for (const n of five) look(n, 2.32744, true); for (const n of six) look(n, 2.26728, false); return { black, seam: (one - two) * 2.3 }; };
    const spot = (u, v) => { const p = u * PI * 2, h = v * PI; return [-cos(p) * sin(h), cos(h), sin(p) * sin(h)]; };
    const sphere = (() => {
      const w = 768, h = 384, mat = kit.drawn(w, h, 1, 1, { roughness: 0.32, envMapIntensity: 1.1, sheen: 0 }, c => {
        const im = c.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const { black, seam } = panel(...spot((i + 0.5) / w, (j + 0.5) / h)), k = smooth((seam - 0.008) / 0.022), o = (j * w + i) * 4, [r, g, b] = black ? [26, 27, 34] : [250, 250, 252], [e, f, l] = [112, 116, 130]; im.data[o] = e + (r - e) * k; im.data[o + 1] = f + (g - f) * k; im.data[o + 2] = l + (b - l) * k; im.data[o + 3] = 255; } c.putImageData(im, 0, 0);
      });
      const g = new THREE.SphereGeometry(1, 112, 72), P = g.attributes.position, M = g.attributes.normal, far = v => { const n = unit(v), r = RULE.ball * (0.955 + 0.045 * smooth(panel(...n).seam / 0.11)); return n.map(k => k * r); };
      for (let i = 0; i < P.count; i++) {
        const n = [P.getX(i), P.getY(i), P.getZ(i)], a = unit(abs(n[1]) > 0.9 ? [0, -n[2], n[1]] : [-n[2], 0, n[0]]), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], e = 0.012, o = far(n), p = far(n.map((k, q) => k + a[q] * e)).map((k, q) => k - o[q]), r = far(n.map((k, q) => k + b[q] * e)).map((k, q) => k - o[q]);
        let m = unit([p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]]); if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0) m = m.map(k => -k); P.setXYZ(i, ...o); M.setXYZ(i, ...m);
      }
      const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
    })();
    sphere.position.set(0, RULE.ball + 0.05, RULE.cz); group.add(sphere); const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
    return {
      group, step, ready() { while (step()); },
      // 공을 옮기고 간 만큼 굴린다
      place(x, z) { const dx = x - sphere.position.x, dz = z - sphere.position.z, d = hypot(dx, dz); if (d > 1e-4 && d < 4) { axis.set(dz / d, 0, -dx / d); turn.setFromAxisAngle(axis, d / RULE.ball); sphere.quaternion.premultiply(turn); } sphere.position.x = x; sphere.position.z = z; },
    };
  }
  return { RULE, shore, posts, roll, build };
})();
