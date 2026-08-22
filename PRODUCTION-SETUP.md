# Manogue & Lane Analytics — Production 4

## IMPORTANT: exact GitHub structure

After extracting this ZIP, upload the CONTENTS of the extracted folder to the ROOT
of your GitHub repository.

Your GitHub repository must visibly look like:

MANOGUE-LANE-ANALYTICS/
├── worker.js
├── wrangler.jsonc
├── README.md
├── PRODUCTION-SETUP.md
├── UPLOAD-THIS-FOLDER-CONTENTS.txt
├── .gitignore
├── .env.example
└── public/
    ├── index.html
    ├── 404.html
    ├── _headers
    ├── _redirects
    ├── robots.txt
    ├── sitemap.xml
    ├── manifest.webmanifest
    ├── manogue-lane-logo.png
    ├── favicon-192.png
    ├── favicon-512.png
    └── privacy/
        └── index.html

If GitHub does NOT show a `public` folder at the root, Cloudflare will fail with:

"The directory specified by assets.directory does not exist"

## Cloudflare build settings

Build command:
None

Deploy command:
npx wrangler deploy

Root directory:
/

## What Cloudflare should detect

Main Worker:
./worker.js

Static asset directory:
./public

Asset binding:
ASSETS

API Worker-first route:
/api/*

## Email environment variables

This version still uses the Resend backend already built into `worker.js`.

After the deployment succeeds, add in Cloudflare Variables & Secrets:

RESEND_API_KEY
- Type: Secret
- Value: your real Resend API key

CONTACT_TO
- Type: Text
- Value: contact@manoguelane.com

CONTACT_FROM
- Type: Text
- Value: Manogue & Lane Website <website@notifications.manoguelane.com>

Optional:
TURNSTILE_SECRET_KEY
- Type: Secret
- Add after Turnstile is configured

Do NOT commit real API keys to GitHub.

## Resend requirement

Before the contact form can send:
1. Verify notifications.manoguelane.com in Resend.
2. Add the DNS records Resend provides to Cloudflare DNS.
3. Create a Resend API key.
4. Put the API key in Cloudflare as RESEND_API_KEY.

## Google Group requirement

The form ultimately sends to:

contact@manoguelane.com

Your Google Group must:
- allow external senders
- include the intended team members
- be configured so members receive messages

## Final flow

Website visitor
→ manoguelane.com
→ POST /api/contact
→ worker.js
→ Resend
→ contact@manoguelane.com
→ Google Group members

## Before launch

Verify:
- latest GitHub deployment succeeds
- manoguelane.com loads
- /privacy/ loads
- contact form submits
- email arrives at the Google Group
- replying to the notification addresses the visitor's submitted email
