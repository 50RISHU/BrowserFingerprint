import { useState } from "react";
import { SIGNALS, lookupIp } from "./fingerprint";

const KEY = "fp-baseline";

const encode = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
function decode(code) {
  const o = JSON.parse(decodeURIComponent(escape(atob(code.replace(/\s/g, "")))));
  if (!o.id || !o.hashes) throw new Error("bad code");
  return o;
}
function readSaved() {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
}
const describe = (vpn, incognito) =>
  `${incognito ? "Incognito" : "Normal window"}, VPN ${vpn ? "on" : "off"}`;

function Toggle({ label, checked, onChange }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function Report({ olds, now }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const ipState = (old) => (!old.ip || !now.ip ? "Not checked" : old.ip.ip === now.ip.ip ? "Same" : "Changed");
  const badge = (state) =>
    state === "Not checked" ? state : <mark className={state === "Same" ? "same" : "diff"}>{state}</mark>;

  return (
    <div className="report" role="status">
      {olds.map((old, i) => {
        const changed = SIGNALS.filter((s) => old.hashes[s.key] !== now.hashes[s.key]);
        const same = old.id === now.id;
        return (
          <div key={i} className={same ? "result good" : "result bad"}>
            <h3>Code {i + 1} ({old.mode}): {same ? "same fingerprint" : "fingerprint changed"}</h3>
            <p>
              {same
                ? "You can still be recognised."
                : `Changed: ${changed.map((s) => s.title).join(", ") || "the way the ID is calculated"}.`}
            </p>
            {now.mode.includes("VPN on") && old.mode.includes("VPN off") && ipState(old) === "Same" && (
              <p>Your IP did not change, so the VPN is not covering this browser.</p>
            )}
          </div>
        );
      })}
      {now.ip?.timeZone && now.ip.timeZone !== zone && (
        <p className="hint">Your IP points to {now.ip.timeZone}, but your browser says {zone}. Websites can notice this.</p>
      )}
      <p className="hint">Each column is compared with this run: {now.mode}.</p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Signal</th>
              {olds.map((old, i) => <th key={i}>Code {i + 1}<small>{old.mode}</small></th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>IP address</td>
              {olds.map((old, i) => <td key={i}>{badge(ipState(old))}</td>)}
            </tr>
            {SIGNALS.map((s) => (
              <tr key={s.key}>
                <td>{s.title}</td>
                {olds.map((old, i) => <td key={i}>{badge(old.hashes[s.key] === now.hashes[s.key] ? "Same" : "Changed")}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Verify({ fp }) {
  const [step, setStep] = useState(() => (readSaved() ? 2 : 1));
  const [vpn, setVpn] = useState(false);
  const [incognito, setIncognito] = useState(false);
  const [useIp, setUseIp] = useState(true);
  const [mine, setMine] = useState("");
  const [inputs, setInputs] = useState(() => [readSaved()]);
  const [report, setReport] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  // any change makes the old code and result out of date
  const reset = () => { setMine(""); setReport(null); setMessage(""); };
  const change = (set) => (value) => { set(value); reset(); };

  async function snapshot() {
    let ip = null;
    if (useIp) {
      try { ip = await lookupIp(); } catch { setMessage("Could not read your IP (an ad blocker can cause this). Everything else was checked."); }
    }
    return {
      id: fp.id,
      mode: describe(vpn, incognito),
      ip,
      hashes: Object.fromEntries(SIGNALS.map((s) => [s.key, fp.results[s.key].hash])),
    };
  }

  async function create() {
    setBusy(true);
    reset();
    const code = encode(await snapshot());
    setMine(code);
    setInputs((list) => [code, ...list.slice(1)]);
    try { localStorage.setItem(KEY, code); } catch { /* storage blocked */ }
    setBusy(false);
  }

  async function copy(code) {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Copied. Change your VPN or window, then paste it in step 2.");
    } catch {
      setMine(code);
      setMessage("Could not copy automatically. Select the code below and copy it.");
    }
  }

  const setCode = (i, value) => { setInputs(inputs.map((v, j) => (j === i ? value : v))); reset(); };

  async function compare() {
    reset();
    const olds = [];
    for (const [i, text] of inputs.entries()) {
      if (!text.trim()) continue;
      try {
        olds.push(decode(text));
      } catch {
        return setMessage(`Code ${i + 1} is not complete. Copy it again and paste all of it.`);
      }
    }
    setBusy(true);
    const now = await snapshot();
    setReport({ olds, now });
    setBusy(false);
  }

  // code for this run, so it can be pasted into a later one
  async function copyCurrent() {
    await copy(encode(report.now));
  }

  const options = (
    <fieldset disabled={busy}>
      <legend>How are you browsing right now?</legend>
      <Toggle label="VPN is on" checked={vpn} onChange={change(setVpn)} />
      <Toggle label="Incognito / private window" checked={incognito} onChange={change(setIncognito)} />
      <Toggle label="Also check my IP (asks ipapi.co or ipify.org)" checked={useIp} onChange={change(setUseIp)} />
    </fieldset>
  );

  return (
    <section className="verify" id="verify">
      <div>
        <h2>Can a VPN or incognito hide you?</h2>
        <p className="hint">Take a code now, change how you browse, then compare. It takes about a minute.</p>
      </div>

      <div className="steps">
        {[[1, "Get your code", "Before the change"], [2, "Compare", "After the change"]].map(([n, title, sub]) => (
          <button key={n} aria-pressed={step === n} disabled={busy} onClick={() => { setStep(n); setMessage(""); }}>
            <b>{n}</b>
            <span>{title}<small>{sub}</small></span>
          </button>
        ))}
      </div>

      {step === 1 ? (
        <>
          <ol>
            <li>Start in a normal window with your VPN off.</li>
            <li>Press <b>Create my code</b>, then <b>Copy code</b>.</li>
            <li>Keep it, then turn on your VPN or open this page in an incognito window.</li>
          </ol>
          {options}
          {!mine ? (
            <button className="primary" onClick={create} disabled={busy}>{busy ? "Checking…" : "Create my code"}</button>
          ) : (
            <>
              <div className="row">
                <button className="primary" onClick={() => copy(mine)}>Copy code</button>
                <button onClick={() => { setStep(2); setMessage(""); }}>Next step</button>
              </div>
              <details>
                <summary>Show code</summary>
                <textarea readOnly rows="4" value={mine} aria-label="Your code" onFocus={(e) => e.target.select()} />
              </details>
            </>
          )}
        </>
      ) : (
        <>
          <ol>
            <li>Make your change first: VPN on, incognito, or both.</li>
            <li>Paste the code from step 1. Incognito starts empty, so you need to paste it there.</li>
            <li>To compare more setups at once, press <b>Add another code</b>.</li>
            <li>Tick what is on now, then press <b>Compare</b>.</li>
          </ol>
          {inputs.map((value, i) => (
            <div className="codebox" key={i}>
              <label className="field">
                Code {i + 1}
                <textarea rows="3" value={value} disabled={busy} onChange={(e) => setCode(i, e.target.value)} placeholder="Paste here (Ctrl+V or Cmd+V)" />
              </label>
              {inputs.length > 1 && (
                <button disabled={busy} onClick={() => { setInputs(inputs.filter((_, j) => j !== i)); reset(); }}>Remove code {i + 1}</button>
              )}
            </div>
          ))}
          {inputs.length < 3 && <button disabled={busy} onClick={() => { setInputs([...inputs, ""]); reset(); }}>+ Add another code</button>}
          {options}
          <button className="primary" onClick={compare} disabled={busy || !inputs.some((v) => v.trim())}>{busy ? "Checking…" : "Compare"}</button>
        </>
      )}

      {message && <p role="status">{message}</p>}
      {step === 2 && report && (
        <>
          <Report {...report} />
          <button onClick={copyCurrent}>Copy this run&apos;s code</button>
          {mine && <textarea readOnly rows="3" value={mine} aria-label="This run's code" onFocus={(e) => e.target.select()} />}
        </>
      )}
    </section>
  );
}