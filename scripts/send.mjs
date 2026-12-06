import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { selectors as S } from '../src/selectors.mjs';
import { clickFirst, firstVisible, dumpUi, log, sleep } from '../src/util.mjs';

/**
 * Send one snap to a Shortcut (or a list of recipients) to keep streaks alive.
 *
 *   npm run dry-run        # goes all the way to the Send screen, never sends
 *   npm run send           # actually sends
 *   node scripts/send.mjs --inspect   # pause so you can tune selectors
 *
 * Env:
 *   PROFILE_DIR  persistent browser profile folder (default: snap-profile)
 *   SHORTCUT     shortcut emoji                    (default: 🔥)
 *   RECIPIENTS   comma list of names               (optional; overrides the shortcut)
 *   HEADLESS=1   run headless (needs a display or xvfb)
 *   ARTIFACTS    failure dump directory            (default: artifacts)
 */

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(`--${name}`);

const HEADLESS = hasFlag('headless') || process.env.HEADLESS === '1';
const INSPECT = hasFlag('inspect');
const DRY_RUN = hasFlag('dry-run') || process.env.DRY_RUN === '1';

const PROFILE = process.env.PROFILE_DIR || 'snap-profile';
const SHORTCUT = process.env.SHORTCUT || '🔥';
const RECIPIENTS = (process.env.RECIPIENTS || '')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);
const URL = 'https://web.snapchat.com';
const VIEWPORT = { width: 1280, height: 800 };

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** The big ghost/camera button. Anchored to its tooltip, with class/geometry fallback. */
async function cameraButton(page, timeout = 15000) {
  const found = await firstVisible(page, S.cameraNav, Math.max(1000, timeout / 3));
  if (found) return found;
  // Fallback: the big round camera button near the left/middle of the home screen.
  const handle = await page.evaluateHandle(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const best = buttons
      .map((button) => ({ button, r: button.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 60 && r.width < 120 && r.height > 60 && r.height < 120)
      .filter(({ r }) => r.x < innerWidth * 0.45 && r.y > 120 && r.y < innerHeight * 0.75)
      .sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height)[0];
    return best ? best.button : null;
  });
  const el = handle.asElement();
  if (el) return el;
  return page.locator('.qJKfS').first();
}

/** Click the shutter. Tries structural anchors, then a geometry fallback. */
async function clickShutter(page) {
  const shutter = await firstVisible(page, S.shutter, 1500);
  if (shutter) {
    await shutter.click({ force: true });
    return;
  }
  // Geometry fallback: the round button near the bottom-centre of the camera pane.
  const point = await page.evaluate(() => {
    const tx = innerWidth * 0.52;
    const ty = innerHeight * 0.82;
    let best = null;
    let bestD = Infinity;
    for (const button of document.querySelectorAll('button')) {
      const r = button.getBoundingClientRect();
      if (r.width < 30 || r.width > 80 || r.height < 30 || r.height > 80) continue;
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      const d = Math.hypot(cx - tx, cy - ty);
      if (d < bestD) {
        bestD = d;
        best = { x: cx, y: cy };
      }
    }
    return best;
  });
  assert(point, 'Could not locate the shutter button');
  await page.mouse.click(point.x, point.y);
}

/** True once the large centre-pane webcam preview has decoded frames. */
async function cameraPreviewReady(page) {
  return page
    .evaluate(() =>
      Array.from(document.querySelectorAll('video')).some((video) => {
        const r = video.getBoundingClientRect();
        return (
          r.width > 300 &&
          r.height > 300 &&
          r.x < innerWidth * 0.75 &&
          video.readyState >= 2 &&
          video.videoWidth > 0
        );
      }),
    )
    .catch(() => false);
}

/** Wait until the camera preview is decoding, or give up after `timeout` ms. */
async function waitForCameraPreview(page, timeout = 20000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await cameraPreviewReady(page)) return true;
    await sleep(1000);
  }
  return false;
}

/** Best-effort dismissal of blocking popups/modals (notifications, promos, etc.). */
async function dismissPopups(page) {
  const labels = [
    'Not now',
    'No thanks',
    'Dismiss',
    'Close',
    'Maybe later',
    'Skip',
    'Got it',
  ];
  for (const label of labels) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 2000, force: true }).catch(() => {});
      log(`  dismissed popup: ${label}`);
      await sleep(500);
    }
  }
  // Close icon-only dialogs (aria-label Close).
  const closeIcon = page.locator('button[aria-label="Close" i], button[aria-label="Dismiss" i]').first();
  if (await closeIcon.isVisible().catch(() => false)) {
    await closeIcon.click({ timeout: 2000, force: true }).catch(() => {});
    log('  dismissed popup: close icon');
  }
}

const context = await chromium.launchPersistentContext(path.resolve(PROFILE), {
  headless: HEADLESS,
  viewport: VIEWPORT,
  permissions: ['camera', 'microphone'],
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--disable-notifications',
    '--disable-popup-blocking',
  ],
});

const page = context.pages()[0] || (await context.newPage());
page.setDefaultTimeout(15000);

// Close stray popups/tabs that Snapchat or the browser may open.
context.on('page', async (extra) => {
  if (extra === page) return;
  try {
    await extra.waitForTimeout(1000);
    if (!extra.isClosed()) {
      log(`  closing stray tab: ${extra.url()}`);
      await extra.close();
    }
  } catch {
    // ignore
  }
});

async function step(name, fn) {
  log(`> ${name}`);
  try {
    await fn();
  } catch (error) {
    log(`  FAILED: ${name}: ${error.message}`);
    await dumpUi(page, `fail-${name.replace(/\W+/g, '-')}`);
    throw error;
  }
}

try {
  await step('open Snapchat Web', async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(5000);
    await dismissPopups(page);
  });

  const loggedOut = await firstVisible(page, S.loginField, 3000);
  assert(
    !loggedOut,
    `Not logged in (profile missing or expired). Run "npm run auth" and re-upload ${PROFILE}.`,
  );

  if (INSPECT) {
    log('INSPECT mode: browser paused. Tune selectors, then resume.');
    await page.pause();
  }

  await step('open camera', async () => {
    await page.bringToFront();
    await dismissPopups(page);
    // Sometimes the camera view is already active (no "Click the Camera" button shown).
    if (await cameraPreviewReady(page)) {
      log('  camera preview already active');
      return;
    }
    const shutterNow = await firstVisible(page, S.shutter, 1000);
    if (shutterNow) {
      log('  shutter already visible (camera view active)');
      return;
    }

    // The web app can show a loading spinner for a while; wait for the camera control.
    const camera = await cameraButton(page, 30000);
    const cameraExists = await camera.count().catch(() => 1);
    if (cameraExists > 0) {
      await camera.click({ timeout: 15000, force: true }).catch(() => {});
    } else {
      log('  no camera button found — assuming camera view is already open');
    }
    await dismissPopups(page);
    const ready = await waitForCameraPreview(page, 25000);
    if (!ready) log('  camera preview still loading after 25s — will retry on shutter');
  });

  await step('take snap', async () => {
    if (!(await cameraPreviewReady(page))) {
      log('  preview not ready — reopening the camera once');
      const camera = await cameraButton(page);
      await camera.click().catch(() => {});
      await waitForCameraPreview(page, 15000);
    }
    await clickShutter(page);
    await sleep(4000);
    let sendTo = await firstVisible(page, S.sendTo, 8000);
    if (!sendTo) {
      log('  "Send To" not shown yet — retrying the shutter once');
      await clickShutter(page);
      await sleep(4000);
      sendTo = await firstVisible(page, S.sendTo, 12000);
    }
    assert(sendTo, 'Camera capture did not reach the editor (no "Send To" button).');
  });

  await step('open recipient picker', async () => {
    await clickFirst(page, S.sendTo, { timeout: 15000, label: 'Send To' });
    await sleep(2000);
  });

  await step('select recipients', async () => {
    if (RECIPIENTS.length) {
      // Two search boxes exist: the left-nav one and the picker one. Pick the
      // picker's (right-of-centre) so we don't filter the chat list by mistake.
      const inputs = page.locator('input[placeholder*="Search" i]');
      let box = null;
      for (let i = 0; i < (await inputs.count()); i += 1) {
        const candidate = inputs.nth(i);
        const rect = await candidate.boundingBox();
        if (rect && rect.x > VIEWPORT.width * 0.3) {
          box = candidate;
          break;
        }
      }
      assert(box, 'No recipient search input found in the picker.');
      for (const name of RECIPIENTS) {
        await box.fill('');
        await box.type(name, { delay: 80 });
        await sleep(1200);
        await clickFirst(
          page,
          [`[role="option"]:has-text("${name}")`, `text=${name}`],
          { timeout: 4000, label: `recipient "${name}"` },
        );
        await sleep(400);
      }
      return;
    }

    const chip = await firstVisible(
      page,
      [
        `button:text-is("${SHORTCUT}")`,
        `button:has-text("${SHORTCUT}")`,
        `[role="button"]:has-text("${SHORTCUT}")`,
      ],
      8000,
    );
    assert(chip, `Shortcut chip "${SHORTCUT}" not found in the picker.`);
    await chip.click();
    await sleep(2000);

    // Clicking the shortcut may expose "Select" (to add its members) or may
    // already arm the final Send button depending on the UI state.
    const deadline = Date.now() + 8000;
    let selectClicked = false;
    while (Date.now() < deadline) {
      selectClicked = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const select = buttons.find((b) => (b.innerText || '').trim() === 'Select');
        if (!select) return false;
        select.click();
        return true;
      });
      if (selectClicked) break;
      await sleep(500);
    }

    if (selectClicked) {
      log('  clicked Select (shortcut members)');
      await sleep(1500);
    } else {
      const armed = await firstVisible(page, S.send, 2000);
      if (!armed) {
        await dumpUi(page, 'no-select');
        assert(false, 'Shortcut clicked but neither "Select" nor "Send" appeared.');
      }
      log('  shortcut selected recipients directly (no Select button)');
    }
  });

  await step('send', async () => {
    if (DRY_RUN) {
      log('DRY RUN: recipients selected and Send button is armed — not clicking Send.');
      await dumpUi(page, 'recon');
      return;
    }
    // Use DOM click to avoid Playwright "visible" false-negatives on this UI.
    const clicked = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const send = buttons.find((b) => (b.innerText || '').trim() === 'Send');
      if (!send) return false;
      send.click();
      return true;
    });
    assert(clicked, 'Send button not found in DOM.');
    await sleep(4000);
    log('Send clicked.');
  });

  log(`done — session persisted in browser profile (${PROFILE})`);
} finally {
  await context.close();
}
