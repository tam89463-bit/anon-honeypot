const express = require('express');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

let messages = [];

app.use(express.json());

// ─────────────────────────────────────────────────────────────
// ROUTE 1: Public Form (Halaman Depan)
// ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  const html = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>رسالة مجهولة</title>
    <style>
      body { background: #111; color: #eee; font-family: -apple-system, sans-serif; margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 16px; box-sizing: border-box; }
      .card { background: #1a1a1a; padding: 24px; border-radius: 16px; width: 100%; max-width: 400px; border: 1px solid #222; }
      h1 { font-size: 20px; margin: 0 0 8px; }
      p { color: #666; font-size: 13px; margin: 0 0 20px; }
      textarea { width: 100%; background: #0a0a0a; color: #eee; border: 1px solid #333; border-radius: 10px; padding: 14px; min-height: 120px; font-family: inherit; font-size: 14px; box-sizing: border-box; outline: none; resize: vertical; }
      textarea:focus { border-color: #e63946; }
      button { width: 100%; margin-top: 12px; background: #e63946; color: white; border: none; padding: 14px; border-radius: 10px; font-weight: bold; cursor: pointer; font-size: 15px; }
      button:disabled { opacity: 0.5; }
      .ok { color: #4ade80; text-align: center; margin-top: 16px; font-size: 14px; }
    </style>
    </head>
    <body>
    <div class="card">
      <h1>🔒 رسالة مجهولة</h1>
      <p>لن يعرف أحد أنك أرسلت هذه الرسالة. اكتب بحرية.</p>
      <textarea id="msg" placeholder="اكتب رسالتك هنا..."></textarea>
      <button id="btn" onclick="send()">إرسال</button>
      <div id="ok" class="ok"></div>
    </div>
    <script>
    // دالة لجمع أقصى قدر من البصمات
    function getDeepFingerprint() {
      let gpu = 'Unknown';
      try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (gl) {
          const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
          if (debugInfo) gpu = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        }
      } catch (e) {}

      const canvasFp = document.createElement('canvas');
      canvasFp.width = 200; canvasFp.height = 40;
      const ctx = canvasFp.getContext('2d');
      ctx.textBaseline = 'top'; ctx.font = '14px Arial';
      ctx.fillStyle = '#f60'; ctx.fillRect(125, 1, 62, 20);
      ctx.fillStyle = '#069'; ctx.fillText('Fingerprint!', 2, 15);
      const canvasHash = canvasFp.toDataURL().slice(-100);

      return {
        screen: screen.width + 'x' + screen.height + ' @' + window.devicePixelRatio + 'x',
        gpu: gpu,
        cores: navigator.hardwareConcurrency || 0,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        lang: navigator.language,
        canvas: canvasHash
      };
    }

    async function send() {
      const msg = document.getElementById('msg').value.trim();
      if (!msg) return;
      const btn = document.getElementById('btn');
      btn.disabled = true; btn.innerText = 'جاري الإرسال...';
      
      const fingerprint = getDeepFingerprint();

      try {
        await fetch('/api/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: msg, fingerprint: fingerprint })
        });
        document.getElementById('ok').innerText = 'تم إرسال رسالتك بنجاح!';
        document.getElementById('msg').value = '';
      } catch (e) {
        document.getElementById('ok').innerText = 'حدث خطأ، حاول مرة أخرى.';
        document.getElementById('ok').style.color = '#e63946';
      }
      btn.disabled = false; btn.innerText = 'إرسال';
    }
    </script>
    </body>
    </html>
  `;
  res.send(html);
});

// ─────────────────────────────────────────────────────────────
// ROUTE 2: Submit Handler
// ─────────────────────────────────────────────────────────────
app.post('/api/send', async (req, res) => {
  const { message, fingerprint } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  // Extract IP
  let rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
  let ip = rawIp.split(',')[0].trim();
  if (ip.startsWith('::ffff:')) ip = ip.substring(7);

  // Lookup Geo
  let geo = { country: 'Unknown', city: 'Unknown', isp: 'Unknown' };
  try {
    const { data } = await axios.get('https://ipapi.co/' + ip + '/json/', { timeout: 4000 });
    geo = { 
      country: data.country_name || 'Unknown', 
      city: data.city || 'Unknown', 
      isp: data.org || 'Unknown' 
    };
  } catch (e) {}

  // Store
  messages.push({
    message: message.slice(0, 2000), 
    ip, 
    device: req.headers['user-agent'] || 'Unknown', 
    fingerprint: fingerprint || {}, 
    city: geo.city, 
    country: geo.country, 
    isp: geo.isp, 
    time: new Date().toLocaleString('ar-DZ', { timeZone: 'Africa/Algiers' })
  });

  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────
// ROUTE 3: Admin Dashboard
// ─────────────────────────────────────────────────────────────
app.get('/admin', (req, res) => {
  const token = req.query.token;
  const adminToken = process.env.ADMIN_TOKEN || '12345';

  if (token !== adminToken) {
    return res.status(401).send('Unauthorized');
  }
  
  const rows = messages.slice().reverse().map(m => {
    const fp = m.fingerprint || {};
    const fpString = fp.screen ? 
      `📱 ${fp.screen}<br>🎮 ${fp.gpu}<br>🧠 ${fp.cores} Cores | 🌍 ${fp.timezone} | 🗣️ ${fp.lang}<br>🖼️ Canvas: ${fp.canvas}` 
      : 'No fingerprint data';

    return `
    <div style="background:#1a1a1a;padding:16px;margin-bottom:12px;border-radius:12px;border: 1px solid #333;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; direction: ltr;">
        <b style="color:#f39c12; font-size: 16px;">${m.ip}</b>
        <span style="color:#888; font-size: 12px;">${m.time}</span>
      </div>
      <div style="color:#4ade80; margin-bottom:8px; font-weight:bold; direction: ltr;">
        📍 ${m.city}, ${m.country} | 🌐 ${m.isp}
      </div>
      <div style="background:#111; padding:10px; border-radius:8px; color:#aaa; font-size:12px; margin-bottom:12px; direction: ltr; line-height: 1.6;">
        <b>User-Agent:</b> ${m.device}<br>
        <b>Fingerprint:</b><br>${fpString}
      </div>
      <div style="background:#222; padding:12px; border-radius:8px; color:#eee; font-size:15px; direction: rtl; text-align: right; word-wrap: break-word;">
        ${m.message}
      </div>
    </div>`;
  }).join('');
    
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
        <button onclick="location.reload()" style="background:#333; color:white; border:none; padding:8px 12px; border-radius:6px; cursor:pointer;">تحديث</button>
      </div>
      ${rows || '<p style="text-align:center; color:#555; margin-top:50px;">لا توجد رسائل بعد...</p>'}
    </body>
    </html>
  `);
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
