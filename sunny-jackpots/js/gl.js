// Malý WebGL2 renderer: dávkované štvorce (premultiplied alfa, voliteľné sčítavanie) + shader moderátorky.
const VS = `#version 300 es
in vec2 p; in vec2 t; in vec4 c; uniform vec2 r; out vec2 u; out vec4 k;
void main(){ u=t; k=c; gl_Position=vec4(p/r*2.-1.,0,1)*vec4(1,-1,1,1); }`;
const FS = `#version 300 es
precision highp float; in vec2 u; in vec4 k; uniform sampler2D s; uniform vec4 w; out vec4 o;
// w = stred vlny (px), polomer, šírka okraja: vnútri vlny sa modré štúdio prefarbí na fialovú búrkovú noc
vec3 night(vec3 c){ float l=dot(c,vec3(.25,.45,.3)), e=max(0.,c.g-c.b*.52)*1.6;
  vec3 v=mix(vec3(.045,.0,.12),vec3(.40,.05,.56),smoothstep(.02,.42,l)); v=mix(v,vec3(1.,.42,.62),smoothstep(.40,.66,l)); return mix(v,vec3(1.,.86,.55),smoothstep(.66,.95,l))+vec3(.16,.02,.05)*e; }
void main(){ vec4 t=texture(s,u); vec3 c=t.rgb;
  if(w.z>0.){ float d=distance(gl_FragCoord.xy,w.xy); c=mix(c,night(c),1.-smoothstep(w.z-w.w,w.z,d)); c+=vec3(1.,.75,.3)*exp(-pow((d-w.z+w.w*.5)/(w.w*.28),2.))*.55; }
  o=vec4(c*k.rgb, t.a*k.a); }`;
// Priehľadnosť v k.rgb je už vynásobená; k.a = 0 znamená čisté sčítanie svetla.

const ANCHOR_VS = `#version 300 es
in vec2 p; uniform vec2 r; uniform vec4 b; out vec2 u;
void main(){ u=p*1.1-.05; gl_Position=vec4((b.xy+b.zw*u)/r*2.-1.,0,1)*vec4(1,-1,1,1); }`;
const ANCHOR_FS = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D s; uniform vec3 body; uniform vec4 face; out vec4 o;
// body = dych, náklon tela, uhol ruky; face = uhol hlavy, žmurk, ústa, jas
const vec2 Z=vec2(1024.,1314.);
vec2 rot(vec2 p, vec2 c, float a){ float s=sin(a),k=cos(a); p-=c; return c+vec2(k*p.x-s*p.y, s*p.x+k*p.y); }
vec4 S(vec2 p){ return texture(s,p/Z); }
void lid(inout vec4 c, vec2 P, vec2 e, float tilt, float w, float up, float lo, float b){
  vec2 q=rot(P,e,tilt)-e; float x=q.x/w; if(abs(x)>=1.) return;
  float a=1.-x*x, top=-up*a, edge=mix(top,lo*a,b);
  if(q.y>top-1. && q.y<edge+1.5){
    float f=clamp((q.y-top)/max(edge-top,.01),0.,1.);
    vec4 skin=S(rot(e+vec2(q.x, top-3.-5.*(1.-f)),e,-tilt));
    float lash=smoothstep(edge-3.4,edge-.6,q.y);
    vec3 k=mix(skin.rgb*(.97-.1*f), vec3(.07,.035,.03), lash);
    c.rgb=mix(c.rgb,k*c.a,smoothstep(0.,.12,b)*(1.-smoothstep(.9,1.,abs(x)))*(1.-smoothstep(edge,edge+1.5,q.y)));
  }
}
void main(){
  vec2 P=u*Z;
  P.x+=body.y*6.*(1.-P.y/Z.y);
  float chest=smoothstep(380.,540.,P.y)*(1.-smoothstep(690.,860.,P.y));
  P.x-=(P.x-690.)*body.x*.007*chest;
  P.y+=body.x*3.2*(1.-smoothstep(480.,900.,P.y));
  float aw=(1.-smoothstep(560.,780.,P.y))*(1.-smoothstep(330.,425.,P.x));
  P=rot(P,vec2(345.,730.),body.z*aw);
  P=rot(P,vec2(690.,385.),face.x*(1.-smoothstep(290.,430.,P.y)));
  vec2 m=vec2(656.,272.); vec2 q=rot(P,m,.249)-m; float x=q.x/45.; float gap=0.;
  float D=face.z*9.*max(0.,1.-x*x*.8), vt=15.*(1.-x*x);
  if(abs(x)<1. && q.y>vt){ float d=D*max(0.,1.-x*x);
    if(q.y-d<vt){ gap=1.; q.y=vt; } else q.y-=d*(1.-smoothstep(46.,84.,q.y)); P=rot(q+m,m,-.249); }
  if(P.x<0.||P.y<0.||P.x>Z.x||P.y>Z.y){ o=vec4(0); return; }
  vec4 c=S(P); c.rgb=mix(c.rgb,vec3(.26,.04,.05),gap);
  if(face.y>.01){ lid(c,P,vec2(595.,212.),.12,23.,13.,7.,face.y); lid(c,P,vec2(677.,190.),.34,29.,14.,8.,face.y); }
  c.rgb*=1.+face.w; o=c;
}`;

export class GL {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('webgl2');
    this.canvas = canvas; this.max = 2048; this.n = 0; this.tex = null;
    this.buf = new Float32Array(this.max * 4 * 8);
    this.prog = this.program(VS, FS, ['p', 't', 'c']);
    this.aprog = this.program(ANCHOR_VS, ANCHOR_FS, ['p']);
    const idx = new Uint16Array(this.max * 6);
    for (let i = 0; i < this.max; i++) idx.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6);
    this.vao = g.createVertexArray(); g.bindVertexArray(this.vao);
    this.vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferData(g.ARRAY_BUFFER, this.buf.byteLength, g.DYNAMIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
    [[0, 2, 0], [1, 2, 8], [2, 4, 16]].forEach(([i, k, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, 32, o); });
    this.avao = g.createVertexArray(); g.bindVertexArray(this.avao);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  }
  program(v, f, attrs) {
    const g = this.g, p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) {
      const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h);
      if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h));
      g.attachShader(p, h);
    }
    attrs.forEach((a, i) => g.bindAttribLocation(p, i, a)); g.linkProgram(p);
    const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); }
    return { p, u };
  }
  texture(src, mip = true) {
    const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
    if (mip) g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    return { t, w: src.width, h: src.height };
  }
  begin(w, h, dpr) {
    const g = this.g, pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
    this.W = w; this.H = h; g.viewport(0, 0, pw, ph); g.clearColor(.004, .03, .1, 1); g.clear(g.COLOR_BUFFER_BIT); this.n = 0; this.tex = null;
  }
  // Štvorec so stredom cx,cy. sx..sh sú pixely textúry. add: 0 = normálne, 1 = svetlo.
  quad(tex, sx, sy, sw, sh, cx, cy, w, h, a = 1, rot = 0, add = 0, r = 1, g = 1, b = 1) {
    if (a <= .003) return;
    if (tex !== this.tex || this.n >= this.max) { this.flush(); this.tex = tex; }
    const u0 = sx / tex.w, v0 = sy / tex.h, u1 = (sx + sw) / tex.w, v1 = (sy + sh) / tex.h, c = Math.cos(rot) / 2, s = Math.sin(rot) / 2;
    const xc = w * c, xs = w * s, yc = h * c, ys = h * s, B = this.buf; let o = this.n++ * 32;
    const al = a * (1 - add); r *= a; g *= a; b *= a;
    const put = (x, y, u, v) => { B[o++] = x; B[o++] = y; B[o++] = u; B[o++] = v; B[o++] = r; B[o++] = g; B[o++] = b; B[o++] = al; };
    put(cx - xc + ys, cy - xs - yc, u0, v0); put(cx + xc + ys, cy + xs - yc, u1, v0);
    put(cx - xc - ys, cy - xs + yc, u0, v1); put(cx + xc - ys, cy + xs + yc, u1, v1);
  }
  flush() {
    if (!this.n || !this.tex) { this.n = 0; return; }
    const g = this.g; g.useProgram(this.prog.p); g.uniform2f(this.prog.u.r, this.W, this.H); g.uniform4f(this.prog.u.w, ...(this.wave || [0, 0, 0, 1]));
    g.bindVertexArray(this.vao); g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferSubData(g.ARRAY_BUFFER, 0, this.buf, 0, this.n * 32);
    g.bindTexture(g.TEXTURE_2D, this.tex.t); g.drawElements(g.TRIANGLES, this.n * 6, g.UNSIGNED_SHORT, 0); this.n = 0;
  }
  anchor(tex, x, y, w, h, a) {
    this.flush(); const g = this.g, u = this.aprog.u; g.useProgram(this.aprog.p);
    g.uniform2f(u.r, this.W, this.H); g.uniform4f(u.b, x, y, w, h); g.uniform3f(u.body, a.breath, a.sway, a.arm); g.uniform4f(u.face, a.head, a.blink, a.mouth, a.light);
    g.bindVertexArray(this.avao); g.bindTexture(g.TEXTURE_2D, tex.t); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); this.tex = null;
  }
}

// Atlas efektov 1024x512, počítaný po pixeloch, aby fungoval všade rovnako.
export const FX = { dot: [0, 0, 256, 256], rays: [256, 0, 256, 256], sweep: [512, 0, 256, 256], ring: [768, 0, 256, 256], flake: [0, 256, 128, 128], drop: [128, 256, 32, 128], line: [176, 256, 8, 64], white: [200, 264, 8, 8], bolt: [256, 256, 256, 256], puff: [512, 256, 256, 256], spark: [768, 256, 256, 256] };
export function fxAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const paint = ([x0, y0, w, h], f) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.max(0, Math.min(1, v)) * 255; } g.putImageData(d, x0, y0); };
  const hy = Math.hypot;
  paint(FX.dot, (x, y) => Math.max(0, 1 - hy(x, y)) ** 2.2);
  paint(FX.rays, (x, y) => { const r = hy(x, y), a = Math.atan2(y, x); return Math.max(0, 1 - r) ** 1.3 * (.25 + .75 * Math.max(0, Math.cos(a * 8) * .6 + Math.cos(a * 13 + 1) * .4)); });
  paint(FX.sweep, (x, y) => { const r = hy(x, y), a = ((Math.atan2(y, x) / Math.PI / 2) + 1) % 1; return r < 1 ? Math.max(0, (a - .74) / .26) ** 2 * Math.min(1, (1 - r) * 40) + (a > .994 || a < .001 ? .5 : 0) * (r < .98) : 0; });
  paint(FX.ring, (x, y) => { const r = hy(x, y); return Math.exp(-(((r - .93) / .012) ** 2)) + .25 * Math.exp(-(((r - .93) / .045) ** 2)); });
  paint(FX.flake, (x, y) => { const r = hy(x, y); let v = 0; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, u = x * Math.cos(a) + y * Math.sin(a), w = Math.abs(-x * Math.sin(a) + y * Math.cos(a)); if (u > 0 && u < .9) v = Math.max(v, 1 - w / .07); for (const q of [.42, .66]) { const t = u - q - w * .8; if (w < .26 && t > -.09 && t < .09) v = Math.max(v, 1 - Math.abs(t) / .09); } } return v * (r < .95); });
  paint(FX.drop, (x, y) => (1 - Math.abs(x)) ** 1.5 * Math.max(0, (y + 1) / 2) ** 1.6 * Math.min(1, (1 - y) * 6));
  paint(FX.line, x => (1 - Math.abs(x)) ** 1.4);
  paint(FX.white, () => 1);
  paint(FX.puff, (x, y) => Math.max(0, 1 - hy(x, y)) ** 1.5 * (.7 + .3 * Math.sin(x * 5 + 2 * Math.sin(y * 4))));
  paint(FX.spark, (x, y) => { const r = hy(x, y); return Math.max(0, 1 - r) * (Math.exp(-Math.abs(x) * 26) + Math.exp(-Math.abs(y) * 26)) * .8 + Math.max(0, 1 - r * 4) ** 2; });
  const B = FX.bolt, m = document.createElement('canvas'); m.width = m.height = 256; const k = m.getContext('2d'); k.strokeStyle = '#fff'; k.lineJoin = 'round';
  const pts = [[150, 0], [128, 40], [146, 66], [112, 108], [134, 132], [98, 178], [116, 200], [84, 256]];
  for (const [w, a] of [[22, .08], [12, .16], [6, .4], [3, 1]]) { k.lineWidth = w; k.globalAlpha = a; k.beginPath(); pts.forEach(p => k.lineTo(...p)); k.moveTo(112, 108); k.lineTo(66, 142); k.lineTo(58, 176); k.moveTo(134, 132); k.lineTo(176, 160); k.lineTo(186, 190); k.stroke(); }
  g.drawImage(m, B[0], B[1]); return c;
}
