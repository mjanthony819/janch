// The home page background: a slow glowing wave drawn as a grid of dots.
// It is decoration only. Without WebGL the page is simply dark.

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time, cell;

float wave(float x, float shift) {
  return .56
    + .115 * sin(x * 2.3 - time * .30 + shift)
    + .060 * sin(x * 4.1 - time * .43 + 1.7 + shift * 1.6)
    + .022 * sin(x * 7.3 - time * .21 + 4.0);
}

void main() {
  vec2 id = floor(gl_FragCoord.xy / cell);
  vec2 inside = fract(gl_FragCoord.xy / cell) - .5;
  vec2 at = (id + .5) * cell / size;
  float x = at.x * max(size.x / size.y, .9) * 1.15;

  float line = wave(x, 0.);
  float top = line + .15 + .055 * sin(x * 3.1 - time * .37 + .6);
  float low = line - .115 - .035 * sin(x * 2.7 - time * .26 + 2.2);

  vec3 pale = vec3(1., .91, .62), orange = vec3(1., .42, .17), red = vec3(.86, .10, .05), dim = vec3(.17, .10, .10);
  vec3 c = vec3(.045, .043, .042);
  if (at.y >= line && at.y < top) {
    float d = (at.y - line) / (top - line);
    c = d < .16 ? mix(pale, orange, d / .16) : mix(orange, red, (d - .16) / .84);
  } else if (at.y < line && at.y > low) {
    c = red * mix(.55, 1., (line - at.y) / (line - low));
  } else {
    float far = at.y >= top ? at.y - top : low - at.y;
    float edge = .085 + .04 * sin(x * 2.1 + time * .2);
    c = mix(dim, c, smoothstep(edge * .75, edge * 1.6, far));
  }
  float dot = 1. - smoothstep(.36, .46, length(inside));
  gl_FragColor = vec4(mix(vec3(.02), c, dot), 1.);
}`;

export function startWaves(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return null; }
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.remove(); return null; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(['size', 'time', 'cell'].map((n) => [n, gl.getUniformLocation(program, n)]));

  const reasons = new Set(); // anything in here holds the wave still
  let clock = 6;
  let last = 0;
  let frame = 0;

  const draw = () => {
    gl.uniform2f(at.size, canvas.width, canvas.height);
    gl.uniform1f(at.cell, 7 * scale());
    gl.uniform1f(at.time, clock);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const scale = () => Math.min(devicePixelRatio || 1, 1.5);
  const fit = () => {
    canvas.width = Math.round(canvas.clientWidth * scale());
    canvas.height = Math.round(canvas.clientHeight * scale());
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  };
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    if (now - last < 32) return; // 30 frames a second is plenty for a slow drift
    clock += Math.min(now - last, 100) / 1000;
    last = now;
    draw();
  };
  const hold = (why, on) => {
    if (on) reasons.add(why); else reasons.delete(why);
    if (reasons.size) { cancelAnimationFrame(frame); frame = 0; }
    else if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };

  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver(([e]) => hold('off screen', !e.isIntersecting)).observe(canvas);
  document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
  fit();
  hold('hidden', document.hidden);
  return { hold };
}
