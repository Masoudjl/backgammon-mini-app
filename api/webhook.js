// Vercel serverless function for Telegram webhook.
const TOKEN = process.env.BOT_TOKEN;
const WEBAPP_URL = process.env.WEBAPP_URL;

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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).send('OK');
  }
  try {
    const body = req.body;
    if (body && body.message) {
      await handle(body.message);
    }
  } catch (e) {
    console.error(e);
  }
  return res.status(200).send('OK');
}