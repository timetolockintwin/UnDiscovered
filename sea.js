// The water and the animal. Raw WebGL2, no buffers: every vertex is computed from its id and 13 genome numbers.
const KEYS = ["hueA", "hueB", "glow", "bell", "lobes", "ruffle", "arms", "reach", "curl", "spikes", "twist", "pulse", "stretch"];
const ROWS = 100, COLS = 192, SEG = 90, RIBBONS = 72 + 5 + 170; // tentacles (3 per arm), oral arms, spines

const HEAD = `#version 300 es
precision highp float; precision highp int;
// G: the 13 genes, then how shut, how eel-like, how far the arms stream up. W, U: weights and counts of the lobes on show
uniform float G[16]; uniform vec4 W, U;
// Z: of a drawn animal: 24 radii from top to bottom, half its height, and how far it has taken over from the genes
uniform float Z[26];
// V: w h time beat · P: x y scale burst · Q: lagX lagY dive dpr · L: look, crossing · M: 0 skin, 1 ribbons, 2 dust, 3 snow, 4 bubbles
uniform vec4 V, P, Q, E; uniform vec3 L; uniform int M, K;
// K, the opening being played: 0 none, 1 the plunge, 2 the rise. E says where it is; app.js sets it for every frame.
// plunge: seconds in, waterline and horizon as heights on screen, how far the view still has to sink
// rise: speed, drag, depth in sections, how few sparks
#define T V.z
const float TAU = 6.2831853;
float sat(float x) { return clamp(x, 0., 1.); }
vec3 hue(float h) { vec3 c = .5 + .5 * cos(TAU * (h + vec3(0, .67, .33))); return mix(vec3(dot(c, vec3(.3, .5, .2))), c, .88) * .92 + .06; }
float lobe(float u) { return dot(W, cos(U * u)); } // whole waves only, so never a seam: one count sinks as the next one swells
float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float eel() { return G[14]; }
float crest(float x, float sharp) { return pow(.5 + .5 * sin(x), sharp); } // a travelling highlight
float shut() { return G[13]; } // open bell .. closed body
// crown height is dome() * tall(): bell raises it, stretch draws it out
float dome() { return mix(mix(mix(.3, 1.25, G[3]), 1., shut()), Z[24], Z[25]); }
float tall() { return 1. + (1. - Z[25]) * (.22 * smoothstep(.1, .5, G[12]) * (1. - eel()) + .62 * eel()); }
// pixels per body unit: long arms and spines draw the whole animal smaller
float unit() { return P.z * .27 * min(V.y, V.x * .65) / (1. + .35 * G[7] * sat(G[6]) * (1. - eel()) + .2 * G[9])
  / (1. + Z[25] * .55 * max(Z[24] - .55, 0.)); } // a tall drawing too, so its arms stay in view
`;

// For fragments: how deep the water is here. In the rise the sunlit zone has a sharp lower edge, which sweeps down the screen.
const LIGHT = `
float above() { vec2 q = gl_FragCoord.xy / V.xy; return q.y + .012 * sin(q.x * 9. + T * 5.) + .006 * sin(q.x * 23. - T * 4.) + 1. - E.z; }
float deep() { return K == 2 ? mix(max(Q.z, .38), min(Q.z, .04), smoothstep(-.012, .012, above())) : Q.z; }
float day() { return 1. - smoothstep(.06, .4, deep()); }
`;

const VERT = HEAD + `
uniform vec4 A[72]; uniform float D[24]; // tentacles: length, two phases, place on the rim in turns. D: how visible each arm is
out vec4 S; out vec3 N; // S: u v shell alpha
vec3 h3(int i) { uvec3 q = uvec3(i, i * 7 + 1, i * 13 + 5) * uvec3(1597334673u, 3812015801u, 2798796415u);
  q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(q ^ (q >> 15)) / 4294967295.; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
// ABC flow is divergence-free, so iterating it draws dust into filaments instead of clumps
vec3 flow(vec3 p, float m) { for (int i = 0; i < 4; i++) { vec3 q = p * (1.3 + .7 * float(i)) + T * .25;
  p += m * .3 * (sin(q.zxy) + cos(q.yzx)); } return p; }
// the drawn radius at w, a smooth curve through the 24
float drawn(float w) { float x = w * 23., t = fract(x + .5) - .5; int i = int(x + .5);
  return (.5 * (.5 - t) * (.5 - t) * Z[max(i - 1, 0)] + (.75 - t * t) * Z[i] + .5 * (.5 + t) * (.5 + t) * Z[min(i + 1, 23)])
    * smoothstep(0., .02, w) * smoothstep(1., .98, w); }
// u around, v from crown (0) to margin (1) to hem (1.2); shell 0 is the organs, 1 the lining, 2 the skin
vec3 body(float u, float v, float shell) {
  float cl = shut(), e = eel(), b = G[3], w = min(v, 1.), f = max(v - 1., 0.) * 5. * (1. - cl);
  float a = w * mix(1.7, 3.1415, cl), beat = crest(V.w - v * 1.3, 2.);
  float r = pow(sin(a), mix(mix(1.1, .7, b), .6, e)), y = cos(a) * dome(); r = mix(r, drawn(w), Z[25]);
  float star = lobe(u), amp = mix(mix(.42, .07, sqrt(b)), mix(.05, .1, Z[25]), cl);
  r *= 1. + amp * star * w * w + (shell < .5 ? .16 * lobe(u) * w : 0.);
  y -= amp * .5 * star * w * w * w * (1. - cl);
  y *= tall();
  r *= mix(1. - .28 * smoothstep(.15, .5, G[12]) * (1. - Z[25]), .29 * (1.2 - .8 * w) * (1. + .34 * cos(w * TAU * 13.)), e);
  r *= 1. - .2 * beat * w * (1. - .6 * cl); y += .1 * beat * (1. - w) + .06 * beat;
  float fr = G[5] * f, k = sin(u * 13. + sin(u * 4. + T * .7) * 1.4 - T * 1.1);
  r += fr * (.06 + .13 * k * f); y -= f * (.04 + .26 * G[5]) + fr * .07 * cos(u * 17. + T);
  if (shell < .5) { r *= mix(.5, .38, cl); y = mix(y * .5 + .12 * b, y * mix(.6, 1., max(e, Z[25])), cl); }
  else r *= .94 + .03 * shell;
  u += G[10] * w * 1.3;
  vec3 p = vec3(cos(u) * r, y, sin(u) * r);
  p.x += e * .42 * sin(p.y * 1.7 + T * .7); p.z += e * .4 * cos(p.y * 1.6 + T * .5);
  return p;
}
// a point s along ribbon i; w is how far it lags behind the body
vec4 ribbon(int i, float s) {
  vec3 h = h3(i + 11); float e = eel(), fi = float(i);
  if (i > 76) { // spine, golden-angle spread
    float q = (fi - 76.5) / 170., v = mix(.08, 1., mix(q, acos(1. - 2. * q) / 3.1416, shut()));
    vec3 a = body(fi * 2.39996, v, 2.), o = a - body(fi * 2.39996, v, 0.) * .9;
    return vec4(a + normalize(o) * s * G[9] * (.25 + .75 * h.x * h.x) * mix(1., .4, e) * (1. + .12 * sin(V.w - s * 2.)), s * .15);
  }
  bool oral = i > 71; vec4 q = oral ? vec4(1.4 + h.x, h.yz * 6.3, (fi - 72.) / 5.) : A[i];
  float a = TAU * q.w + (oral ? T * .05 : float(i % 3) * .13), len = q.x * G[7] * mix(1., .75, e), f = abs(G[15]) < .001 ? .001 : G[15];
  vec3 base = oral ? vec3(cos(a) * .12, .1 * G[3], sin(a) * .12) : body(a, mix(mix(1., mix(.72, .85, Z[25]), shut()), .06 + .9 * q.w, e), 2.);
  vec3 o = vec3(cos(a), 0, sin(a)), t = vec3(-o.z, 0, o.x);
  float k = s * 6.5 - T * 1.3 + q.y, z = s * sqrt(s) * (4. + 9. * G[8]) + q.z - T * .5, c = G[8] * .14 * s * len;
  vec3 p = base + o * (len * .2 * (1. - exp(-3.5 * s)) + .1 * s * sin(V.w - s * 4.));
  // straight down at rest, an arc that opens upward while sinking
  p += len / f * (o * 2. * pow(sin(f * s * .5), 2.) - vec3(0, sin(f * s), 0));
  p += (t * sin(k) + o * cos(k * .8 + 1.)) * .09 * s * len + t * .03 * s * sin(k * 2.1);
  p += (o * cos(z) + t * sin(z) + vec3(0, .4 * sin(z), 0)) * c - (o * cos(q.z) + t * sin(q.z)) * c * .3;
  return vec4(p, s * s);
}
// how dissolved a part is; the plunge seals the crown first and the arm tips last
float melt(float order) { return K == 1 ? 1. - smoothstep(0., .75, E.x - 1.15 - order * .8) : P.w; }
vec3 view(vec4 p) {
  float cl = shut(), e = eel(), tilt = mix(mix(.85, .3, G[3]), .2, cl) - L.y * .25;
  // speed folds it like an umbrella
  if (K == 2) { p.y -= ((sqrt(dot(p.xz, p.xz) + .1) - .316) * 1.15 - min(p.y, 0.) * .7) * E.y; p.xz *= 1. - .55 * E.y;
    tilt *= 1. - .8 * sat(E.y); }
  p.xz *= rot(T * .1 + G[10]);
  p.yz *= rot(tilt);
  p.xy *= rot(-.2 - .1 * e - L.x * .22 + .05 * sin(T * .4));
  p.y -= length(vec2(dome() * tall() * cos(tilt), sin(tilt) * (1. - .7 * e))) + .15 + .4 * G[9]; // hangs from its highest point
  p.xy += Q.xy * p.w; return p.xyz;
}
vec4 proj(vec3 p) { float k = 5. / max(5. - p.z, .5); return vec4(P.xy + p.xy * 2. * unit() * k / V.xy, 0, k); }
void main() {
  int i = gl_VertexID, j = gl_InstanceID; float m, loose = K == 1 ? .35 : 1.; vec4 c; N = vec3(0, 0, 1);
  if (M == 0) { // skin: one strip per latitude, three shells
    float u = float(i / 2) / ${COLS}. * TAU, v = float(j % ${ROWS} + (i & 1)) / ${ROWS}. * mix(1.2, 1., shut()) + .0015,
      sh = float(j / ${ROWS});
    m = melt(v * .45);
    vec3 p = view(vec4(body(u, v, sh), 0)), pu = view(vec4(body(u + .02, v, sh), 0)), pv = view(vec4(body(u, v + .012, sh), 0));
    N = cross(pu - p, pv - p); N /= max(length(N), 1e-7); S = vec4(u, v, sh, 1. - m); c = proj(flow(p, m * .3 * loose));
  } else if (M == 1) { // tentacles, always facing us
    float s = float(i / 2) / ${SEG}., side = float(i & 1) * 2. - 1.; bool oral = j > 71 && j < 77; m = melt(.35 + .65 * s);
    c = proj(flow(view(ribbon(j, s)), m * .7 * loose)); vec4 d = proj(flow(view(ribbon(j, s + .012)), m * .7 * loose));
    vec2 t = (d.xy - c.xy) * V.xy; t = vec2(-t.y, t.x) / max(length(t), 1e-4);
    float w = j > 76 ? .014 * (1. - s) * smoothstep(-.1, .2, s)
      : oral ? G[5] * .3 * sin(min(s * 7., 1.57)) * (1. - s * .7) * (.62 + .38 * sin(s * 13. - T + float(j) * 2.))
        * (1. + .25 * side * sin(s * 58. + T))
      : (j % 3 == 0 ? .021 : .008) * (1. - .8 * s) * (1. + .5 * G[5]), px = w * unit() * c.w, full = max(px, .8 * Q.w);
    c.xy += t * side * full * 2. / V.xy;
    float on = j > 76 ? smoothstep(0., .15, G[9]) : oral ? smoothstep(.1, .5, G[5]) * (1. - shut()) * sat(G[7] * 4.) : D[j / 3];
    S = vec4(s, side, j > 76 ? 2 : oral ? 1 : 0, on * (1. - m) * min(px / full + .25, 1.)); N.x = float(j);
  } else if (M == 2) { // living dust: pigment at rest, the whole animal while it forms
    vec3 h = h3(i), g = h3(i + 77777); vec4 p; float a = 1.;
    if (h.x < .55) p = vec4(body(g.x * TAU, (1. - shut() * .5 * g.z) * sqrt(g.y) * mix(1.2, 1., shut()), h.x < .1 ? 0. : 2.), 0);
    else if (h.x < .87) { int r = int(g.x * 72.); a = sat(A[r].x); p = ribbon(r, g.y); }
    else if (h.x < .92) { p = ribbon(72 + int(g.x * 5.), g.y); a = G[5] * (1. - shut()); }
    else { p = ribbon(77 + int(g.x * 170.), g.y); a = sat(G[9] * 4.); }
    p.xyz += (h - .5) * .03;
    m = melt(h.x < .55 ? .3 * g.y : .3 + .5 * g.y);
    vec3 o = view(p); float k = K == 1 ? m : 0.; // in the plunge pigment spirals in from a wide cloud
    o.y += 1.1; o.xy *= rot(k * k * (1. + 1.6 * h.z)); o.xz *= rot(k * 2.5); o *= 1. + k * (.1 + .9 * h.y * h.y); o.y -= 1.1;
    c = proj(flow(o, m * (.5 + h.z) * (1. - .75 * k)));
    float tw = crest(T * (.6 + h.y * 2.) + h.z * 60., 6.);
    gl_PointSize = Q.w * c.w * (.9 + 1.5 * h.y * h.y + 1.6 * tw * h.z) * (1. + m * .35) * (1. - .4 * k * h.y);
    if (K == 1) a *= smoothstep(.8, 1.1, E.x - .2 * h.z);
    if (K == 2) { a *= step(E.w - .004, g.z); gl_PointSize *= 1. + 1.6 * E.w * E.w; } // a few bright sparks make the climb
    S = vec4(h.y, g.y, tw, a * mix((.08 + .4 * tw * (.4 + G[2])) * (1. - .75 * eel()), .9, m));
  } else if (M == 4) { // bubbles near the lens, thrown up behind the waterline
    vec3 h = h3(i + 900); float age = E.x - .55 - .6 * h.z, z = .4 + h.y * h.y * 1.6;
    c = vec4(h.x * 2.2 - 1.1 + .03 * sin(age * 9. + h.z * 40.), -1.2 + age * (.7 + .5 * z), 0, 1);
    gl_PointSize = min(V.y * .028 * z * z, 60.) * smoothstep(0., .1, age) + 2.; S = vec4(step(0., age) * smoothstep(2.6, 2.1, E.x));
  } else { // marine snow, parallax by distance: quads, which the speed of the rise draws out into streaks
    vec3 h = h3(j + 5); float z = .25 + h.z * h.z * h.z * 2.6;
    vec2 q = fract(h.xy + vec2(sin(T * .1 + h.z * 40.) * .02, -T * .006 * z + Q.z * 5. * z)) * 2.2 - 1.1;
    N = vec3(i & 1, i >> 1, h.x) * 2. - 1.;
    c = vec4(q - L.xy * .02 * z + N.xy * (Q.w * (1. + 1.68 * z * z) + vec2(0, K == 2 ? E.x * z * .16 * V.y : 0.)) / V.xy, 0, 1);
    S = vec4(h.y, 0, 0, .5 / (1. + z * z * 1.5) * (K == 1 ? smoothstep(1., 1.6, E.x) : 1.));
  }
  gl_Position = vec4(c.xy, 0, 1);
}`;

const FRAG = HEAD + LIGHT + `
in vec4 S; in vec3 N; out vec4 O;
void main() {
  float d = day(), g = .6 + G[2] * .65, a; vec3 A = hue(G[0]), B = hue(G[1]), c;
  if (M == 0) {
    float u = S.x, v = S.y, f = 1. - abs(N.z), rim = pow(f, 2.2), cl = shut(), w = min(v, 1.);
    float grain = noise(vec2(cos(u), sin(u)) * 5. * w + v * 9.), rib = pow(sat(.5 + .5 * lobe(u)), 26.) * smoothstep(.06, .3, v);
    float fine = pow(.5 + .5 * cos(u * 48. + sin(v * 14.) * .4), 5.) * smoothstep(.35, 1., v), wave = crest(v * 7. - T * 1.4, 6.);
    float hem = smoothstep(.93, 1., v) * (1. - cl), edge = smoothstep(1.13, 1.2, v) * (1. - cl);
    if (S.z < .5) { // organs
      if (v > 1.) discard;
      a = (.1 + .42 * rim + .4 * grain * grain) * (.62 + .38 * lobe(u)) * (1. - .45 * G[9]);
      c = mix(mix(B, A, .5 * grain), vec3(1), .3 * rim) * (1.1 + wave * .7);
    } else {
      a = .04 + .55 * rim + .16 * rib + .1 * fine + .1 * hem + .22 * edge + .1 * grain * grain;
      vec2 net = abs(sin(vec2(u * 9. + v * 22., u * 9. - v * 22.))); // glass lattice of the spiny ones
      a += .3 * G[9] * smoothstep(.16, .02, min(net.x, net.y)) * sin(w * 3.14);
      c = mix(A, B, sat(v * v * .6 + rib * .5 - .1 + .25 * grain)); c = mix(c, vec3(1), .3 * rim * rim * (1. - eel()) + .25 * edge);
      c *= 1. + wave * (.5 + rib * 1.5) * G[2];
      // comb rows: beating cilia split light into moving colour
      float comb = cl * (1. - eel()) * (1. - smoothstep(.1, .4, G[9])) * pow(sat(.5 + .5 * lobe(u)), 22.)
        * (.5 + .5 * sin(v * 420.)) * (.55 + .45 * sin(v * 9. - T * 2.)) * smoothstep(.08, .2, v) * smoothstep(1., .85, v);
      c = mix(c, mix(hue(v * 1.5 - T * .3 + u * .16), vec3(1), .3) * 1.6, sat(comb * 1.6)); a += comb * .8;
      if (S.z < 1.5) a *= .3; else a += .5 * pow(sat(dot(N * sign(N.z), normalize(vec3(-.35, .75, .6)))), 40.);
    }
    a *= (1. - .2 * eel()) * smoothstep(-.1, .5, S.w * 1.5 - noise(vec2(u * 7., v * 16.)) * .9 * (1. - S.w)); // dissolves in patches
  } else if (M == 1) {
    float s = S.x, e = 1. - S.y * S.y, wave = crest(s * 9. - T * 2. + N.x, 10.);
    if (S.z > 1.5) { a = e * (.75 - .3 * s); c = mix(A, mix(B, vec3(1), .4), s * s); c *= 1. + 1.4 * smoothstep(.85, 1., s); }
    else if (S.z > .5) { float fold = .5 + .5 * sin(s * 120. + S.y * 3. + sin(s * 31.) * 2.);
      a = (.2 + .4 * fold * S.y * S.y + .4 * smoothstep(.7, 1., abs(S.y)) + .2 * exp(-S.y * S.y * 30.)) * (1. - s * s);
      c = mix(mix(B, A, s * .7 + .3 * fold), vec3(1), .35 * smoothstep(.6, 1., abs(S.y))) * (1.1 + wave * .6); }
    else { float bead = crest(s * 230., 3.); a = e * (.52 + .2 * bead) * (1. - s * s * .85) * smoothstep(0., .06, s);
      c = mix(A, B, sat(s * 1.3)) * (1. + 1.6 * wave * G[2] + bead * .2); }
    a *= S.w;
  } else {
    float r = length(M == 3 ? N.xy : gl_PointCoord * 2. - 1.); a = S.w * smoothstep(1., .1, r);
    if (M == 4) { vec2 b = gl_PointCoord * 2. - 1.;
      a = S.w * smoothstep(1., .9, r) * (.06 + .7 * pow(r, 5.) * (.6 - .4 * b.y) + smoothstep(.3, .1, length(b + vec2(.35, .4))));
      O = vec4(a, a, a, a * .7); return; }
    if (M == 3) { c = mix(vec3(.55, .75, .95), vec3(1), d);
      if (K == 2) c = mix(c, hue(S.x) * 2.5, step(.2, N.z) * E.w * (1. - d)) * (1. + 1.5 * E.w * (1. - d));
      O = vec4(c * a * mix(.5, .8, d), a * .3 * d); return; }
    c = mix(mix(A, B, S.y), vec3(1), .4 * S.z) * 1.1;
  }
  a = sat(a) * (1. - L.z * (M == 0 ? .08 : .42)); // dimmer while it crosses behind the words, the trailing arms most
  if (K == 2) a *= mix(1., d, .85 * sat(E.w * 3.) * smoothstep(.54, .38, gl_FragCoord.y / V.y)); // dimmer behind the pale title
  c = mix(c * g, c * mix(vec3(.62), vec3(1), c), d); // light in the dark, pigment in daylight
  O = vec4(c * a, a * mix(.35, .92, d));
}`;

const WATER = HEAD + LIGHT + `
out vec4 O;
vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, float t) { t *= 4.;
  return mix(mix(mix(mix(a, b, smoothstep(0., 1., t)), c, smoothstep(1., 2., t)), d, smoothstep(2., 3., t)), e, smoothstep(3., 4., t)); }
// The air above, for the plunge. Each wave is a sharpened sine that drags the next, finer one along.
float waves(vec2 x, int n) { float y = 0., w = 1., sum = 0., f = 1., a = .4;
  for (int i = 0; i < n; i++) { vec2 d = vec2(sin(a), cos(a)); float k = dot(d, x) * f + T * (1.2 + .25 * float(i)), v = exp(sin(k) - 1.);
    x -= d * v * cos(k) * w * .38; y += v * w; sum += w; w *= .81; f *= 1.19; a += 2.4; } return y / sum; }
vec3 sky(vec3 r, vec3 s) { float y = max(r.y, 0.), g = max(dot(r, s), 0.);
  vec3 c = mix(vec3(1, .86, .70), vec3(.52, .83, .88), smoothstep(0., .22, y)); c = mix(c, vec3(.10, .50, .72), smoothstep(.1, .75, y));
  return c + (1. - c) * (vec3(1, .70, .36) * .8 * pow(g, 14.) + vec3(0, .2, .4) * pow(g, 90.)); }
vec3 air(vec2 p, float line) {
  float hz = E.z * 2. - 1.; vec3 r = normalize(vec3(p.x, p.y - hz, 1.7)), s = normalize(vec3(-.42 * V.x / V.y, .62, 1.7));
  if (r.y > 0.) {
    vec2 w = r.xz / (r.y + .16) * vec2(1.3, 2.) + vec2(T * .05, 0); float f = 0., f2 = 0., a = .5, g = pow(max(dot(r, s), 0.), 8.);
    for (int i = 0; i < 5; i++) { f += a * noise(w); f2 += a * noise(w + (s.xz - r.xz) * .5 * vec2(1, -1));
      w = mat2(1.7, 1.2, -1.2, 1.7) * w + 3.; a *= .5; }
    vec3 c = mix(sky(r, s),
      mix(vec3(.68, .79, .88), mix(vec3(1, .98, .95), vec3(1, .93, .80), g), sat(.55 + (f - f2) * 3. + g * .4)),
      smoothstep(.44, .72, f) * smoothstep(0., .1, r.y) * .9);
    g = 1. - dot(r, s); return mix(c, vec3(1, .98, .88), sat(2. * exp(-3000. * g) + .6 * exp(-200. * g)));
  }
  r.y = min(r.y, -.001);
  float cam = .55 + .3 * max(hz - line, 0.), a = cam / -r.y, b = (cam + 1.) / -r.y, l = a, h; vec2 x;
  for (int i = 0; i < 20; i++) { l = mix(a, b, float(i) / 20.); x = r.xz * l; h = waves(x, 9) - 1.; if (cam + r.y * l < h) break; }
  float e = .01 + l * .002; h = waves(x, 22);
  vec3 n = normalize(vec3(h - waves(x + vec2(e, 0), 22), e, h - waves(x + vec2(0, e), 22)));
  n = normalize(mix(n, vec3(0, 1, 0), sat(l / 30.) * .85));
  vec3 o = reflect(r, n); o.y = abs(o.y); float F = .04 + .96 * pow(1. - max(dot(n, -r), 0.), 5.);
  vec3 c = mix(vec3(.13, .54, .64) + vec3(.16, .38, .32) * (h + .4), sky(o, s), F * .7)
    + vec3(1, .86, .6) * (1.6 * pow(max(dot(o, s), 0.), 260.) + .2 * pow(max(dot(o, s), 0.), 24.));
  return mix(c * vec3(.94, .9, .88), vec3(1, .88, .74), smoothstep(10., 120., l) * .6);
}
// one sheet of bubbles: xy bends what is behind, z is light
vec3 bubbles(vec2 p, float n, float amount) {
  p *= n; p.x += 9. * hash(vec2(floor(p.y), n)); vec2 i = floor(p), f = fract(p) - .5; float h = hash(i + n), r = .46 * mix(.25, 1., h * h);
  f = (f + (vec2(hash(i + 7.), hash(i + 13.)) - .5) * (1. - 2. * r)) / r; float l = dot(f, f); if (l > 1.) return vec3(0);
  return smoothstep(0., .15, amount - hash(i + 31.)) * vec3(f * l * r / n,
    .06 + .55 * l * l * l * (.6 + .4 * f.y) + smoothstep(.32, .1, length(f - vec2(-.35, .4))));
}
void main() {
  vec2 q = gl_FragCoord.xy / V.xy, p = (q * 2. - 1.) * vec2(V.x / V.y, 1), eye = p;
  float t = deep(), below = 1., rush = 0., amount = 0., foam = 0., shine = 0.; vec3 B = vec3(0);
  if (K == 1) {
    float line = E.y * 2. - 1. - .10 * p.x * V.y / V.x
      + .03 * sin(p.x * 3.1 + E.x * 7.) + .018 * sin(p.x * 7.3 - E.x * 9.) + .02 * noise(vec2(p.x * 9., E.x * 5.));
    below = line - p.y; if (below < -.004) { O = vec4(air(p + vec2(0, .1 * exp(below * 14.)), line), 1); return; }
    // air is dragged down with us, so it rises slower than the water
    q.y += E.w; p.y += E.w * 2.; vec2 w = p - vec2(0, E.w * 1.55 + E.x * .35);
    rush = smoothstep(.95, .2, abs(E.x - 1.05)); // fine detail blurs away while the view falls fastest, which also keeps it from flickering
    amount = smoothstep(.5, 1.05, E.x) * smoothstep(0., .5, 1.35 + .45 * eye.y + .35 - E.x);
    float edge = exp(-below * 9.) * smoothstep(1.5, 1.1, E.x);
    B = bubbles(w, 3., amount * .5) + bubbles(w + vec2(0, -E.x * .2), 7., amount * .5) + bubbles(w, 20., amount * .3 + edge);
    w = w * vec2(1, .45) + .2 * vec2(noise(w * 2.), noise(w * 2. + 7.));
    foam = noise(w * 3.) * .4 + noise(w * 8.) * .28 + noise(w * 19.) * .18 + noise(w * 47.) * .14;
    foam = sat(amount * smoothstep(.4, .78, foam) * .75
      + smoothstep(.95 - .8 * exp(-below * 8.), 1.05, foam + .3) * smoothstep(1.2, .95, E.x));
    shine = exp(-pow((E.x - 1.3) * 3., 2.)); p -= B.xy * 3.; q -= B.xy * 1.5;
  }
  vec3 top = ramp(vec3(.40, .80, .84), vec3(.10, .52, .80), vec3(.09, .13, .46), vec3(.035, .04, .16), vec3(.05, .022, .065), t);
  vec3 low = ramp(vec3(.12, .62, .76), vec3(.02, .24, .58), vec3(.03, .045, .24), vec3(.012, .014, .07), vec3(.018, .008, .026), t);
  float sun = 1. - smoothstep(0., .42, t), y = q.y + .06 * sin(p.x * 1.3 + T * .1);
  vec3 c = mix(low, top, smoothstep(-.1, 1.1, y));
  // shafts fan out from a sun above the frame
  vec2 r = eye - vec2(-.5 + L.x * .05, 2.3); float a = r.x / -r.y;
  float ray = noise(vec2(a * 9. + T * .05, T * .08)) * noise(vec2(a * 23. - T * .07, 4. + T * .1))
    + .35 * noise(vec2(a * 51., T * .2)) * noise(vec2(a * 7., 9.));
  c += vec3(.75, 1, .92) * ray * sun * (.28 + .4 * shine) * smoothstep(-.9, 1.1, p.y);
  float near = smoothstep(.2, .0, t) * smoothstep(.4, 1.05, q.y);
  near *= smoothstep(1.2, 1.04, q.y) * (1. - .9 * rush);
  if (near > 0.) { // the surface from below: a web where two drifting noises agree
    vec2 w = vec2(p.x, 1.6) / (1.32 - q.y) * vec2(1.5, 2.);
    float k = abs(noise(w + T * .22) - noise(w * 1.13 + 9. - T * .19)) + .5 * abs(noise(w * 2.1 - T * .3) - noise(w * 2.3 + T * .26));
    c += near * exp(-k * 9.) * (.55 + .2 * shine);
  }
  if (K == 2) { // light pours in behind the edge, and the water itself blurs with speed
    c += vec3(.32, .45, .4) * E.w * smoothstep(-.012, .012, above()) * exp(-2.2 * max(above(), 0.));
    c += c * E.x * (noise(vec2(p.x * 45., p.y * .7 + E.z * 9.)) - .4) * .5 * (1. - day());
  }
  // the animal lights its water
  vec2 o = (q * 2. - 1. - P.xy) * V.xy / V.y; o.y += unit() * 3. / V.y; float halo = exp(-dot(o, o) * 1.6 / (P.z * P.z + .01));
  c += mix(hue(G[0]), hue(G[1]), .4) * halo * (.05 + .13 * G[2]) * (1. - day()) * (1. + P.w) * (K == 2 ? 1. - .85 * E.w : 1.);
  c *= 1. - smoothstep(.3, 1., t) * .75 * smoothstep(.5, 1.5, length((q - .5) * vec2(2., 1.8)));
  if (K == 1) {
    c *= mix(vec3(1), vec3(.62, .82, .92), amount);
    // pigment steeping in the bubbles
    vec2 o = eye * vec2(1, 1.2) - vec2(P.x, .15); float a = E.x * 2. + 2.5 * length(o); o *= mat2(cos(a), sin(a), -sin(a), cos(a));
    o += .3 * vec2(noise(o * 3.), noise(o * 3. + 9.)) - .15;
    c = mix(c, hue(G[0]), .65 * smoothstep(.2, .8, noise(o * 5. + 4.) * .55 + noise(o * 12.) * .45)
      * exp(-dot(o, o) * 3.) * smoothstep(.85, 1.25, E.x) * smoothstep(1.95, 1.4, E.x));
    // the lens cuts the surface: a lip of bent sky, dark underneath, with broken glints along both edges
    float k = below / (.02 + .11 * noise(vec2(eye.x * 2.5, E.x * 4.))), glint = smoothstep(.3, .75, noise(vec2(eye.x * 5., E.x * 6.)));
    c = mix(c, mix(vec3(.86, .97, .96), vec3(.03, .46, .58), smoothstep(0., .9, k)), (.3 + .4 * glint) * smoothstep(1., .6, k));
    c += (.3 + .7 * glint) * exp(-pow((below - .006) * 170., 2.)) + .35 * (1. - glint) * exp(-pow((k - 1.) * 9., 2.));
    c = mix(c, vec3(.88, .98, .97), foam * (.8 - .25 * rush)) + B.z * (.42 - .16 * rush);
    c = min(c, vec3(1)); if (below < .004) c = mix(air(eye, E.y * 2. - 1.), c, smoothstep(-.004, .004, below));
  }
  O = vec4(c + (hash(gl_FragCoord.xy) - .5) / 160., 1);
}`;

/* A form is an animal and its place as one flat list, so every number travels the same way.
   16 for G · 17 lobe weights, one per count · 24 arms, how visible · 72 tentacles x 4 · 26 for Z · x, y, scale */
const LOBES = 16, ARMS = 33, HAIR = 57, SHAPE = 345, DRAWN = 370, PLACE = 371, SIZE = 374;
const soft = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x) };
const h3 = i => { // the shader's hash
  const x = Math.imul(i, 1597334673) ^ Math.imul(i * 7 + 1, 3812015801) ^ Math.imul(i * 13 + 5, 2798796415);
  return [1597334673, 3812015801, 2798796415].map(m => { const v = Math.imul(x, m) >>> 0; return ((v ^ v >>> 15) >>> 0) / 4294967295 });
};
function form(genome, place) {
  const f = new Float32Array(SIZE), n = genome.arms || 24;
  f.set(KEYS.map(k => genome[k]));
  f.set(place, PLACE);
  f[13] = Math.max(soft(.15, .5, genome.stretch), .85 * soft(.4, .8, genome.spikes));
  f[14] = soft(.5, .95, genome.stretch);
  f[LOBES + genome.lobes] = 1;
  if (genome.shape) {
    f.set(genome.shape, SHAPE);
    f[DRAWN - 1] *= .5 + genome.bell;
    f[DRAWN] = 1;
  }
  // There are always 24 arms. With fewer on show the spare ones lie exactly on a neighbour, so arms part and merge but never jump.
  for (let i = 0; i < 24; i++) {
    const arm = Math.floor(i * n / 24);
    f[ARMS + i] = genome.arms && Math.ceil(arm * 24 / n) === i ? 1 : 0;
    for (let j = 0; j < 3; j++) {
      const h = h3(arm * 3 + j + 11), length = genome.arms ? 2.9 * (1 - .22 * j) * (.7 + .5 * h[0]) : 0;
      f.set([length, h[1] * 6.3, h[2] * 6.3, arm / n], HAIR + (i * 3 + j) * 4);
    }
  }
  return f;
}
// When each number sets off, 0 .. 1 of the way: colour first, then crown, rim and arm tips. SPAN: how long it is under way.
const GENES = [0, 0, 0, .1, 0, .3, 0, .4, .45, .3, .2, 0, .15, .15, .15, 0], SPAN = .55;
const START = Float32Array.from({ length: SIZE }, (_, i) => i < LOBES ? GENES[i] : i < ARMS ? .15 : i < PLACE ? .3 : 0);
function travel(out, a, b, x, up) {
  for (let i = 0; i < SIZE; i++) {
    let d = b[i] - a[i], start = START[i], span = SPAN;
    if (i < 2) d -= Math.round(d); // hue takes the short way round
    if (i >= ARMS && i < HAIR) { start = d > 0 ? 0 : .5; span = .5 } // an arm shows before it parts from its neighbour, and goes after it has merged
    if (i >= PLACE && up) start = 1 - SPAN; // on the way down the place goes first, on the way up last: always between the old words and the new
    if (i >= SHAPE && i < DRAWN && a[DRAWN] * b[DRAWN] === 0) { out[i] = b[DRAWN] ? b[i] : a[i]; continue } // only one is drawn: keep its outline
    out[i] = a[i] + d * soft(start, start + span, x);
  }
}

const REST = { kind: 0, E: [0, 0, 0, 0], burst: 0, size: 1, trail: 0 }; // the scene when no opening is playing

export function mount(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const small = Math.min(innerWidth, innerHeight) < 600, dust = small ? 18000 : 60000, snow = small ? 220 : 480;
  // now: the form as drawn · speed: of each number · goal: where the scroll puts it · lab: the last stop, which changes in its own time
  const [now, speed, goal, lab] = Array.from({ length: 4 }, () => new Float32Array(SIZE));
  const G = now.subarray(0, LOBES), weights = now.subarray(LOBES, ARMS), arms = now.subarray(ARMS, HAIR), hair = now.subarray(HAIR, SHAPE), shape = now.subarray(SHAPE, PLACE), pos = now.subarray(PLACE);
  const ranked = Array.from(weights, (_, count) => count); // lobe counts, the most visible first
  const at = [0, 0], lag = [0, 0], look = [0, 0]; // at: its place plus the lean towards the pointer · lag: trails behind at
  let point = [0, 0], home, stops, from, to, sunk = 0, idle = 0, up = false, away = 0, drag = 1, show, scene = REST;
  let clock = 0, span = 1, depth = 0, deep = 0, time = 20, beat = 1, last = 0, slow = 0, quality = 1, still = false, raf = 0, water, life;

  function program(...src) {
    const p = gl.createProgram();
    src.forEach((s, i) => {
      const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join("\n"));
    return { p, u: Object.fromEntries(["G", "W", "U", "A", "D", "V", "P", "Q", "E", "L", "M", "K", "Z"].map(n => [n, gl.getUniformLocation(p, n)])) };
  }
  function build() {
    water = program("#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1,0,1);}", WATER);
    life = program(VERT, FRAG);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function advance(dt) { // the one clock of whichever opening is on
    show.t = Math.min(show.seconds, show.t + dt * show.rate);
    const over = show.t === show.seconds;
    scene = { ...REST, kind: show.kind, ...show.tick(show.t, over) };
    if (over) { show = null; scene = REST }
  }
  function step(dt) {
    if (show) advance(still ? Infinity : dt); // dt is capped, so a stall while shaders compile skips nothing
    const ease = r => still || !last ? 1 : 1 - Math.exp(-dt * r);
    time += dt;
    clock = still ? Infinity : clock + dt; idle = still ? Infinity : idle + dt; // paused: every change is already over, also once motion plays again
    const was = deep; deep += (depth - deep) * (show ? 1 : ease(5));
    travel(lab, from, to, clock / span);
    // Left between two zones, it settles as the nearer animal.
    const near = Math.round(sunk), d = near + (sunk - near) * (1 - soft(.5, 2, idle)), i = Math.min(Math.floor(d), stops.length - 2);
    travel(goal, stops[i], stops[i + 1], d - i, up);
    goal[15] = dt && Math.max(-.5, 2.1 * Math.tanh((deep - was) / dt * 6)); // water streams past: arms rise on the way down, gather on the way up
    for (let i = 0; i < SIZE; i++) { // critically damped springs: they keep their speed and never overshoot
      if (i < 2) now[i] += Math.round(goal[i] - now[i]);
      const w = (i < PLACE ? 5 - 2.7 * START[i] : 3.25) * (show ? 2 : drag), e = still || !last ? 0 : Math.exp(-w * dt);
      const x = now[i] - goal[i], c = (speed[i] + w * x) * dt;
      now[i] = goal[i] + (x + c) * e; speed[i] = (speed[i] - w * c) * e;
    }
    beat += dt * (.6 + G[11] * 3.2); // integrated, so changing the rate never skips a beat
    for (let i = 0; i < 2; i++) {
      look[i] += (point[i] - look[i]) * ease(1.8);
      at[i] = pos[i] + look[i] * .06;
      lag[i] += (at[i] - lag[i]) * ease(1.6);
    }
    away = soft(.1, .8, Math.abs(lag[0] - at[0]));
  }
  function draw() {
    const dpr = Math.min(devicePixelRatio, small ? 2 : 1.5) * quality;
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    for (const { p, u } of [water, life]) {
      gl.useProgram(p);
      gl.uniform1i(u.K, scene.kind);
      gl.uniform4fv(u.E, scene.E);
      gl.uniform1fv(u.G, G);
      gl.uniform1fv(u.Z, shape);
      gl.uniform4f(u.V, w, h, time, beat);
      gl.uniform4f(u.P, ...at, pos[2] * (1 - .1 * away) * scene.size, scene.burst);
      gl.uniform4f(u.Q, (lag[0] - at[0]) * 1.6, (lag[1] - at[1]) * 1.6 + scene.trail, deep, dpr);
      gl.uniform3f(u.L, ...look, away);
      if (p === water.p) gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    ranked.sort((a, b) => weights[b] - weights[a]); // in passing from one count to another, four at most matter
    const [a, b, c, d] = ranked;
    gl.uniform4f(life.u.U, a, b, c, d);
    gl.uniform4f(life.u.W, weights[a], weights[b], weights[c], weights[d]);
    gl.uniform4fv(life.u.A, hair);
    gl.uniform1fv(life.u.D, arms);
    const mode = m => gl.uniform1i(life.u.M, m);
    mode(3); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, snow * (scene.kind === 2 ? 1 + 2 * scene.E[3] : 1));
    if (scene.empty) return;
    mode(1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * SEG + 2, RIBBONS);
    mode(0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * COLS + 2, ROWS * 3);
    mode(2); gl.drawArrays(gl.POINTS, 0, dust);
    if (scene.kind === 1) { mode(4); gl.drawArrays(gl.POINTS, 0, Math.min(48, 54 * w / h)) } // more of them, or faster, would flicker
  }
  function frame(now) {
    raf = 0;
    const dt = (now - last) / 1000;
    step(still || !last ? 0 : Math.min(dt, show?.rate > 1 ? .2 : .05)); last = now; draw();
    slow = slow * .95 + (dt < .2 ? dt : still ? 0 : .1) * .05; // too slow for a while: render fewer pixels
    if (show) slow = 0; // an opening is not a fair test, and must not lose sharpness half-way
    if (slow > .024 && quality > .5) { quality *= .85; slow = 0; }
    if (!still) wake();
  }
  function wake() { if (!raf && !document.hidden && !gl.isContextLost()) raf = requestAnimationFrame(frame); }

  build(); // the first frame comes with path()
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (show) advance(Infinity) });
  canvas.addEventListener("webglcontextrestored", () => { build(); wake(); });
  document.addEventListener("visibilitychange", wake);
  new ResizeObserver(wake).observe(canvas);

  return {
    // The animals of the dive and where they hang, top to bottom: [genome, x, y, scale]. sink: how far along, 0 at the first, 1 at the second.
    path(list) {
      stops = list.map(([genome, ...place]) => form(genome, home = place));
      from = to = stops.pop();
      lab.set(to);
      stops.push(lab);
      wake();
    },
    sink(d) {
      if (d !== sunk) { idle = 0; drag = 1; up = d < sunk }
      sunk = d;
      wake();
    },
    // The last animal becomes another one in its own time. A slider is followed, not travelled to.
    grow(genome, seconds = 1.8) {
      const follow = seconds < .5;
      to = form(genome, home);
      from = follow ? to : lab.slice();
      drag = follow ? 5.5 : 1;
      span = seconds;
      clock = 0;
      wake();
    },
    // Plays an opening. tick(t, over) runs once a frame and returns what differs from REST; while it plays, it can melt the animal into sparks.
    play(kind, seconds, tick) { show = { kind, seconds, tick, t: 0, rate: 1 }; gl.isContextLost() ? advance(Infinity) : wake() },
    hurry() { if (show) show.rate = Math.max(show.rate, (show.seconds - show.t) / .15) },
    look(x, y) { point = [x, y]; wake(); },
    dive(t) { depth = t; wake(); },
    still(on) { still = on; wake(); },
  };
}
