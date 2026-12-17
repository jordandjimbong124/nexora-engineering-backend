'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');

app.disable('x-powered-by');
app.use(helmet({
  // Le site utilise Google Fonts et des images distantes.
  contentSecurityPolicy: false
}));
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));

const contactLimiter = rateLimit({
  windowMs: 15 *  60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives. Réessayez dans quelques minutes.' }
});

function cleanText(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

async function readLeads() {
  try {
    const raw = await fs.readFile(LEADS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

// Sérialise les écritures pour éviter que deux demandes simultanées s'écrasent.
let writeQueue = Promise.resolve();
function saveLead(lead) {
  const operation = writeQueue.then(async () => {
    const leads = await readLeads();
    leads.push(lead);
    const tempFile = `${LEADS_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(leads, null, 2), { mode: 0o600 });
    await fs.rename(tempFile, LEADS_FILE);
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

function createTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
}

const transporter = createTransporter();

async function sendNotification(lead) {
  if (!transporter) return false;

  const recipient = process.env.CONTACT_RECIPIENT || 'leonelrayan16@gmail.com';
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from,
    to: recipient,
    replyTo: { name: lead.name, address: lead.email },
    subject: `Nouvelle demande de devis - NEXORA Engineering (${lead.id})`,
    text: [
      'Nouvelle demande reçue depuis le site NEXORA Engineering.',
      '',
      `Référence : ${lead.id}`,
      `Nom : ${lead.name}`,
      `E-mail : ${lead.email}`,
      `Date : ${lead.createdAt}`,
      '',
      'Description du projet :',
      lead.message
    ].join('\n')
  });
  return true;
}

app.get('/api/health', (_req, res) => {
  res.json({ success: true, service: 'NEXORA Engineering API', status: 'operational' });
});

app.post('/api/contact', contactLimiter, async (req, res) => {
  try {
    // Champ invisible anti-robot : on ne révèle pas le mécanisme au bot.
    if (cleanText(req.body.website, 200)) {
      return res.status(200).json({ success: true, message: 'Demande reçue.' });
    }

    const name = cleanText(req.body.name, 100);
    const email = cleanText(req.body.email, 254).toLowerCase();
    const message = cleanText(req.body.message, 500);

    const errors = {};
    if (name.length < 2) errors.name = 'Le nom doit contenir au moins 2 caractères.';
    if (!isValidEmail(email)) errors.email = 'Adresse e-mail invalide.';
    if (message.length < 10) errors.message = 'Le message doit contenir au moins 10 caractères.';
    if (Object.keys(errors).length) {
      return res.status(400).json({
        success: false,
        message: 'Certaines informations sont invalides.',
        errors
      });
    }

    const lead = {
      id: `NEX-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      name,
      email,
      message,
      status: 'nouvelle',
      source: 'site-web',
      createdAt: new Date().toISOString()
    };

    // La demande est sauvegardée avant l'envoi du mail : aucune perte si SMTP échoue.
    if (process.env.VERCEL !== '1') {
      await saveLead(lead);
    }

    let emailSent = false;
    try {
      emailSent = await sendNotification(lead);
    } catch (mailError) {
      console.error('[MAIL] Notification non envoyée :', mailError.message);
    }

    return res.status(201).json({
      success: true,
      reference: lead.id,
      emailSent,
      message: emailSent
        ? 'Votre demande a été enregistrée et transmise à notre équipe.'
        : 'Votre demande a bien été enregistrée. Notre équipe pourra la traiter.'
    });
  } catch (error) {
    console.error('[CONTACT] Erreur serveur :', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur interne. Votre demande n’a pas pu être confirmée. Réessayez plus tard.'
    });
  }
});

// Le serveur sert le site et son API sur la même origine.
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0
}));
app.use('/image', express.static(path.join(__dirname, '..', 'image')));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'Route API introuvable.' });
  }
  if (path.extname(req.path)) {
    return res.status(404).send('Not found')
  }
  res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

async function start() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(LEADS_FILE);
  } catch {
    await fs.writeFile(LEADS_FILE, '[]\n', { mode: 0o600 });
  }

  app.listen(PORT, HOST, () => {
    console.log(`NEXORA Engineering démarré : http://${HOST}:${PORT}`);
    console.log(`API de santé : http://${HOST}:${PORT}/api/health`);
    console.log(`Stockage des demandes : ${LEADS_FILE}`);
    if (!transporter) console.log('SMTP non configuré : demandes sauvegardées localement, sans notification e-mail.');
  });
}

if (process.env.VERCEL !== '1') {
  start().catch(error => {
    console.error('impossible de demarrer le serveur :', error);
    process.exit(1);
  });
}
module.exports = app
