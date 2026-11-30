const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const header = $('.site-header');
const menuButton = $('.menu-button');
const mobileMenu = $('.mobile-menu');
const progress = $('.page-progress span');
const cursorLight = $('.cursor-light');
const modal = $('#inquiry-modal');
const inquiryForm = $('#inquiry-form');
let selectedService = '';

$('#year').textContent = new Date().getFullYear();

window.addEventListener('load', () => $('.loader').classList.add('is-done'));

function updateScrollUI() {
  header.classList.toggle('scrolled', window.scrollY > 24);
  const available = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.width = `${available > 0 ? (window.scrollY / available) * 100 : 0}%`;
}
window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

if (window.matchMedia('(pointer:fine)').matches) {
  document.addEventListener('pointermove', event => {
    cursorLight.style.left = `${event.clientX}px`;
    cursorLight.style.top = `${event.clientY}px`;
    cursorLight.style.opacity = '1';
  });
}

function setMenu(open) {
  header.classList.toggle('menu-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  mobileMenu.setAttribute('aria-hidden', String(!open));
}
menuButton.addEventListener('click', () => setMenu(!header.classList.contains('menu-open')));
$$('.mobile-menu a').forEach(link => link.addEventListener('click', () => setMenu(false)));

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => { if (entry.isIntersecting) entry.target.classList.add('is-visible'); });
}, { threshold: 0.13 });
$$('.reveal').forEach(element => revealObserver.observe(element));

function openModal(service = '') {
  selectedService = service;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  $('.modal-close').focus();
}
function closeModal() {
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
$$('[data-open-inquiry]').forEach(button => button.addEventListener('click', () => openModal(button.dataset.service || '')));
$$('[data-close-modal]').forEach(element => element.addEventListener('click', closeModal));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && modal.classList.contains('is-open')) closeModal(); });
$('#modal-continue').addEventListener('click', () => {
  if (selectedService) inquiryForm.elements.service.value = selectedService;
  closeModal();
  setTimeout(() => { $('#contact').scrollIntoView({ behavior: 'smooth', block: 'start' }); inquiryForm.elements.name.focus({ preventScroll: true }); }, 80);
});

$$('.solution-tabs button').forEach(tab => tab.addEventListener('click', () => {
  const filter = tab.dataset.filter;
  $$('.solution-tabs button').forEach(button => {
    const active = button === tab;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  $$('.solution-card').forEach(card => {
    const show = filter === 'all' || card.dataset.category.split(' ').includes(filter);
    card.classList.toggle('hidden', !show);
  });
}));

function formMessage(element, message, isError = false) {
  element.textContent = message;
  element.style.color = isError ? '#ffb3bd' : '';
}

inquiryForm.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $('.form-message', form);
  const submit = $('button[type="submit"]', form);
  const payload = Object.fromEntries(new FormData(form).entries());
  if (payload.name.trim().length < 2 || !payload.email.includes('@') || payload.message.trim().length < 10) {
    formMessage(message, 'Please add your name, a valid email and a short project brief.', true);
    return;
  }
  submit.disabled = true;
  submit.innerHTML = 'Sending <span>·</span>';
  formMessage(message, '');
  try {
    const response = await fetch('/api/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, source: 'website project brief' }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Please try again.');
    form.reset();
    formMessage(message, `${result.message} Reference: ${result.id}`);
  } catch (error) {
    formMessage(message, error.message || 'Could not send your brief. Please try again.', true);
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Send project brief <span>→</span>';
  }
});

$('#newsletter-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = $('[role="status"]', form);
  const input = $('input', form);
  const button = $('button', form);
  if (!input.value.includes('@')) { status.textContent = 'Please enter a valid email.'; return; }
  button.disabled = true;
  try {
    const response = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: input.value }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message);
    form.reset(); status.textContent = result.message;
  } catch (error) { status.textContent = error.message || 'Please try again.'; }
  finally { button.disabled = false; }
});

$('.to-top').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

let toastTimer;
function showToast(message) {
  const toast = $('.toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}
$('.share-button').addEventListener('click', async () => {
  const shareData = { title: 'Kshatriya Infotech', text: 'One business. Every digital solution.', url: window.location.href };
  try {
    if (navigator.share) await navigator.share(shareData);
    else { await navigator.clipboard.writeText(window.location.href); showToast('Website link copied to your clipboard.'); }
  } catch (error) { if (error.name !== 'AbortError') showToast('Copy the website link from your browser to share it.'); }
});
