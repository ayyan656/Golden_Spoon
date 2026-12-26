# Golden Spoon PDF server

When someone fills the funnel form, this server emails them your PDF and saves their details to `subscribers.csv`.

## Setup
1. Put your PDF at `pdfs/golden-spoon-guide.pdf` (or change `PDF_PATH`).
2. `npm install`
3. Copy `.env.example` to `.env` and fill it in.
4. `npm start`
5. Test: `curl -X POST localhost:3000/api/subscribe -H "Content-Type: application/json" -d '{"first_name":"Ayyan","last_name":"Naveed","email":"you@example.com"}'`

With `SMTP_HOST` empty the server runs in test mode and only prints the email in the terminal.

## SMTP
- Gmail: turn on 2-step verification, create an App Password, use `smtp.gmail.com`, port 465. Fine for testing (about 500 emails a day).
- For real traffic use Brevo, Resend, Zoho or Amazon SES. Verify your sending domain (SPF and DKIM) so emails don't land in spam.

## Deploy
Host it on Render, Railway, Fly.io or a VPS. Set the same variables from `.env` in the host's settings, set `NODE_ENV=production`, and set `ALLOWED_ORIGIN` to your funnel page's address. Then put the server's public address in the HTML page (`ENDPOINT`).
`subscribers.csv` is a plain file. On hosts that wipe disk on redeploy, use a persistent disk or move this to MongoDB.

## Weekly newsletter
This server only sends the PDF. Weekly emails need an unsubscribe link and your postal address in every message (CAN-SPAM). Use a sender like Brevo or MailerLite for that, rather than sending manually from this file.
