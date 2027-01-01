# Browser fingerprint viewer

A React app that shows what your browser reveals about your device, explains each signal, and lets you test whether a VPN or incognito mode changes it.

## Features

- Visual card for each signal, with a short explanation
- A 64-character fingerprint ID and a pattern drawn from it
- Copy-paste test that compares up to 3 earlier runs with the current one
- Built-in "How the test works" guide
- Responsive layout with light and dark themes
- No backend, database, cookies or local storage

## Installation

### Prerequisites

- [Node.js](https://nodejs.org) 20.19+ or 22.12+ (npm is included)
- [Git](https://git-scm.com), only if you clone the repository
- A modern browser with WebGL

Check your versions:

    node -v
    npm -v

### 1. Get the code

    git clone https://github.com/50RISHU/BrowserFingerprint
    cd BrowserFingerprint

Or download the ZIP, extract it and open a terminal in the extracted folder (the one containing `package.json`).

### 2. Install dependencies

    npm install

### 3. Start the development server

    npm run dev

Open the address shown in the terminal, usually http://localhost:5173. Press `Ctrl+C` to stop the server.

## Signals

| Signal | How it is read | What goes into the ID |
|---|---|---|
| Shader render | WebGL draws a fixed pattern and reads the pixels | Pixel values |
| Graphics card | WebGL renderer, vendor, limits, extensions | All of these |
| Canvas drawing | Text, emoji and shapes on a 2D canvas | Rendered image |
| Sound processing | `OfflineAudioContext` with oscillator and compressor (silent, no microphone) | Output samples |
| Installed fonts | Text width measured against 32 font names | Fonts detected |
| Screen | Size, pixel ratio, color, touch | Color depth and wide color only |
| Device and browser | CPU threads, memory, platform, user agent | All of these |
| Time and language | Time zone, languages, date format | All of these |
| Math engine | Results of selected `Math` functions | All of these |

## How the fingerprint ID is made

1. Each signal is read in the browser.
2. The values listed above are hashed with SHA-256.
3. The 9 signal hashes are joined in a fixed order and hashed again.

The result is the ID. **Your IP address is not part of it.**

`crypto.subtle` needs HTTPS or localhost. Without it the app falls back to a weaker hash, so IDs from the two cases will not match.

## VPN and incognito test

1. In a normal window with the VPN off, open **step 1**, tick what is on and press **Create my code**.
2. Press **Copy code** and paste it into a note. The app does not save it.
3. Turn on the VPN, or open the site in an incognito window.
4. Open **step 2**, paste the code, tick what is on and press **Compare**.

The VPN and incognito checkboxes are labels that you set yourself. The app does not detect either one.

### What the code contains

| Item | Notes |
|---|---|
| Fingerprint ID | Does not include the IP |
| One hash per signal | Used to show which signals changed |
| Time zone, languages, date format | Used to show old and new values |
| Browsing method | From your checkboxes |
| Public IP, country, IP time zone | Only if the IP check is on and succeeds. The fallback service returns the IP only |

The code is Base64-encoded JSON. It is **not encrypted**, so anyone who has it can read it.

The two codes are not compared as text. The app decodes each one and compares the ID, signal hashes and IP separately.

### Reading the result

| Result | Meaning |
|---|---|
| Fingerprint is the same | A website could still recognise this browser |
| Fingerprint changed | At least one signal differs. Matching signals may still link the visits |
| IP address: Changed | Your network address is different, as expected with a VPN |
| IP address: Not checked | One of the runs has no IP |

## Privacy

- Signals are read and hashed on your device and are not sent anywhere by the app.
- Nothing is saved in the browser.
- The IP check sends a request to [ipapi.co](https://ipapi.co), with [ipify](https://www.ipify.org) as a fallback. It is **on by default** and runs when you press **Create my code** or **Compare**. Untick it to skip it.
- Your hosting provider may keep its own access logs.

If you add analytics or store fingerprints, tell visitors and get consent where the law requires it.

## Limitations

- The ID can change after browser, driver or operating system updates.
- Identical devices can share an ID.
- Browsers with anti-fingerprinting protection may hide or randomise values.
- Choosing a device preset in DevTools changes the user agent and platform, so the ID can change.
- Server-side signals such as TLS fingerprints and HTTP header order are not collected.
- IP services are free third parties and can be rate limited or blocked.