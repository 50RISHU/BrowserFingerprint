import { useEffect, useState } from "react";
import { SIGNALS, collect } from "./fingerprint";
import Verify from "./verify";
import Guide from "./Guide";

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
          <div className="row"><a className="button" href="#verify">Test VPN and incognito</a><a href="#guide">How it works</a><button onClick={run}>Read again</button></div>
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
      <Guide />
      <Verify fp={fp} />
    </main>
  );
}