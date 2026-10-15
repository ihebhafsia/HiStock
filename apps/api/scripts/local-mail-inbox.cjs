// Development-only SMTP capture. Bound to loopback; never forwards email.
const net = require('node:net');
const http = require('node:http');
const { randomUUID } = require('node:crypto');

if (process.env.NODE_ENV === 'production') {
  throw new Error('Local mail inbox cannot run in production');
}

const smtpPort = Number(process.env.LOCAL_MAIL_SMTP_PORT || 1025);
const webPort = Number(process.env.LOCAL_MAIL_WEB_PORT || 8025);
const messages = [];
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

net.createServer((socket) => {
  socket.setEncoding('utf8');
  socket.write('220 HiStock local test inbox ESMTP\r\n');
  let pending = '';
  let dataMode = false;
  let from = '';
  let to = [];
  let lines = [];
  socket.on('data', (chunk) => {
    pending += chunk;
    if (pending.length > 2_000_000) return socket.destroy();
    let end;
    while ((end = pending.indexOf('\n')) !== -1) {
      const line = pending.slice(0, end).replace(/\r$/, '');
      pending = pending.slice(end + 1);
      if (dataMode) {
        if (line === '.') {
          messages.unshift({ id: randomUUID(), from, to, raw: lines.join('\n'), receivedAt: new Date().toISOString() });
          messages.length = Math.min(messages.length, 100);
          dataMode = false;
          lines = [];
          socket.write('250 Message captured locally\r\n');
        } else {
          lines.push(line.startsWith('..') ? line.slice(1) : line);
          if (lines.join('').length > 2_000_000) socket.destroy();
        }
        continue;
      }
      const command = line.split(' ', 1)[0].toUpperCase();
      if (command === 'EHLO') socket.write('250-localhost\r\n250 SIZE 2000000\r\n');
      else if (command === 'HELO' || command === 'NOOP' || command === 'RSET') socket.write('250 OK\r\n');
      else if (command === 'MAIL') { from = line.slice(10); to = []; socket.write('250 OK\r\n'); }
      else if (command === 'RCPT') { to.push(line.slice(8)); socket.write('250 OK\r\n'); }
      else if (command === 'DATA') { dataMode = true; lines = []; socket.write('354 End with <CRLF>.<CRLF>\r\n'); }
      else if (command === 'QUIT') { socket.end('221 Bye\r\n'); }
      else socket.write('502 Command not supported by local test inbox\r\n');
    }
  });
}).listen(smtpPort, '127.0.0.1', () => console.log(`Local SMTP capture listening on 127.0.0.1:${smtpPort}`));

http.createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  if (request.url === '/messages') {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(messages));
    return;
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(`<!doctype html><html><meta charset="utf-8"><title>HiStock local inbox</title><style>body{font:16px system-ui;max-width:900px;margin:32px auto;padding:0 16px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f3f4f6;padding:16px}details{margin:20px 0}</style><h1>HiStock local test inbox</h1><p>Development only. Messages stay in memory and are never delivered.</p>${messages.map((message) => `<details><summary>${escapeHtml(message.receivedAt)} — ${escapeHtml(message.to.join(', '))}</summary><pre>${escapeHtml(message.raw)}</pre></details>`).join('') || '<p>No messages yet. Refresh after signing up.</p>'}</html>`);
}).listen(webPort, '127.0.0.1', () => console.log(`Local inbox UI: http://127.0.0.1:${webPort}`));
