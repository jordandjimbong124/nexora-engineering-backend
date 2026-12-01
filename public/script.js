// NEXORA Engineering — formulaire connecté au backend Node.js
const form = document.getElementById('contactForm');
const nameField = document.getElementById('name');
const emailField = document.getElementById('email');
const messageField = document.getElementById('message');
const counter = document.getElementById('counter');
const statusBox = document.getElementById('formStatus');
const submitBtn = document.getElementById('submitBtn');
const whatsappNumber = '237658317376';

function showStatus(message, type = '') {
  statusBox.className = `form-status ${type}`.trim();
  statusBox.textContent = message;
}

function validateField(field, message) {
  const valid = field.checkValidity() && field.value.trim().length > 0;
  const error = field.closest('label')?.querySelector('.error');
  field.classList.toggle('valid', valid);
  field.classList.toggle('invalid', !valid);
  if (error) error.textContent = valid ? '' : message;
  return valid;
}

[nameField, emailField, messageField].forEach(field => {
  field.addEventListener('input', () => {
    if (field === nameField) validateField(field, 'Veuillez entrer votre nom complet.');
    if (field === emailField) validateField(field, 'Veuillez entrer une adresse e-mail valide.');
    if (field === messageField) {
      validateField(field, 'Décrivez votre projet (10 caractères minimum).');
      if (counter) counter.textContent = field.value.length;
    }
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showStatus('');

  const honeypot = form.elements.website;
  if (honeypot && honeypot.value.trim()) return;

  const validName = validateField(nameField, 'Veuillez entrer votre nom complet.');
  const validEmail = validateField(emailField, 'Veuillez entrer une adresse e-mail valide.');
  const validMessage = validateField(messageField, 'Décrivez votre projet (10 caractères minimum).');

  if (!validName || !validEmail || !validMessage) {
    showStatus('Vérifiez les champs signalés avant de continuer.', 'error');
    return;
  }

  const originalLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Envoi de la demande…';
  showStatus('Enregistrement sécurisé de votre demande…', 'loading');

  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        name: nameField.value.trim(),
        email: emailField.value.trim(),
        message: messageField.value.trim(),
        website: honeypot?.value || ''
      })
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Le serveur n’a pas pu traiter votre demande.');
    }

    const whatsappText = `Bonjour NEXORA Engineering, je souhaite demander un devis.\n\nNom : ${nameField.value.trim()}\nE-mail : ${emailField.value.trim()}\nDescription du projet : ${messageField.value.trim()}`;
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappText)}`;

    showStatus(result.message || 'Votre demande a bien été enregistrée. Notre équipe pourra vous recontacter.');
    const link = document.createElement('a');
    link.href = whatsappUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'whatsapp-submit-link';
    link.textContent = 'Continuer sur WhatsApp →';
    statusBox.appendChild(document.createElement('br'));
    statusBox.appendChild(link);

    form.reset();
    if (counter) counter.textContent = '0';
    [nameField, emailField, messageField].forEach(field => field.classList.remove('valid', 'invalid'));
  } catch (error) {
    console.error('Erreur formulaire NEXORA :', error);
    showStatus(error.message || 'Une erreur est survenue. Réessayez ou contactez-nous sur WhatsApp.', 'error');

    const fallbackText = `Bonjour NEXORA Engineering, je souhaite demander un devis.\nNom : ${nameField.value.trim()}\nE-mail : ${emailField.value.trim()}\nProjet : ${messageField.value.trim()}`;
    const link = document.createElement('a');
    link.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(fallbackText)}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'whatsapp-submit-link';
    link.textContent = 'Envoyer la demande sur WhatsApp →';
    statusBox.appendChild(document.createElement('br'));
    statusBox.appendChild(link);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel || 'Envoyer ma demande →';
  }
});

if (counter) {
  messageField.addEventListener('input', () => { counter.textContent = messageField.value.length; });
}
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

const menuButton = document.querySelector('.menu-btn');
const nav = document.querySelector('.nav');
if (menuButton && nav) {
  menuButton.addEventListener('click', () => nav.classList.toggle('open'));
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => nav.classList.remove('open')));
}
