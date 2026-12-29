// tank.js — THE TANK, DRAWN. Every cell is one lit sphere, drawn as a square facing the eye with the sphere worked out
// inside it, so cells overlap as solid things do. It reads the body and draws it; it holds no rule of the tank and
// changes nothing in it. WebGL2, which every device this page reaches has; the field's arithmetic is another file.
//   Tank.make(canvas) → { set(body, now), draw(dt), orbit, zoom, ray(x, y), hit(body, x, y), lost }
const Tank = (() => {
  const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 corner;
layout(location = 1) in vec4 cell;        // x y z radius
layout(location = 2) in vec4 tint;        // r g b glow
uniform mat4 view, proj;
uniform float lift;
out vec2 uv; out vec3 col; out float glow; out vec3 centre; out float rad;
void main() {
  vec4 c = view * vec4(cell.xyz, 1.0);
  rad = cell.w;
  centre = c.xyz; uv = corner; col = tint.rgb; glow = tint.a;
  gl_Position = proj * (c + vec4(corner * rad * lift, 0.0, 0.0));
}`;
  const FS = `#version 300 es
precision highp float;
in vec2 uv; in vec3 col; in float glow; in vec3 centre; in float rad;
uniform mat4 proj;
uniform float lift;
out vec4 frag;
void main() {
  vec2 p = uv * lift;
  float r2 = dot(p, p);
  if (r2 > 1.0) {
    // outside the sphere: only its halo, which adds light and writes no depth
    float h = glow * exp(-3.2 * (sqrt(r2) - 1.0)) * 0.22;
    if (h < 0.004) discard;
    frag = vec4(col * h, 0.0);
    gl_FragDepth = 0.99999;
    return;
  }
  float z = sqrt(1.0 - r2);
  vec3 n = vec3(p, z);
  vec4 clip = proj * vec4(centre + n * rad, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 0.99998);
  vec3 l = normalize(vec3(-0.45, 0.62, 0.64));
  float lambert = max(dot(n, l), 0.0), rim = pow(1.0 - z, 2.6);
  vec3 c = col * (0.16 + 0.78 * lambert) + col * rim * 0.55 + vec3(1.0) * pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 26.0) * 0.28;
  frag = vec4(c * (1.0 + glow * 0.9), 1.0);
}`;
  // level colours: the root is the house cyan; each level down runs toward the house gold; a regrown cell is paler
  const CYAN = [0.286, 0.910, 0.784], GOLD = [1.0, 0.812, 0.416], RED = [1.0, 0.42, 0.42], WHITE = [0.92, 0.97, 1.0];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  function make(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const U = (n) => gl.getUniformLocation(prog, n), uView = U('view'), uProj = U('proj'), uLift = U('lift');
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    let cap = 0, count = 0, data = new Float32Array(0), lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
    // the eye: it turns about the middle of the body
    const eye = { yaw: 0.6, pitch: 0.32, dist: 2.0, target: [0, 0, 0], spin: 0.06 };
    let G = 64, half = 32, born = new Float32Array(0), seen = new Uint8Array(0), ghosts = [], drawnLast = null;

    /** set(body, now) → the body as it stands becomes what is drawn. A cell that was not there last time swells in; a
     *  cell that has gone leaves a red ember for a moment. */
    function set(b, now) {
      if (b.G !== G || born.length !== b.N) { G = b.G; half = G / 2; born = new Float32Array(b.N).fill(-1e9); seen = new Uint8Array(b.N); ghosts = []; }
      const n = b.cells + 4064;
      if (n > cap) { cap = Math.max(8192, n * 2); data = new Float32Array(cap * 8); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); }
      const top = Math.max(1, b.r2ByLevel.length - 1);
      // only the box every cell of this body was ever born in has to be looked at. A view with no box, and a body seen
      // for the first time (the one before it has to be let go, cell by cell), is looked at whole.
      const boxed = b === drawnLast && Array.isArray(b.lo) && Array.isArray(b.hi) && b.hi[0] >= b.lo[0];
      const x0 = boxed ? b.lo[0] : 0, x1 = boxed ? b.hi[0] : G - 1, y0 = boxed ? b.lo[1] : 0, y1 = boxed ? b.hi[1] : G - 1, z0 = boxed ? b.lo[2] : 0, z1 = boxed ? b.hi[2] : G - 1;
      drawnLast = b;
      let k = 0, sx = 0, sy = 0, sz = 0;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = x + G * (y + G * z);
        if (b.alive[i] !== 1) { if (seen[i] === 1) { seen[i] = 0; if (ghosts.length < 4000) ghosts.push([x, y, z, now]); } continue; }
        if (seen[i] === 0) { seen[i] = 1; born[i] = now; }
        const f = b.flag[i], o = b.org[b.lobe[i]];
        const level = o ? o.level : 0, age = Math.min(1, (now - born[i]) / 260);
        let c = mix(CYAN, GOLD, Math.min(1, level / top)), glow = 0.12;
        if (f & 2) c = mix(c, WHITE, 0.35);                                   // regrown
        if (f & 1) { c = mix(c, WHITE, 0.6); glow = 0.9; }                    // an organiser
        if (f & 8) { c = WHITE; glow = 1.6; }                                 // the wound wave is passing through it
        if (age < 1) glow += (1 - age) * 1.2;
        const at = k * 8;
        data[at] = x - half + 0.5; data[at + 1] = y - half + 0.5; data[at + 2] = z - half + 0.5; data[at + 3] = (f & 1 ? 0.62 : 0.56) * (0.25 + 0.75 * age);
        data[at + 4] = c[0]; data[at + 5] = c[1]; data[at + 6] = c[2]; data[at + 7] = glow;
        sx += data[at]; sy += data[at + 1]; sz += data[at + 2];
        k++;
      }
      ghosts = ghosts.filter((g) => now - g[3] < 420);
      for (const g of ghosts) {
        if (k >= cap) break;
        const t = (now - g[3]) / 420, at = k * 8;
        data[at] = g[0] - half + 0.5; data[at + 1] = g[1] - half + 0.5 - t * 0.8; data[at + 2] = g[2] - half + 0.5; data[at + 3] = 0.5 * (1 - t);
        data[at + 4] = RED[0]; data[at + 5] = RED[1]; data[at + 6] = RED[2]; data[at + 7] = 1.4 * (1 - t);
        k++;
      }
      count = k;
      if (b.cells > 0) { const w = 0.08; eye.target[0] += (sx / b.cells - eye.target[0]) * w; eye.target[1] += (sy / b.cells - eye.target[1]) * w; eye.target[2] += (sz / b.cells - eye.target[2]) * w; }
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 8);
    }

    const mat = () => {
      const cy = Math.cos(eye.yaw), sy = Math.sin(eye.yaw), cp = Math.cos(eye.pitch), sp = Math.sin(eye.pitch), d = eye.dist * half;
      const ex = eye.target[0] + d * cp * sy, ey = eye.target[1] + d * sp, ez = eye.target[2] + d * cp * cy;
      const f = [eye.target[0] - ex, eye.target[1] - ey, eye.target[2] - ez], fl = Math.hypot(f[0], f[1], f[2]); f[0] /= fl; f[1] /= fl; f[2] /= fl;
      const r = [-f[2], 0, f[0]], rl = Math.hypot(r[0], r[2]) || 1; r[0] /= rl; r[2] /= rl;                 // right = forward x up, up being +y
      const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -(r[0] * ex + r[1] * ey + r[2] * ez), -(u[0] * ex + u[1] * ey + u[2] * ez), f[0] * ex + f[1] * ey + f[2] * ez, 1]);
      const aspect = canvas.width / Math.max(1, canvas.height), fov = 0.82, t = 1 / Math.tan(fov / 2), near = half * 0.05, far = half * 12;
      const proj = new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
      return { view, proj, eye: [ex, ey, ez], f, r, u, t, aspect };
    };

    /** draw(dt) → one frame. dt is the seconds since the last, for the slow turn of the eye. */
    function draw(dt) {
      if (lost) return;
      const scale = Math.min(2, window.devicePixelRatio || 1), w = Math.floor(canvas.clientWidth * scale), h = Math.floor(canvas.clientHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      eye.yaw += eye.spin * dt;
      const m = mat();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.004, 0.012, 0.022, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(uView, false, m.view); gl.uniformMatrix4fv(uProj, false, m.proj); gl.uniform1f(uLift, 1.9);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }

    /** ray(px, py) → the ray from the eye through a point of the canvas, in tank sites, and the eye's own axes. */
    function ray(px, py) {
      const m = mat(), x = (2 * px) / canvas.clientWidth - 1, y = 1 - (2 * py) / canvas.clientHeight;
      const d = [m.f[0] + (m.r[0] * x * m.aspect + m.u[0] * y) / m.t, m.f[1] + (m.r[1] * x * m.aspect + m.u[1] * y) / m.t, m.f[2] + (m.r[2] * x * m.aspect + m.u[2] * y) / m.t], l = Math.hypot(d[0], d[1], d[2]);
      return { from: [m.eye[0] + half, m.eye[1] + half, m.eye[2] + half], dir: [d[0] / l, d[1] / l, d[2] / l], right: m.r, up: m.u, fwd: m.f };
    }
    /** hit(b, px, py) → the first living cell the ray through that point meets: its site, or −1. */
    function hit(b, px, py) {
      const r = ray(px, py);
      for (let t = 0; t < G * 4; t += 0.35) {
        const x = Math.floor(r.from[0] + r.dir[0] * t), y = Math.floor(r.from[1] + r.dir[1] * t), z = Math.floor(r.from[2] + r.dir[2] * t);
        if (x < 0 || y < 0 || z < 0 || x >= G || y >= G || z >= G) continue;
        const i = x + G * (y + G * z);
        if (b.alive[i] === 1) return i;
      }
      return -1;
    }
    return {
      set, draw, ray, hit, eye,
      get lost() { return lost; }, get count() { return count; },
      orbit(dx, dy) { eye.yaw -= dx * 0.008; eye.pitch = Math.max(-1.35, Math.min(1.35, eye.pitch + dy * 0.008)); eye.spin = 0; },
      zoom(k) { eye.dist = Math.max(0.7, Math.min(5, eye.dist * k)); },
      rest(spin) { eye.spin = spin; },
    };
  }
  return { make };
})();
