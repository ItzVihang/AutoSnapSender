import fs from 'node:fs';
import path from 'node:path';

const ARTIFACTS = process.env.ARTIFACTS || 'artifacts';

export function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Return the first locator in `selectors` that becomes visible, or null. */
export async function firstVisible(page, selectors, timeout = 1500) {
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    try {
      await locator.waitFor({ state: 'visible', timeout });
      return locator;
    } catch {
      // try next selector
    }
  }
  return null;
}

/** Click the first matching selector, throwing a helpful error if none match. */
export async function clickFirst(page, selectors, { timeout = 1500, label = 'element' } = {}) {
  const locator = await firstVisible(page, selectors, timeout);
  if (!locator) {
    throw new Error(`Could not find ${label} (tried ${selectors.length} selectors)`);
  }
  await locator.click({ timeout: 5000 });
  log(`   clicked ${label}`);
  return locator;
}

/** Upload a file to the first matching <input type="file">, or return null. */
export async function setFilesAny(page, selectors, file) {
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    const count = await locator.count().catch(() => 0);
    if (!count) continue;
    try {
      await locator.setInputFiles(file, { timeout: 5000 });
      log(`   uploaded file via ${selector}`);
      return selector;
    } catch {
      // try next selector
    }
  }
  return null;
}

/**
 * Save a screenshot + JSON snapshot of interactive elements so failures are
 * debuggable (and so selectors can be re-tuned after a Snapchat update).
 */
export async function dumpUi(page, tag) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const base = path.join(ARTIFACTS, `${tag}-${Date.now()}`);

  try {
    const snapshot = await page.evaluate(() => {
      const describe = (el) => ({
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || '').trim().slice(0, 80),
        aria: el.getAttribute('aria-label'),
        role: el.getAttribute('role'),
        testid: el.getAttribute('data-testid'),
        type: el.getAttribute('type'),
        placeholder: el.getAttribute('placeholder'),
      });
      const grab = (selector) => Array.from(document.querySelectorAll(selector)).map(describe);
      return {
        url: location.href,
        title: document.title,
        buttons: grab('button'),
        inputs: grab('input'),
        links: grab('a'),
        editables: grab('[contenteditable="true"]'),
      };
    });
    fs.writeFileSync(`${base}.json`, JSON.stringify(snapshot, null, 2));
    log(`   UI snapshot: ${base}.json`);
  } catch (error) {
    log(`   UI snapshot failed: ${error.message}`);
  }

  try {
    await page.screenshot({ path: `${base}.png` });
    log(`   screenshot: ${base}.png`);
  } catch {
    // ignore screenshot failures (e.g. browser already closed)
  }
}
