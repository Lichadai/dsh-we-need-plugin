import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildOrientationSeedBlock, toolStepOrientationSeed, SEED, SYSTEM_REGISTER, CONTINUE_WORK,
  ORIENTATION_LABEL, ORIENTATION_END, ORIENTATION_CONTINUE, isTarget } from '../index.js';

const raw = readFileSync(new URL('../seed.txt', import.meta.url), 'utf8');
assert.equal(raw, SEED);
const initiative = 'We need to keep seeking and trying solutions within scope without waiting to be asked or sacrificing quality.';
assert.equal(raw.length, 998);
assert.equal(raw.split('. ')[1] + '.', initiative);
assert.equal(raw.split(initiative).length, 2);
assert.match(raw, /^[\x20-\x7e]+$/);
for (const sentence of raw.split(/(?<=[.?]) /)) {
  assert.match(sentence, /^(We need|Need|Should|Must|Could|Let's) /);
}
for (const id of ['deepseek-v4.1-flash-1017', 'deepseek-v4.1-flash-1214', 'DeepSeek-V4.1-Flash-1214']) {
  assert.equal(isTarget(id, ''), true);
}
assert.equal(toolStepOrientationSeed([], 'off'), raw);
for (const mode of ['example', 'full']) {
  const frame = [ORIENTATION_LABEL, SEED, '', ORIENTATION_END].join('\n');
  const initial = buildOrientationSeedBlock([], mode);
  assert.equal(initial, frame + '\n\n' + ORIENTATION_CONTINUE);
  assert.equal(toolStepOrientationSeed([], mode), frame);
  assert.doesNotMatch([initial, SYSTEM_REGISTER, CONTINUE_WORK].join('\n'), /Kimi|style only|style example|reasoning template|【|】/i);
}
console.log('PASS 4.4.7 seed and guidance');
