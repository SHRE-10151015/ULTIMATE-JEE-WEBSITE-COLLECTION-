// Zero-dependency local HTTP server for JEE Command Hub (5 studios + fixes YouTube Error 153 on file://)
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8765;
const HOST = '127.0.0.1';
const ROOT = __dirname;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = urlPath === '/' ? '/index.html' : urlPath;
  const fullPath = path.join(ROOT, safePath);
  if (!fullPath.startsWith(path.normalize(ROOT)) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': (ext === '.png' || ext === '.webp' || ext === '.jpg' || ext === '.jpeg') ? 'public, max-age=86400' : 'no-cache'
  });
  fs.createReadStream(fullPath).pipe(res);
});

const { exec } = require('child_process');
const openBrowser = (url) => {
  if (process.argv.includes('--open')) exec(`start "" "${url}"`);
};

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const url = `http://${HOST}:${PORT}`;
    console.log(`JEE Command Hub is already running at ${url}`);
    openBrowser(url);
    setTimeout(() => process.exit(0), 400);
    return;
  }
  console.error(err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`JEE Command Hub running at ${url}`);
  console.log('5 studios ready: / (Hub) | /maths.html | /hwt/ | /chem/ | /qrp/ | /adv/');
  console.log('Keep this window open while studying (close it to stop).');
  openBrowser(url);
});
