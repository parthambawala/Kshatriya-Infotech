const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { URL } = require('node:url');

const PORT = Number(process.env.PORT || 4173);
const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const MAX_BODY_BYTES = 200_000;

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp'
};

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

function clean(value, max = 2000) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    request.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) { reject(new Error('Request is too large.')); request.destroy(); return; }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { reject(new Error('Please send valid form data.')); }
    });
    request.on('error', reject);
  });
}

async function appendRecord(fileName, record) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, fileName);
  let records = [];
  try { records = JSON.parse(await fs.readFile(file, 'utf8')); if (!Array.isArray(records)) records = []; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  records.push(record);
  await fs.writeFile(file, JSON.stringify(records, null, 2), 'utf8');
}

async function handleInquiry(request, response) {
  const form = await readBody(request);
  const inquiry = {
    id: `KI-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    name: clean(form.name, 120), email: clean(form.email, 160), phone: clean(form.phone, 30),
    company: clean(form.company, 160), service: clean(form.service, 120), budget: clean(form.budget, 80),
    message: clean(form.message, 2000), source: clean(form.source, 80) || 'website'
  };
  if (inquiry.name.length < 2 || !isEmail(inquiry.email) || inquiry.message.length < 10) {
    return sendJson(response, 422, { ok: false, message: 'Please add your name, a valid email and a short project brief.' });
  }
  await appendRecord('leads.json', inquiry);
  sendJson(response, 201, { ok: true, id: inquiry.id, message: 'Thank you — your project brief has been received.' });
}

async function handleNewsletter(request, response) {
  const form = await readBody(request);
  const email = clean(form.email, 160).toLowerCase();
  if (!isEmail(email)) return sendJson(response, 422, { ok: false, message: 'Please enter a valid email address.' });
  await appendRecord('newsletter.json', { id: `NEWS-${Date.now().toString(36).toUpperCase()}`, email, createdAt: new Date().toISOString() });
  sendJson(response, 201, { ok: true, message: 'You are on the list. Thank you.' });
}

async function serveFile(requestPath, response) {
  const requested = requestPath === '/' ? '/index.html' : decodeURIComponent(requestPath);
  const filePath = path.resolve(PUBLIC_DIR, `.${requested}`);
  if (!filePath.startsWith(PUBLIC_DIR)) return sendJson(response, 403, { ok: false, message: 'Access denied.' });
  try {
    const file = await fs.readFile(filePath);
    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, { 'Content-Type': MIME_TYPES[extension] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    response.end(file);
  } catch (error) {
    if (error.code === 'ENOENT') return sendJson(response, 404, { ok: false, message: 'Page not found.' });
    throw error;
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  try {
    if (request.method === 'GET' && url.pathname === '/api/health') return sendJson(response, 200, { ok: true, service: 'Kshatriya Infotech website' });
    if (request.method === 'POST' && url.pathname === '/api/inquiries') return handleInquiry(request, response);
    if (request.method === 'POST' && url.pathname === '/api/newsletter') return handleNewsletter(request, response);
    if (request.method === 'GET' || request.method === 'HEAD') return serveFile(url.pathname, response);
    sendJson(response, 405, { ok: false, message: 'Method not allowed.' });
  } catch (error) {
    console.error(error);
    if (!response.headersSent) sendJson(response, 500, { ok: false, message: 'Something went wrong. Please try again.' });
  }
});

server.listen(PORT, () => console.log(`Kshatriya Infotech is running at http://localhost:${PORT}`));
