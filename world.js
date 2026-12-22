'use strict';
// A small WebGL2 renderer for blocky worlds: rounded boxes, one sun, soft shadows. No libraries.
// Draws the test-mode replays on the page.

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const hsv = (h, s, v) => [5, 3, 1].map(n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pop = x => { x = clamp(x); return 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; }; // eases out with a small overshoot

const C = { blue: hex('#2340ff'), deep: hex('#1226b8'), ink: hex('#10131f'), pink: hex('#ff4f9a'), yellow: hex('#ffd93b'), white: hex('#ffffff'), sky: hex('#7fd0ff'), orange: hex('#ff8a3d') };
const CREW = [C.pink, C.yellow, C.sky, C.orange, C.white];

function World(canvas, { preserve = false, maxDpr = 1.75 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: preserve });
  if (!gl) return null;
  const SH = 2048, STRIDE = 12, MAX = 1400;

  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n' + src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    ['aCorner', 'aN', 'iPos', 'iHalf', 'iCol', 'iPar'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };

  const HEAD = `in vec3 aCorner,aN,iPos,iHalf,iCol,iPar;
  vec3 turn(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
  vec3 place(){float r=min(iPar.x,min(iHalf.x,min(iHalf.y,iHalf.z)));return iPos+turn(aCorner*(iHalf-r)+aN*r,iPar.y);}`;
  const depth = program(`${HEAD}uniform mat4 uL;void main(){gl_Position=uL*vec4(place(),1.);}`, 'void main(){}');
  const main = program(`${HEAD}uniform mat4 uV,uL;uniform vec2 uOff;out vec3 vW,vN,vC;out vec4 vS;flat out float vM;
  void main(){vW=place();vN=turn(aN,iPar.y);vC=iCol;vM=iPar.z;vS=uL*vec4(vW+vN*.22,1.);gl_Position=uV*vec4(vW,1.);gl_Position.xy+=uOff*gl_Position.w;}`,
  `in vec3 vW,vN,vC;in vec4 vS;flat in float vM;uniform sampler2DShadow uSh;uniform vec3 uSun,uEye;uniform float uTime,uLava;uniform vec2 uFog;out vec4 o;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){
    vec3 n=normalize(vN),v=normalize(uEye-vW),b=pow(vC,vec3(2.2)),c;
    if(vM>.5&&vM<1.5){
      float q=ns(vW.xz*.13+vec2(uTime*.22,uTime*.1))*.65+ns(vW.xz*.4-uTime*.2)*.35;
      c=mix(vec3(.75,.05,.02),vec3(1.,.32,.03),smoothstep(.25,.55,q));c=mix(c,vec3(1.,.82,.22),smoothstep(.6,.78,q));
    }else{
      float d=max(dot(n,uSun),0.),s=0.;vec3 k=vS.xyz/vS.w*.5+.5;k.z-=.0007;
      if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.&&k.z<1.){for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)s+=texture(uSh,k+vec3(vec2(x,y)*1.15/${SH}.,0.));s/=25.;}else s=1.;
      vec3 amb=mix(vec3(.30,.30,.62),vec3(.58,.68,1.),n.y*.5+.5);
      c=b*(amb*.72+vec3(1.,.95,.86)*d*s*1.25);
      c+=vec3(1.)*pow(max(dot(n,normalize(uSun+v)),0.),48.)*.22*s;
      c+=vec3(.35,.45,1.)*pow(1.-max(dot(n,v),0.),4.)*.22;
      if(uLava>-900.)c+=(b*.7+.12)*vec3(1.,.3,.06)*exp(-max(vW.y-uLava,0.)/11.)*(.75-.55*n.y)*1.7;
      if(vM>1.5)c=mix(c,b*1.15,.8);
    }
    c=pow(min(c,1.),vec3(1./2.2));
    float f=1.-smoothstep(uFog.x,uFog.y,distance(uEye,vW));
    o=vec4(c*f,f);
  }`);

  // One rounded box, stretched per instance. Each vertex is a corner plus a direction, so the
  // rounding keeps its size however the box is stretched. A box rounded all the way is a ball.
  const S = 3, line = [], verts = [], tris = [];
  for (let k = 0; k <= S; k++) line.push([-1, -(S - k) / S * Math.PI / 4]);
  for (let k = 0; k <= S; k++) line.push([1, k / S * Math.PI / 4]);
  for (let f = 0; f < 3; f++) for (const s of [-1, 1]) {
    const base = verts.length / 6, N = line.length;
    for (const [cu, a] of line) for (const [cv, b] of line) {
      const c = [0, 0, 0], n = [0, 0, 0];
      c[f] = n[f] = s; c[(f + 1) % 3] = cu; c[(f + 2) % 3] = cv; n[(f + 1) % 3] = Math.tan(a); n[(f + 2) % 3] = Math.tan(b);
      const l = Math.hypot(...n);
      verts.push(...c, ...n.map(x => x / l));
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
      const q = base + i * N + j, w = [q, q + N, q + N + 1, q, q + N + 1, q + 1];
      tris.push(...(s > 0 ? w : w.reverse()));
    }
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  [0, 1].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tris), gl.STATIC_DRAW);
  const data = new Float32Array(MAX * STRIDE), inst = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 3, gl.FLOAT, false, STRIDE * 4, i * 12); gl.vertexAttribDivisor(2 + i, 1); }

  const shTex = gl.createTexture(), shFb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, shTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);

  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const look = (e, t) => { const z = unit(sub(e, t)), x = unit(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
  const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; };
  const ortho = (R, n, r) => [1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / (r - n), 0, 0, 0, -(r + n) / (r - n), 1];

  let count = 0;
  const w = {
    dpr: maxDpr,
    // A box by its centre and full size. mat: 0 plain, 1 lava, 2 glowing.
    box(x, y, z, sx, sy, sz, c, r = .3, yaw = 0, mat = 0) {
      if (count >= MAX || sx < .01 || sy < .01 || sz < .01) return;
      data.set([x, y, z, sx / 2, sy / 2, sz / 2, c[0], c[1], c[2], r, yaw, mat], count++ * STRIDE);
    },
    // A screen-faced robot standing at x, y, z and facing yaw. s 1 is about 5 units tall.
    robot(x, y, z, s, yaw, c, { arms = 0, blink = false, squash = 0, sad = false } = {}) {
      if (s < .02) return;
      const co = Math.cos(yaw), si = Math.sin(yaw), up = 1 - squash;
      const p = (lx, ly, lz, sx, sy, sz, col, r, mat) => w.box(x + (lx * co + lz * si) * s, y + ly * s * up, z + (-lx * si + lz * co) * s, sx * s, sy * s * up, sz * s, col, r * s, yaw, mat);
      const dark = c.map(v => v * .72);
      p(-.85, .35, 0, .95, .7, 1.2, dark, .22); p(.85, .35, 0, .95, .7, 1.2, dark, .22);
      p(0, 2.35, 0, 4.2, 3.4, 3.1, c, .85);
      p(0, 2.4, 1.42, 3.3, 2.3, .5, C.ink, .24);
      if (blink) { p(-.68, 2.6, 1.7, .62, .14, .1, C.white, .05, 2); p(.68, 2.6, 1.7, .62, .14, .1, C.white, .05, 2); }
      else { p(-.68, 2.65, 1.7, .5, .82, .1, C.white, .06, 2); p(.68, 2.65, 1.7, .5, .82, .1, C.white, .06, 2); }
      const m = sad ? -1 : 1;
      p(0, 1.78 - .1 * m, 1.7, .62, .14, .1, c, .05, 2); p(-.42, 1.78 + .04 * m, 1.7, .24, .16, .1, c, .05, 2); p(.42, 1.78 + .04 * m, 1.7, .24, .16, .1, c, .05, 2);
      p(0, 4.35, 0, .22, .9, .22, C.ink, .1); p(0, 4.95, 0, .72, .72, .72, c === C.yellow ? C.pink : C.yellow, .36);
      const ay = mix(1.7, 3.5, arms);
      p(-2.35, ay, .15, .65, 1.3, .8, dark, .3); p(2.35, ay, .15, .65, 1.3, .8, dark, .3);
    },
    frame({ yaw = .6, pitch = .4, dist = 100, target = [0, 0, 0], fov = .6, off = [0, 0], reach = 60, fog = [900, 1000], time = 0, lava = -999, size }) {
      const dpr = size ? 1 : Math.min(devicePixelRatio || 1, w.dpr);
      const W = size ? size[0] : Math.round(canvas.clientWidth * dpr), H = size ? size[1] : Math.round(canvas.clientHeight * dpr);
      if (W && H) {
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        const eye = [target[0] + dist * Math.cos(pitch) * Math.sin(yaw), target[1] + dist * Math.sin(pitch), target[2] + dist * Math.cos(pitch) * Math.cos(yaw)];
        const sun = unit([.42, .86, .5]), from = target.map((v, i) => v + sun[i] * 220);
        const L = mul(ortho(reach, 1, 460), look(from, target)), V = mul(persp(fov, W / H, 1, 1200), look(eye, target));
        gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * STRIDE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(depth.p); gl.uniformMatrix4fv(depth.u.uL, false, L);
        gl.drawElementsInstanced(gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0, count);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(main.p);
        gl.uniformMatrix4fv(main.u.uV, false, V); gl.uniformMatrix4fv(main.u.uL, false, L);
        gl.uniform2fv(main.u.uOff, off); gl.uniform3fv(main.u.uSun, sun); gl.uniform3fv(main.u.uEye, eye);
        gl.uniform1f(main.u.uTime, time); gl.uniform1f(main.u.uLava, lava); gl.uniform2fv(main.u.uFog, fog); gl.uniform1i(main.u.uSh, 0);
        gl.drawElementsInstanced(gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0, count);
      }
      count = 0;
    },
  };
  return w;
}

/* The three test modes from place/examples, with the sizes, places and colours their code uses.
   b: seconds since building began. p: seconds into the play-test, below 0 before it starts. */
const fall = (b, at) => { const e = pop((b - at) / .55); return { e, dy: (1 - clamp((b - at) / .4)) ** 2 * 26 }; };
const blinkAt = (t, k) => ((t + k * 1.7) % 4.3) < .13;

const SCENES = {
  lava: (() => {
    const N = 14, at = (i, h) => [Math.cos(i * .55) * 18, h, Math.sin(i * .55) * 18];
    const spot = i => (i <= 0 ? [0, 1, 0] : (q => [q[0], q[1] + .5, q[2]])(at(Math.min(i, N + 1), Math.min(i, N + 1) * 5)));
    const crew = [[0, 1.02, 0], [1, .86, 1], [2, .8, 2.2], [3, .62, 3.2], [4, .3, 1.6]];
    return {
      cam: { yaw: .75, pitch: .2, dist: 158, target: [0, 35, 0], reach: 78, spin: .05 },
      draw(w, b, p, t) {
        const level = p < 0 ? -6 : Math.min(-6 + p * 3.3, 44);
        let a = fall(b, 0); w.box(0, a.dy, 0, 16 * a.e, 2, 16 * a.e, [.96, .96, .96], .5);
        for (let i = 1; i <= N; i++) { a = fall(b, .5 + i * .3); const q = at(i, i * 5); w.box(q[0], q[1] + a.dy, q[2], 7 * a.e, 1.3 * a.e, 7 * a.e, hsv(i / N * .8, .55, 1), .4); }
        a = fall(b, 5.4); const g = at(N + 1, 75); w.box(g[0], g[1] + a.dy, g[2], 10 * a.e, 1.4 * a.e, 10 * a.e, hex('#ffe45c'), .4, 0, 2);
        a = clamp((b - 6.2) / 1.1); w.box(0, level - (1 - a) * 6, 0, 90 * a, 2, 90 * a, [1, .35, .12], .8, 0, 1);
        crew.forEach(([k, speed, late], n) => {
          const born = fall(b, 7 + n * .16); if (born.e <= 0) return;
          const go = clamp((p - late) * speed, 0, N + 1), i = Math.floor(go), f = clamp((go - i - .35) / .65), A = spot(i), B = spot(i + 1);
          const side = i === 0 ? [(n - 2) * 3.4, n % 2 * 3 - 1] : [0, 0], sx = side[0] * (1 - f), sz = side[1] * (1 - f);
          let x = mix(A[0], B[0], f) + sx, z = mix(A[2], B[2], f) + sz, y = mix(A[1], B[1], f) + Math.sin(f * Math.PI) * 4;
          const won = go >= N + 1, under = level - y;
          if (won) y += Math.abs(Math.sin(t * 5)) * 2.4;
          if (under > 4) return;
          w.robot(x, y + born.dy - Math.max(0, under) * .6, z, .92 * born.e, i === 0 && !f ? .75 : Math.atan2(B[0] - A[0], B[2] - A[2]) * (won ? 0 : 1) + (won ? .75 : 0), CREW[k], { arms: won || under > 0 ? 1 : f > 0 ? .8 : 0, blink: blinkAt(t, n), sad: under > 0 });
        });
        return { lava: b > 6.2 ? level : -999 };
      },
    };
  })(),

  gems: (() => {
    const R = rng(11), runs = CREW.map((_, k) => { let T = .4 + k * .1, x = (k - 2) * 8, z = 0; const pts = [{ T, x, z }]; while (T < 15) { const nx = (R() * 2 - 1) * 32, nz = (R() * 2 - 1) * 32, d = Math.hypot(nx - x, nz - z); if (d < 14) continue; T += d / 25; x = nx; z = nz; pts.push({ T, x, z, big: R() < .18 }); } return pts; });
    return {
      cam: { yaw: .7, pitch: .56, dist: 150, target: [0, 3, 0], reach: 66, spin: .06 },
      draw(w, b, p, t) {
        let a = fall(b, 0); w.box(0, a.dy * .4, 0, 80 * a.e, 2, 80 * a.e, hex('#4a63ff'), .7);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, z], i) => { a = fall(b, 1 + i * .5); w.box(x * 40, 3 + a.dy, z * 40, x ? 2 : 82 * a.e, 4 * a.e, x ? 80 * a.e : 2, C.ink, .5); });
        runs.forEach((pts, k) => {
          pts.forEach((g, j) => {
            if (!j) return;
            const from = j < 3 ? -1e9 : pts[j - 2].T, e = j < 3 ? pop((b - 3.4 - (j * 5 + k) * .16) / .4) : pop((p - from) / .4);
            const gone = clamp((p - g.T) / .22), s = (g.big ? 4.6 : 3) * e * (1 - gone);
            if (e > 0 && s > .05) w.box(g.x, 4.2 + Math.sin(t * 2.4 + j + k) * .5 + gone * 6, g.z, s, s, s, g.big ? hex('#ffe45c') : hex('#50dcff'), s, 0, 2);
          });
          const born = fall(b, 6 + k * .2); if (born.e <= 0) return;
          let i = 0; while (i < pts.length - 2 && p > pts[i + 1].T) i++;
          const A = pts[i], B = pts[i + 1], f = clamp((p - A.T) / (B.T - A.T)), run = p > pts[0].T && f < 1;
          w.robot(mix(A.x, B.x, f), 1 + born.dy + (run ? Math.abs(Math.sin(p * 11 + k)) * 1.3 : 0), mix(A.z, B.z, f), 1.5 * born.e, p < 0 ? .7 : Math.atan2(B.x - A.x, B.z - A.z), CREW[k], { arms: run ? .35 : 0, blink: blinkAt(t, k) });
        });
        return {};
      },
    };
  })(),

  melt: (() => {
    const G = 12, D = 6.5, off = (G - 1) * D / 2, R = rng(5), H = [24, 0], melt = new Map(), key = (l, x, z) => l * 1000 + x * 20 + z;
    const free = (l, x, z) => x >= 0 && z >= 0 && x < G && z < G && !melt.has(key(l, x, z));
    const walkers = CREW.map((_, k) => ({ l: 0, x: 2 + k * 2, z: [3, 8, 5, 9, 2][k], path: [], T: .3 + k * .05, done: false }));
    walkers.forEach(m => { m.path.push({ T: 0, l: 0, x: m.x, z: m.z }); melt.set(key(0, m.x, m.z), m.T + .3); });
    for (let step = 0; step < 46; step++) for (const m of walkers) {
      if (m.done) continue;
      m.T += .31;
      const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => free(m.l, m.x + a, m.z + b));
      if (ways.length) { const keep = ways.find(([a, b]) => a === m.dx && b === m.dz); const [a, b] = keep && R() < .6 ? keep : ways[Math.floor(R() * ways.length)]; m.x += a; m.z += b; m.dx = a; m.dz = b; }
      else if (m.l === 0) { m.l = 1; m.T += .45; } else { m.done = true; m.path.push({ T: m.T + .8, l: 2, x: m.x, z: m.z }); continue; }
      const at = key(m.l, m.x, m.z); if (!melt.has(at)) melt.set(at, m.T + .25);
      m.path.push({ T: m.T, l: m.l, x: m.x, z: m.z });
    }
    const Y = l => (l === 2 ? -40 : H[l] + .5);
    return {
      cam: { yaw: .62, pitch: .5, dist: 158, target: [0, 9, 0], reach: 70, spin: .06 }, cheer: 35,
      draw(w, b, p, t) {
        for (let l = 0; l < 2; l++) for (let x = 0; x < G; x++) for (let z = 0; z < G; z++) {
          const a = fall(b, (1 - l) * 2.7 + (x + z) * .1); if (a.e <= 0) continue;
          const m = melt.get(key(l, x, z)) ?? 1e9, g = clamp((p - m) / .6); if (g >= 1) continue;
          const c = hsv(.5 + (l + 1) * .08, .35, 1), hot = [1, .47, .23], s = 6 * a.e * (1 - g * .75);
          w.box(x * D - off, H[l] + a.dy - g * g * 7, z * D - off, s, 1.2 * a.e, s, g > 0 ? c.map((v, i) => mix(v, hot[i], Math.min(1, g * 3))) : c, .35, 0, g > 0 ? 2 : 0);
        }
        walkers.forEach((m, k) => {
          const born = fall(b, 6.2 + k * .18); if (born.e <= 0) return;
          const P = m.path; let i = 0; while (i < P.length - 2 && p > P[i + 1].T) i++;
          const A = P[i], B = P[i + 1], f = clamp((p - A.T) / (B.T - A.T)), drop = B.l !== A.l, ff = drop ? f * f : f;
          const y = mix(Y(A.l), Y(B.l), ff) + (drop || p < 0 ? 0 : Math.sin(f * Math.PI) * 1.6); if (y < -30) return;
          w.robot(mix(A.x, B.x, f) * D - off, y + born.dy, mix(A.z, B.z, f) * D - off, 1.25 * born.e, p < 0 || drop ? .62 : Math.atan2(B.x - A.x, B.z - A.z), CREW[k], { arms: drop ? 1 : .2, blink: blinkAt(t, k), sad: B.l === 2 });
        });
        return {};
      },
    };
  })(),
};
