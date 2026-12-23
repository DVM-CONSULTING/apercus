const LARG = 33, LONG = 44, ALT = 3;
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => a + (b - a) * k;
const VS_SOL = `#version 300 es
precision highp float;precision highp sampler2D;
layout(location=0) in vec2 aG;uniform sampler2D uRelief;uniform mat4 uVP;out vec3 vP;
void main(){vP=vec3((aG.x-.5)*${LARG}.,textureLod(uRelief,aG,0.).r*${ALT}.,(aG.y-.5)*${LONG}.);gl_Position=uVP*vec4(vP,1.);}`;
const FS_PROF = `#version 300 es
precision mediump float;in vec3 vP;void main(){}`;
const VS_FOND = `#version 300 es
layout(location=0) in vec2 aP;out vec2 vN;void main(){vN=aP;gl_Position=vec4(aP,.99999,1.);}`;
const VS_VOL = `#version 300 es
precision highp float;precision highp sampler2D;
layout(location=0) in vec2 aG;
uniform sampler2D uProf;
uniform mat4 uInv,uMa,uMb;
uniform vec3 uCam;
uniform vec4 uCa,uCb;
uniform float uSeuil,uPlume,uK;
out vec2 vA,vB;
out float vPoids;
float distanceSol(){
vec2 pas=2./vec2(textureSize(uProf,0));
float somme=0.;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
vec2 xy=aG+vec2(float(i),float(j))*pas;
float z=textureLod(uProf,xy,0.).r;
somme+=(i==0?2.:1.)*(j==0?2.:1.)*(110.05-(2.*z-1.)*109.95);
}
float d=176./max(.1,somme);
d=mix(min(d,14.),14.,smoothstep(.59,.82,aG.y));
float a=d*d,b=uSeuil*uSeuil;
return sqrt(sqrt(a*a+b*b));
}
vec2 coord(mat4 m,vec3 p){
vec4 q=m*vec4(p,1.);
return .5+.5*q.xy/max(.01,q.w);
}
vec2 dansCadre(vec2 uv,vec4 cadre,float bord){
vec2 ref=.5+.5*(cadre.xy+(aG*2.-1.)*cadre.zw);
vec2 e=uv-ref;
e.y*=1.-smoothstep(.22,.49,abs(ref.y-.5))*smoothstep(0.,.08,sign(ref.y-.5)*e.y);
vec2 L=max(vec2(.001),.5+sign(e)*(.5-ref));
vec2 r=e/L,s=r*r;
vec2 protege=ref+e/sqrt(sqrt(1.+s*s));
vec2 t=vec2(mix(uv.x,protege.x,bord),protege.y);
return clamp(vec2(t.x,1.-t.y),.001,.999);
}
void main(){
vec2 ndc=aG*2.-1.;
vec4 origine=uInv*vec4(ndc,-1.,1.);
vec3 rayon=origine.xyz-uCam*origine.w;
vec3 p=uCam+rayon*distanceSol();
vec2 a=coord(uMa,p),b=coord(uMb,p);
float ma=.5-abs(a.x-.5),mb=.5-abs(b.x-.5);
float bord=1.-smoothstep(.10,.20,max(ma,mb));
float marge=max(0.,.10-max(ma,mb));
float x=(1.-uK)*smoothstep(.012,uPlume,ma+marge);
float y=uK*smoothstep(.012,uPlume,mb+marge);
vPoids=y/max(1.e-7,x+y);
vA=dansCadre(a,uCa,bord);vB=dansCadre(b,uCb,bord);
gl_Position=vec4(ndc,0.,1.);
}`;
const FS_VOL = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uA,uB;
uniform vec2 uNet;
in vec2 vA,vB;in float vPoids;
out vec4 o;
void main(){
vec3 a=texture(uA,vA,2.*(1.-uNet.x)).rgb;
vec3 b=texture(uB,vB,2.*(1.-uNet.y)).rgb;
o=vec4(mix(a,b,vPoids),1.);
}`;
const FS_FONDU = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 vN;out vec4 o;uniform sampler2D uA,uB;uniform vec4 uCa,uCb;uniform vec2 uNet;uniform float uK;
vec3 l(sampler2D i,vec4 c,float net){vec2 u=(c.xy+vN*c.zw)*.5+.5;u.y=1.-u.y;return net<1.?textureLod(i,u,(1.-net)*5.).rgb:texture(i,u).rgb;}
void main(){vec3 a=l(uA,uCa,uNet.x);o=vec4(uK>0.?mix(a,l(uB,uCb,uNet.y),uK):a,1.);}`;
const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norme = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function objectif({ tx, ty, cx = 0, cy = 0 }) { const n = 0.05, f = 110; return [1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, cx / tx, cy / ty, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; }
function vue(o, d) {
const z = d.map((v) => -v), x = norme(croix([0, 1, 0], z)), y = croix(z, x);
return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -pt(x, o), -pt(y, o), -pt(z, o), 1];
}
function mul(a, b) {
const r = new Array(16);
for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
return r;
}
function inverse(m) {
const [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m;
const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g;
const G = i * o - j * n, H = i * p - k * n, I = i * q - l * n, J = j * p - k * o, K = j * q - l * o, L = k * q - l * p;
const t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
return [(f * L - g * K + h * J) * t, (c * K - b * L - d * J) * t, (o * F - p * E + q * D) * t, (k * E - j * F - l * D) * t,
(g * I - e * L - h * H) * t, (a * L - c * I + d * H) * t, (p * C - n * F - q * B) * t, (i * F - k * C + l * B) * t,
(e * K - f * I + h * G) * t, (b * I - a * K - d * G) * t, (n * E - o * C + q * A) * t, (j * C - i * E - l * A) * t,
(f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (o * B - n * D - p * A) * t, (i * D - j * B + k * A) * t];
}
const courbe = (p, q, r, s, k) => q.map((v, i) => 0.5 * (2 * v + (r[i] - p[i]) * k + (2 * p[i] - 5 * v + 4 * r[i] - s[i]) * k * k + (3 * v - p[i] - 3 * r[i] + s[i]) * k ** 3));
async function preparerVol(toile, { vues, ratio, place, dossier, forme, petit, relief }) {
const gl = toile.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) throw new Error('webgl2');
const image = async (u, q) => {
let fichier = q?.fichier;
if (!fichier) {
const r = await fetch(u); if (!r.ok) throw new Error(u);
fichier = await r.blob();
}
const bitmap = await createImageBitmap(fichier, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
if (q) q.fichier = fichier;
return bitmap;
};
const [imRelief, planche] = await Promise.all([image(relief), image(`${dossier}apercus-${forme}.avif`)]);
function programme(vs, fs) {
const p = gl.createProgram();
for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o);
if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
gl.deleteShader(o);
}
gl.linkProgram(p);
if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
const u = {};
for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
return { p, u };
}
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
const regler = (min, mag, rep) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); };
function photo(img) {
const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img); img.close?.();
gl.generateMipmap(gl.TEXTURE_2D); regler(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, petit ? 2 : 4);
return t;
}
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
const tRelief = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tRelief); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, imRelief); imRelief.close?.(); regler(gl.LINEAR, gl.LINEAR);
const pVol = programme(VS_VOL, FS_VOL), pProf = programme(VS_SOL, FS_PROF), pFondu = programme(VS_FOND, FS_FONDU);
const nx = petit ? 330 : 520, ny = petit ? 440 : 700, g = new Float32Array((nx + 1) * (ny + 1) * 2);
const lots = 10, dx = nx / lots, dy = ny / lots, longueur = (2 * (dx + 1) + 1) * dy;
const idx = new Uint32Array(longueur * lots * lots);
let k = 0;
for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { g[k++] = x / nx; g[k++] = y / ny; }
k = 0;
for (let j = 0; j < ny; j += dy) for (let i = 0; i < nx; i += dx) {
for (let y = j; y < j + dy; y++) {
for (let x = i; x <= i + dx; x++) {
const a = y * (nx + 1) + x;
idx[k++] = a; idx[k++] = a + nx + 1;
}
idx[k++] = 0xffffffff;
}
}
function reliefVisible(m) {
const dehors = (x, z, signe) => {
const a = m[3] + signe * m[0], b = m[7] + signe * m[4], c = m[11] + signe * m[8];
const xmax = x + (a > 0 ? LARG / lots : 0), zmax = z + (c > 0 ? LONG / lots : 0);
return a * xmax + Math.max(0, b * ALT) + c * zmax + m[15] + signe * m[12] < -0.001;
};
let debut = -1;
for (let i = 0; i <= lots * lots; i++) {
const x = ((i % lots) / lots - 0.5) * LARG, z = (Math.floor(i / lots) / lots - 0.5) * LONG;
if (i < lots * lots && !dehors(x, z, 1) && !dehors(x, z, -1)) {
if (debut < 0) debut = i;
} else if (debut >= 0) {
gl.drawElements(gl.TRIANGLE_STRIP, (i - debut) * longueur, gl.UNSIGNED_INT, debut * longueur * 4);
debut = -1;
}
}
}
const tampons = [];
function tampon(cible, donnees) {
const b = gl.createBuffer(); tampons.push(b);
gl.bindBuffer(cible, b); gl.bufferData(cible, donnees, gl.STATIC_DRAW);
}
function forme2(d, i) {
const v = gl.createVertexArray(); gl.bindVertexArray(v);
tampon(gl.ARRAY_BUFFER, d); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
if (i) tampon(gl.ELEMENT_ARRAY_BUFFER, i);
return v;
}
const vSol = forme2(g, idx);
const colonnes = forme === 'haut' ? 48 : 80, lignes = forme === 'haut' ? 80 : 48;
const grille = new Float32Array((colonnes + 1) * lignes * 4 + 4 * (lignes - 1));
let pos = 0;
function sommet(x, y) { grille[pos++] = x / colonnes; grille[pos++] = y / lignes; }
for (let y = 0; y < lignes; y++) {
if (y) { sommet(colonnes, y); sommet(0, y); }
for (let x = 0; x <= colonnes; x++) { sommet(x, y); sommet(x, y + 1); }
}
const vGrille = forme2(grille), vFond = forme2(new Float32Array([-1, -1, 3, -1, -1, 3]));
gl.bindVertexArray(null);
const PL = 4 * colonnes, PH = 4 * lignes, cadre = gl.createFramebuffer(), col = 8, pw = planche.width / col, ph = pw / ratio;
const V = vues.map((q) => { const ty = Math.tan((q.f * Math.PI) / 360), tx = ty * ratio; return { ...q, tx, ty, M: mul(objectif({ tx, ty }), vue(q.c, q.d)), tex: null, net: 0, etat: 0 }; });
for (const [i, a] of V.entries()) {
const b = V[i + 1];
a.seuil = 0.1;
if (!a.v || !b?.v) continue;
const delta = sous(b.c, a.c), axe = norme(plus(a.d, b.d)), lateral = norme(croix(axe, [0, 1, 0]));
const lat = pt(delta, lateral), rotation = pt(sous(b.d, a.d), lateral) * Math.sign(lat), recul = Math.abs(pt(delta, axe));
const ouverture = Math.max(0.15, (a.tx + b.tx) * 0.78 - rotation);
a.seuil = Math.max(0.1, Math.abs(lat) / ouverture + 0.45 * recul, 1.15 * recul);
}
await Promise.all(V.map(async (q, i) => { q.tex = photo(await createImageBitmap(planche, (i % col) * pw, Math.floor(i / col) * ph, pw, ph)); })); planche.close?.();
const lier = (u, l, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, u); };
const tProf = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, tProf);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, PL, PH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
regler(gl.NEAREST, gl.NEAREST);
gl.bindFramebuffer(gl.FRAMEBUFFER, cadre);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tProf, 0);
gl.drawBuffers([gl.NONE]);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
let precedente = null;
function profondeur(m) {
if (precedente && m.every((v, i) => v === precedente[i])) return;
precedente = m;
gl.bindFramebuffer(gl.FRAMEBUFFER, cadre);
gl.viewport(0, 0, PL, PH);
gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
gl.useProgram(pProf.p);
gl.uniformMatrix4fv(pProf.u.uVP, false, m);
lier(0, pProf.u.uRelief, tRelief);
gl.bindVertexArray(vSol); reliefVisible(m);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
let enCours = 0, rappel = 0, demandes = [];
function envoyer() {
rappel = 0;
const q = demandes.find((v) => v.bitmap);
if (q) {
q.petite = q.tex; q.tex = photo(q.bitmap); q.bitmap = null; q.etat = 2; enCours--;
}
telecharger();
}
function telecharger() {
if (!rappel && demandes.some((q) => q.bitmap)) rappel = requestAnimationFrame(envoyer);
for (const q of demandes) {
if (enCours === 2) break;
if (q.etat || (q.rates ?? 0) >= 3) continue;
q.etat = 1; enCours++;
image(`${dossier}${q.n}-${forme}.avif`, q).then((im) => {
if (demandes.includes(q)) q.bitmap = im;
else { im.close?.(); q.etat = 0; enCours--; }
telecharger();
}, () => {
q.etat = 0; q.rates = (q.rates ?? 0) + 1; enCours--; telecharger();
});
}
}
function demander(liste, garder = petit ? 7 : 9) {
demandes = liste.map((i) => V[i]).filter(Boolean);
const reserve = [];
for (const [i, q] of V.entries()) {
if (demandes.includes(q)) continue;
if (q.bitmap) { q.bitmap.close?.(); q.bitmap = null; q.etat = 0; enCours--; }
if (q.etat === 2) reserve.push(i);
}
const distance = (i) => Math.abs(i - liste[0]);
reserve.sort((a, b) => distance(a) - distance(b));
while (reserve.length && demandes.length + reserve.length > garder) {
const q = V[reserve.pop()];
gl.deleteTexture(q.tex); q.tex = q.petite; q.petite = null; q.net = 0; q.etat = 0;
}
telecharger();
}
let L = 1, H = 1, echelle = 1, VP = null, dernierT = 0;
const MARGE = 1.075;
function cadrer(q) {
const r = L / H, TX = q.tx / MARGE, TY = q.ty / MARGE; let tx = TX, ty = TX / r; if (ty > TY) { ty = TY; tx = TY * r; }
let cx = 0, cy = 0;
if (q.but) { const m = q.M, [x, y, z] = q.but, w = m[3] * x + m[7] * y + m[11] * z + m[15], X = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * q.tx, Y = ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * q.ty; cx = X - place[0] * tx; cy = Y - place[1] * ty; }
return { tx, ty, cx: borne(cx, tx - TX, TX - tx), cy: borne(cy, ty - TY, TY - ty) };
}
return {
vues: V,
demander,
pret: (i) => V[i]?.etat === 2,
indisponible: (i) => V[i]?.rates >= 3,
fermer() {
demandes = []; cancelAnimationFrame(rappel);
for (const q of V) {
q.bitmap?.close?.(); q.bitmap = null; q.fichier = null;
for (const tex of [q.tex, q.petite]) if (tex) gl.deleteTexture(tex);
}
for (const tex of [tRelief, tProf]) gl.deleteTexture(tex);
gl.deleteFramebuffer(cadre);
for (const b of tampons) gl.deleteBuffer(b);
for (const v of [vSol, vFond, vGrille]) gl.deleteVertexArray(v);
for (const p of [pVol, pProf, pFondu]) gl.deleteProgram(p.p);
},
taille(l, h, r) { const w = Math.round(l * r * echelle), e = Math.round(h * r * echelle); L = l; H = h; if (toile.width !== w || toile.height !== e) { toile.width = w; toile.height = e; } },
get echelle() { return echelle; }, set echelle(v) { echelle = v; },
image({ i, k, vole, derive = [0, 0, 0], t }) {
const a = V[i], b = V[Math.min(V.length - 1, i + 1)], dt = Math.min(0.1, Math.max(0, t - dernierT)); dernierT = t;
for (const q of V) if (q.etat === 2 && q.net < 1) q.net = Math.min(1, q.net + dt * 6); else if (q.etat !== 2) q.net = 0;
const net = (q) => (q.etat === 2 ? 0.60 + 0.40 * doux(q.net) : 1);
const ca = cadrer(a), cb = cadrer(b), w = toile.width, h = toile.height;
if (!vole) {
const c = (q, f, z) => [(f.cx + derive[0] * 0.22) / q.tx, (f.cy + derive[1] * 0.22) / q.ty, (f.tx / q.tx) * z, (f.ty / q.ty) * z];
VP = mul(objectif(k < 0.5 ? ca : cb), vue((k < 0.5 ? a : b).c, (k < 0.5 ? a : b).d));
gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.useProgram(pFondu.p);
gl.uniform4fv(pFondu.u.uCa, c(a, ca, 1 - 0.05 * k)); gl.uniform4fv(pFondu.u.uCb, c(b, cb, 1.05 - 0.05 * k)); gl.uniform1f(pFondu.u.uK, doux(k)); gl.uniform2f(pFondu.u.uNet, net(a), net(b));
lier(0, pFondu.u.uA, a.tex); lier(1, pFondu.u.uB, b.tex); gl.bindVertexArray(vFond); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); return;
}
const q = doux(k);
const z = V[i - 1]?.v ? V[i - 1] : a, y = V[i + 2]?.v ? V[i + 2] : b;
let cam = k ? courbe(z.c, a.c, b.c, y.c, k) : a.c, d = k ? norme(courbe(z.d, a.d, b.d, y.d, k)) : a.d;
const vise = plus(cam, d, 2.8), dr = norme(croix(d, [0, 1, 0])); cam = plus(plus(plus(cam, dr, derive[0]), [0, 1, 0], derive[1]), d, derive[2]); d = norme(sous(vise, cam));
const f = {}; for (const n in ca) f[n] = mix(ca[n], cb[n], k);
VP = mul(objectif(f), vue(cam, d));
profondeur(VP);
const seuil = a.seuil + Math.max(0, z.seuil - a.seuil) * doux(borne(1 - 4 * k))
+ Math.max(0, b.seuil - a.seuil) * doux(borne(4 * k - 3));
const cadreVue = (v, f) => [f.cx / v.tx, f.cy / v.ty, f.tx / v.tx, f.ty / v.ty];
gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.useProgram(pVol.p);
const { u } = pVol;
gl.uniformMatrix4fv(u.uInv, false, inverse(VP));
gl.uniformMatrix4fv(u.uMa, false, a.M); gl.uniformMatrix4fv(u.uMb, false, b.M);
gl.uniform3fv(u.uCam, cam);
gl.uniform4fv(u.uCa, cadreVue(a, ca)); gl.uniform4fv(u.uCb, cadreVue(b, cb));
gl.uniform1f(u.uK, q); gl.uniform1f(u.uSeuil, seuil);
gl.uniform1f(u.uPlume, a.n === 'crolles' ? 0.34 : 0.15);
gl.uniform2f(u.uNet, net(a), net(b));
lier(0, u.uA, a.tex); lier(1, u.uB, b.tex); lier(2, u.uProf, tProf);
gl.bindVertexArray(vGrille); gl.drawArrays(gl.TRIANGLE_STRIP, 0, grille.length / 2);
gl.bindVertexArray(null);
},
projeter([x, y, z]) {
if (!VP) return null;
const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
return w <= 0 ? null : [((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w) * 0.5 + 0.5, 0.5 - ((VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w) * 0.5, w];
},
};
}
const vols={"large":[{"n":"aube","c":[0.9,1.5,15.2],"d":[0.0346,-0.13053,-0.99084],"f":38},{"n":"lever","c":[0.7,1.35,14.6],"d":[-0.06924,-0.12187,-0.99013],"f":38,"v":1},{"n":"p0a","c":[-0.2113,1.1807,15.1667],"d":[-0.24354,-0.10856,-0.9638],"f":37,"v":1},{"n":"p0b","c":[-1.4555,0.8892,15.9268],"d":[-0.48089,-0.08372,-0.87278],"f":36,"v":1},{"n":"la-tronche","c":[-2.2962,0.64,16.3399],"d":[-0.63906,-0.0635,-0.76653],"f":35,"v":1},{"n":"p1","c":[-2.264,0.6769,15.7977],"d":[-0.72333,-0.06084,-0.68782],"f":35,"v":1},{"n":"corenc","c":[-1.6608,0.7,14.9577],"d":[-0.73942,-0.06652,-0.66995],"f":35,"v":1},{"n":"p2","c":[-0.8685,0.7412,14.7293],"d":[-0.67985,-0.06517,-0.73045],"f":35,"v":1},{"n":"meylan","c":[-0.089,0.68,14.3155],"d":[-0.61196,-0.06204,-0.78846],"f":35,"v":1},{"n":"p3","c":[0.3087,0.7425,12.9454],"d":[-0.63596,-0.05831,-0.76951],"f":35,"v":1},{"n":"montbonnot-saint-martin","c":[0.445,0.72,11.4503],"d":[-0.69119,-0.05519,-0.72056],"f":35,"v":1},{"n":"p4","c":[0.1616,0.825,10.5728],"d":[-0.75564,-0.05449,-0.65272],"f":35,"v":1},{"n":"biviers","c":[-0.0738,0.82,9.8086],"d":[-0.80583,-0.05483,-0.5896],"f":35,"v":1},{"n":"p5","c":[0.3034,0.86,8.9306],"d":[-0.81712,-0.05688,-0.57366],"f":35,"v":1},{"n":"saint-ismier","c":[0.8442,0.78,7.8496],"d":[-0.80569,-0.05884,-0.5894],"f":35,"v":1},{"n":"p6","c":[1.2801,0.7975,6.2279],"d":[-0.75981,-0.05796,-0.64755],"f":35,"v":1},{"n":"bernin","c":[1.6344,0.72,4.5842],"d":[-0.71589,-0.05626,-0.69594],"f":35,"v":1},{"n":"p7","c":[1.8446,0.7662,3.3696],"d":[-0.77348,-0.05252,-0.63164],"f":35,"v":1},{"n":"crolles","c":[1.8993,0.72,2.4487],"d":[-0.7627,-0.05624,-0.64431],"f":35,"v":1},{"n":"p8a","c":[1.826,0.7558,2.0043],"d":[-0.50383,-0.0604,-0.86169],"f":35,"v":1},{"n":"p8b","c":[1.6896,0.7712,1.5687],"d":[-0.18733,-0.06456,-0.98017],"f":35,"v":1},{"n":"p8c","c":[1.5446,0.7568,1.3444],"d":[0.15047,-0.06871,-0.98622],"f":35,"v":1},{"n":"froges","c":[1.4454,0.72,1.5341],"d":[0.47083,-0.07286,-0.87921],"f":35,"v":1},{"n":"p9","c":[1.4338,0.76,3.5993],"d":[0.54762,-0.06775,-0.83398],"f":35,"v":1},{"n":"villard-bonnot","c":[1.4349,0.7,6.1625],"d":[0.5313,-0.06779,-0.84447],"f":35,"v":1},{"n":"p10","c":[1.2818,0.7488,7.838],"d":[0.54774,-0.06825,-0.83386],"f":35,"v":1},{"n":"le-versoud","c":[1.0835,0.7,9.2321],"d":[0.56039,-0.06881,-0.82537],"f":35,"v":1},{"n":"p11","c":[0.876,0.75,10.613],"d":[0.57661,-0.06668,-0.81429],"f":35,"v":1},{"n":"domene","c":[0.7125,0.7,11.6101],"d":[0.5891,-0.06441,-0.80549],"f":35,"v":1},{"n":"services","c":[-3.9,1.75,10.5],"d":[0.82588,-0.08716,-0.55707],"f":36},{"n":"soir","c":[-3.7,1.7,8.3],"d":[0.86336,-0.07846,-0.49846],"f":35},{"n":"crepuscule","c":[2.5,0.64,7.6],"d":[0.05169,-0.15643,-0.98633],"f":40},{"n":"nuit","c":[-2.6,0.76,13.8],"d":[0.37255,-0.10453,-0.9221],"f":40}],"haut":[{"n":"aube","c":[0.9,1.5,15.2],"d":[0.0346,-0.13053,-0.99084],"f":53},{"n":"lever","c":[0.7,1.35,14.6],"d":[-0.06924,-0.12187,-0.99013],"f":53,"v":1},{"n":"p0a","c":[0.2344,1.2705,14.8866],"d":[-0.1261,-0.13393,-0.98294],"f":52.4,"v":1},{"n":"p0b","c":[-0.4571,1.1277,15.3206],"d":[-0.20951,-0.15107,-0.96607],"f":51.8,"v":1},{"n":"p0c","c":[-1.2154,0.9502,15.7852],"d":[-0.30211,-0.16893,-0.93819],"f":51.2,"v":1},{"n":"p0d","c":[-1.8815,0.7735,16.1639],"d":[-0.38629,-0.18374,-0.90389],"f":50.6,"v":1},{"n":"la-tronche","c":[-2.2962,0.64,16.3399],"d":[-0.44768,-0.19303,-0.87311],"f":50,"v":1},{"n":"p1","c":[-2.264,0.6769,15.7977],"d":[-0.53617,-0.1982,-0.82051],"f":50,"v":1},{"n":"corenc","c":[-1.6608,0.7,14.9577],"d":[-0.56447,-0.19598,-0.80185],"f":50,"v":1},{"n":"p2","c":[-0.8685,0.7412,14.7293],"d":[-0.49435,-0.19518,-0.84707],"f":50,"v":1},{"n":"meylan","c":[-0.089,0.68,14.3155],"d":[-0.41707,-0.1916,-0.88845],"f":50,"v":1},{"n":"p3","c":[0.3087,0.7425,12.9454],"d":[-0.44455,-0.18786,-0.87583],"f":50,"v":1},{"n":"montbonnot-saint-martin","c":[0.445,0.72,11.4503],"d":[-0.50839,-0.18491,-0.84104],"f":50,"v":1},{"n":"p4","c":[0.1616,0.825,10.5728],"d":[-0.58494,-0.18458,-0.78979],"f":50,"v":1},{"n":"biviers","c":[-0.0738,0.82,9.8086],"d":[-0.64676,-0.18455,-0.74003],"f":50,"v":1},{"n":"p5","c":[0.3034,0.86,8.9306],"d":[-0.66084,-0.18633,-0.72703],"f":50,"v":1},{"n":"saint-ismier","c":[0.8442,0.78,7.8496],"d":[-0.64623,-0.18848,-0.7395],"f":50,"v":1},{"n":"p6","c":[1.2801,0.7975,6.2279],"d":[-0.5897,-0.18793,-0.78545],"f":50,"v":1},{"n":"bernin","c":[1.6344,0.72,4.5842],"d":[-0.53732,-0.18595,-0.82263],"f":50,"v":1},{"n":"p7","c":[1.8446,0.7662,3.3696],"d":[-0.60733,-0.17653,-0.77458],"f":50,"v":1},{"n":"crolles","c":[1.8993,0.72,2.4487],"d":[-0.59339,-0.18593,-0.78314],"f":50,"v":1},{"n":"p8a","c":[1.8601,0.7452,2.1615],"d":[-0.40177,-0.18864,-0.8961],"f":50,"v":1},{"n":"p8b","c":[1.7848,0.764,1.8482],"d":[-0.18976,-0.19135,-0.963],"f":50,"v":1},{"n":"p8c","c":[1.6896,0.7712,1.5687],"d":[0.03175,-0.19406,-0.98048],"f":50,"v":1},{"n":"p8d","c":[1.5905,0.7648,1.3832],"d":[0.2514,-0.19677,-0.94767],"f":50,"v":1},{"n":"p8e","c":[1.5037,0.7462,1.3517],"d":[0.45791,-0.19948,-0.86633],"f":50,"v":1},{"n":"froges","c":[1.4454,0.72,1.5341],"d":[0.64072,-0.20218,-0.74068],"f":50,"v":1},{"n":"p9","c":[1.4338,0.76,3.5993],"d":[0.70591,-0.19096,-0.68207],"f":50,"v":1},{"n":"villard-bonnot","c":[1.4349,0.7,6.1625],"d":[0.69149,-0.19723,-0.69494],"f":50,"v":1},{"n":"p10","c":[1.2818,0.7488,7.838],"d":[0.70493,-0.19765,-0.68118],"f":50,"v":1},{"n":"le-versoud","c":[1.0835,0.7,9.2321],"d":[0.71518,-0.19822,-0.67024],"f":50,"v":1},{"n":"p11","c":[0.876,0.75,10.613],"d":[0.7285,-0.19614,-0.65636],"f":50,"v":1},{"n":"domene","c":[0.7125,0.7,11.6101],"d":[0.73875,-0.19392,-0.64548],"f":50,"v":1},{"n":"services","c":[-3.9,1.75,10.5],"d":[0.82588,-0.08716,-0.55707],"f":51},{"n":"soir","c":[-3.7,1.7,8.3],"d":[0.86336,-0.07846,-0.49846],"f":50},{"n":"crepuscule","c":[2.5,0.64,7.6],"d":[0.05169,-0.15643,-0.98633],"f":55},{"n":"nuit","c":[-2.6,0.76,13.8],"d":[0.37255,-0.10453,-0.9221],"f":55}],"ratio":{"large":1.6,"haut":0.5}};
const HAUT = 0.4;
const formeEcran = (l, h) => (l / h < 0.95 ? 'haut' : 'large');
const PLACE = { large: [0.27, -0.26], haut: [-0.36, 0.08] };
async function demarrer({ toile, page, communes, etiquettes, reperer, onPret, onAbandon }) {
const petit = Math.min(innerWidth, screen.width || innerWidth) < 800;
const pts = communes.map((c) => ({ sol: [c.x, c.y, c.z], haut: [c.x, c.y + c.h * HAUT, c.z] }));
const ratio = Math.min(devicePixelRatio || 1, petit ? 2 : 1.5);
let l = 0, h = 0, forme = '', vol = null, rang = {}, arrets = [], retour = [], ouverture = 0, abandonne = false;
const place = [0, 0], fiche = document.querySelector('.vl-registre');
function placer() {
[place[0], place[1]] = PLACE[forme]; if (forme === 'haut' && fiche.offsetTop > 120) place[1] = Math.max(place[1], 1 - (2 * (fiche.offsetTop - 22)) / h);
}
async function ouvrir(f) {
forme = f; const n = ++ouverture;
const vues = vols[f].map((q) => { const i = communes.findIndex((c) => c.s === q.n); return i < 0 ? q : { ...q, but: pts[i].sol }; });
const v = await preparerVol(toile, { vues, ratio: vols.ratio[f], place, dossier: './vallee/vol/', forme: f, petit, relief: `./vallee/relief-${petit ? 'petit' : 'grand'}.avif` });
if (n !== ouverture) return v.fermer();
vol?.fermer(); vol = v; rang = Object.fromEntries(vues.map((q, i) => [q.n, i])); arrets = communes.map((c) => rang[c.s]);
retour = [...arrets].reverse();
s = null; pret = false; priorites = null; calme = 0;
placer(); vol.taille(l, h, ratio);
}
const mesurer = () => {
const b = toile.getBoundingClientRect();
if (Math.abs(b.width - l) > 1 || Math.abs(b.height - h) > 130) { l = b.width; h = b.height; }
if (vol) { placer(); vol.taille(l, h, ratio); }
};
function vise(y) {
const g = reperer(), v = innerHeight, dans = (e) => borne((y - e.haut) / Math.max(1, e.course)), fin = (e) => e.haut + e.course, R = rang;
if (y < g.communes.haut) return R.aube + doux(borne((y - g.communes.haut + v * 0.72) / (v * 0.62)));
if (y <= fin(g.communes) + v * 0.6) {
const p = dans(g.communes);
if (page.force == null && p < 0.24) return R.lever + (arrets[0] - R.lever) * doux(borne(p / 0.24));
const c = page.vol(p), i = Math.min(communes.length - 1, Math.floor(c)), j = Math.min(communes.length - 1, i + 1);
const k = c - i;
return arrets[i] + (arrets[j] - arrets[i]) * (0.36 * k + 0.64 * doux(k));
}
if (y <= fin(g.services)) return R.services + dans(g.services);
if (y < g.conversation.haut - v * 1.2) return R.soir + doux(borne((y - fin(g.services)) / Math.max(1, (fin(g.manifeste) - fin(g.services)) * 0.55)));
return R.nuit;
}
let s = null, vitesse = 0, vivant = false, rappel = 0, horloge = 0, dernierDessin = 0;
let t = 0, pret = false, calme = 0, force = 1, boite = 0;
let comptes = 0, somme = 0, lents = 0, enMouvement = false, priorites = null;
const souris = { x: 0, y: 0, cx: 0, cy: 0 };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { souris.cx = e.clientX / innerWidth - 0.5; souris.cy = e.clientY / innerHeight - 0.5; } }, { passive: true });
function prevoir(i, b, sens) {
if (priorites && priorites.i === i && priorites.b === b && priorites.sens === sens) return;
priorites = { i, b, sens };
const prochain = sens > 0 ? arrets.find((q) => q > b) : retour.find((q) => q < b);
let liste;
if (i === 0 && b === 0) liste = [0, 1];
else {
const tete = sens > 0 ? i + 1 : i;
liste = [i, i + 1, b, tete + sens, tete - 2 * sens, tete + 2 * sens, prochain, b + sens, b - sens, tete + 3 * sens, tete - 3 * sens];
}
vol.demander([...new Set(liste.filter((j) => vol.vues[j]))].slice(0, petit ? 7 : 9));
}
function dessiner(ms, forcer = false) {
if (!vol || abandonne) return;
const intervalle = Math.max(0, ms - horloge), dt = Math.min(0.05, intervalle / 1000), but = vise(page.y);
horloge = ms;
if (s == null || forcer) { s = but; vitesse = 0; }
const ecart = s - but, pulsation = 15, amorti = Math.exp(-pulsation * dt), impulsion = vitesse + pulsation * ecart;
const prochain = but + (ecart + impulsion * dt) * amorti, limite = 22;
const pas = borne(prochain - s, -limite * dt, limite * dt);
s = borne(s + pas, 0, vol.vues.length - 1);
vitesse = borne((vitesse - pulsation * impulsion * dt) * amorti, -limite, limite);
if (Math.abs(s - but) < 0.00001 && Math.abs(vitesse) < 0.001) { s = but; vitesse = 0; }
const suivi = 1 - Math.exp(-2 * dt);
souris.x += (souris.cx - souris.x) * suivi; souris.y += (souris.cy - souris.y) * suivi;
const trajet = s >= rang.lever && s <= arrets.at(-1);
const bouge = s !== but || (!trajet && Math.abs(souris.cx - souris.x) + Math.abs(souris.cy - souris.y) > 0.004);
calme = bouge ? 0 : calme + dt;
force = Math.min(force + dt * 1.5, borne((25 - calme) / 4));
if (pret && !forcer && bouge && enMouvement && intervalle > 0) {
comptes++; somme += intervalle;
if (comptes === 24) {
const m = somme / comptes; comptes = somme = 0;
if (m > 25 && vol.echelle > 0.55) { vol.echelle = Math.max(0.55, vol.echelle * 0.8); vol.taille(l, h, ratio); }
else if (m > 70 && ++lents > 2 && !page.essai) { abandonner(); return; }
else if (m <= 70) lents = 0;
}
}
enMouvement = bouge && !forcer;
const bas = Math.floor(s);
const charge = vol.pret(bas) && (bas === s || vol.pret(bas + 1));
if (!charge) calme = 0;
if (!forcer && pret && !bouge && charge && (calme > (trajet ? 0.6 : 25) || ms - dernierDessin < 31)) return;
t += Math.min(0.1, Math.max(0, (ms - dernierDessin) / 1000));
dernierDessin = ms;
const i = s === arrets.at(-1) ? bas - 1 : Math.min(vol.vues.length - 2, bas), k = s - i;
prevoir(i, Math.round(but), but === s ? priorites?.sens ?? 1 : but > s ? 1 : -1);
const derive = trajet ? [0, 0, 0] : [Math.sin(t * 0.23) * 0.028 * force + souris.x * 0.07, Math.sin(t * 0.31 + 1) * 0.009 * force - souris.y * 0.03, Math.sin(t * 0.17 + 2) * 0.02 * force];
const vole = !!(vol.vues[i].v && vol.vues[i + 1].v);
if ((k < 1 && vol.indisponible(i)) || (k > 0 && vol.indisponible(i + 1))) { abandonner(); return; }
vol.image({ i, k, vole, derive, t });
poserEtiquettes(s, !vole && k > 0);
if (!pret && (vol.pret(Math.round(s)) || t > 4)) { pret = true; onPret(); }
}
const ordre = pts.map((_, i) => i), noms = document.querySelector('.vl-etiquettes');
let actifTrie = null;
function poserEtiquettes(ou, enSaut) {
const visible = !enSaut && ou > arrets[0] - 0.6 && ou < arrets.at(-1) + 0.4;
if (!visible && !boite) return;
boite = visible ? 1 : 0;
const large = forme === 'large' && l > 900, gauche = large ? Math.min(600, l * 0.43) : 8, pris = [];
if (actifTrie !== page.actif) {
actifTrie = page.actif;
ordre.sort((a, b) => (b === actifTrie) - (a === actifTrie) || pts[b].sol[2] - pts[a].sol[2]);
}
let petits = 0;
for (const i of ordre) {
const e = etiquettes[i], actif = i === page.actif, peutPlacer = visible && (actif || petits < (large ? 4 : 2));
const q = peutPlacer && vol.projeter(pts[i].haut), r = q && vol.projeter(pts[i].sol);
const pose = 1 - borne((Math.abs(ou - arrets[i]) - 0.18) / 0.44);
let ok = !!q && !!r && (actif ? pose > 0.02 && q[2] > 0 && q[0] > -0.02 && q[0] < 0.92 : q[2] < 9 && q[2] > 1.2);
if (ok) {
const x = q[0] * l, y = q[1] * h, bas = r[1] * h, w = actif ? (e._L ||= e.texte.offsetWidth || 240) : (e._l ||= e.texte.offsetWidth || 120), ht = actif ? 150 : 24;
ok = actif || (x > gauche + 14 && x + w < l - 10 && y > (large ? 110 : h * 0.27) && bas < h * (large ? 0.9 : 0.6) && !pris.some((p) => x < p.x + p.w + 16 && x + w + 16 > p.x && y - ht < p.b && bas > p.h));
if (ok) {
if (!actif) petits++;
pris.push({ x, w, h: y - ht, b: bas }); e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; const lg = Math.max(0, bas - y), d = actif ? doux(pose) : 1; e.trait.style.transform = `translate3d(0,${((1 - d) * lg).toFixed(1)}px,0) scaleY(${((d * lg) / 100).toFixed(4)})`;
e.sol.style.transform = `translate3d(0,${(bas - y).toFixed(1)}px,0)`;
}
}
if (e._vu !== ok) { e._vu = ok; e.classList.toggle('vu', ok); }
if (e._actif !== actif) { e._actif = actif; e.classList.toggle('actif', actif); }
if (actif && ok && pose !== e._pose) { e._pose = pose; e.style.setProperty('--pose', doux(pose).toFixed(3)); }
}
}
function arreter() {
vivant = false;
cancelAnimationFrame(rappel);
comptes = somme = 0; enMouvement = false; priorites = null;
}
function abandonner() {
if (abandonne) return;
abandonne = true; ouverture++;
arreter(); vol?.fermer(); noms.hidden = false; onAbandon();
}
function tourner(ms) {
if (!vivant) return;
dessiner(ms);
if (vivant) rappel = requestAnimationFrame(tourner);
}
const reveiller = () => {
if (abandonne) return;
const v = page.sceneVisible && !document.hidden;
noms.hidden = !v;
if (v && !vivant) {
vivant = true; horloge = dernierDessin = performance.now(); s = null; calme = 0;
rappel = requestAnimationFrame(tourner);
} else if (!v) {
if (boite) poserEtiquettes(-1, true);
arreter();
if (vol && !document.hidden) { const b = Math.round(vise(page.y)); vol.demander([b, b + 1].filter((q) => q < vol.vues.length)); }
}
};
addEventListener('resize', () => {
if (abandonne) return;
mesurer(); calme = 0;
etiquettes.forEach((e) => { e._l = e._L = 0; });
if (l && formeEcran(l, h) !== forme) ouvrir(formeEcran(l, h)).catch(abandonner);
}, { passive: true });
document.addEventListener('visibilitychange', reveiller);
toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); abandonner(); });
mesurer();
await ouvrir(formeEcran(l, h));
reveiller();
return { reveiller, dessiner, arreter, avancer: (d) => { t += d; }, get vol() { return vol; }, finie: () => s === vise(page.y) && vol?.pret(Math.floor(s)) && vol.pret(Math.ceil(s)) };
}
export { demarrer };
