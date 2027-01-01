# Browser fingerprint viewer

Shows the signals your browser exposes, with visuals and explanations, and compares runs across VPN and incognito.

## Run

    npm install
    npm run dev

Open the localhost address Vite prints. To deploy, run `npm run build` and host the `dist` folder over HTTPS.

## Privacy

Signals are computed in the browser. "Check my public IP" contacts ipapi.co, falling back to api.ipify.org. Nothing is saved in the browser; snapshot codes move only by copy and paste.