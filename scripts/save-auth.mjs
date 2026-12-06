import readline from 'node:readline';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { selectors } from '../src/selectors.mjs';
import { firstVisible, log } from '../src/util.mjs';

/**
 * One-time interactive login. Opens a real Chromium window on THIS machine,
 * lets you log in by hand (including 2FA), then writes the session to
 * `snapstate.json`. Upload that file as a PRIVATE Kaggle dataset.
 *
 *   npm run auth
 *   STATE_PATH=/path/to/snapstate.json npm run auth
 */

const STATE = process.env.STATE_PATH || 'snapstate.json';

const browser = await chromium.launch({
  headless: false,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
});

const context = await browser.newContext({
  // Reuse an existing session if we still have one, so re-auth may not need a login.
  storageState: fs.existsSync(STATE) ? STATE : undefined,
  viewport: { width: 1280, height: 800 },
  permissions: ['camera', 'microphone'],
});
const page = await context.newPage();

await page.goto('https://web.snapchat.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3000);

log('A Chromium window opened.');
log('If you are already logged in, great. Otherwise log in (and finish 2FA).');
log('When you can see your chats, press Enter here to save the session.');

await new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.once('line', () => {
    rl.close();
    resolve();
  });
});

const stillLoggedOut = await firstVisible(page, selectors.loginField, 2000);
if (stillLoggedOut) {
  log('WARNING: a login field is still visible — the saved session may not be authenticated.');
}

// indexedDB: true is essential — Snapchat keeps its durable session there,
// and the plain cookie (_sc-sid) expires in well under an hour.
await context.storageState({ path: STATE, indexedDB: true });
try {
  fs.chmodSync(STATE, 0o600);
} catch {
  // chmod is a no-op on some platforms; ignore
}
log(`Saved session -> ${STATE}`);
log('Keep this file secret: it grants full access to your account.');

log('Verifying the session survives a fresh browser context...');
const verifyContext = await browser.newContext({
  storageState: STATE,
  viewport: { width: 1280, height: 800 },
});
const verifyPage = await verifyContext.newPage();
await verifyPage.goto('https://web.snapchat.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
await verifyPage.waitForTimeout(6000);
const verifyLoggedOut = await firstVisible(verifyPage, selectors.loginField, 3000);
await verifyContext.close();

if (verifyLoggedOut) {
  log('VERIFY: FAILED — a fresh context is logged OUT; the session does not persist.');
  log('        Do NOT deploy to Kaggle yet. Tell the assistant this result.');
} else {
  log('VERIFY: OK — a fresh context is logged IN; session persistence works.');
}

await browser.close();
