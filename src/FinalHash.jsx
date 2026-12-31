import { useEffect, useRef, useState } from "react";
import { SIGNALS } from "./fingerprint";

const HEX = "0123456789abcdef";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// counts from 0 to `end`, one step every `ms`; restarts when `run` changes
function useTicker(end, ms, run) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (still()) return setN(end);
    setN(0);
    let i = 0;
    const t = setInterval(() => {
      setN(++i);
      if (i >= end) clearInterval(t);
    }, ms);
    return () => clearInterval(t);
  }, [end, ms, run]);
  return n;
}

function HowItIsMade({ fp }) {
  const [run, setRun] = useState(0);
  const total = SIGNALS.length + 18;
  const step = useTicker(total, 220, run);
  const mixing = step > SIGNALS.length && step < total;
  const shown = Math.max(0, step - SIGNALS.length - 2) * 4;
  const text = [...fp.id]
    .map((ch, i) => (i < shown ? ch : mixing ? HEX[(i * 7 + step * 5) % 16] : "·"))
    .join("");
  const caption =
    step <= SIGNALS.length ? "1. Each signal is turned into its own hash."
    : step < total ? "2. The nine hashes are joined in order and run through SHA-256."
    : "3. The result is your fingerprint: 64 characters.";

  return (
    <>
      <div className="flow">
        {SIGNALS.map((s, i) => (
          <div key={`${run}-${s.key}`} className={i < step ? "node on" : "node"}>
            <span>{s.title}</span>
            <code>{fp.results[s.key].hash.slice(0, 8)}</code>
          </div>
        ))}
      </div>
      <div className={mixing ? "pipe on" : "pipe"} aria-hidden="true"><i /><i /><i /></div>
      <div className={mixing ? "mixer on" : "mixer"}>SHA-256</div>
      <output className="final" aria-label={`Fingerprint ${fp.id}`}>{text}</output>
      <p>{caption}</p>
      <div className="row"><button onClick={() => setRun(run + 1)}>Play again</button></div>
    </>
  );
}

function Match({ mine, theirs, run }) {
  const n = useTicker(64, 30, run);
  const same = [...mine].filter((c, i) => c === theirs[i]).length;
  return (
    <div className="match">
      <div className="cells" aria-hidden="true">
        {[...mine].map((c, i) => (
          <span key={i} className={i < n ? (c === theirs[i] ? "hit" : "miss") : ""}>
            <b>{c}</b><b>{theirs[i]}</b>
          </span>
        ))}
      </div>
      {n >= 64 && (
        <div className={mine === theirs ? "result good" : "result bad"} role="status">
          <h3>{mine === theirs ? "✓ Match" : "✕ No match"}</h3>
          <p>
            {mine === theirs
              ? "All 64 characters are the same, so all nine signals are the same as when that fingerprint was made."
              : `Only ${same} of 64 positions agree, which is about what chance gives. A change in even one signal rewrites the whole hash, so use the snapshot test below to find which one changed.`}
          </p>
        </div>
      )}
    </div>
  );
}

export default function FinalHash({ fp }) {
  const [copied, setCopied] = useState("");
  const [input, setInput] = useState("");
  const [check, setCheck] = useState(null);
  const [error, setError] = useState("");
  const field = useRef(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(fp.id);
      setCopied("Copied ✓");
    } catch {
      field.current.select();
      setCopied("Selected. Press Ctrl+C or Cmd+C");
    }
    setTimeout(() => setCopied(""), 2500);
  }

  function compare(e) {
    e.preventDefault();
    const value = input.replace(/\s/g, "").toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(value)) {
      setCheck(null);
      return setError(`A fingerprint has 64 characters, using 0-9 and a-f. You entered ${value.length}.`);
    }
    setError("");
    setCheck({ value, run: (check?.run || 0) + 1 });
  }

  return (
    <section className="verify" id="final">
      <h2>Your final fingerprint</h2>
      <div className="row">
        <input ref={field} className="hashfield" readOnly value={fp.id} aria-label="Your fingerprint" onFocus={(e) => e.target.select()} />
        <button className="primary" onClick={copy}>{copied || "Copy"}</button>
      </div>
      <HowItIsMade fp={fp} />
      <h2>Compare a fingerprint</h2>
      <p>Paste one you saved earlier, for example from before you turned on a VPN or from a normal window.</p>
      <form className="row" onSubmit={compare}>
        <input className="hashfield" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste your 64-character fingerprint" aria-label="Fingerprint to compare" spellCheck="false" />
        <button className="primary" type="submit">Compare</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {check && <Match mine={fp.id} theirs={check.value} run={check.run} />}
    </section>
  );
}
