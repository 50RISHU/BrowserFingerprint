import { useState } from "react";
import { SIGNALS, lookupIp } from "./fingerprint";

const encode = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
function decode(code) {
  const o = JSON.parse(decodeURIComponent(escape(atob(code.replace(/\s/g, "")))));
  if (!o.id || !o.hashes) throw new Error("bad code");
  return o;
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

const NAMES = { timeZone: "Time zone", languages: "Languages", dateFormat: "Date format" };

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
        const values = ["timeZone", "languages", "dateFormat"].filter(
          (k) => old.locale && old.locale[k] !== now.locale[k]
        );
        return (
          <article key={i} className={same ? "card good" : "card bad"}>
            <h3>Code {i + 1} details</h3>
            <dl>
              <div><dt>Browsing method</dt><dd>{old.mode}</dd></div>
              <div><dt>Status</dt><dd><b>{same ? "Fingerprint is the same" : "Fingerprint changed"}</b></dd></div>
              <div><dt>Changed</dt><dd>{changed.map((s) => s.title).join(", ") || (same ? "Nothing" : "Only how the ID is calculated")}</dd></div>
              {values.map((k) => (
                <div key={k}><dt>{NAMES[k]}</dt><dd>{old.locale[k]} → {now.locale[k]}</dd></div>
              ))}
              <div><dt>IP address</dt><dd>{ipState(old)}</dd></div>
            </dl>
            <h4>Compared with (this window)</h4>
            <dl>
              <div><dt>Browsing method</dt><dd>{now.mode}</dd></div>
            </dl>
            <p>
              <b>What it means: </b>
              {same
                ? "A website could still recognise you as the same visitor."
                : `${SIGNALS.length - changed.length} of ${SIGNALS.length} signals still match, so a website may still be able to link both visits.`}
            </p>
            {now.mode.includes("VPN on") && old.mode.includes("VPN off") && ipState(old) === "Same" && (
              <p>Your IP did not change, so the VPN is not covering this browser.</p>
            )}
          </article>
        );
      })}
      {now.ip?.timeZone && now.ip.timeZone !== zone && (
        <p className="hint">Your IP points to {now.ip.timeZone}, but your browser says {zone}. Websites can notice this.</p>
      )}
      <h3>Signal by signal</h3>
      <p className="hint">"Same" means that signal matches this window.</p>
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
  const [step, setStep] = useState(1);
  const [vpn, setVpn] = useState(false);
  const [incognito, setIncognito] = useState(false);
  const [useIp, setUseIp] = useState(true);
  const [mine, setMine] = useState("");
  const [inputs, setInputs] = useState([""]);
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
      locale: fp.results.locale.data,
      hashes: Object.fromEntries(SIGNALS.map((s) => [s.key, fp.results[s.key].hash])),
    };
  }

  async function create() {
    setBusy(true);
    reset();
    const code = encode(await snapshot());
    setMine(code);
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
        <p className="hint">Save a code of how you look now, change how you browse, then compare the two.</p>
      </div>

      <div className="steps">
        {[[1, "Save a code", "Before you change"], [2, "Compare", "After you change"]].map(([n, title, sub]) => (
          <button key={n} aria-pressed={step === n} disabled={busy} onClick={() => { setStep(n); setMessage(""); }}>
            <b>{n}</b>
            <span>{title}<small>{sub}</small></span>
          </button>
        ))}
      </div>

      {step === 1 ? (
        <>
          <ol>
            <li><b>Start normal:</b> use a normal window with your VPN off.</li>
            <li><b>Create:</b> tick what is on, then press <b>Create my code</b>.</li>
            <li><b>Copy:</b> press <b>Copy code</b> and paste it into a note. This site does not save it.</li>
            <li><b>Change:</b> turn on your VPN, or open this page in an incognito window.</li>
            <li><b>Continue:</b> open <b>step 2</b> there.</li>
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
            <li><b>Paste:</b> put the code from your note into <b>Code 1</b>.</li>
            <li><b>Tick:</b> mark what is on in this window.</li>
            <li><b>Compare:</b> press <b>Compare</b> and read the result below.</li>
          </ol>
          <p className="hint">To compare more than one setup, press <b>Add another code</b> (up to 3).</p>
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