import { Params } from './params';
import { LutData } from './lut';
import { toHex } from './palette';

const VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTex;
uniform sampler2D uLut;
uniform sampler2D uMask;
uniform bool uLocOn;
uniform vec4 uLoc[4];
uniform float uDet[4];
uniform vec2 uLod;
uniform vec4 uFocus;
uniform bool uBypass;
uniform float uSplit;
uniform float uExposure, uContrast, uHighlights, uShadows, uFade;
uniform float uTemp, uTint, uSat, uVib, uMono;
uniform float uSAmt, uHAmt, uBal, uVig, uGrain;
uniform float uLutAmt, uLutN, uAspect;
uniform vec4 uCrop;
uniform vec3 uSCol, uHCol;
uniform float uHsl[24];

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 rgb2hsl(vec3 c) {
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float l = (mx + mn) * 0.5;
  float d = mx - mn;
  float h = 0.0;
  float s = 0.0;
  if (d > 1e-5) {
    s = d / (1.0 - abs(2.0 * l - 1.0) + 1e-5);
    if (mx == c.r) h = mod((c.g - c.b) / d, 6.0);
    else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
    else h = (c.r - c.g) / d + 4.0;
    h /= 6.0;
  }
  return vec3(h, clamp(s, 0.0, 1.0), l);
}

vec3 hsl2rgb(vec3 c) {
  float h = fract(c.x) * 6.0;
  float ch = (1.0 - abs(2.0 * c.z - 1.0)) * c.y;
  float x = ch * (1.0 - abs(mod(h, 2.0) - 1.0));
  vec3 r;
  if (h < 1.0) r = vec3(ch, x, 0.0);
  else if (h < 2.0) r = vec3(x, ch, 0.0);
  else if (h < 3.0) r = vec3(0.0, ch, x);
  else if (h < 4.0) r = vec3(0.0, x, ch);
  else if (h < 5.0) r = vec3(x, 0.0, ch);
  else r = vec3(ch, 0.0, x);
  return r + vec3(c.z - ch * 0.5);
}

const float CENTERS[8] = float[8](0.0, 30.0, 60.0, 120.0, 180.0, 240.0, 275.0, 320.0);

vec3 applyHsl(vec3 c) {
  vec3 hsl = rgb2hsl(c);
  float hd = hsl.x * 360.0;
  float sm = smoothstep(0.03, 0.25, hsl.y);
  float dh = 0.0, ds = 0.0, dl = 0.0;
  for (int i = 0; i < 8; i++) {
    float d = abs(hd - CENTERS[i]);
    d = min(d, 360.0 - d);
    float w = max(0.0, 1.0 - d / 45.0);
    w = w * w * (3.0 - 2.0 * w) * sm;
    dh += w * uHsl[i];
    ds += w * uHsl[8 + i];
    dl += w * uHsl[16 + i];
  }
  hsl.x = fract(hsl.x + dh * 30.0 / 360.0 + 1.0);
  hsl.y = clamp(hsl.y * (1.0 + ds), 0.0, 1.0);
  hsl.z = clamp(hsl.z + dl * 0.25, 0.0, 1.0);
  return hsl2rgb(hsl);
}

vec3 applyLut(vec3 c) {
  float n = uLutN;
  c = clamp(c, 0.0, 1.0) * (n - 1.0);
  float b0 = floor(c.b);
  float b1 = min(b0 + 1.0, n - 1.0);
  float fb = c.b - b0;
  vec2 uv0 = vec2((b0 * n + c.r + 0.5) / (n * n), (c.g + 0.5) / n);
  vec2 uv1 = vec2((b1 * n + c.r + 0.5) / (n * n), (c.g + 0.5) / n);
  return mix(texture(uLut, uv0).rgb, texture(uLut, uv1).rgb, fb);
}

vec3 tone(vec3 c, vec3 col, float amt, float w) {
  vec3 ratio = col / max(luma(col), 0.05);
  vec3 t = c * ratio;
  t *= luma(c) / max(luma(t), 0.001);
  t = clamp(t + col * 0.06, 0.0, 1.0);
  return mix(c, t, amt * w);
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec3 src = texture(uTex, uCrop.xy + vUv * uCrop.zw).rgb;
  vec3 orig = src;
  // Làm mờ hậu cảnh: giữ nét quanh một điểm, càng xa càng mờ (tản điểm theo xoắn ốc)
  if (uFocus.w > 0.0) {
    vec2 dv = (vUv - uFocus.xy) * vec2(uAspect, 1.0);
    float k = smoothstep(uFocus.z, uFocus.z + 0.3, length(dv)) * uFocus.w;
    if (k > 0.004) {
      float rad = k * 0.045;
      vec2 tsz = vec2(textureSize(uTex, 0));
      float lod = max(0.0, log2(rad * tsz.y * uCrop.w / 7.0));
      vec3 acc = vec3(0.0);
      float wsum = 0.0;
      for (int j = 0; j < 24; j++) {
        float fj = float(j) + 0.5;
        float ang = fj * 2.39996;
        float rr = sqrt(fj / 24.0) * rad;
        vec2 off = vec2(cos(ang) / uAspect, sin(ang)) * rr;
        vec3 sm = textureLod(uTex, uCrop.xy + (vUv + off) * uCrop.zw, lod).rgb;
        float wt = 1.0 + dot(sm, vec3(0.3333)) * 1.5;
        acc += sm * wt;
        wsum += wt;
      }
      src = acc / wsum;
    }
  }
  if (uBypass || vUv.x < uSplit) { outColor = vec4(orig, 1.0); return; }
  vec3 c = src;

  // Chỉnh riêng từng vùng (mặt nạ nằm trong 4 kênh màu): sáng, tương phản, đậm màu, ấm/lạnh
  if (uLocOn) {
    vec2 uv = uCrop.xy + vUv * uCrop.zw;
    vec4 m = texture(uMask, uv);
    for (int i = 0; i < 4; i++) {
      float w = m[i];
      if (w > 0.002) {
        vec4 a = uLoc[i];
        // Mịn (âm) / nét (dương): lấy bản nhoè từ các mức thu nhỏ của ảnh
        float dt = uDet[i];
        vec3 s0 = c;
        if (abs(dt) > 0.01) {
          vec3 bl = textureLod(uTex, uv, dt > 0.0 ? uLod.x : uLod.y).rgb;
          s0 = dt > 0.0 ? c + (c - bl) * dt * 1.6 : mix(c, bl, -dt * 0.85);
        }
        vec3 e = s0 * exp2(a.x * 1.5);
        e.r *= 1.0 + a.w * 0.22;
        e.b *= 1.0 - a.w * 0.22;
        e = clamp(e, 0.0, 1.0);
        e = clamp((e - 0.5) * (1.0 + a.y * 0.8) + 0.5, 0.0, 1.0);
        e = mix(vec3(luma(e)), e, clamp(1.0 + a.z, 0.0, 3.0));
        c = mix(c, clamp(e, 0.0, 1.0), w);
      }
    }
  }

  // Ánh sáng
  c *= exp2(uExposure * 1.5);
  c.r *= 1.0 + uTemp * 0.22;
  c.b *= 1.0 - uTemp * 0.22;
  c.g *= 1.0 - uTint * 0.15;
  c.r *= 1.0 + uTint * 0.04;
  c.b *= 1.0 + uTint * 0.04;
  c = clamp(c, 0.0, 1.0);
  c = clamp((c - 0.5) * (1.0 + uContrast * 0.8) + 0.5, 0.0, 1.0);
  float l = luma(c);
  c += uShadows * 0.3 * pow(1.0 - l, 2.0);
  c += uHighlights * 0.3 * pow(l, 2.0);
  c = clamp(c, 0.0, 1.0);

  // Màu
  l = luma(c);
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, clamp(1.0 + uSat + uVib * (1.0 - sat), 0.0, 3.0));
  c = clamp(c, 0.0, 1.0);
  c = applyHsl(c);
  c = mix(c, vec3(luma(c)), uMono);

  // Tông màu theo vùng sáng/tối
  l = luma(c);
  float mid = 0.5 + uBal * 0.3;
  float sw = 1.0 - smoothstep(mid - 0.35, mid + 0.35, l);
  c = tone(c, uSCol, uSAmt, sw);
  c = tone(c, uHCol, uHAmt, 1.0 - sw);

  // LUT
  if (uLutAmt > 0.001) c = mix(c, applyLut(c), uLutAmt);

  // Phai màu, tối viền, hạt phim
  c = c * (1.0 - uFade * 0.22) + uFade * 0.09;
  float r = length(vUv - 0.5) * 1.414;
  float v = smoothstep(0.35, 1.05, r);
  if (uVig >= 0.0) c *= 1.0 - uVig * 0.75 * v;
  else c = mix(c, vec3(1.0), -uVig * 0.5 * v);
  vec2 gp = floor(vUv * vec2(uAspect * 900.0, 900.0));
  c += (hash(gp) - 0.5) * uGrain * 0.22;

  // dither ±0.5 bậc 8-bit theo từng điểm ảnh: chống sọc bậc màu ở vùng trời/da mịn
  float dn = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.3) - 1.0;
  c += dn * (0.75 / 255.0);
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const UNIFORMS = [
  'uTex', 'uLut', 'uMask', 'uLocOn', 'uLoc', 'uDet', 'uLod', 'uFocus', 'uBypass', 'uSplit', 'uExposure', 'uContrast', 'uHighlights', 'uShadows', 'uFade',
  'uTemp', 'uTint', 'uSat', 'uVib', 'uMono', 'uSAmt', 'uHAmt', 'uBal', 'uVig', 'uGrain',
  'uLutAmt', 'uLutN', 'uAspect', 'uCrop', 'uSCol', 'uHCol', 'uHsl',
];

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface DrawOpts {
  bypass?: boolean;
  /** 0..1: phần bên trái của ảnh hiện bản gốc (so sánh trước/sau). 0 = tắt. */
  split?: number;
  lutAmt?: number;
  /** Chỉ vẽ trong dải ngang [x0,x1] (0..1 tính từ trái) — dùng cho hiệu ứng quét chuyển bộ lọc. */
  clip?: [number, number];
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private tex: WebGLTexture;
  private lutTex: WebGLTexture;
  private lutN = 0;
  private maskTex: WebGLTexture;
  private maskOn = false;
  private loc16 = new Float32Array(16);
  private det4 = new Float32Array(4);
  private focus: [number, number, number, number] = [0.5, 0.5, 0.3, 0];
  /** Giữ nét quanh (x,y) bán kính r, mờ hậu cảnh amt (0 = tắt). */
  setFocus(x: number, y: number, r: number, amt: number): void {
    this.focus = [x, y, r, amt];
  }
  private last: { p: Params; o: DrawOpts } | null = null;
  imgW = 0;
  imgH = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('webgl2-unavailable');
    this.gl = gl;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
    this.prog = prog;
    for (const u of UNIFORMS) this.loc[u] = gl.getUniformLocation(prog, u);

    this.tex = gl.createTexture()!;
    this.lutTex = gl.createTexture()!;
    this.maskTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    // LUT giả 1x1 để sampler luôn hợp lệ
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  }

  get maxTextureSize(): number {
    return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number;
  }

  setImage(src: HTMLCanvasElement): void {
    const gl = this.gl;
    this.imgW = src.width;
    this.imgH = src.height;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Vùng cắt của ảnh nguồn (0..1): dùng cho zoom số và đổi tỉ lệ khung của camera. */
  private crop: [number, number, number, number] = [0, 0, 1, 1];
  setCrop(x: number, y: number, w: number, h: number): void {
    this.crop = [x, y, w, h];
  }

  private videoReady = false;

  /** Nạp khung hình hiện tại của video (camera) làm ảnh nguồn. Gọi mỗi khung hình. */
  updateVideo(v: HTMLVideoElement): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (!this.videoReady) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.videoReady = true;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
    this.imgW = v.videoWidth;
    this.imgH = v.videoHeight;
  }

  setLut(lut: LutData | null): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    if (!lut) {
      this.lutN = 0;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      return;
    }
    if (lut.size * lut.size > this.maxTextureSize) throw new Error('lut-too-big');
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lut.size * lut.size, lut.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.lutN = lut.size;
  }

  /** Mặt nạ các vùng chỉnh riêng (4 kênh RGBA, mỗi kênh một vùng). null = tắt. */
  setMask(m: { w: number; h: number; data: Uint8Array } | null): void {
    const gl = this.gl;
    this.maskOn = !!m;
    if (!m) return;
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** 20 số: với mỗi vùng [sáng, tương phản, đậm màu, ấm/lạnh, mịn/nét]. */
  setLocalAdj(a: number[]): void {
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 4; k++) this.loc16[i * 4 + k] = a[i * 5 + k] ?? 0;
      this.det4[i] = a[i * 5 + 4] ?? 0;
    }
  }

  resize(w: number, h: number): void {
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }

  draw(p: Params, o: DrawOpts = {}): void {
    const gl = this.gl;
    const L = this.loc;
    this.last = { p, o };
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (o.clip) {
      const W = this.canvas.width;
      const x0 = Math.round(o.clip[0] * W);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, 0, Math.max(0, Math.round(o.clip[1] * W) - x0), this.canvas.height);
    } else gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(this.prog);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(L.uTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    gl.uniform1i(L.uLut, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.uniform1i(L.uMask, 2);
    gl.uniform1i(L.uLocOn, this.maskOn ? 1 : 0);
    gl.uniform4fv(L.uLoc, this.loc16);
    gl.uniform1fv(L.uDet, this.det4);
    gl.uniform4f(L.uFocus, this.focus[0], this.focus[1], this.focus[2], this.focus[3]);
    const side = Math.max(this.imgW, this.imgH, 1);
    gl.uniform2f(L.uLod, Math.max(0, Math.log2((side / 900) * 1.2)), Math.max(0, Math.log2((side / 900) * 2.6)));

    gl.uniform1i(L.uBypass, o.bypass ? 1 : 0);
    gl.uniform1f(L.uSplit, o.split ?? 0);
    gl.uniform1f(L.uExposure, p.exposure);
    gl.uniform1f(L.uContrast, p.contrast);
    gl.uniform1f(L.uHighlights, p.highlights);
    gl.uniform1f(L.uShadows, p.shadows);
    gl.uniform1f(L.uFade, p.fade);
    gl.uniform1f(L.uTemp, p.temperature);
    gl.uniform1f(L.uTint, p.tint);
    gl.uniform1f(L.uSat, p.saturation);
    gl.uniform1f(L.uVib, p.vibrance);
    gl.uniform1f(L.uMono, p.mono);
    gl.uniform1f(L.uSAmt, p.shadowAmt);
    gl.uniform1f(L.uHAmt, p.highlightAmt);
    gl.uniform1f(L.uBal, p.balance);
    gl.uniform1f(L.uVig, p.vignette);
    gl.uniform1f(L.uGrain, p.grain);
    gl.uniform1f(L.uLutAmt, this.lutN > 0 ? (o.lutAmt ?? 0) : 0);
    gl.uniform1f(L.uLutN, this.lutN || 1);
    gl.uniform1f(L.uAspect, (this.imgW * this.crop[2]) / Math.max(1, this.imgH * this.crop[3]));
    gl.uniform4f(L.uCrop, this.crop[0], this.crop[1], this.crop[2], this.crop[3]);
    gl.uniform3fv(L.uSCol, hexToRgb(p.shadowColor));
    gl.uniform3fv(L.uHCol, hexToRgb(p.highlightColor));
    gl.uniform1fv(L.uHsl, new Float32Array(p.hsl));

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Đọc màu gốc (chưa chỉnh) tại điểm (x,y) tính theo pixel canvas, gốc ở góc trên trái. */
  pickOriginal(x: number, y: number): string {
    const gl = this.gl;
    const prev = this.last;
    const px = new Uint8Array(4);
    const first = prev?.p;
    if (!first) return '#000000';
    this.draw(first, { bypass: true });
    const cx = Math.max(0, Math.min(this.canvas.width - 1, Math.floor(x)));
    const cy = Math.max(0, Math.min(this.canvas.height - 1, Math.floor(y)));
    gl.readPixels(cx, this.canvas.height - 1 - cy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.draw(prev.p, prev.o);
    return toHex(px[0], px[1], px[2]);
  }

  /** Xuất ảnh JPEG ở độ phân giải gốc. */
  exportJpeg(p: Params, lutAmt: number, quality = 1): Promise<Blob> {
    const oldW = this.canvas.width;
    const oldH = this.canvas.height;
    this.resize(this.imgW, this.imgH);
    this.draw(p, { lutAmt });
    return new Promise((resolve, reject) => {
      this.canvas.toBlob(
        (b) => {
          this.resize(oldW, oldH);
          if (this.last) this.draw(this.last.p, this.last.o);
          if (b) resolve(b);
          else reject(new Error('export-failed'));
        },
        'image/jpeg',
        quality,
      );
    });
  }
}
