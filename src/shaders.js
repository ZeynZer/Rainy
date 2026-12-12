// All GLSL sources.

const HEAD = `#version 300 es
precision highp float;
`;

export const GRADE = `
uniform vec3 uGradeMul;
uniform vec3 uGradeAdd;
uniform float uSat;
vec3 grade(vec3 c){
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  return c * uGradeMul + uGradeAdd;
}
`;

// ---------- Fullscreen ----------
export const FULL_VS = HEAD + `
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }
`;

// Sky gradient with a soft sun glow.
export const SKY_FS = HEAD + `
in vec2 vUv; out vec4 o;
uniform vec3 uTop, uBottom, uGlow;
uniform float uGlowStrength;
uniform vec2 uView;
uniform vec2 uSrc;
uniform sampler2D uNoise;
uniform float uTime;
void main(){
  vec2 p = vec2(vUv.x, (1.0-vUv.y)*uView.y/uView.x);
  float t = smoothstep(0.0, 1.0, 1.0 - vUv.y);
  vec3 c = mix(uTop, uBottom, t);
  float d = length(p - uSrc);
  c += uGlow * (exp(-d*2.2)*0.55 + exp(-d*7.0)*0.35) * uGlowStrength;
  float n = texture(uNoise, p*0.35 + vec2(uTime*0.004, 0.0)).g;
  c += (n-0.5)*0.025;
  o = vec4(c, 1.0);
}
`;

// Scrolling parallax layer (tileable vertically).
export const LAYER_FS = HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D uTex;
uniform float uScroll;   // units, already wrapped
uniform float uTileH;    // units
uniform vec2 uView;
uniform float uAlpha;
uniform vec3 uFog;
uniform float uFogAmt;
` + GRADE + `
uniform float uGraded;
void main(){
  float y = (1.0 - vUv.y) * uView.y;
  vec4 t = texture(uTex, vec2(vUv.x, (y + uScroll) / uTileH));
  t.rgb = mix(t.rgb, uFog * t.a, uFogAmt);
  if (uGraded > 0.5) t.rgb = grade(t.rgb);
  o = t * uAlpha;
}
`;

// Drifting mist (premultiplied).
export const MIST_FS = HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D uNoise;
uniform vec3 uColor;
uniform float uDensity;
uniform vec2 uOff1, uOff2;
uniform vec2 uView;
void main(){
  vec2 p = vec2(vUv.x, (1.0-vUv.y)*uView.y/uView.x);
  float n1 = texture(uNoise, p*vec2(0.5,0.32) + uOff1).r;
  float n2 = texture(uNoise, p*vec2(1.1,0.8) + uOff2).g;
  float n = n1*0.7 + n2*0.3;
  float a = smoothstep(0.32, 0.85, n) * uDensity;
  a *= 0.55 + 0.45*(1.0 - vUv.y);
  o = vec4(uColor*a, a);
}
`;

// God rays (additive).
export const RAYS_FS = HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D uNoise;
uniform vec3 uColor;
uniform float uStrength;
uniform float uTime;
uniform vec2 uView;
uniform vec2 uSrc;
void main(){
  vec2 p = vec2(vUv.x, (1.0-vUv.y)*uView.y/uView.x);
  vec2 d = p - uSrc;
  float ang = atan(d.y, d.x);
  float dist = length(d);
  float n  = texture(uNoise, vec2(ang*0.9 + uTime*0.003, 0.37)).r;
  float n2 = texture(uNoise, vec2(ang*2.3 - uTime*0.005, 0.71)).g;
  float rays = smoothstep(0.40, 0.78, n*0.65 + n2*0.35);
  float cone = smoothstep(0.05, 0.4, ang) * smoothstep(1.55, 0.95, ang);
  float fall = exp(-dist*1.25) * smoothstep(0.0, 0.25, dist);
  float a = rays * cone * fall * uStrength;
  o = vec4(uColor * a, 0.0);
}
`;

// ---------- Instanced sprites ----------
export const SPRITE_VS = HEAD + `
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aPosSize;
layout(location=2) in vec4 aUV;
layout(location=3) in vec4 aParams;   // rot, alpha, fog, flash
layout(location=4) in vec4 aTint;     // rgb mul, outline (0..1)
uniform vec2 uView;
out vec2 vUv;
out vec4 vParams;
out vec4 vTint;
flat out vec4 vRect;
out vec2 vDuv;
const float E = 2.6; // outline width, world units
void main(){
  vec2 sz = aPosSize.zw;
  vec2 ex = aTint.a > 0.0 ? sign(sz) * 2.0 * (E + 1.0) : vec2(0.0);
  vec2 c = aCorner * (sz + ex);
  float s = sin(aParams.x), co = cos(aParams.x);
  vec2 r = vec2(c.x*co - c.y*s, c.x*s + c.y*co);
  vec2 p = aPosSize.xy + r;
  gl_Position = vec4(p.x/uView.x*2.0-1.0, 1.0 - p.y/uView.y*2.0, 0.0, 1.0);
  vec2 k = aCorner * (1.0 + ex / sz) + 0.5;
  vUv = mix(aUV.xy, aUV.zw, k);
  vRect = vec4(min(aUV.xy, aUV.zw), max(aUV.xy, aUV.zw));
  vDuv = abs((aUV.zw - aUV.xy) / sz) * E;
  vParams = aParams;
  vTint = aTint;
}
`;

export const SPRITE_FS = HEAD + `
in vec2 vUv; in vec4 vParams; in vec4 vTint;
flat in vec4 vRect;
in vec2 vDuv;
out vec4 o;
uniform sampler2D uTex;
uniform vec3 uFog;
uniform vec4 uOutline;
float aAt(vec2 uv){
  vec2 q = step(vRect.xy, uv) * step(uv, vRect.zw);
  return texture(uTex, clamp(uv, vRect.xy, vRect.zw)).a * q.x * q.y;
}
void main(){
  vec2 q = step(vRect.xy, vUv) * step(vUv, vRect.zw);
  vec4 t = texture(uTex, clamp(vUv, vRect.xy, vRect.zw)) * (q.x * q.y);
  t.rgb *= vTint.rgb;
  t.rgb = mix(t.rgb, uFog * t.a, vParams.z);
  t.rgb += vec3(1.0) * t.a * vParams.w;
  if (vTint.a > 0.0) {
    float m = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      m = max(m, aAt(vUv + vec2(cos(a), sin(a)) * vDuv));
    }
    float ol = clamp(m - t.a, 0.0, 1.0) * uOutline.a * vTint.a;
    t.rgb = t.rgb + uOutline.rgb * ol;
    t.a = t.a + ol;
  }
  o = t * vParams.y;
}
`;

// ---------- Refractive water drops ----------
export const DROP_VS = HEAD + `
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aA;  // x, y, r, shape
layout(location=2) in vec4 aB;  // rot, sx, sy, alpha
layout(location=3) in vec4 aC;  // tint rgb, iridescence
layout(location=4) in vec4 aD;  // glow, wobble, seed, _
uniform vec2 uView;
out vec2 vLocal;
out vec4 vA; out vec4 vB; out vec4 vC; out vec4 vD;
out vec2 vCenterUV;
void main(){
  float r = aA.z;
  // quad in local space (y up): x [-1.4r,1.4r], y [-1.5r, 2.9r]
  vec2 lo = vec2(-2.0*r, -2.0*r), hi = vec2(2.0*r, 3.3*r);
  vec2 local = mix(lo, hi, aCorner + 0.5);
  vec2 st = local * aB.yz;
  float s = sin(aB.x), c = cos(aB.x);
  vec2 rot = vec2(st.x*c - st.y*s, st.x*s + st.y*c);
  vec2 p = aA.xy + vec2(rot.x, -rot.y);
  gl_Position = vec4(p.x/uView.x*2.0-1.0, 1.0 - p.y/uView.y*2.0, 0.0, 1.0);
  vLocal = local;
  vA = aA; vB = aB; vC = aC; vD = aD;
  vCenterUV = vec2(aA.x/uView.x, 1.0 - aA.y/uView.y);
}
`;

export const DROP_FS = HEAD + `
in vec2 vLocal; in vec4 vA; in vec4 vB; in vec4 vC; in vec4 vD; in vec2 vCenterUV;
out vec4 o;
uniform sampler2D uScene;
uniform vec2 uRes;
uniform vec2 uView;
uniform float uPx;
uniform vec3 uSkyRef;
uniform vec3 uRim;
uniform float uTime;
` + GRADE + `
float sdUC(vec2 p, float r1, float r2, float h){
  p.x = abs(p.x);
  float b = (r1-r2)/h;
  float a = sqrt(max(1.0-b*b, 0.0));
  float k = dot(p, vec2(-b,a));
  if (k < 0.0) return length(p) - r1;
  if (k > a*h) return length(p - vec2(0.0,h)) - r2;
  return dot(p, vec2(a,b)) - r1;
}
float sdDrop(vec2 p, float r, float s){
  float r2 = r * mix(0.98, 0.07, s);
  float h  = r * mix(0.02, 1.5, s);
  return sdUC(p, r, r2, h);
}
vec3 hue(float h){ return clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); }
void main(){
  float r = vA.z, s = vA.w;
  vec2 p = vLocal;
  // gentle wobble of the surface
  float wob = vD.y;
  p.x *= 1.0 + wob*0.06*sin(uTime*9.0 + vD.z*6.0);
  p.y *= 1.0 - wob*0.05*sin(uTime*9.0 + vD.z*6.0);
  float d = sdDrop(p, r, s);
  float aa = uPx * 1.3;
  float mask = 1.0 - smoothstep(-aa, aa*0.6, d);
  float glow = vD.x;
  float outerGlow = glow * exp(-max(d,0.0)/(r*0.35)) * smoothstep(r*0.95, 0.0, d) * step(0.0, d) * 0.5;
  if (mask <= 0.0 && outerGlow <= 0.002) discard;

  vec2 e = vec2(max(uPx, r*0.02), 0.0);
  vec2 g = vec2(sdDrop(p+e.xy, r, s) - sdDrop(p-e.xy, r, s),
                sdDrop(p+e.yx, r, s) - sdDrop(p-e.yx, r, s));
  g = normalize(g + 1e-6);
  float depth = clamp(-d / r, 0.0, 1.0);
  float hgt = sqrt(1.0 - (1.0-depth)*(1.0-depth));

  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 toC = uv - vCenterUV;
  vec2 lensUV = vCenterUV - toC * 1.35;               // inverted ball-lens image
  vec2 edgeUV = uv + g * (1.0-hgt) * r * 1.1 / uView;  // strong bending near the rim
  vec2 suv = mix(edgeUV, lensUV, smoothstep(0.05, 0.95, hgt));
  vec2 ca = g * (1.0-hgt) * 0.0035;
  vec3 bg;
  bg.r = texture(uScene, suv + ca).r;
  bg.g = texture(uScene, suv).g;
  bg.b = texture(uScene, suv - ca).b;

  vec3 tint = vC.rgb;
  vec3 col = bg * mix(vec3(1.0), tint, 0.55) * 1.06 + tint*0.04;
  // iridescence (aurora skin)
  float ir = vC.a;
  if (ir > 0.0) {
    float hh = atan(p.y, p.x)*0.159 + depth*0.6 + uTime*0.05;
    col = mix(col, col*0.6 + hue(hh)*0.55, ir*(0.35 + 0.4*(1.0-hgt)));
  }
  // volume: slightly deeper colour towards the bottom, brighter at the top
  col = mix(col, uRim, (0.08 + 0.2 * smoothstep(0.3, -1.0, p.y / r)) * hgt);
  float fres = pow(1.0 - hgt, 2.2);
  col = mix(col, uSkyRef, fres * 0.6);
  // crisp dark rim
  float rimW = max(aa * 2.6, r * 0.085);
  float rim = smoothstep(rimW, 0.0, abs(d + rimW * 0.55));
  col = mix(col, uRim, rim * 0.62 * smoothstep(2.5, 9.0, r));
  // specular highlights
  vec2 hp = (p - vec2(-0.36*r, 0.36*r)) / r;
  hp = mat2(0.8, -0.6, 0.6, 0.8) * hp;
  float spec = smoothstep(0.30, 0.12, length(hp * vec2(1.0, 0.55)));
  col = mix(col, vec3(1.0), spec * 0.92);
  float spec2 = smoothstep(0.17, 0.05, length((p - vec2(0.36*r, -0.5*r)) / r));
  col = mix(col, vec3(1.0), spec2 * 0.4);
  // soft caustic glow inside the lower rim
  float caus = smoothstep(r*0.32, 0.0, -d) * smoothstep(0.0, -0.8, p.y/r);
  col += caus * 0.14 * vec3(0.9, 1.0, 0.95);
  col = grade(col);
  float a = mask * vB.w;
  vec3 gc = grade(tint*0.6 + vec3(0.4));
  vec3 outc = col * a + gc * outerGlow * vB.w * (1.0 - a);
  float outa = a + outerGlow * vB.w * 0.0;
  o = vec4(outc, outa);
}
`;

// ---------- Composite ----------
export const SCREEN_FS = HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D uScene;
uniform vec2 uTexel;
uniform float uBlur;
uniform float uGrain;
uniform float uTime;
` + GRADE + `
void main(){
  vec3 c = texture(uScene, vUv).rgb;
  if (uBlur > 0.001) {
    vec3 acc = c;
    float tot = 1.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785398;
      vec2 off = vec2(cos(a), sin(a)) * uTexel * uBlur;
      acc += texture(uScene, vUv + off).rgb;
      acc += texture(uScene, vUv + off*0.5).rgb;
      tot += 2.0;
    }
    c = acc / tot;
  }
  c = grade(c);
  float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime)*91.7, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * uGrain;
  o = vec4(c, 1.0);
}
`;

export const OVERLAY_FS = HEAD + `
in vec2 vUv; out vec4 o;
uniform vec4 uVig;    // rgb, strength
uniform vec4 uDim;    // rgb, amount
uniform vec4 uFlash;  // rgb, amount
uniform float uAspect;
void main(){
  vec2 q = vUv - 0.5; q.x *= uAspect;
  float v = smoothstep(0.30, 0.95, length(q) * 1.2) * uVig.a;
  vec3 c = uVig.rgb * v; float a = v;
  c = c * (1.0 - uDim.a) + uDim.rgb * uDim.a; a = a * (1.0 - uDim.a) + uDim.a;
  c = c * (1.0 - uFlash.a) + uFlash.rgb * uFlash.a; a = a * (1.0 - uFlash.a) + uFlash.a;
  o = vec4(c, a);
}
`;

// ---------- Waterfall ----------
export const FALL_VS = HEAD + `
layout(location=0) in vec2 aCorner;
uniform vec4 uRect;   // x0, y0, x1, y1 (view units, y down)
uniform vec2 uView;
out vec2 vK;
void main(){
  vec2 k = aCorner * 0.5 + 0.5;
  vec2 p = mix(uRect.xy, uRect.zw, vec2(k.x, 1.0 - k.y));
  gl_Position = vec4(p.x/uView.x*2.0-1.0, 1.0 - p.y/uView.y*2.0, 0.0, 1.0);
  vK = vec2(k.x, 1.0 - k.y);
}
`;

export const FALL_FS = HEAD + `
in vec2 vK; out vec4 o;
uniform sampler2D uNoise;
uniform float uTime;
uniform float uTopOff;  // units from the fall's top to the quad's top
uniform float uH;       // quad height (units)
uniform float uLen;     // fall length (units)
uniform vec3 uTint;
uniform float uAlpha;
void main(){
  float x = vK.x;
  float wy = uTopOff + vK.y * uH;               // units from top of the fall
  float body = smoothstep(0.08, 0.26, x) * smoothstep(0.92, 0.74, x);
  float v = (wy - uTime * 820.0) / 520.0;
  float n1 = texture(uNoise, vec2(x * 0.55 + 0.13, v)).r;
  float n2 = texture(uNoise, vec2(x * 1.4 + 0.5, v * 1.9 + 0.3)).g;
  float streak = smoothstep(0.42, 0.82, n1 * 0.6 + n2 * 0.4);
  float sheen = 0.5 + 0.5 * sin(x * 22.0 + n2 * 4.0);
  vec3 deep = uTint;
  float core = smoothstep(0.5, 0.15, abs(x - 0.5));
  vec3 col = mix(deep, vec3(1.0), 0.18 + streak * 0.75);
  col = mix(col, deep * 0.8, (1.0 - streak) * core * 0.25);
  float a = body * (0.72 + 0.28 * streak) + body * sheen * 0.05;
  // foamy, ragged edges
  float en = texture(uNoise, vec2(x * 3.0, (wy - uTime * 650.0) / 160.0)).r;
  float edge = (smoothstep(0.02, 0.16, x) * smoothstep(0.32, 0.18, x) + smoothstep(0.98, 0.84, x) * smoothstep(0.68, 0.82, x));
  float foam = edge * smoothstep(0.35, 0.7, en);
  col = mix(col, vec3(1.0), clamp(foam * 1.4, 0.0, 1.0));
  a = max(a, foam * 0.9);
  // lip at the top, mist at the bottom
  float top = smoothstep(0.0, 36.0, wy);
  float bot = smoothstep(uLen, uLen - 220.0, wy);
  float lip = exp(-wy / 30.0) * body;
  col = mix(col, vec3(1.0), lip * 0.6);
  a *= top * bot;
  a = clamp(a * uAlpha, 0.0, 1.0);
  o = vec4(col * a, a);
}
`;
