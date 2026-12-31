import { useEffect, useState } from "react";
import { SIGNALS, collect, lookupIp } from "./fingerprint";
import FinalHash from "./FinalHash";

const KEY = "fp-baseline";

// 5x5 mirrored pattern drawn from the hash
function Identicon({ id }) {
  const hue = parseInt(id.slice(0, 3), 16) % 360;
  const cells = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++)
      if (parseInt(id[3 + y * 3 + Math.min(x, 4 - x)], 16) % 2)
        cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" />);
  return (
    <svg className="identicon" viewBox="-.5 -.5 6 6" role="img" aria-label="Pattern made from your fingerprint">
      <g fill={`hsl(${hue} 65% 48%)`}>{cells}</g>
    </svg>
  );
}

function Facts({ items }) {
  return (
    <dl>
      {items.map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>
      ))}
    </dl>
  );
}

function Line({ values, label }) {
  const max = Math.max(...values.map(Math.abs)) || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 300},${40 - (v / max) * 36}`).join(" ");
  return (
    <figure>
      <svg viewBox="0 0 300 80" className="chart" role="img" aria-label={label}>
        <polyline points={points} />
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function Visual({ name, d }) {
  if (name === "shader") return <img className="shader" src={d.image} alt="Pattern drawn by your GPU" />;
  if (name === "canvas") return <img className="drawing" src={d.image} alt="Canvas test drawing" />;
  if (name === "audio")
    return (
      <>
        <Line values={d.wave} label="Processed waveform (short slice)" />
        <Line values={d.envelope} label="Loudness over the first part of the tone" />
        <Facts items={[["Signature number", d.sum.toFixed(10)]]} />
      </>
    );
  if (name === "fonts")
    return (
      <>
        <p>{d.found.length} of {d.tested} tested fonts found</p>
        <div className="chips">{d.found.map((f) => <span key={f} style={{ fontFamily: `"${f}"` }}>{f}</span>)}</div>
      </>
    );
  if (name === "screen")
    return (
      <>
        <div className="monitor" style={{ aspectRatio: `${d.width} / ${d.height}`, width: `min(100%, 220px, ${(220 * d.width) / d.height}px)` }}>{d.width} × {d.height}</div>
        <Facts items={[["Pixel ratio", d.pixelRatio], ["Color depth", `${d.colorDepth} bit`], ["Wide color", d.wideColor ? "yes" : "no"], ["Touch points", d.touchPoints]]} />
      </>
    );
  if (name === "gpu") {
    const bars = [["Max texture", d.maxTextureSize, 32768], ["Max renderbuffer", d.maxRenderbufferSize, 32768], ["Vertex attributes", d.maxVertexAttribs, 32], ["Varying vectors", d.maxVaryingVectors, 32], ["Fragment uniforms", d.maxFragmentUniforms, 4096]];
    return (
      <>
        <p className="big">{d.renderer}</p>
        {bars.map(([label, v, max]) => (
          <div className="bar" key={label}>
            <span>{label}</span><meter min="0" max={max} value={v} /><b>{v}</b>
          </div>
        ))}
        <details><summary>{d.extensions.length} WebGL extensions</summary><p className="mono">{d.extensions.join(", ")}</p></details>
      </>
    );
  }
  if (name === "device")
    return (
      <>
        <div className="threads" aria-hidden="true">{Array.from({ length: Math.min(d.cpuThreads || 0, 64) }, (_, i) => <i key={i} />)}</div>
        <Facts items={[["CPU threads", d.cpuThreads], ["Memory (GB, rounded)", d.memoryGB], ["Platform", d.platform], ["User agent", d.userAgent]]} />
      </>
    );
  return <Facts items={Object.entries(d)} />;
}

const encode = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
function decode(code) {
  const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (!o.id || !o.hashes) throw new Error("bad code");
  return o;
}

function readSaved() {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
}

function Verify({ fp }) {
  const [ip, setIp] = useState(null);
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("Normal window, VPN off");
  const [code, setCode] = useState(readSaved);
  const [mine, setMine] = useState("");
  const [report, setReport] = useState(null);

  const snapshot = { id: fp.id, mode, ip, hashes: Object.fromEntries(SIGNALS.map((s) => [s.key, fp.results[s.key].hash])) };

  async function checkIp() {
    setStatus("Looking up your IP…");
    try {
      setIp(await lookupIp());
      setStatus("");
    } catch {
      setStatus("IP lookup was blocked or failed. Run the app on localhost, and check ad blockers. You can still compare the other signals.");
    }
  }

  async function save() {
    const text = encode(snapshot);
    setMine(text);
    setCode(text);
    try { localStorage.setItem(KEY, text); } catch { /* storage blocked */ }
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Snapshot saved and copied. Now turn on your VPN or open an incognito window.");
    } catch {
      setStatus("Snapshot saved. Select the code below and copy it.");
    }
  }

  function compare() {
    try {
      setReport({ old: decode(code), now: snapshot });
      setStatus("");
    } catch {
      setReport(null);
      setStatus("That code is not valid. Copy the whole snapshot code and paste it again.");
    }
  }

  let verdict;
  if (report) {
    const { old, now } = report;
    const same = SIGNALS.filter((s) => old.hashes[s.key] === now.hashes[s.key]).length;
    const ipText = !old.ip || !now.ip
      ? "IP not compared. Check your IP before saving and before comparing."
      : old.ip.ip === now.ip.ip
        ? "Your IP did not change. If the VPN is on, it is not covering this browser."
        : "Your IP changed, so sites see a different network address.";
    verdict = (
      <div className="report">
        <h3>{old.id === now.id ? "Your fingerprint is the same" : "Your fingerprint changed"}</h3>
        <p>{same} of {SIGNALS.length} signals match. {ipText}</p>
        {now.ip?.timeZone && now.ip.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone && (
          <p>Your IP suggests {now.ip.timeZone}, but your browser says {Intl.DateTimeFormat().resolvedOptions().timeZone}. Sites can notice this mismatch.</p>
        )}
        <table>
          <thead><tr><th>Signal</th><th>{old.mode}</th><th>{now.mode}</th><th>Result</th></tr></thead>
          <tbody>
            {[["Public IP", old.ip?.ip, now.ip?.ip], ...SIGNALS.map((s) => [s.title, old.hashes[s.key]?.slice(0, 8), now.hashes[s.key]?.slice(0, 8)])].map(([t, a, b]) => (
              <tr key={t}>
                <td>{t}</td><td className="mono">{a || "not checked"}</td><td className="mono">{b || "not checked"}</td>
                <td>{!a || !b ? "skipped" : a === b ? <mark className="same">same</mark> : <mark className="diff">changed</mark>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="verify" id="verify">
      <h2>Test it with a VPN or incognito</h2>
      <ol>
        <li>Here, check your IP and save a snapshot.</li>
        <li>Turn on your VPN, or open this page in an incognito window. Copy the page address to do that.</li>
        <li>Check your IP again, paste the snapshot code and compare.</li>
      </ol>
      <label>What is this run?
        <select value={mode} onChange={(e) => { setMode(e.target.value); setReport(null); }}>
          {["Normal window, VPN off", "Normal window, VPN on", "Incognito, VPN off", "Incognito, VPN on"].map((m) => <option key={m}>{m}</option>)}
        </select>
      </label>
      <div className="row">
        <button onClick={checkIp}>Check my public IP</button>
        <span>{ip ? `${ip.ip}${ip.country ? `, ${ip.country}` : ""}` : "Sends a request to ipapi.co (or ipify.org)."}</span>
      </div>
      <div className="row"><button onClick={save}>Save snapshot</button></div>
      {mine && <textarea readOnly rows="3" value={mine} aria-label="Your snapshot code" onFocus={(e) => e.target.select()} />}
      <label>Snapshot to compare against
        <textarea rows="3" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste the code from your first run" />
      </label>
      <div className="row"><button className="primary" onClick={compare} disabled={!code.trim()}>Compare with this run</button></div>
      <p role="status">{status}</p>
      {verdict}
    </section>
  );
}

export default function App() {
  const [fp, setFp] = useState(null);
  const run = () => { setFp(null); collect().then(setFp); };
  useEffect(run, []);
  // screen values change on resize, zoom or device emulation, so read them again
  useEffect(() => {
    let timer;
    let latest = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const mine = ++latest;
        collect().then((next) => mine === latest && setFp(next));
      }, 500);
    };
    addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); };
  }, []);

  if (!fp) return <main><p className="loading">Reading your browser…</p></main>;

  return (
    <main>
      <header>
        <Identicon id={fp.id} />
        <div>
          <h1>Your browser fingerprint</h1>
          <p className="mono id">{fp.id}</p>
          <p>Websites can combine these details to recognize you without cookies. Everything below is worked out on your device. Your IP is looked up only if you ask.</p>
          <div className="row"><a className="button" href="#final">Copy and compare</a><a className="button" href="#verify">Test VPN and incognito</a><button onClick={run}>Read again</button></div>
        </div>
      </header>
      <div className="grid">
        {SIGNALS.map((s) => {
          const r = fp.results[s.key];
          return (
            <article key={s.key}>
              <h2>{s.title}</h2>
              <code>{r.hash.slice(0, 12)}</code>
              <p>{s.what}</p>
              {r.error ? <p className="big">Not available: {r.error}</p> : <Visual name={s.key} d={r.data} />}
              <p className="why"><b>Why it identifies you:</b> {s.why}</p>
            </article>
          );
        })}
      </div>
      <FinalHash fp={fp} />
      <Verify fp={fp} />
    </main>
  );
}