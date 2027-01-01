// Telegram bot that opens the Mini App and handles online game invites.
// Run: BOT_TOKEN=... WEBAPP_URL=https://your-domain/ node bot.js
const TOKEN = process.env.BOT_TOKEN;
const WEBAPP_URL = process.env.WEBAPP_URL;

if (!TOKEN || !WEBAPP_URL) {
  console.error('Set BOT_TOKEN and WEBAPP_URL.');
  process.exit(1);
}

const API = `https://api.telegram.org/bot${TOKEN}`;

async function call(method, body) {
  const res = await fetch(`${API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function playUrl(code) {
  return WEBAPP_URL + (WEBAPP_URL.includes('?') ? '&' : '?') + 'startapp=' + code;
}

async function handle(msg) {
  if (!msg || !msg.chat) return;
  const text = (msg.text || '').trim();
  const chatId = msg.chat.id;

  if (text.startsWith('/start')) {
    await call('sendMessage', {
      chat_id: chatId,
      text: 'بازی تخته نرد آماده است. برای شروع دکمه را بزن یا دوستت را دعوت کن.',
      reply_markup: {
        keyboard: [
          [{ text: 'شروع بازی', web_app: { url: WEBAPP_URL } }],
          [{ text: 'دعوت دوست' }]
        ],
        resize_keyboard: true
      }
    });
    return;
  }

  if (text === 'دعوت دوست') {
    const code = genCode();
    const url = playUrl(code);
    await call('sendMessage', {
      chat_id: chatId,
      text: 'لینک دعوت ساخته شد. آن را برای دوستت بفرست یا دکمه را بزن تا بازی شروع شود.',
      reply_markup: {
        inline_keyboard: [[{ text: 'شروع بازی (میزبان)', web_app: { url: url } }]]
      }
    });
    await call('sendMessage', {
      chat_id: chatId,
      text: 'دعوت به بازی تخته نرد! برای پیوستن دکمه را بزن.',
      reply_markup: {
        inline_keyboard: [[{ text: 'شروع بازی', web_app: { url: url } }]]
      }
    });
    return;
  }
}

let offset = 0;

async function loop() {
  for (;;) {
    let wait = 300;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      const res = await fetch(`${API}/getUpdates?timeout=30&offset=${offset}`, {
        signal: controller.signal
      });
      clearTimeout(timer);
      const data = await res.json();
      if (data.ok) {
        for (const u of data.result) {
          offset = u.update_id + 1;
          if (u.message) await handle(u.message);
        }
      }
    } catch (e) {
      if (e.name !== 'AbortError') {
        console.error(e.message);
        wait = 1500;
      }
    }
    await new Promise(r => setTimeout(r, wait));
  }
}

console.log('Bot is running. Send /start in Telegram.');
loop();