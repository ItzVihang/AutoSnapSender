import fs from 'node:fs';
import { solidPng } from '../src/png.mjs';

const out = process.argv[2] || process.env.SNAP_IMAGE || 'streak.png';
// 720x1280 (portrait) dark frame — a neutral snap that keeps the streak.
fs.writeFileSync(out, solidPng(720, 1280, [18, 18, 18]));
console.log(`wrote ${out}`);
