require('dotenv').config();
const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));

const origins = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
if (!origins.length && process.env.NODE_ENV === 'production') {
  console.error('Set ALLOWED_ORIGIN in production.'); process.exit(1);
}
app.use(cors({ origin: origins.length ? origins : true }));

const PDF_PATH = path.resolve(process.env.PDF_PATH || './pdfs/golden-spoon-guide.pdf');
const CSV_PATH = path.resolve('./subscribers.csv');
const live = !!process.env.SMTP_HOST;
const transporter = live
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : nodemailer.createTransport({ jsonTransport: true }); // test mode: nothing is sent

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const csvCell = s => { s = String(s); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function saveSubscriber(first, last, email) {
  if (!fs.existsSync(CSV_PATH)) fs.writeFileSync(CSV_PATH, 'date,first_name,last_name,email\n');
  const known = fs.readFileSync(CSV_PATH, 'utf8').toLowerCase().includes(',"' + email.toLowerCase() + '"');
  if (!known) fs.appendFileSync(CSV_PATH, [new Date().toISOString(), csvCell(first), csvCell(last), csvCell(email)].join(',') + '\n');
}

app.get('/health', (_req, res) => res.json({ ok: true, mode: live ? 'live' : 'test' }));

app.post('/api/subscribe', rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }), async (req, res) => {
  const b = req.body || {};
  if (b.company) return res.json({ ok: true }); // honeypot: bots fill this hidden field
  const first = String(b.first_name || '').trim().slice(0, 60);
  const last = String(b.last_name || '').trim().slice(0, 60);
  const email = String(b.email || '').trim().slice(0, 120);
  if (!first || !last) return res.status(400).json({ error: 'Enter your first and last name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!fs.existsSync(PDF_PATH)) { console.error('PDF not found:', PDF_PATH); return res.status(500).json({ error: 'Something went wrong. Please try again later.' }); }

  try {
    saveSubscriber(first, last, email);
    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: email,
      subject: `${first}, your free recipe guide is here`,
      text: `Hi ${first},\n\nThanks for joining Golden Spoon Weekly. Your free recipe guide is attached.\n\nHappy cooking!\nGolden Spoon`,
      html: `<p>Hi ${esc(first)},</p><p>Thanks for joining Golden Spoon Weekly. Your free recipe guide is attached to this email.</p><p>Happy cooking!<br>Golden Spoon</p>`,
      attachments: [{ filename: 'Golden-Spoon-Recipe-Guide.pdf', path: PDF_PATH }],
    });
    if (!live) console.log('[test mode] email NOT sent. To:', email, '| Subject:', JSON.parse(info.message).subject);
    res.json({ ok: true });
  } catch (err) {
    console.error('Send failed:', err.message);
    res.status(500).json({ error: 'We could not send the email. Please try again in a few minutes.' });
  }
});

app.listen(process.env.PORT || 3000, () => console.log(`Golden Spoon server running (${live ? 'live' : 'test'} mode)`));
