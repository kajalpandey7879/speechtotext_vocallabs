# Live Speech Console

Small React app for the SDE Intern live coding prompt:

- Nhost email/password login and signup
- Protected dashboard route
- Browser microphone capture with realtime Deepgram transcription
- Server-side Deepgram WebSocket bridge so the API key stays out of the browser

## Run Locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:

   ```bash
   VITE_NHOST_REGION=your-nhost-region
   VITE_NHOST_SUBDOMAIN=your-nhost-subdomain
   DEEPGRAM_API_KEY=your-deepgram-api-key
   PORT=5173
   ```

3. Start the app:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:5173`, sign up or log in, then use the dashboard.

## What You Need

- A free Nhost project with email/password auth enabled
- The Nhost project region and subdomain
- A Deepgram API key
- Browser microphone permission

## Notes

The dashboard route is protected on the client with Nhost session state. For a production deployment, the `/api/deepgram/live` WebSocket should also verify the Nhost JWT server-side before opening a Deepgram stream.
