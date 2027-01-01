const TOPICS = [
  {
    title: "What is this code?",
    text: "A snapshot of your browser at one moment, written as text. You copy it, change how you browse, and paste it back to see what is different.",
  },
  {
    title: "What does the code contain?",
    points: [
      "Your fingerprint ID (all signals combined)",
      "One hash for each signal, such as graphics card, canvas, sound and fonts",
      "Your time zone, languages and date format",
      "The browsing method you ticked (VPN, incognito)",
      "Your public IP and country, only if IP check was ticked",
    ],
  },
  {
    title: "How does the test work?",
    ordered: true,
    points: [
      "Your browser reads each signal on your device.",
      "Each signal is turned into a hash, a short string that changes when the signal changes.",
      "When you press Compare, the page reads the current hashes and checks them against the ones in your code.",
      "Any hash that differs is marked Changed.",
    ],
  },
  {
    title: "What do the results mean?",
    points: [
      "Same: a website could still recognise you.",
      "Changed: something is different, but the matching signals can still link your visits.",
      "VPN: it should change your IP, not your device signals.",
      "Incognito: it forgets cookies and history, but your device stays the same.",
    ],
  },
  {
    title: "Is the code private?",
    text: "This site does not save it. It is gone when you close or reload the page unless you kept a copy. It is encoded, not encrypted, so anyone you give it to can read it.",
  },
];

export default function Guide() {
  return (
    <section className="verify" id="guide">
      <h2>How the test works</h2>
      <div className="docs">
        {TOPICS.map(({ title, text, points, ordered }) => {
          const List = ordered ? "ol" : "ul";
          return (
            <div key={title}>
              <h3>{title}</h3>
              {text && <p>{text}</p>}
              {points && <List>{points.map((p) => <li key={p}>{p}</li>)}</List>}
            </div>
          );
        })}
      </div>
    </section>
  );
}