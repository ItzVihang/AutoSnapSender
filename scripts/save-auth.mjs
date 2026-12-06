import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { selectors } from '../src/selectors.mjs';
import { firstVisible, log } from '../src/util.mjs';

/**
 * One-time interactive login. Opens a real Chromium window on THIS machine,
 * lets you log in by hand (including 2FA), then keeps the session in a
 * persistent browser profile folder. Upload that folder as a PRIVATE Kaggle dataset.
 *
 *   npm run auth
 *   PROFILE_DIR=/path/to/snap-profile npm run auth
 */

const PROFILE = process.env.PROFILE_DIR || 'snap-profile';
const URL = 'https://web.snapchat.com';

const launch = async () =>
  chromium.launchPersistentContext(path.resolve(PROFILE), {
    headless: false,
    viewport: { width: 1280, height: 800 },
    permissions: ['camera', 'microphone'],
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
  });

fs.mkdirSync(PROFILE, { recursive: true });

const context = await launch();
const page = context.pages()[0] || (await context.newPage());

await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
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
  log('WARNING: a login field is still visible — the saved profile may not be authenticated.');
}

await context.close();
log(`Saved browser profile -> ${PROFILE}`);
log('Keep this folder secret: it grants full access to your account.');

log('Verifying the profile survives a fresh browser launch...');
const verifyContext = await launch();
const verifyPage = verifyContext.pages()[0] || (await verifyContext.newPage());
await verifyPage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await verifyPage.waitForTimeout(6000);
const verifyLoggedOut = await firstVisible(verifyPage, selectors.loginField, 3000);
await verifyContext.close();

if (verifyLoggedOut) {
  log('VERIFY: FAILED — a fresh launch is logged OUT; the session did not persist.');
  log('        Do NOT deploy to Kaggle yet. Tell the assistant this result.');
} else {
  log('VERIFY: OK — a fresh launch is logged IN; profile persistence works.');
}
