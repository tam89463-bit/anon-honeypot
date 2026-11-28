const express = require('express');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

// In-memory storage
let messages = [];

app.use(express.json());

// Halaman Depan (Fake Anonymous Message UI)
app.get('/', (req, res) => {
  const html = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>رسالة مجهولة</title>
    <style>
      body { background: #111; color: #eee; font-family: -apple-system, BlinkMacSystemFont, sans-serif; margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 16px; box-sizing: border-box; }
      .card { background: #1a1a1a; padding: 24px; border-radius: 16px; width: 100%; max-width: 400px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); }
      h1 { font-size: 20px; margin: 0 0 8px; }
      p { color: #888; font-size: 13px; margin: 0 0 20px; }
      textarea { width: 100%; background: #222; color: #eee; border: 1px solid #333; border-radius: 8px; padding: 12px; min-height: 120px; font-family: inherit; font-size: 14px; box-sizing: border-box; outline: none; resize: vertical; }
      textarea:focus { border-color: #e63946; }
      button { width: 100%; margin-top: 12px; background: #e63946; color: white; border: none; padding: 12px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 15px; transition: 0.2s; }
      button:active { transform: scale(0.98); }
      .ok { color: #4ade80; text-align: center; margin-top: 16px; font-size: 14px; font-weight: bold; }
    </style>
    </head>
    <body>
    <div class="card">
      <h1>🔒 رسالة مجهولة</h1>
      <p>لن يعرف أحد أنك أرسلت هذه الرسالة. اكتب بحرية.</p>
      <textarea id="msg" placeholder="اكتب رسالتك هنا..."></textarea>
      <button onclick="send()">إرسال</button>
      <div id="ok" class="ok"></div>
    </div>
    <script>
    async function send() {
      const msg = document.getElementById('msg').value.trim();
      if (!msg) return;
      const btn = document.querySelector('button');
      btn.innerText = 'جاري الإرسال...';
      
      try {
        await fetch('/api/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: msg, fingerprint: navigator.userAgent })
        });
        document.getElementById('ok').innerText = 'تم إرسال رسالتك بنجاح!';
        document.getElementById('msg').value = '';
      } catch (e) {
        document.getElementById('ok').innerText = 'حدث خطأ، حاول مرة أخرى.';
        document.getElementById('ok').style.color = '#e63946';
      }
      btn.innerText = 'إرسال';
    }
    </script>
    </body>
    </html>
  `;
  res.send(html);
});

// Endpoint Penerima Pesan
app.post('/api/send', async (req, res) => {
  const { message, fingerprint } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  // 1. Extract Real IP (Proxy-aware)
  let rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
  let ip = rawIp.split(',')[0].trim();
  
  // Clean IPv6 prefix if any
  if (ip.startsWith('::ffff:')) ip = ip.substring(7);

  // 2. Lookup Geolocation & ISP
  let geo = { country: 'Unknown', city: 'Unknown', isp: 'Unknown' };
  try {
    const { data } = await axios.get(`https://ipapi.co/${ip}/json/`, { timeout: 4000 });
    geo = { 
      country: data.country_name || 'Unknown', 
      city: data.city || 'Unknown', 
      isp: data.org || 'Unknown' 
    };
  } catch (e) {
    console.log('Geo lookup failed for IP:', ip);
  }

  // 3. Store Data
  messages.push({
    message, 
    ip, 
    device: fingerprint || 'Unknown Device', 
    city: geo.city, 
    country: geo.country, 
    isp: geo.isp, 
    time: new Date().toLocaleString('ar-EG', { timeZone: 'Africa/Algiers' })
  });

  res.json({ ok: true });
});

// Endpoint Dashboard Admin
app.get('/admin', (req, res) => {
  const token = req.query.token;
  const adminToken = process.env.ADMIN_TOKEN || '12345';

  if (token !== adminToken) {
    return res.status(401).send(`
      <body style="background:#111;color:#e63946;display:flex;justify-content:center;align-items:center;height:100vh;font-family:sans-serif;margin:0">
        <h1>Unauthorized Access</h1>
      </body>
    `);
  }
  
  const rows = messages.slice().reverse().map(m => `
    <div style="background:#1a1a1a;padding:16px;margin-bottom:12px;border-radius:12px;border: 1px solid #333;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; direction: ltr;">
        <b style="color:#f39c12; font-size: 16px;">${m.ip}</b>
        <span style="color:#888; font-size: 12px;">${m.time}</span>
      </div>
      <div style="color:#4ade80; margin-bottom:8px; font-weight:bold; direction: ltr;">
        📍 ${m.city}, ${m.country} | 🌐 ${m.isp}
      </div>
      <div style="color:#aaa; font-size:12px; margin-bottom:12px; direction: ltr; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
        📱 ${m.device}
      </div>
      <div style="background:#222; padding:12px; border-radius:8px; color:#eee; font-size:15px; direction: rtl; text-align: right; word-wrap: break-word;">
        ${m.message}
      </div>
    </div>`).join('');
    
  res.send(`
    <!DOCTYPE html>
    <html dir="rtl">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>لوحة التحكم</title>
    </head>
    <body style="background:#111;color:#eee;padding:16px;font-family:sans-serif; margin:0;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
        <h2 style="margin:0;">صيد الرسائل (${messages.length})</h2>
        <button onclick="location.reload()" style="background:#333; color:white; border:none; padding:8px 12px; border-radius:6px;">تحديث</button>
      </div>
      ${rows || '<p style="text-align:center; color:#555; margin-top:50px;">لا توجد رسائل بعد...</p>'}
    </body>
    </html>
  `);
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
