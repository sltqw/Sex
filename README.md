# Minimal Call

A small real-time room chat with peer-to-peer audio/video calling.

## Run locally
1. Install Node.js 20 or newer.
2. In this folder run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in two browser windows/devices.

## Deploy to Render
1. Upload this project to a GitHub repository.
2. In Render choose **New + → Web Service** and connect the repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`.
4. Deploy and open the generated `https://...onrender.com` URL.

`render.yaml` is included for Blueprint deployment.

## Notes
- Camera/microphone require HTTPS, so use the Render HTTPS URL or localhost.
- Calls use WebRTC. For best connectivity across different networks, configure a TURN server in `public/app.js` by adding its ICE server credentials to `RTCPeerConnection`. The default public STUN server may not connect through every restrictive network.
- Rooms are temporary and disappear when everyone leaves. Messages are not stored.
- This starter app has no account system or moderation dashboard. Do not share sensitive personal information in rooms.
