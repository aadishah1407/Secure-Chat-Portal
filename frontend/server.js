const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const INDEX_FILE = path.join(PUBLIC_DIR, 'index.html');

function getContentType(filePath) {
  if (filePath.endsWith('.css')) return 'text/css';
  if (filePath.endsWith('.js')) return 'text/javascript';
  if (filePath.endsWith('.json')) return 'application/json';
  if (filePath.endsWith('.svg')) return 'image/svg+xml';
  if (filePath.endsWith('.png')) return 'image/png';
  if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) return 'image/jpeg';
  return 'text/html';
}

const server = http.createServer((req, res) => {
  // Always serve React index.html for root or unknown routes to allow client-side routing
  const requested = req.url === '/' ? INDEX_FILE : path.join(PUBLIC_DIR, req.url);

  // Prevent path traversal outside of public
  let filePath = requested;
  if (!filePath.startsWith(PUBLIC_DIR)) {
    filePath = INDEX_FILE;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      // Fallback to index.html for SPA routing
      fs.readFile(INDEX_FILE, (err2, content2) => {
        if (err2) {
          res.writeHead(404, { 'Content-Type': 'text/html' });
          res.end('<h1>404 - Not Found</h1>');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(content2);
      });
      return;
    }

    res.writeHead(200, { 'Content-Type': getContentType(filePath) });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`\n🏫 Secure Campus Portal - Frontend Server\n✅ Running on http://localhost:${PORT}\n📡 Backend API: http://localhost:5000\n🗄️  Database: MongoDB on localhost:27017\n\nServing React index.html (SPA) from /public/index.html\n`);
});
