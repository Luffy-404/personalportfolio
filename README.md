# Prince Das Portfolio

A Next.js portfolio showcasing projects, experience, technology skills, and a personal Listening Room.

## Technology and features

Built with Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion, Three.js and React Three Fiber. The site includes responsive project and About pages, scroll reveals, an interactive artwork-based gramophone synchronized with the Listening Room audio player, and a Resend-powered contact form with INR and USD budget options.

## Local setup

Requires Node.js 20 or newer and npm.

```bash
npm ci
```

Copy `.env.example` to `.env.local` and configure the server-only values:

```dotenv
NEXT_PUBLIC_SITE_URL=https://your-domain.example
RESEND_API_KEY=your_resend_api_key
CONTACT_RECIPIENT_EMAIL=recipient@example.com
CONTACT_FROM_EMAIL=onboarding@resend.dev
```

Never commit real credentials or private environment files.

```bash
npm run dev    # development server
npm run lint   # TypeScript checks
npm run build  # production build
npm run start  # serve production build
```

## Deployment

Deploy as a Node-compatible Next.js application with the environment variables configured on the server. Set `NEXT_PUBLIC_SITE_URL` to the public site URL. The contact endpoint requires a Resend API key and recipient address; use a sending-only key where possible. Resend's `onboarding@resend.dev` sender is intended for initial testing. Before sending from your own address, add and verify a sending domain in Resend and configure its required DNS records, then set `CONTACT_FROM_EMAIL` to an address on that verified domain.

Contact submissions use a best-effort in-memory limit of three per IP in 15 minutes. Limits are not shared across serverless instances and reset on restart. Configure the hosting proxy to overwrite forwarded IP headers; otherwise those headers can be spoofed. Requests without a valid reported IP share one bucket.
