/**
 * Snapchat Web selectors.
 *
 * Snapchat's web app is a moving target: these are ordered candidate lists,
 * tried top to bottom until one matches. When a run fails, open the newest
 * `artifacts/fail-*.json` + `.png`, find the real element, and add its
 * selector to the front of the relevant list.
 *
 * Prefer stable anchors (text, aria, role, structure) over hashed CSS classes.
 */
export const selectors = {
  // Present only when logged out — used to detect a missing/expired session.
  loginField: [
    'input[name="username"]',
    'input[autocomplete="username"]',
    '#username',
    'input[type="email"]',
  ],

  // The big ghost/camera button. Anchored to its "Click the Camera" tooltip,
  // with the current hashed class as a fallback.
  cameraNav: [
    'xpath=//p[contains(., "Click the Camera")]/preceding-sibling::button[1]',
    '.qJKfS',
    'button[aria-label="Camera" i]',
    'button[aria-label*="camera" i]',
  ],

  // The round shutter. The draggable overlay is a structural anchor; the class
  // is the current hashed fallback (send.mjs also has a geometry fallback).
  shutter: ['div[aria-roledescription="draggable"] >> xpath=..', '.fE2D5'],

  // Opens the recipient picker from the snap editor.
  sendTo: ['button:text-is("Send To")', 'button:has-text("Send To")'],

  // Confirms a shortcut, which then arms the Send button.
  selectRecipients: ['button:text-is("Select")', 'button[aria-label*="select" i]'],

  // Recipient search box inside the picker (there is also a left-nav one).
  searchInput: [
    'input[placeholder*="Search" i]',
    'input[type="search"]',
    'input[placeholder*="search" i]',
  ],

  // Final confirm button (exact match so it never hits "Send To").
  send: [
    'button:text-is("Send")',
    'button[aria-label="Send" i]',
    '[data-testid="send" i]',
  ],
};
