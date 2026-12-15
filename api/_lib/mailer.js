// api/_lib/mailer.js
// Sends sign-in codes through Google's SMTP server (Gmail).
// Needs GMAIL_USER (the Gmail or Google Workspace address that sends) and
// GMAIL_APP_PASSWORD (a 16-character App Password; the account needs 2-Step Verification).
// Optional MAIL_FROM_NAME (defaults to "SSR Bullion").
//
// Speed: connecting to Gmail (network, encryption, login) takes most of the sending time.
// preconnect() opens and logs in ahead of time (when the sign-in page loads, and at the very
// start of "Send code", while the database work runs), so sending the code only has to
// hand over the message. If that early connection isn't ready or has gone stale, the code
// is sent over a fresh connection instead.

// The early connection is opened at the start of "Send code" and used within that same
// request. It is never kept between requests: Vercel pauses the server between requests,
// and a connection left open over a pause can go silently dead.
const WARM_MAX_AGE_MS = 30 * 1000;
// Never wait long on the early connection: if it hasn't sent within this time, give up on it
// and send over a fresh connection.
const WARM_SEND_TIMEOUT_MS = 4000;

const { buildLoginCodeEmail } = require('./email-templates');
const LOGO = require('./email-logo');

let transport = null;
let testTransport = null;
let warm = null; // { conn, ready: Promise<conn>, createdAt }

function isMailConfigured() {
  return Boolean(testTransport || (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD));
}

function credentials() {
  return {
    user: process.env.GMAIL_USER,
    pass: String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '')
  };
}

// Host settings can be overridden for testing against a local SMTP server.
function smtpOptions() {
  const testHost = process.env.SMTP_TEST_HOST;
  return {
    host: testHost || 'smtp.gmail.com',
    port: testHost ? Number(process.env.SMTP_TEST_PORT || 2525) : 465,
    secure: !testHost,
    ignoreTLS: Boolean(testHost),
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 15000
  };
}

function getTransport() {
  if (testTransport) return testTransport;
  if (!transport) {
    const nodemailer = require('nodemailer');
    transport = nodemailer.createTransport(Object.assign(smtpOptions(), { auth: credentials() }));
  }
  return transport;
}

function dropWarm(conn) {
  if (warm && (!conn || warm.conn === conn)) warm = null;
}

function openWarmConnection() {
  const SMTPConnection = require('nodemailer/lib/smtp-connection');
  const conn = new SMTPConnection(smtpOptions());
  const ready = new Promise((resolve, reject) => {
    conn.once('error', reject);
    conn.connect(() => {
      conn.login(credentials(), (err) => (err ? reject(err) : resolve(conn)));
    });
  });
  conn.on('end', () => dropWarm(conn));
  conn.on('error', () => dropWarm(conn));
  ready.catch(() => dropWarm(conn));
  warm = { conn, ready, createdAt: Date.now() };
  return warm;
}

// Opens and logs in to Gmail ahead of time. Safe to call often; no email is sent.
function preconnect() {
  if (testTransport || !isMailConfigured()) return Promise.resolve(null);
  if (warm && Date.now() - warm.createdAt < WARM_MAX_AGE_MS) return warm.ready.catch(() => null);
  if (warm) { try { warm.conn.close(); } catch (e) {} warm = null; }
  return openWarmConnection().ready.catch(() => null);
}

function compose(message) {
  const MailComposer = require('nodemailer/lib/mail-composer');
  return new Promise((resolve, reject) => {
    new MailComposer(message).compile().build((err, raw) => (err ? reject(err) : resolve(raw)));
  });
}

function withTimeout(promise, ms, onTimeout) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => { try { onTimeout(); } catch (e) {} reject(new Error('early connection timed out')); }, ms);
    })
  ]).finally(() => clearTimeout(timer));
}

async function sendOverWarmConnection(message, envelope) {
  const w = warm;
  warm = null; // one message per early connection
  const attempt = (async () => {
    const conn = await w.ready;
    const raw = await compose(message);
    const info = await new Promise((resolve, reject) => {
      conn.send(envelope, raw, (err, res) => (err ? reject(err) : resolve(res)));
    });
    try { conn.quit(); } catch (e) {}
    return info;
  })();
  return withTimeout(attempt, WARM_SEND_TIMEOUT_MS, () => w.conn.close());
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function sendLoginCode({ to, employeeName, code, role, minutes }) {
  const fromName = process.env.MAIL_FROM_NAME || 'SSR Bullion';
  const fromAddress = process.env.GMAIL_USER || 'no-reply@localhost';
  const from = `"${fromName.replace(/"/g, '')}" <${fromAddress}>`;
  // The logo travels inside the email (inline attachment), so no picture is loaded from
  // another website: outside pictures in a sign-in email make Gmail file it as spam.
  const email = buildLoginCodeEmail({ employeeName, code, role, minutes, logoUrl: 'cid:' + LOGO.CID });
  const message = {
    from, to, subject: email.subject, text: email.text, html: email.html,
    attachments: [{ filename: LOGO.filename, content: Buffer.from(LOGO.base64, 'base64'), contentType: 'image/png', cid: LOGO.CID, contentDisposition: 'inline' }]
  };

  const started = Date.now();
  const done = (how, info) => Object.assign({ how, ms: Date.now() - started }, info || {});
  if (testTransport) return done('test', await testTransport.sendMail(message));

  if (warm && Date.now() - warm.createdAt < WARM_MAX_AGE_MS) {
    try {
      return done('early-connection', await sendOverWarmConnection(message, { from: fromAddress, to: [to] }));
    } catch (err) {
      console.warn('early mail connection failed, sending over a new one:', err && err.message);
    }
  }
  try {
    return done('new-connection', await getTransport().sendMail(message));
  } catch (err) {
    // Try once more over a brand-new connection.
    try { if (transport) transport.close(); } catch (e) {}
    transport = null;
    return done('retry', await getTransport().sendMail(message));
  }
}

// A plain notice to staff (e.g. a removal request for the super admin)
async function sendNotice({ to, subject, text }) {
  const fromName = process.env.MAIL_FROM_NAME || 'SSR Bullion';
  const fromAddress = process.env.GMAIL_USER || 'no-reply@localhost';
  const message = { from: `"${fromName.replace(/"/g, '')}" <${fromAddress}>`, to, subject, text };
  if (testTransport) return testTransport.sendMail(message);
  return getTransport().sendMail(message);
}

// Loads the mail libraries ahead of time. Opens no connection and sends nothing.
function warmUp() {
  if (!isMailConfigured()) return;
  getTransport();
  require('nodemailer/lib/smtp-connection');
  require('nodemailer/lib/mail-composer');
}

module.exports = {
  isMailConfigured,
  sendLoginCode,
  sendNotice,
  preconnect,
  warmUp,
  // Tests swap in a fake transport.
  _setTestTransport(t) { testTransport = t; }
};
