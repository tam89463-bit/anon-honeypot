const express = require('express');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

let messages = [];

app.use(express.json());

app.get('/', (req, res) => {
  const html = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>رسالة مجهولة</title>
    <style>
      body { background: #111; color: #eee; font-family: sans-serif; margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 16px; box-sizing: border-box; }
      .card { background: #1a1a1a; padding: 24px; border-radius: 16px; width: 100%; max-width: 400px; }
      h1 { font-size: 20px; margin: 0 0 8px; }
      textarea { width: 100%; background: #222; color: #eee; border: 1px solid #333; border-radius: 8px; padding: 12px; min-height: 120px; box-sizing: border-box; }
      button { width: 100%; margin-top: 12px; background: #e63946; color: white; border: none; padding: 12px; border-radius: 8px; font-weight: bold; cursor: pointer; }
    </style>
    </head>
    <body>
    <div class="card">
      <h1>🔒 رسالة مجهولة</h1>
      <p style="color:#888;font-size:13px">لن يعرف أحد أنك أرسلت هذه الرسالة.</p>
      <textarea id="msg" placeholder="اكتب رسالتك هنا..."></textarea>
      <button onclick="send()">إرسال</button>
      <div id="ok" style="color:#4ade80;text-align:center;margin-top:16px"></div>
    </div>
    <script>
    async function send() {
      const msg = document.getElementById('msg').value.trim();
      if (!msg) return;
      await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, fingerprint: navigator.userAgent })
      });
      document.getElementById('ok').innerText = 'تم الإرسال!';
      document.getElementById('msg').value = '';
    }
    </script>
    </body>
    </html>
  `;
  res.send(html);
});

app.post('/api/send', async (req, res) => {
  const { message, fingerprint } = req.body;
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  
  let geo = { country: 'unknown', city: 'unknown', isp: 'unknown' };
  try {
    const { data } = await axios.get('https://ipapi.co/' + ip + '/json/', { timeout: 3000 });
    geo = { country: data.country_name, city: data.city, isp: data.org };
  } catch (e) {}

  messages.push({
    message, ip, device: fingerprint, city: geo.city, country: geo.country, isp: geo.isp, time: new Date().toISOString()
  });
  res.json({ ok: true });
});

app.get('/admin', (req, res) => {
  const token = req.query.token;
  if (token !== (process.env.ADMIN_TOKEN || '12345')) {
    return res.status(401).send('Unauthorized');
  }
  
  const rows = messages.slice().reverse().map(m => `
    <div style="background:#222;padding:10px;margin:10px 0;border-radius:8px">
      <b style="color:orange">${m.ip}</b> - ${m.city}, ${m.country}<br>
      <small>${m.isp} | ${m.device}</small><br>
      <p style="color:lightgreen">${m.message}</p>
    </div>`).join('');
    
  res.send(`
    <html dir="rtl"><body style="background:#111;color:#eee;padding:16px;font-family:sans-serif">
      <h1>الرسائل (${messages.length})</h1>
      ${rows || '<p>لا توجد رسائل بعد.</p>'}
    </body></html>
  `);
});

app.listen(PORT, () => console.log('Server running on port ' + PORT));
