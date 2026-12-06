# Contributing

Thanks for helping improve this project! ðŸ™Œ

The most common breakage is **Snapchat Web UI/layout changes** (selectors stop matching).

## ðŸ› ï¸ What to contribute

- Selector fixes in `src/selectors.mjs`
- Flow fixes in `scripts/send.mjs` (only when UI behavior changes)
- README/Kaggle setup improvements
- Bug reports with logs/screenshots

## ðŸž Reporting a selector/UI issue

Please include:
- What step failed (camera / shutter / Send To / shortcut / Send)
- `artifacts/fail-*.png` and `artifacts/fail-*.json` (remove any private info)
- Whether it failed locally or on Kaggle
- Browser/OS/Node version

> ðŸ”’ Never share `snap-profile/` or any session/cookie data.

## âœ… Before opening a PR

```bash
npm test
node --check scripts/send.mjs
npm run dry-run
```

- Keep changes minimal and focused.
- Do **not** commit secrets (`snap-profile/`), `node_modules/`, or `artifacts/`.
- If selectors changed, explain what Snapchat UI changed and include a dry-run result.
