# Contributing

Thanks for helping improve this project! 🙌

The most common breakage is **Snapchat Web UI/layout changes** (selectors stop matching).

## 🛠️ What to contribute

- Selector fixes in `src/selectors.mjs`
- Flow fixes in `scripts/send.mjs` (only when UI behavior changes)
- README/Kaggle setup improvements
- Bug reports with logs/screenshots

## 🐞 Reporting a selector/UI issue

Please include:
- What step failed (camera / shutter / Send To / shortcut / Send)
- `artifacts/fail-*.png` and `artifacts/fail-*.json` (remove any private info)
- Whether it failed locally or on Kaggle
- Browser/OS/Node version

> 🔒 Never share `snapstate.json` or any session/cookie data.

## ✅ Before opening a PR

```bash
npm test
node --check scripts/send.mjs
npm run dry-run
```

- Keep changes minimal and focused.
- Do **not** commit secrets (`snapstate.json`), `node_modules/`, or `artifacts/`.
- If selectors changed, explain what Snapchat UI changed and include a dry-run result.