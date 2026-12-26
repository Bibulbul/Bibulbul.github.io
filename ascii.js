/*
  ASCII scenes, drawn from scratch: no photo goes in.
  Pass 1 ray-marches a small 3D scene at two samples per character. Pass 2 prints each cell as a character with matching ink.
  room  a mainframe hall at night. Scrolling moves the camera into the terminal's screen.
  road  a city street from a CCTV pole. The boxes are the scene's own vehicles, projected to the page.
  quest the backdrop of the whole page: a night journey through a world built from computers. Scrolling walks the traveller on.
*/
const QUAD = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;

const HEAD = `#version 300 es
precision highp float;
uniform vec2 grid; uniform float aspect, time, zoom, near; uniform vec3 eye, look; uniform vec4 cars[8];
out vec4 color;
const vec3 amber = vec3(1., .66, .24), cool = vec3(.55, .66, .82);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float inside(vec2 p, vec2 b) { return step(abs(p.x), b.x) * step(abs(p.y), b.y); }
vec2 pick(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
vec2 map(vec3 p);
/* a loop the compiler cannot unroll: four copies of map() here would multiply the compile time */
vec3 normal(vec3 p) {
  vec3 n = vec3(0);
  for (int i = min(0, int(time)); i < 4; i++) { vec3 e = vec3((((i + 3) >> 1) & 1), ((i >> 1) & 1), (i & 1)) * 2. - 1.; n += e * map(p + e * .003).x; }
  return normalize(n);
}
vec2 march(vec3 o, vec3 d, int steps, float far) {
  float t = 0.;
  for (int i = 0; i < steps; i++) {
    vec2 h = map(o + d * t);
    if (h.x < .003 * (1. + t * .3)) return vec2(t, h.y);
    t += h.x * .9;
    if (t > far) break;
  }
  return vec2(-1.);
}`;

const TAIL = `
void main() {
  vec2 s = (gl_FragCoord.xy / grid * 2. - 1.) * vec2(aspect, 1.);
  vec3 f = normalize(look - eye), r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
  color = vec4(clamp(render(eye, normalize(f * zoom + r * s.x + u * s.y)), 0., 1.), 1.);
}`;

const ROOM = HEAD + `
/* Two walls of cabinets along the aisle, a row of tape units at the back, a terminal on a desk */
vec2 map(vec3 p) {
  float i = clamp(round(p.x / 1.36), -5., 5.);
  vec2 d = vec2(box(p - vec3(i * 1.36, 1.3, -4.5), vec3(.63, 1.3, .5)), 2.);
  float k = clamp(round((p.z + .2) / 1.2), -3., 3.);
  d = pick(d, vec2(box(vec3(abs(p.x) - 5.2, p.y - 1.45, p.z + .2 - k * 1.2), vec3(.5, 1.45, .55)), 3.));
  if (box(p - vec3(0, 1., .2), vec3(1.6, 1.2, 1.)) > .4) return pick(d, vec2(box(p - vec3(0, 1., .2), vec3(1.6, 1.2, 1.)) + .1, 0.));
  d = pick(d, vec2(box(p - vec3(0, .96, .25), vec3(1.45, .04, .75)), 6.));
  d = pick(d, vec2(box(vec3(abs(p.x) - 1.36, p.y - .46, p.z - .25), vec3(.05, .46, .7)), 6.));
  vec3 q = p - vec3(0, 1.58, -.05);
  float taper = 1. - .32 * smoothstep(.1, -.6, q.z);
  d = pick(d, vec2(box(vec3(q.xy / taper, q.z), vec3(.56, .42, .46)) * .8 - .035, 4.));
  d = pick(d, vec2(box(p - vec3(0, 1.06, -.05), vec3(.4, .06, .36)), 4.));
  vec3 b = p - vec3(0, 1.055, .72); b.y -= b.z * -.16;
  d = pick(d, vec2(box(b, vec3(.58, .045, .19)), 5.));
  vec3 m = p - vec3(1.02, 1.1, .5);
  return pick(d, vec2(max(length(m.xz) - .085, abs(m.y) - .11), 7.));
}
float lamp(vec2 id, float rate) { return step(.45, hash(id + floor(time * rate + hash(id) * 9.) * .37)); }
vec3 cabinet(vec2 p, float id) {
  float type = mod(id * 7. + 3., 3.);
  vec3 c = vec3(.13, .17, .25) * (1. - .6 * step(.57, abs(p.x))) * smoothstep(-.6, 2.4, p.y);
  if (type < 1.5) {
    /* tape unit: two reels behind glass */
    vec2 q = vec2(abs(p.x) - .29, p.y - 2.02);
    float r = length(q), a = atan(q.y, p.x > 0. ? p.x - .29 : p.x + .29) + time * (type < .5 ? 1.6 : -.9);
    c *= 1. - .85 * inside(p - vec2(0, 2.02), vec2(.58, .32));
    c += cool * smoothstep(.275, .26, r) * (step(.215, r) + .22 + .7 * step(.1, r) * step(abs(sin(a * 1.5)), .45) * step(r, .19));
    c += amber * .8 * step(r, .05);
    c += cool * .3 * inside(p - vec2(0, 1.2), vec2(.4, .3)) * step(.6, fract(p.x * 5.));
    c += amber * inside(p - vec2(0, .7), vec2(.4, .035)) * lamp(vec2(floor(p.x * 12.), id), 2.);
  } else {
    /* processor: a wall of indicator lamps */
    vec2 g = p * vec2(11., 9.5), cell = floor(g);
    float dotted = step(length(fract(g) - .5), .34) * inside(p - vec2(0, 1.85), vec2(.5, .55));
    c += mix(cool, amber, step(.6, hash(cell + id))) * dotted * (.16 + .95 * lamp(cell + id * 17., 2.5));
    c += cool * .12 * inside(p - vec2(0, .7), vec2(.46, .42)) * step(.5, fract(p.y * 7.));
  }
  return c;
}
vec3 shade(vec3 p, vec3 n, float mat) {
  /* a warm lamp hangs over the desk, a weak cool light comes from above the camera */
  vec3 toLamp = vec3(0, 4.2, 1.3) - p;
  float spot = max(dot(n, normalize(toLamp)), 0.) * smoothstep(3.3, .6, length(p.xz - vec2(0, .5)));
  float top = .35 + .65 * max(dot(n, normalize(vec3(.3, .8, .6))), 0.);
  vec3 light = vec3(1., .82, .56) * spot * 1.3 + cool * top * .42;
  if (mat < 2.5) return n.z > .5 ? cabinet(vec2(p.x - round(p.x / 1.36) * 1.36, p.y), round(p.x / 1.36)) : cool * .1 * top;
  if (mat < 3.5) {
    if (abs(n.x) < .5) return cool * (n.z > .5 ? .13 : .07) * top;
    float z = p.z + .2, k = round(z / 1.2);
    vec2 q = vec2(z - k * 1.2, p.y), g = q * vec2(8., 7.), cell = floor(g);
    vec3 c = vec3(.1, .13, .19) * smoothstep(-.8, 2.6, p.y) * step(abs(q.x), .5);
    float on = step(.5, hash(vec2(cell.y, k + sign(p.x) * 2.))) * step(abs(q.x), .44) * step(.4, q.y);
    return c + mix(cool, amber, step(.72, hash(cell + k))) * on * step(length(fract(g) - .5), .4) * (.1 + .8 * lamp(cell + k * 13. + sign(p.x) * 5., 2.));
  }
  if (mat < 4.5) {
    vec2 q = p.xy - vec2(0, 1.6);
    if (n.z > .5 && p.z > .3) {
      if (inside(q, vec2(.43, .32)) > .5) {
        /* phosphor: a few lines of text that fade as the camera arrives, so the page can write there */
        vec2 g = (q + vec2(.36, .27)) * vec2(1., 13.);
        float row = floor(g.y), end = .16 + .5 * hash(vec2(row, 3.)), glow = 1. - 1.5 * dot(q, q);
        float line = step(.28, fract(g.y)) * step(0., g.x) * step(g.x, end) * step(0., row) * step(row, 6.) * step(.2, hash(floor(vec2(g.x * 34., row))));
        float cursor = inside(vec2(g.x - end - .03, fract(g.y) - .62), vec2(.014, .4)) * step(row, .5) * step(.0, row) * step(.5, fract(time * .8));
        return amber * (.13 * glow + (line * .8 + cursor) * (1. - near));
      }
      if (inside(q, vec2(.47, .36)) > .5) return vec3(.05);
    }
    return vec3(.8, .74, .62) * light + amber * .05;
  }
  if (mat < 5.5) {
    vec2 g = fract(vec2(p.x * 13., (p.z - .72) * 13.));
    return vec3(.8, .74, .62) * (light + amber * .25) * (inside(p.xz - vec2(0, .72), vec2(.52, .15)) > .5 ? .35 + .75 * step(.22, g.x) * step(.22, g.y) : 1.);
  }
  if (mat < 6.5) return vec3(.42, .3, .2) * light + amber * .3 * smoothstep(1.3, .2, length(p - vec3(0, 1., .9))) * step(.5, n.y);
  return vec3(.9) * light;
}
vec3 render(vec3 o, vec3 d) {
  vec2 h = march(o, d, 80, 24.);
  float ground = d.y < 0. ? -o.y / d.y : 1e4;
  if (h.x > 0. && h.x < ground) { vec3 p = o + d * h.x; return shade(p, normal(p), h.y); }
  if (ground > 24.) return vec3(0);
  vec3 p = o + d * ground;
  vec2 tile = abs(fract(p.xz / 1.2) - .5);
  vec3 c = vec3(.028, .036, .052) * (1. - .8 * step(.475, max(tile.x, tile.y)));
  c += vec3(1., .8, .5) * .16 * smoothstep(3.2, .4, length(p.xz - vec2(0, .8)));
  vec3 n = normalize(vec3((hash(floor(p.xz * 9.)) - .5) * .05, 1., (hash(floor(p.zx * 7.)) - .5) * .05)), r = reflect(d, n);
  h = march(p + n * .02, r, 40, 14.);
  if (h.x > 0.) { vec3 q = p + r * h.x; c += shade(q, normal(q), h.y) * .75 * smoothstep(9., 0., h.x); }
  return c * smoothstep(24., 9., ground);
}` + TAIL;

const ROAD = HEAD + `
/* Four lanes, lit from street lamps, between buildings. cars[i] = x, z, type, direction */
vec2 building(vec3 p) { float k = round((p.z + 3.) / 7.); return vec2(k, 3. + 6. * hash(vec2(k, step(0., p.x)))); }
vec2 map(vec3 p) {
  vec2 b = building(p);
  vec2 d = vec2(box(vec3(abs(p.x) - 14.5, p.y - b.y * .5, p.z + 3. - b.x * 7.), vec3(4., b.y * .5, 3.1)) * .8, 2.);
  float k = round(p.z / 12.);
  vec3 l = vec3(abs(p.x) - 8.4, p.y, p.z - k * 12.);
  d = pick(d, vec2(min(box(l - vec3(0, 2.7, 0), vec3(.07, 2.7, .07)), box(l - vec3(-.8, 5.4, 0), vec3(.85, .05, .07))), 3.));
  d = pick(d, vec2(box(l - vec3(-1.5, 5.3, 0), vec3(.35, .07, .16)), 4.));
  for (int i = 0; i < 8; i++) {
    vec3 q = p - vec3(cars[i].x, 0, cars[i].y); q.z *= cars[i].w;
    float far = box(q - vec3(0, 1.5, 0), vec3(1.2, 1.6, 4.3)), m = 10. + float(i), t = cars[i].z;
    if (far > 1.) { d = pick(d, vec2(far + .2, 0.)); continue; }
    if (t < .5) d = pick(d, vec2(min(box(q - vec3(0, .62, 0), vec3(.86, .3, 2.)) - .05, box(q - vec3(0, 1.15, .25), vec3(.68 - .1 * q.y, .3, 1.05)) - .05), m));
    else if (t < 1.5) d = pick(d, vec2(min(box(q - vec3(0, .55, 0), vec3(.13, .3, .85)), min(box(q - vec3(0, 1.15, .15), vec3(.24, .36, .2)), length(q - vec3(0, 1.72, .05)) - .19)), m));
    else if (t < 2.5) d = pick(d, vec2(box(q - vec3(0, 1.6, 0), vec3(1.12, 1.3, 4.1)) - .05, m));
    else d = pick(d, vec2(min(box(q - vec3(0, 1.75, .8), vec3(1.1, 1.25, 2.1)), box(q - vec3(0, 1.2, -2.1), vec3(1., .85, .75)) - .04), m));
  }
  return d;
}
vec3 render(vec3 o, vec3 d) {
  vec2 h = march(o, d, 90, 80.);
  float ground = d.y < 0. ? -o.y / d.y : 1e4;
  if (h.x > 0. && h.x < ground) {
    vec3 p = o + d * h.x, n = normal(p);
    float fade = smoothstep(85., 25., h.x);
    if (h.y < 2.5) {
      vec2 b = building(p), w = abs(n.x) > .5 ? p.zy : p.xy, g = w * vec2(.95, .8), cell = floor(g), f = abs(fract(g) - .5);
      float on = step(.62, hash(cell + b.x * 3.1 + sign(p.x)));
      vec3 lit = mix(amber, cool, step(.7, hash(cell.yx + b.x))) * (.4 + .5 * hash(cell * 1.7));
      return (n.y > .5 ? vec3(.03) : vec3(.045, .055, .08) + lit * on * step(f.x, .27) * step(f.y, .28)) * fade;
    }
    if (h.y < 3.5) return cool * .22 * fade;
    if (h.y < 4.5) return vec3(1., .85, .6);
    int i = int(h.y - 9.5);
    vec3 q = p - vec3(cars[i].x, 0, cars[i].y); float dir = cars[i].w, t = cars[i].z; q.z *= dir; n.z *= dir;
    vec3 paint = mix(vec3(.62, .68, .78), vec3(.8, .78, .72), hash(vec2(float(i), 2.)));
    vec3 c = paint * (.12 + .5 * max(n.y, 0.) + .22 * abs(n.z) + .1 * abs(n.x));
    float glass = t < .5 ? step(.93, q.y) * step(q.y, 1.36) : t > 1.5 && t < 2.5 ? step(1.7, q.y) * step(q.y, 2.5) * step(.12, abs(fract(q.z * .8) - .5)) : 0.;
    c = mix(c, t > 1.5 ? amber * .55 : vec3(.03, .04, .06), glass * step(n.y, .5));
    float side = t > .5 && t < 1.5 ? step(abs(q.x), .13) : step(.45, abs(q.x));
    if (abs(n.z) > .5) c = mix(c, n.z < 0. ? vec3(1., .95, .8) : vec3(.95, .2, .12), side * step(abs(q.y - .68), .15));
    return c * fade;
  }
  if (ground > 85.) return vec3(0);
  vec3 p = o + d * ground;
  float x = abs(p.x), k = p.z - round(p.z / 12.) * 12.;
  vec3 c = vec3(.035, .04, .055) * (x > 7.4 ? 1.7 : 1.);
  c += vec3(1., .72, .38) * .3 * exp(-(pow(x - 6.6, 2.) + k * k * .55) * .13);
  float mark = step(abs(x - 3.6), .09) * step(fract(p.z / 4.), .5) + step(abs(x - .16), .07) + step(abs(x - 7.2), .08);
  c += vec3(.5) * mark;
  for (int i = 0; i < 8; i++) {
    vec2 q = (p.xz - cars[i].xy) * vec2(1., cars[i].w);
    float len = cars[i].z < .5 ? 2. : cars[i].z < 1.5 ? .9 : cars[i].z < 2.5 ? 4.1 : 2.9, a = -q.y - len;
    c += vec3(1., .9, .68) * .5 * step(0., a) * smoothstep(9., 0., a) * smoothstep(1. + a * .2, .2, abs(q.x));
    c *= 1. - .8 * smoothstep(.5, 0., box(vec3(q.x, 0, q.y), vec3(cars[i].z > .5 && cars[i].z < 1.5 ? .2 : .95, 1., len)));
  }
  return c * smoothstep(85., 20., ground);
}` + TAIL;

const QUEST = HEAD + `
/* A night journey through ruins built from computers. A traveller walks as the page scrolls, towards a tree that carries signals from root to branch.
   One place per stop, 14 units apart, in the order of STOPS in main.js:
   0 gate, 1 stones carved with code, 2 forest of decision trees, 3 aqueduct carrying packets, 4 castle of server racks, 5 treasure,
   6 bones of a beaten monster, 7 stone head in a detection box, 8 swords, 9 camp */
const int kinds[12] = int[12](0, 1, 2, 3, 4, 5, 6, 7, 3, 1, 8, 9);
int stop(float z) { return int(clamp(round(-z / 14.), 0., 11.)); }
float hill(vec2 p) { return (1. - exp(-p.x * p.x * .02)) * (1.3 + .7 * sin(p.x * .5 + p.y * .23) + .6 * sin(p.y * .41 - p.x * .27 + 1.7)) + .07 * sin(p.x * 2.1) * sin(p.y * 1.7); }
float path(float z) { return 2.1 * sin(z * .2244); }
vec2 turn(vec2 p, float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)) * p; }
float rod(vec3 p, vec3 a, vec3 b, float r) { p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)) - r; }
float can(vec3 p, float r, float h) { vec2 q = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(q.x, q.y), 0.) + length(max(q, 0.)); }
/* an opening with a pointed arch: half as wide as w, straight up to h */
float arch(vec2 p, float w, float h) { p.x = abs(p.x); return p.y < h ? p.x - w : length(p - vec2(-w * .6, h)) - w * 1.6; }
vec3 hero() { float z = eye.z - 6.6; return vec3(path(z), hill(vec2(path(z), z)), z); }
vec3 stone(vec3 p) { float c = clamp(round(p.x / 2.1), -3., 3.); p.x -= c * 2.1; p.z += abs(c) * .5; p.xz = turn(p.xz, c * .16); p.xy = turn(p.xy, (hash(vec2(c, 4.)) - .5) * .25); return p; }
/* { 0 1 < / > as 5 by 7 dots, one row per 5 bits, top row first */
const ivec2 glyphs[6] = ivec2[6](ivec2(102536, 4227), ivec2(476789, 26158), ivec2(143492, 4238), ivec2(69904, 8322), ivec2(34884, 8464), ivec2(266305, 2184));
float glyph(vec2 g, int i) {
  ivec2 c = ivec2(floor(g)); if (c.x < 0 || c.x > 4 || c.y < 0 || c.y > 6) return 0.;
  int bits = c.y > 2 ? glyphs[i].x >> ((c.y - 3) * 5) : glyphs[i].y >> (c.y * 5);
  return float((bits >> (4 - c.x)) & 1);
}
vec2 plot(vec3 p) { return clamp(round(p.xz / 2.6), vec2(-4, -2), vec2(4, 1)); }
vec3 trunk(vec3 p, vec2 c) { p.xz -= c * 2.6 + (vec2(hash(c), hash(c + 5.)) - .5) * 1.1; p.x += .15 * sin(p.y * 1.3 + c.y); p.xz = turn(p.xz, (hash(c) - .5) * 1.6); return p; }
vec3 skull(vec3 p) { p -= vec3(-4.3, .95, 2.2); p.xz = turn(p.xz, .45); return p; }
vec2 map(vec3 w) {
  int s = stop(w.z), k = kinds[s];
  vec3 p = w; p.z += float(s) * 14.;
  vec2 d = vec2((w.y - hill(w.xz)) * .7, 1.);
  /* the traveller: a cloak, a helmet, a sword across the back, a lantern on a staff */
  vec3 h = w - hero(); float near_ = length(h - vec3(0, 1., 0)) - 1.5;
  if (near_ > .5) d = pick(d, vec2(near_, 0.));
  else {
    float step_ = sin(eye.z * 2.4) * .28, y = clamp((h.y - .35) / 1.2, 0., 1.);
    h.y -= abs(step_) * .12;
    float cloak = max((length(h.xz * vec2(1., 1.35) + vec2(.05 * sin(h.y * 4. + time * 2.) * (1. - y), 0)) - mix(.46, .17, y)) * .7, max(h.y - 1.55, .35 - h.y));
    d = pick(d, vec2(cloak, 2.));
    d = pick(d, vec2(min(rod(h, vec3(-.13, .5, 0), vec3(-.13, .06, step_), .09), rod(h, vec3(.13, .5, 0), vec3(.13, .06, -step_), .09)), 2.));
    d = pick(d, vec2(min(length(h - vec3(0, 1.72, 0)) - .19, box(h - vec3(0, 1.93, .02), vec3(.02, .1, .17))), 3.));
    d = pick(d, vec2(min(rod(h, vec3(-.42, .62, .36), vec3(.36, 1.75, .27), .035), rod(h, vec3(.08, 1.62, .27), vec3(.34, 1.42, .27), .035)), 3.));
    d = pick(d, vec2(rod(h, vec3(.62, .05, -.1), vec3(.56, 2.1, -.1), .03), 2.));
    d = pick(d, vec2(length(h - vec3(.7, 1.86, -.1)) - .13, 4.));
  }
  vec2 b = vec2(1e3, 0.);
  if (k == 0) {
    float top = 5.1 - .9 * step(1.1, p.x) - .7 * step(2.9, abs(p.x)) + .2 * sin(p.x * 9.);
    b = vec2(max(box(p - vec3(0, 2.6, 0), vec3(3.9, 2.6, .5)), max(p.y - top, -arch(p.xy, 1.75, 2.2))) * .8, 5.);
    b = pick(b, vec2(min(box(vec3(abs(p.x) - 3.1, p.y - 1., p.z - 1.), vec3(.45, 1., .5)), can(p - vec3(-5.4, .4, 1.4), .5, .4)), 5.));
  } else if (k == 1) {
    float c = clamp(round(p.x / 2.1), -3., 3.); vec3 q = stone(p);
    b = c == 0. ? vec2(1.1, 0.) : vec2(box(q - vec3(0, 1.4, 0), vec3(.74, 1.7 + .5 * hash(vec2(c, 1.)), .24)) * .85, 6.);
  } else if (k == 2) {
    vec2 c = plot(p); vec3 q = trunk(p, c);
    if (abs(c.x) < .5) b = vec2(1.2, 0.);
    else {
      vec3 a = vec3(abs(q.x), q.yz); vec2 u = vec2(a.x - 1.15, a.y - 3.7), v = vec2(a.x - .85, a.y - 5.);
      float wood = min(max(length(q.xz) - .2 + q.y * .03, q.y - 5.6), min(rod(a, vec3(0, 2.2, 0), vec3(1.15, 3.7, 0), .08), min(rod(a, vec3(0, 3.6, 0), vec3(.85, 5., 0), .07), min(rod(a, vec3(1.15, 3.7, 0), vec3(1.75, 4.6, 0), .05), rod(a, vec3(1.15, 3.7, 0), vec3(1.2, 4.7, 0), .05)))));
      float fork = min(min(length(q - vec3(0, 2.2, 0)), length(q - vec3(0, 3.6, 0))) - .26, min(length(vec3(u, q.z)), length(vec3(v, q.z))) - .22);
      b = vec2(min(wood, fork) * .7, 14.);
    }
  } else if (k == 3) {
    float x = p.x - round(p.x / 4.2) * 4.2, u = p.x - round(p.x / 2.1) * 2.1;
    b = vec2(max(box(p - vec3(0, 3.1, 0), vec3(14., 3.1 - .5 * step(5.2, p.x), .65)), max(-arch(vec2(x, p.y), 1.6, 1.7), -arch(vec2(u, p.y - 4.4), .65, .5))) * .8, 5.);
    float m = p.x - time * 1.5; b = pick(b, vec2(box(vec3(m - round(m / 3.2) * 3.2, p.y - 6.5 + 1. * step(5.2, p.x), p.z), vec3(.55, .24, .3)) * .8, 4.));
  } else if (k == 4) {
    vec3 q = vec3(abs(p.x), p.y, p.z);
    float wall = max(box(q - vec3(0, 1.7, 0), vec3(6., 1.7 + .3 * step(.5, fract(p.x * .9)), .5)), -arch(p.xy, 1.3, 1.5));
    float a = box(q - vec3(2.5, 2.7, .1), vec3(.85, 2.7, .8)), t = box(q - vec3(6., 2.2, 0), vec3(1., 2.2, .9));
    float r1 = max(max(q.x - 2.5, 2.5 - q.x) * .8 + max(abs(q.z - .1) * .8, 0.) * .6 + (q.y - 7.) * .55, 5.4 - q.y), r2 = max(abs(q.x - 6.) * .8 + abs(q.z) * .48 + (q.y - 6.2) * .55, 4.4 - q.y);
    b = pick(vec2(wall * .8, 5.), pick(vec2(min(a, t), 8.), vec2(min(r1, r2) * .7, 7.)));
  } else if (k == 5) {
    vec3 q = p - vec3(2.7, 0, 1.2); q.xz = turn(q.xz, -.35);
    b = pick(vec2(box(q - vec3(0, .5, 0), vec3(1.1, .5, .7)), 9.), vec2(max(length(vec2(q.y - 1.2, q.z + .55)) - .75, max(abs(q.x) - 1.1, abs(length(vec2(q.y - 1.2, q.z + .55)) - .7) - .07)), 9.));
    b = pick(b, vec2(box(q - vec3(0, 1.02, 0), vec3(.98, .1 + .07 * sin(q.x * 9.) * sin(q.z * 8.), .58)) * .8, 4.));
    float c = clamp(round(p.x / 3.1), -3., 3.); vec3 e = p - vec3(c * 3.1, 0, -1.6);
    if (abs(c) > .5) b = pick(b, vec2(min(can(e - vec3(0, 1.4, 0), .4, 1.2 + 1.5 * hash(vec2(c, 2.))), box(e - vec3(0, .15, 0), vec3(.62, .15, .62))), 5.));
  } else if (k == 6) {
    float c = clamp(round(p.z / 1.15), -4., 3.), r = 2.75 - .035 * (c + .5) * (c + .5) * 2.; vec2 q = p.xy - vec2(0, 1.5);
    float rib = max(length(vec2(length(q * vec2(1., .92)) - r, p.z - c * 1.15 - .12 * abs(q.x))) - .13, (hash(vec2(c, 7.)) > .75 ? .9 : -.6) - q.y + abs(q.x) * .1);
    float spine = length(vec3(q.x, q.y - r - .1, p.z - clamp(round(p.z / .55), -9., 8.) * .55)) - .26;
    vec3 e = skull(p); vec3 g = vec3(abs(e.x), e.yz);
    float sk = min(length(e * vec3(1., 1.1, .85)) - .85, box(e - vec3(0, -.25, .95), vec3(.42 - .1 * e.z, .28, .7)) - .08);
    sk = max(sk, -(length(g - vec3(.42, .18, .72)) - .3));
    b = vec2(min(min(rib, spine) * .75, min(sk * .8, min(rod(g, vec3(.5, .5, -.3), vec3(1.25, 1.2, -.9), .13), rod(g, vec3(1.25, 1.2, -.9), vec3(1.1, 2., -.6), .08)))), 10.);
  } else if (k == 7) {
    vec3 q = p - vec3(3.7, 2., -.8); q.xz = turn(q.xz, -.42); q.xy = turn(q.xy, .14); vec3 g = vec3(abs(q.x), q.yz);
    float f = length(q * vec3(1., .74, .95)) - 1.9;
    f = max(f, -(length((g - vec3(.72, .35, 1.75)) * vec3(.8, 1.3, 1.)) - .5));
    f = min(f, min(box(g - vec3(.55, .98, 1.62), vec3(.62, .13, .25)) - .05, rod(q, vec3(0, .85, 1.75), vec3(0, -.35, 2.05), .2)));
    f = max(f, -box(q - vec3(0, -1.05, 1.75), vec3(.6, .06, .4)));
    b = vec2(max(f, -(p.y + .4)) * .7, 11.);
    vec2 e = abs(p.xy - vec2(3.55, 2.65)) - vec2(2.15, 2.2); float edge = max(e.x, e.y);
    b = pick(b, vec2(max(max(edge, -edge - .15), abs(p.z - 1.6) - .06) * .9, 4.));
  } else if (k == 8) {
    vec2 c = clamp(round(p.xz / 1.9), vec2(-5, -2), vec2(5, 2)); vec3 q = p; q.xz -= c * 1.9 + (vec2(hash(c + 2.), hash(c + 8.)) - .5) * .8;
    if (abs(c.x) < .5) b = vec2(.8, 0.);
    else {
      q.y -= hill(w.xz); q.xz = turn(q.xz, (hash(c) - .5) * 1.4); q.xy = turn(q.xy, (hash(c + 3.) - .5) * .5);
      float l = 1.3 + .6 * hash(c + 1.);
      b = vec2(min(box(q - vec3(0, l * .5, 0), vec3(.1, l * .5, .03)), min(box(q - vec3(0, l, 0), vec3(.38, .05, .06)), min(rod(q, vec3(0, l, 0), vec3(0, l + .42, 0), .045), length(q - vec3(0, l + .48, 0)) - .08))) * .7, 12.);
    }
  } else {
    vec3 q = p - vec3(0, .12, 0); vec3 e = vec3(abs(q.x), q.y, abs(q.z));
    b = vec2(min(rod(q, vec3(-.7, 0, -.3), vec3(.7, .12, .3), .1), min(rod(q, vec3(-.6, .1, .4), vec3(.6, 0, -.4), .1), length(vec2(length(q.xz) - 1.05, q.y)) - .14)), 5.);
    b = pick(b, vec2(rod(q, vec3(-2.6, .15, .6), vec3(-1.5, .2, 1.7), .3), 7.));
  }
  d = pick(d, b);
  return vec2(min(d.x, max(7. - abs(p.z), 0.) + .15), d.y);
}
float bricks(vec2 g) { float row = floor(g.y); vec2 f = abs(fract(vec2(g.x + .5 * mod(row, 2.), g.y)) - .5); return (1. - .75 * step(.43, max(f.x - .02, f.y - .03))) * (.6 + .55 * hash(vec2(floor(g.x + .5 * mod(row, 2.)), row))); }
vec3 shade(vec3 w, vec3 n, float part, float far) {
  int s = stop(w.z);
  vec3 p = w; p.z += float(s) * 14.;
  if (part > 3.5 && part < 4.5) return amber;
  vec3 h = hero() + vec3(.7, 1.86, -.1), to = h - w;
  float moon = max(dot(n, normalize(vec3(-.55, .6, .6))), 0.), lantern = max(dot(n, normalize(to)), 0.) * 1.5 / (1. + dot(to, to) * .3);
  float camp = s == 11 ? 2.2 / (1. + dot(p - vec3(0, .7, 0), p - vec3(0, .7, 0)) * .35) * (.85 + .15 * sin(time * 9.)) : 0.;
  vec3 light = cool * (.1 + .75 * moon) + amber * (lantern + camp * (.4 + .6 * max(dot(n, normalize(vec3(0, .7, 0) - p)), 0.)));
  if (part < 1.5) {
    /* grass in the wind beside a worn road */
    float road = smoothstep(1., .6, abs(w.x - path(w.z)) + .25 * sin(w.z * 3.)), blade = step(.72, hash(floor(vec2(w.x * 5. + .4 * sin(time * 1.2 + w.z), w.z * 3.))));
    vec2 g = vec2(w.x * 1.6, w.z * 1.3);
    return light * mix(.13 + .5 * blade, .5 * bricks(g), road);
  }
  if (part < 2.5) return light * .75 + cool * .08;
  if (part < 3.5) return light * 1.3 + cool * .15;
  if (part < 5.5) return light * bricks((abs(n.x) > .6 ? w.zy : abs(n.y) > .6 ? w.xz : w.xy) * vec2(1.25, 2.1));
  if (part < 6.5) {
    /* one symbol of code per stone, lit from inside */
    vec3 q = stone(p); float c = clamp(round(p.x / 2.1), -3., 3.);
    float dot_ = glyph(vec2(q.x / .19 + 2.5, (q.y - .75) / .27), int(c < 0. ? c + 3. : c + 2.)) * step(.5, n.z);
    return mix(light * .5, amber * (.8 + .2 * sin(time * 1.5 + c)), dot_);
  }
  if (part < 7.5) return light * (.65 + .35 * step(.5, fract(w.y * 2.6 + w.x)));
  if (part < 8.5) {
    /* server units with status lamps */
    vec3 q = vec3(abs(p.x), p.yz); float mid = q.x < 4.2 ? 2.5 : 6., side = (q.x - mid) * sign(p.x), row = floor(p.y / .36), f = fract(p.y / .36);
    if (n.z < .5) return light * (.4 + .6 * step(.2, f));
    float frame = step(mid < 3. ? .74 : .88, abs(side)), led = floor((side - .1) / .17);
    float on = step(.4, hash(vec2(led, row) + floor(time * 2.2 * (.4 + hash(vec2(row, led))) + hash(vec2(led + mid, row)) * 9.) * .37));
    vec3 lamp = mix(amber, cool, step(.75, hash(vec2(led, row + mid)))) * inside(vec2(fract((side - .1) / .17) - .5, f - .6), vec2(.36, .24)) * step(.1, side) * (.15 + .85 * on);
    return max(light * (frame > .5 ? 1. : .2 + .4 * step(.2, f) * step(side, .05)), lamp * (1. - frame));
  }
  if (part < 9.5) return light * .9 + amber * .22 * step(.7, n.y);
  if (part < 10.5) return (light * 1.25 + cool * .1);
  /* the detector scans the head from top to bottom */
  if (part < 11.5) return light * (.75 + .25 * step(.2, fract(w.y * 1.7))) + amber * .8 * step(abs(p.y - 4.6 + 4.4 * fract(time * .22)), .09);
  if (part < 12.5) return light * 1.5 + cool * .1;
  /* decision trees: in every second one the current answer glows from the root to a leaf */
  vec2 c = plot(p); vec3 q = trunk(p, c); float ask = floor(time * .45 + hash(c) * 5.), go = hash(c + ask) > .5 ? 1. : -1.;
  bool low = hash(c + ask + 3.) > .5, on = hash(c + 11.) > .5 && (abs(q.x) < .24 ? abs(q.x) < .08 && q.y < (low ? 2.4 : 3.8) : q.x * go > 0. && (low ? q.y < 2.4 + 1.3 * abs(q.x) : q.y > 2.7 + 1.3 * abs(q.x)));
  float fork = min(min(length(q.xy - vec2(0, 2.2)), length(q.xy - vec2(0, 3.6))), min(length(vec2(abs(q.x) - 1.15, q.y - 3.7)), length(vec2(abs(q.x) - .85, q.y - 5.))));
  return on ? amber * (fork < .3 ? 1. : .75) : light * (fork < .3 ? 1.5 : .8);
}
/* the great tree, seen from the whole journey: forks folded onto themselves, a node of light at each one */
vec3 giant(vec2 p, float px) {
  vec2 q = p; q.x += 1.6 * sin(p.y * .13) + .8 * sin(p.y * .31 + 1.);
  if (q.y < -6.) return vec3(0);
  float len = 24., wide = 3., glow = 0., leaf = 1e3, pulse = 0.;
  if (q.y < 16. && abs(q.x) < 3. + 9. * exp(-max(q.y, 0.) * .22)) return mix(amber * (.38 + .3 * step(.45, fract(q.x * .55 + .3 * sin(q.y * .4)))), vec3(1., .88, .62), step(fract(q.y / 48. - time * .3 + .2 * hash(vec2(floor(q.x * .55), 1.))), .07));
  for (int i = 0; i < 7; i++) {
    float t = clamp(q.y / len, 0., 1.), d = length(q - vec2(0, t * len)) - max(wide * (1. - .3 * t), px * .6);
    if (d < 0.) { glow = max(glow, .62 - .04 * float(i)); if (fract((float(i) + t) * .5 - time * .3) < .13) pulse = 1.; }
    if (i > 0 && i < 5 && length(q) < max(wide * 1.7, px * 1.1)) glow = 1.;
    if (i > 2) leaf = min(leaf, d);
    q.y -= len; q.x = abs(q.x); q = turn(q, .56 - .035 * float(i)); len *= .72; wide *= .6;
  }
  vec2 c = floor(p / max(px * 1.4, .5));
  float spark = step(.45 + leaf * .09, hash(c)) * step(leaf, 5.) * (.35 + .35 * sin(time * 1.6 + hash(c + 2.) * 6.28));
  return pulse > 0. ? vec3(1., .88, .62) : amber * max(glow, spark);
}
vec3 sky(vec3 o, vec3 d) {
  float t = (-184. - o.z) / d.z;
  vec3 c = vec3(0);
  if (t > 0.) {
    vec2 p = (o + d * t).xy; p.x += .5 * (o.z + 144.5) * min(1., aspect * .5);
    c = giant(p, t * .0042);
    if (c.r > 0.) return c;
  }
  vec2 a = vec2(atan(d.x, -d.z), d.y);
  float ridge = .05 + .035 * sin(a.x * 7.) + .025 * sin(a.x * 17. + 2.) + .012 * sin(a.x * 41.);
  if (a.y < ridge) return cool * (.12 + .2 * smoothstep(.02, .0, ridge - a.y));
  vec2 g = floor(a * 70.);
  return cool * .7 * step(.994, hash(g)) * (.6 + .4 * sin(time * 2. + hash(g + 1.) * 6.28));
}
vec3 render(vec3 o, vec3 d) {
  vec2 h = march(o, d, 110, 46.);
  vec3 c = sky(o, d); float at = 1e4;
  if (h.x > 0.) { vec3 p = o + d * h.x; at = h.x; float fog = smoothstep(16., 46., at); c = mix(shade(p, normal(p), h.y, at), cool * .1, fog); }
  /* the fire at the last camp */
  float t = (-154. - o.z) / d.z;
  if (t > 0. && t < at) {
    vec2 q = (o + d * t).xy - vec2(0, .15); float y = q.y / 1.7, wob = .16 * sin(q.y * 5. - time * 8.) * y;
    if (y > 0. && y < 1. && abs(q.x + wob) < .5 * sqrt(1. - y) * (.35 + y * 1.3) * (1. - y * .4)) c = amber * (.6 + .4 * hash(floor(vec2(q.x * 9., q.y * 7. - time * 9.))));
  }
  /* embers from the tree drift past */
  for (float i = 1.; i < 4.; i++) {
    vec2 a = vec2(d.x / -d.z, d.y / -d.z) * (5. + i * 3.) + vec2(sin(time * .4 + i) * .4 + time * .12, time * .3 + i * 7.), g = floor(a);
    if (length(fract(a) - .2 - .6 * vec2(hash(g + i), hash(g + i + 4.))) < .035 + .012 * i && hash(g + i * 3.) > .8 && at > 5.) c = amber * .85;
  }
  float m = max(c.r, max(c.g, c.b));
  c *= 1.3 * smoothstep(.04, .12, m);
  return c / max(1., m * 1.3);
}` + TAIL;

const PRINT = `#version 300 es
precision highp float;
uniform vec2 cell, grid; uniform sampler2D scene, glyphs, ramp, veil;
out vec4 color;
void main() {
  vec2 q = gl_FragCoord.xy / cell, c = floor(q), f = fract(q);
  vec3 v = texture(scene, (c + .5) / grid).rgb;
  float light = max(v.r, max(v.g, v.b));
  float i = floor(texture(ramp, vec2(pow(light, .75), .5)).r * 255. + .5);
  float a = textureLod(glyphs, vec2((i + clamp(f.x, .04, .96)) / 95., 1. - f.y), max(0., log2(28. / cell.x))).r;
  color = vec4(vec3(.039, .043, .047) + v * .1 + v / max(light, .02) * (.3 + .85 * light) * a * step(.012, light) * texture(veil, (c + .5) / grid).r, 1.);
}`;

/* Every printable character in one strip, and a dark-to-light order measured from how much ink each one has */
const CHARS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
let sheet;
function glyphSheet() {
  if (sheet) return sheet;
  const w = 28, h = 46, strip = new OffscreenCanvas(w * 95, h), x = strip.getContext('2d', { willReadFrequently: true });
  x.fillRect(0, 0, w * 95, h);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '700 40px "Martian Mono", monospace';
  CHARS.forEach((ch, i) => x.fillText(ch, (i + .5) * w, h / 2, w));
  const weight = CHARS.map((_, i) => x.getImageData(i * w, 0, w, h).data.reduce((s, v, k) => k % 4 ? s : s + v, 0));
  const max = Math.max(...weight);
  const ramp = Uint8Array.from({ length: 24 }, (_, k) => weight.reduce((best, v, i) => Math.abs(v / max - k / 23) < Math.abs(weight[best] / max - k / 23) ? i : best, 0));
  return sheet = { strip, ramp };
}

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const ease = k => k * k * (3 - 2 * k);

/* Two vehicles per lane, evenly spaced, one speed per lane, so nothing ever collides */
const TYPES = [['car', .95, 1.6, 2.1], ['motorcycle', .35, 1.95, .95], ['bus', 1.2, 3, 4.2], ['truck', 1.15, 3.05, 2.95]];
const LANES = [[-5.4, 1, 6.5, [0, 3]], [-1.9, 1, 9, [1, 0]], [1.9, -1, 9.5, [0, 1]], [5.4, -1, 6, [2, 0]]];
const traffic = t => LANES.flatMap(([x, way, speed, types], lane) => types.map((type, i) => {
  const z = (((way * speed * t + i * 28 + lane * 17) % 56) + 56) % 56 - 46;
  return [x, z, type, -way];
}));

async function asciiScene(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;
  const kind = canvas.dataset.ascii;
  function program(source) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, source]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return { p, u: name => gl.getUniformLocation(p, name) };
  }
  const scene = program({ room: ROOM, road: ROAD, quest: QUEST }[kind]), print = program(PRINT);
  /* the graphics driver compiles in the background; asking for the result early would freeze the page */
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  while (parallel && ![scene, print].every(({ p }) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) await new Promise(done => setTimeout(done, 40));
  if (![scene, print].every(({ p }) => gl.getProgramParameter(p, gl.LINK_STATUS))) return null;

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  function texture(unit, filter, upload) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    upload?.();
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR);
    return t;
  }
  const { strip, ramp } = glyphSheet();
  texture(1, gl.LINEAR_MIPMAP_LINEAR, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strip); gl.generateMipmap(gl.TEXTURE_2D); });
  texture(2, gl.NEAREST, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, ramp.length, 1, 0, gl.RED, gl.UNSIGNED_BYTE, ramp));
  /* how strongly each cell prints; the backdrop turns it down behind the text */
  texture(3, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255])));
  const small = texture(0, gl.LINEAR), buffer = gl.createFramebuffer();
  gl.useProgram(print.p);
  ['scene', 'glyphs', 'ramp', 'veil'].forEach((name, i) => gl.uniform1i(print.u(name), i));

  let w, h, cell, cols, rows;
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = w * dpr; canvas.height = h * dpr;
    const cw = Math.round((canvas.matches('.backdrop') ? Math.min(9, Math.max(5, w / 200)) : Math.min(8, Math.max(3.5, w / 250))) * dpr);
    cell = [cw, Math.round(cw * 1.6)];
    cols = Math.ceil(canvas.width / cell[0]); rows = Math.ceil(canvas.height / cell[1]);
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols * 2, rows * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small, 0);
  }
  resize();

  const tags = kind === 'road' ? TYPES.concat(TYPES).map(() => {
    const t = document.createElement('span');
    t.className = 'box';
    t.setAttribute('aria-hidden', 'true');
    canvas.after(t);
    return t;
  }) : [];

  function camera(p, [mx, my]) {
    const tall = w < h;
    if (kind === 'road') return { eye: [-2.4, 7.4, 13], look: [-.4, tall ? 2.4 : 3.6, -10], zoom: tall ? 1.25 : 1.5, near: 0 };
    if (kind === 'quest') {
      const stop = Math.floor(p), k = ease(p - stop), z = -14 * (stop + k * .6 + (p - stop) * .4), x = (stop % 2 ? 1 : -1) * (1 - 2 * k);
      return { eye: [x * .8 + mx * .3, 2.7 + my * .2, z + 9.5], look: [x * .2, 3.1, z], zoom: tall ? 1.35 : 1.75, near: 0 };
    }
    const k = ease(Math.min(1, p / .72));
    return {
      eye: mix([mx * .5, 1.7 + my * .2, tall ? 7.6 : 5.7], [0, 1.6, .72], k),
      look: mix([0, tall ? 1.9 : 1.95, 0], [0, 1.6, 0], ease(Math.min(1, p / .45))),
      zoom: tall ? 2 : 1.9, near: ease(Math.min(1, Math.max(0, (p - .5) / .2))),
    };
  }

  function veil(cells) {
    gl.activeTexture(gl.TEXTURE3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, cells);
    gl.activeTexture(gl.TEXTURE0);
  }

  function draw(p, time, pointer = [0, 0]) {
    const cam = camera(p, pointer), aspect = cols * cell[0] / (rows * cell[1]);
    gl.useProgram(scene.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, cols * 2, rows * 2);
    gl.uniform2f(scene.u('grid'), cols * 2, rows * 2);
    gl.uniform1f(scene.u('aspect'), aspect);
    gl.uniform1f(scene.u('time'), time);
    gl.uniform1f(scene.u('zoom'), cam.zoom);
    gl.uniform1f(scene.u('near'), cam.near);
    gl.uniform3fv(scene.u('eye'), cam.eye);
    gl.uniform3fv(scene.u('look'), cam.look);
    const cars = traffic(time);
    if (kind === 'road') gl.uniform4fv(scene.u('cars'), cars.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(print.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2fv(print.u('cell'), cell);
    gl.uniform2f(print.u('grid'), cols, rows);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add('on');
    if (tags.length) track(cars, cam, aspect, p);
  }

  /* The same camera as the shader, so each box sits on its vehicle */
  function track(cars, cam, aspect, p) {
    const f = cam.look.map((v, i) => v - cam.eye[i]), len = Math.hypot(...f), F = f.map(v => v / len);
    const flat = Math.hypot(F[0], F[2]), R = [-F[2] / flat, 0, F[0] / flat], U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const high = cols * cell[0] / canvas.width, wide = rows * cell[1] / canvas.height;
    cars.forEach(([x, z, type], i) => {
      const [name, hx, top, hz] = TYPES[type];
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, depth = 1e9;
      for (let c = 0; c < 8; c++) {
        const v = [x + (c & 1 ? hx : -hx) - cam.eye[0], (c & 2 ? top : .2) - cam.eye[1], z + (c & 4 ? hz : -hz) - cam.eye[2]];
        const d = dot(v, F), side = dot(v, R), up = dot(v, U);
        depth = Math.min(depth, d);
        const sx = ((side / d * cam.zoom / aspect) + 1) / 2 * w * high, sy = h - ((up / d * cam.zoom) + 1) / 2 * h * wide;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      const t = tags[i];
      t.hidden = depth < 1 || x1 - x0 < 16 || y0 > h - 10 || x1 < 0 || x0 > w || i >= Math.max(0, p - .12) / .5 * 8;
      if (t.hidden) return;
      t.style.transform = `translate(${x0}px, ${y0}px)`;
      t.style.width = `${x1 - x0}px`; t.style.height = `${y1 - y0}px`;
      t.dataset.label = x1 - x0 > 44 ? name : '';
    });
  }
  return { canvas, draw, resize, veil, size: () => ({ cols, rows, cw: w * cell[0] / canvas.width, ch: h * cell[1] / canvas.height }), still: kind === 'road' ? 1 : 0 };
}
