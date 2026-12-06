import test from 'node:test';
import assert from 'node:assert/strict';
import { solidPng } from '../src/png.mjs';
import { selectors } from '../src/selectors.mjs';

test('solidPng writes a valid PNG header and dimensions', () => {
  const png = solidPng(16, 8, [1, 2, 3]);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.toString('ascii', 12, 16), 'IHDR');
  assert.equal(png.readUInt32BE(16), 16);
  assert.equal(png.readUInt32BE(20), 8);
});

test('every selector group is a non-empty list of strings', () => {
  for (const [group, list] of Object.entries(selectors)) {
    assert.ok(Array.isArray(list) && list.length > 0, `${group} is empty`);
    for (const selector of list) {
      assert.equal(typeof selector, 'string', `${group} has a non-string selector`);
      assert.ok(selector.length > 0, `${group} has an empty selector`);
    }
  }
});
