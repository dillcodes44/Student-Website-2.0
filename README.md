# Mater Dei StudyDesk
**Honor · Glory · Love** 👑

A full-featured student dashboard for Mater Dei High School Monarchs.

## Features
- 🔴 Mater Dei Scarlet & Gray theme with MD monogram
- 👤 Accounts (username/password + Google demo sign-in)
- 📚 Classes with grade tracking and GPA average
- ✅ Assignments with due dates, notes, grades, and AI help
- 📅 Calendar & event scheduler
- ✦ AI Tutor (Claude-powered)
- ⏱ Pomodoro focus timer
- 👥 Friends & schedule sharing
- 🌙 Dark mode toggle
- 📱 Mobile-responsive

---

## File Structure
```
your-repo/
├── index.html    ← Main HTML shell
├── styles.css    ← All styles & theming
├── app.js        ← All JavaScript & logic
└── README.md
```

---

## Deploy to GitHub Pages

1. Push all 3 files to your GitHub repo
2. Go to **Settings → Pages**
3. Source: **Deploy from branch → main → / (root)**
4. Your site will be live at `https://yourusername.github.io/your-repo`

---

## Fix the AI Tutor for GitHub Pages

The AI Tutor calls the Anthropic API directly, which is blocked by browsers
when running on a static host (CORS). You need a tiny backend proxy.

### Option A — Netlify (recommended, free)

1. Create a free account at [netlify.com](https://netlify.com)
2. Add this file to your repo:

**`netlify/functions/ask.js`**
```js
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' };

  const body = JSON.parse(event.body);

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify(body)
  });

  const data = await res.json();
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  };
};
```

3. In Netlify dashboard → **Site settings → Environment variables**, add:
   - Key: `ANTHROPIC_API_KEY`
   - Value: your API key from [console.anthropic.com](https://console.anthropic.com)

4. In `app.js`, find this line in the `doAI()` function:
```js
const r = await fetch('https://api.anthropic.com/v1/messages', {
```
Change it to:
```js
const r = await fetch('/.netlify/functions/ask', {
```

5. Push to GitHub — Netlify auto-deploys!

### Option B — Vercel

Same idea — create an `/api/ask.js` route that proxies to Anthropic with
your API key stored as an environment variable.

---

## Local Development

Just open `index.html` directly in your browser.
Everything works locally **except** the AI Tutor (same CORS issue).

For local AI testing, run a simple proxy:
```bash
npx http-server .   # or any local server
```
Then use the Netlify function approach pointed at localhost.

---

## Google Sign-In (Production)

The current Google button is a demo (just asks for your name).
To add real Google OAuth:

1. Create a project at [console.cloud.google.com](https://console.cloud.google.com)
2. Enable the Google Identity API
3. Add your domain to authorized origins
4. Replace the `googleSignIn()` function in `app.js` with the Google Identity
   Services SDK flow

---

## Data & Accounts

All data is saved to `localStorage` in the browser under `md:username:*` keys.
Each account's classes, assignments, and events are stored separately.
Friends are stored per-account and look up other users by username.

> **Note:** Data is device-specific (localStorage). For true cloud sync,
> you'd need a backend database (Supabase, Firebase, etc.).
