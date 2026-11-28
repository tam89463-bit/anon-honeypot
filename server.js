<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رسالة مجهولة</title>
<style>
  body { background: #111; color: #eee; font-family: -apple-system, sans-serif; margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 16px; box-sizing: border-box; }
  .card { background: #1a1a1a; padding: 24px; border-radius: 16px; width: 100%; max-width: 400px; }
  h1 { font-size: 20px; margin: 0 0 8px; }
  p { color: #888; font-size: 13px; margin: 0 0 20px; }
  textarea { width: 100%; background: #222; color: #eee; border: 1px solid #333; border-radius: 8px; padding: 12px; min-height: 120px; font-family: inherit; font-size: 14px; box-sizing: border-box; }
  button { width: 100%; margin-top: 12px; background: #e63946; color: white; border: none; padding: 12px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 15px; }
  .ok { color: #4ade80; text-align: center; margin-top: 16px; font-size: 14px; }
</style>
</head>
<body>
<div class="card">
  <h1>🔒 رسالة مجهولة</h1>
  <p>لن يعرف أحد أنك من أرسل هذه الرسالة. اكتب بحرية.</p>
  <textarea id="msg" placeholder="اكتب رسالتك هنا..."></textarea>
  <button onclick="submit()">إرسال</button>
  <div id="ok" class="ok"></div>
</div>
<script>
function canvasFingerprint() {
  const c = document.createElement('canvas'); c.width = 200; c.height = 40;
  const ctx = c.getContext('2d'); ctx.textBaseline = 'top'; ctx.font = '14px Arial';
  ctx.fillStyle = '#f60'; ctx.fillRect(125, 1, 62, 20); ctx.fillStyle = '#069'; ctx.fillText('Honeypot, fp!', 2, 15);
  return c.toDataURL().slice(-100);
}
function buildFingerprint() {
  return btoa(JSON.stringify({ canvas: canvasFingerprint(), screen: `${screen.width}x${screen.height}`, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, language: navigator.language }));
}
async function submit() {
  const msg = document.getElementById('msg').value.trim();
  if (!msg) return;
  await fetch('/api/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: msg, fingerprint: buildFingerprint() }) });
  document.getElementById('ok').innerText = 'تم إرسال رسالتك.';
  document.getElementById('msg').value = '';
}
</script>
</body>
</html>
