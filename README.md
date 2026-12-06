# 📸 Snap Streak Automation

> Keep your Snapchat streaks alive — automatically, once a day.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Playwright](https://img.shields.io/badge/Playwright-Chromium-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![Kaggle](https://img.shields.io/badge/Schedule-Kaggle-20BEFF?logo=kaggle&logoColor=white)](https://www.kaggle.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

> [!TIP]
> ### 🤖 Vibe coder? Let an AI agent set it up for you
> Don’t want to set this up manually? There’s a ready-to-use **copy-paste prompt** waiting at the end of this README.  
> 👉 **[Jump to the AI Agent Setup Prompt](#-prompt-for-ai-coding-agents-vibe-coders)**

🔗 **Project:** https://github.com/ItzVihang/AutoSnapSender

A lightweight Playwright bot that sends **one normal photo snap per day** to your Snapchat **Shortcut** group (e.g. 🔥) via Snapchat Web — designed for free, unattended daily runs on Kaggle.

> ⚠️ **Disclaimer:** Automating Snapchat violates Snapchat's Terms of Service. This can lock/ban your account. Use at your own risk, keep volume low (1 snap/day), and only for your own account.

---

## ✨ What It Does

- 🌐 Opens `web.snapchat.com` in a real Chromium browser (headful — headless is blocked)
- 🔐 Uses a saved logged-in session (`snapstate.json`)
- 📷 Opens the camera (virtual/fake camera — no webcam needed)
- 📸 Takes a normal photo snap, selects your Shortcut (default: `🔥`), and hits Send
- 🔄 Refreshes the saved session after each run
- 🧪 `--dry-run` goes all the way to the Send screen but **does not** click Send

### ⚙️ How it works

```text
Kaggle Schedule (daily)
        │
        ▼
  Playwright + Chromium
        │
        ├─ load saved session (snapstate.json)
        ├─ open Snapchat Web camera
        ├─ capture photo (virtual camera)
        ├─ select shortcut 🔥
        ├─ send snap
        └─ save refreshed session
```

---

## 🗂️ Project Layout

```text
.
├── scripts/
│   ├── save-auth.mjs     # 🔑 one-time login (saves session)
│   ├── send.mjs          # 📤 sends the snap (supports --dry-run)
│   └── make-image.mjs    # 🖼️ generates streak.png
├── src/
│   ├── selectors.mjs     # 🎯 Snapchat UI selector candidates (tune here)
│   ├── util.mjs          # 🧰 helpers
│   └── png.mjs           # 🧩 tiny PNG generator
├── kaggle/
│   └── snap-streak-keeper.ipynb  # ☁️ Kaggle scheduled notebook
├── test/
│   └── png.test.mjs
├── package.json
└── README.md
```

---

## 🧰 Requirements

- ✅ Node.js 18+ (tested on Node 24)
- ✅ A Snapchat account with a **Shortcut** containing your streak friends
- ✅ Windows/Mac/Linux for the one-time login
- ✅ Kaggle account (phone-verified) for scheduled runs

---

## ⚡ Quick Setup (Local)

```bash
npm install
npx playwright install chromium
```

### 1) 🔑 Log in once (creates `snapstate.json`)

```bash
npm run auth
```

A Chromium window opens. Log in (complete 2FA if asked). When you can see your chats, go back to the terminal and press **Enter**. The script saves `snapstate.json` (includes IndexedDB session) and verifies it persists.

> 🔒 `snapstate.json` is a full account session — **keep it private, never commit it**.

### 2) 🧪 Dry run (safe — does NOT send)

```bash
npm run dry-run
```

**Expected:** reaches the Send screen and logs `DRY RUN: ... not clicking Send.`  
Saves a screenshot/JSON to `artifacts/`.

### 3) 📤 Real send (sends one snap)

```bash
npm run send
```

**Expected:** `Send clicked.` then `done — session refreshed at snapstate.json`.

---

## ☁️ Kaggle (Daily Schedule)

1. 📦 Zip the project contents (root must contain `package.json`, `scripts/`, `src/`, `streak.png`, `snapstate.json`).  
   **Do not** include `node_modules`.
2. 🔒 Upload as a **Private** Kaggle dataset (e.g. `snap-streak-keeper-data`).
3. 📓 Open `kaggle/snap-streak-keeper.ipynb` on Kaggle.
4. ➕ Add the dataset as notebook input.
5. 🛠️ Set `SRC` in cell 1 to the actual mounted path:

```python
SRC = pathlib.Path('/kaggle/input/datasets/<your-username>/snap-streak-keeper-data')
```

6. ⚙️ Settings: **Internet = On** (Kaggle account must be phone-verified).
7. ▶️ Run all manually once. Confirm logs show `Send clicked.` and `session persisted`.
8. 🗓️ Schedule: **Daily**.

The notebook installs deps + Playwright Chromium, runs under `xvfb-run` (virtual display), and copies the refreshed session back to `/kaggle/working`.

---

## ⚙️ Configuration (Env Vars)

| Variable | Default | Description |
|---|---|---|
| `STATE_PATH` | `snapstate.json` | Session file path |
| `SHORTCUT` | `🔥` | Shortcut emoji/name to select |
| `RECIPIENTS` | *(empty)* | Comma-separated names (overrides shortcut) |
| `HEADLESS` | *(unset)* | Set `1` to run headless (needs Xvfb/display; may be blocked) |
| `DRY_RUN` | *(unset)* | Set `1` to stop before Send |
| `ARTIFACTS` | `artifacts` | Failure/debug dump directory |

---

## 🩺 Troubleshooting

- **Not logged in / session expired:** run `npm run auth` locally, then re-upload the new `snapstate.json` to the Kaggle dataset.
- **Selector failure / UI changed:** check `artifacts/fail-*.png` and `fail-*.json`, then update `src/selectors.mjs`.
- **Kaggle path error:** run `print(os.listdir('/kaggle/input'))` / `rglob` to find the real dataset mount path.
- **`SystemExit: 0` in Kaggle:** success (exit code 0). Harmless.

---

## 📌 Notes / Limitations

- Snapchat Web UI and auth can change without notice.
- Datacenter IPs (Kaggle) may trigger CAPTCHA or session invalidation.
- Uses Chromium's fake camera stream (virtual camera) — no real webcam needed.
- Keep to **1 snap/day** to reduce risk.

---

## 🤝 Contributing / Community

Snapchat UI changes can break selectors anytime — contributions are welcome!

- 🐞 Found a break? Open an issue with `artifacts/fail-*.png|json` (redact private info).
- 🛠️ Fixed a selector? PRs to `src/selectors.mjs` are appreciated.
- 📖 See [CONTRIBUTING.md](./CONTRIBUTING.md).

> ⭐ If this project helped you, consider giving it a star — it helps more people find it.

---

## 🤖 Prompt for AI Coding Agents (Vibe Coders)

> ✨ Copy-paste this into your AI agent (Cursor / Copilot / Claude / Codex / etc.) after cloning.

```text
🚀 Set up this project on my machine safely.

🔗 Project: https://github.com/ItzVihang/AutoSnapSender

🔒 Rules:
- NEVER read, print, commit, or share `snapstate.json` (it contains a secret Snapchat session).
- Do NOT run `npm run send` unless I explicitly confirm.
- Use PowerShell-safe commands on Windows (`;` not `&&`).

✅ Do this step by step:
1. 🔎 Confirm Node.js 18+ is installed.
2. 📦 Run `npm install` and `npx playwright install chromium`.
3. 🔑 Explain session setup: I must run `npm run auth` myself, log into Snapchat in the opened browser, then press Enter to save `snapstate.json`.
4. 🧪 After I confirm `snapstate.json` exists, run `npm run dry-run` (safe: does NOT click Send). Verify it reaches the Send screen.
5. 🛠️ If dry-run fails, inspect `artifacts/fail-*.png|json` and propose a minimal selector fix in `src/selectors.mjs` (no secrets).
6. ☁️ For Kaggle scheduling: show me how to zip/upload as a PRIVATE dataset, set `SRC` to my dataset mount path, and run manually once before scheduling.

📌 Context: Playwright + Snapchat Web automation that sends 1 photo snap/day to shortcut 🔥 (configurable via `SHORTCUT` / `RECIPIENTS`). `npm run send` = real send.
```

---

## 📄 License

MIT. Use responsibly.
