const wait = (p, ms = 5000) =>
  Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timed out")), ms))]);

export async function hash(x) {
  const s = typeof x === "string" ? x : JSON.stringify(x);
  try {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, "0")).join("");
  } catch {
    // crypto.subtle needs HTTPS or localhost
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, "0").repeat(8);
  }
}

function gpu() {
  const g = document.createElement("canvas").getContext("webgl");
  if (!g) throw new Error("WebGL is not available");
  const dbg = g.getExtension("WEBGL_debug_renderer_info");
  return {
    renderer: g.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : g.RENDERER),
    vendor: g.getParameter(dbg ? dbg.UNMASKED_VENDOR_WEBGL : g.VENDOR),
    version: g.getParameter(g.VERSION),
    maxTextureSize: g.getParameter(g.MAX_TEXTURE_SIZE),
    maxRenderbufferSize: g.getParameter(g.MAX_RENDERBUFFER_SIZE),
    maxVertexAttribs: g.getParameter(g.MAX_VERTEX_ATTRIBS),
    maxVaryingVectors: g.getParameter(g.MAX_VARYING_VECTORS),
    maxFragmentUniforms: g.getParameter(g.MAX_FRAGMENT_UNIFORM_VECTORS),
    extensions: g.getSupportedExtensions(),
  };
}

function shader() {
  const c = document.createElement("canvas");
  c.width = c.height = 192;
  const g = c.getContext("webgl", { preserveDrawingBuffer: true, antialias: true });
  if (!g) throw new Error("WebGL is not available");
  const p = g.createProgram();
  const sources = [
    [g.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}"],
    [g.FRAGMENT_SHADER, "precision mediump float;varying vec2 v;void main(){float a=sin(v.x*17.7)*cos(v.y*21.3);float b=fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);float d=pow(abs(v.x*v.y)+.01,.45);gl_FragColor=vec4(a*.5+.5,mix(a,b,.25),d,1.);}"],
  ];
  for (const [type, src] of sources) {
    const s = g.createShader(type);
    g.shaderSource(s, src);
    g.compileShader(s);
    g.attachShader(p, s);
  }
  g.linkProgram(p);
  g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-0.9, -0.8, 0.95, -0.3, -0.2, 0.9, -0.7, 0.6, 0.8, 0.85, 0.1, -0.95]), g.STATIC_DRAW);
  const l = g.getAttribLocation(p, "p");
  g.enableVertexAttribArray(l);
  g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  g.drawArrays(g.TRIANGLES, 0, 6);
  const px = new Uint8Array(192 * 192 * 4);
  g.readPixels(0, 0, 192, 192, g.RGBA, g.UNSIGNED_BYTE, px);
  return { image: c.toDataURL(), pixels: Array.from(px).join() };
}

function canvas() {
  const c = document.createElement("canvas");
  c.width = 300;
  c.height = 90;
  const x = c.getContext("2d");
  const gr = x.createLinearGradient(0, 0, 300, 90);
  gr.addColorStop(0, "#f60");
  gr.addColorStop(1, "#069");
  x.fillStyle = gr;
  x.fillRect(8, 6, 130, 44);
  x.font = "17px Arial";
  x.fillStyle = "#222";
  x.fillText("Cwm fjordbank glyphs vext quiz 😃", 6, 72);
  x.globalCompositeOperation = "multiply";
  for (const [color, cx] of [["#f0f", 215], ["#0ff", 250], ["#ff0", 232]]) {
    x.fillStyle = color;
    x.beginPath();
    x.arc(cx, 36, 28, 0, 7);
    x.fill();
  }
  x.strokeText("नमस्ते Ω∑", 20, 34);
  return { image: c.toDataURL() };
}

async function audio() {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const c = new C(1, 44100, 44100);
  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = 10000;
  const k = c.createDynamicsCompressor();
  k.threshold.value = -50;
  k.knee.value = 40;
  k.ratio.value = 12;
  k.attack.value = 0;
  k.release.value = 0.25;
  osc.connect(k);
  k.connect(c.destination);
  osc.start(0);
  const d = (await c.startRendering()).getChannelData(0);
  const slice = Array.from(d.slice(4500, 5000));
  return {
    sum: slice.reduce((s, v) => s + Math.abs(v), 0),
    wave: slice.slice(0, 120),
    envelope: Array.from({ length: 120 }, (_, i) => {
      let m = 0;
      for (let j = i * 100; j < (i + 1) * 100; j++) m = Math.max(m, Math.abs(d[j]));
      return m;
    }),
    samples: slice.join(),
  };
}

function fonts() {
  const list = "Arial,Calibri,Cambria,Comic Sans MS,Consolas,Courier New,Georgia,Helvetica Neue,Impact,Menlo,Monaco,Segoe UI,Tahoma,Times New Roman,Verdana,Ubuntu,DejaVu Sans,Liberation Sans,Noto Sans,Roboto,Cantarell,Fira Code,JetBrains Mono,Cascadia Code,Futura,Gill Sans,Nirmala UI,Mangal,Kohinoor Devanagari,MS Gothic,SimSun,Malgun Gothic".split(",");
  const x = document.createElement("canvas").getContext("2d");
  const width = (f) => {
    x.font = "72px " + f;
    return x.measureText("mmmmmmmmmmlli WQ@#0123").width;
  };
  const bases = ["monospace", "serif", "sans-serif"];
  const base = bases.map(width);
  return { tested: list.length, found: list.filter((f) => bases.some((b, i) => width(`"${f}",${b}`) !== base[i])) };
}

const screenInfo = () => ({
  width: screen.width,
  height: screen.height,
  pixelRatio: devicePixelRatio,
  colorDepth: screen.colorDepth,
  wideColor: matchMedia("(color-gamut: p3)").matches,
  touchPoints: navigator.maxTouchPoints,
});

const device = () => ({
  cpuThreads: navigator.hardwareConcurrency,
  memoryGB: navigator.deviceMemory ?? "hidden",
  platform: navigator.platform,
  userAgent: navigator.userAgent,
});

const locale = () => ({
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  languages: navigator.languages.join(", "),
  dateFormat: new Date(2020, 0, 15).toLocaleDateString(undefined, { dateStyle: "full" }),
});

const math = () => ({
  acos: String(Math.acos(0.123)),
  sinh: String(Math.sinh(1)),
  tan: String(Math.tan(-1e300)),
  pow: String(Math.pow(Math.PI, -100)),
});

// stable(data) picks what goes into the hash
export const SIGNALS = [
  { key: "shader", title: "Shader render", run: shader, stable: (d) => d.pixels,
    what: "Your GPU drew this pattern from a fixed program. The pixels were then read back and hashed.",
    why: "GPUs and drivers round floating-point math slightly differently, so pixels can differ even when the picture looks the same." },
  { key: "gpu", title: "Graphics card", run: gpu, stable: (d) => d,
    what: "The GPU name and limits that WebGL reports.",
    why: "The model name alone narrows you down, and the limits and extension list add more detail." },
  { key: "canvas", title: "Canvas drawing", run: canvas, stable: (d) => d.image,
    what: "Text, emoji and overlapping colors drawn with the 2D canvas.",
    why: "Font rendering and anti-aliasing depend on your operating system, fonts and graphics stack." },
  { key: "audio", title: "Sound processing", run: audio, stable: (d) => d.samples,
    what: "A tone generated and compressed silently in memory. Nothing plays and no microphone is used.",
    why: "Small differences in how browsers and processors do the audio math change the numbers." },
  { key: "fonts", title: "Installed fonts", run: fonts, stable: (d) => d.found,
    what: "Text is measured in each font. A changed width means the font is installed.",
    why: "Software you install often adds fonts, so your set can be unusual." },
  { key: "screen", title: "Screen", run: screenInfo, stable: (d) => d,
    what: "Resolution, pixel density, color and touch support.",
    why: "It helps tell device models apart. It changes if you zoom or move to another monitor." },
  { key: "device", title: "Device and browser", run: device, stable: (d) => d,
    what: "Processor threads, memory, platform and the browser's identity string.",
    why: "Sent or readable on every visit. Browser updates change it." },
  { key: "locale", title: "Time and language", run: locale, stable: (d) => d,
    what: "Your time zone, preferred languages and date format.",
    why: "A VPN does not change these, so a time zone that disagrees with your IP location stands out." },
  { key: "math", title: "Math engine", run: math, stable: (d) => d,
    what: "Results of unusual calculations.",
    why: "They hint at which JavaScript engine and system math library you use." },
];

export async function collect() {
  const results = {};
  for (const s of SIGNALS) {
    try {
      const data = await wait(Promise.resolve().then(s.run));
      results[s.key] = { data, hash: await hash(s.stable(data)) };
    } catch (e) {
      results[s.key] = { error: e.message, hash: "unavailable" };
    }
  }
  const id = await hash(SIGNALS.map((s) => results[s.key].hash).join("|"));
  return { id, results };
}

// Contacts a third party, so call it only when the user asks
export async function lookupIp() {
  try {
    const r = await wait(fetch("https://ipapi.co/json/"));
    const j = await r.json();
    if (!r.ok || !j.ip) throw new Error("lookup refused");
    return { ip: j.ip, country: j.country_name, timeZone: j.timezone };
  } catch {
    const r = await wait(fetch("https://api.ipify.org?format=json"));
    return { ip: (await r.json()).ip };
  }
}
