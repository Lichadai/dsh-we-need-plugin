// 4.4.5 seed isolation: one non-code frame around lead-in + raw seed + close note.
// The frame is full-width section punctuation, not a quote or code fence, so the
// seed stays a bare first-person trace while the model gets one unambiguous block.
import assert from 'node:assert/strict';
import {
  injectSeed, fillAssistantContent, reasoningTextOf, anchorAfterCompaction, toolStepOrientationSeed,
  SEED, ORIENTATION_FRAME_OPEN, ORIENTATION_FRAME_CLOSE,
  ORIENTATION_LABEL, ORIENTATION_END, ORIENTATION_CONTINUE,
  ORIENTATION_PREVIOUS_HEAD,
} from '../index.js';

const OPTIONS = { provider: 'opendesign', model: 'deepseek-v4.1-flash', maxTokens: 300000 };
const MODEL = { name: 'DeepSeek-V4.1-Flash' };
const textOf = (m) => Array.isArray(m.content)
  ? m.content.filter((b) => b?.type === 'text' || b?.type === undefined).map((b) => b.text || '').join('')
  : String(m.content || '');
const user = (t) => ({ role: 'user', content: [{ type: 'text', text: t }], source: { kind: 'user' } });
const seedOf = (msgs) => msgs.find((m) => m?.role === 'assistant' && String(m.id ?? '').startsWith('weneed-seed-'));
const flags = (mode, usage) => ({ orientation: { mode, usage } });
const count = (text, part) => text.split(part).length - 1;
function assertOneFrame(text) {
  assert.equal(count(text, ORIENTATION_FRAME_OPEN), 1, 'exactly one frame opener');
  assert.equal(count(text, ORIENTATION_FRAME_CLOSE), 1, 'exactly one frame closer');
  const open = text.indexOf(ORIENTATION_FRAME_OPEN);
  const label = text.indexOf(ORIENTATION_LABEL);
  const seed = text.indexOf(SEED);
  const end = text.indexOf(ORIENTATION_END);
  const close = text.indexOf(ORIENTATION_FRAME_CLOSE);
  assert.ok(open >= 0 && label > open && seed > label && end > seed && close > end, 'frame encloses lead-in, raw seed, close note in order');
  assert.equal(text.indexOf(SEED, seed + 1), -1, 'raw seed appears exactly once');
  assert.equal(text.includes(`"${SEED}"`), false, 'no ASCII quotation around the seed');
  assert.equal(text.includes('```'), false, 'no code fence');
  assert.equal(text.includes('~~~'), false, 'no tilde fence');
  assert.equal(text.includes('<seed>'), false, 'no XML-style seed tag');
}

// 1. example mode: first-turn block is one frame plus the outside continue line
{
  const out = injectSeed([user('Need do work.')], OPTIONS, MODEL, undefined, false, 'we-need', false, flags('example'));
  const seed = seedOf(out.messages);
  const text = textOf(seed);
  assert.ok(text.startsWith(ORIENTATION_FRAME_OPEN), 'frame is the first byte');
  assertOneFrame(text);
  assert.ok(text.indexOf(ORIENTATION_CONTINUE) > text.indexOf(ORIENTATION_FRAME_CLOSE), 'continue stays outside the frame');
  assert.equal(reasoningTextOf(seed).trim(), text, 'reasoning channel carries the same framed block');
}

// 2. full mode: previous thinking is real history, so it must sit outside the frame
{
  const msgs = [
    user('Need first.'),
    { role: 'assistant', content: [{ type: 'reasoning', text: 'Need prior plan.' }], source: { kind: 'model', replayState: { response: { api: 'openai-completions' }, blocks: [{ type: 'reasoning', thinkingSignature: 'reasoning_content' }] } } },
    user('Need continue.'),
  ];
  const text = textOf(seedOf(injectSeed(msgs, OPTIONS, MODEL, undefined, false, 'we-need', false, flags('full')).messages));
  assertOneFrame(text);
  assert.ok(text.indexOf(ORIENTATION_PREVIOUS_HEAD) > text.indexOf(ORIENTATION_FRAME_CLOSE), 'previous thinking must be outside the frame');
  assert.ok(text.indexOf(ORIENTATION_CONTINUE) > text.indexOf(ORIENTATION_PREVIOUS_HEAD), 'continue follows the real previous thinking');
}

// 3. contentFill head: the turn's own reasoning stays first, then the closed
// frame, and the continue line is the last instruction outside the frame.
{
  const msgs = [user('Need do work.'), {
    role: 'assistant',
    content: [{ type: 'reasoning', text: 'Need inspect the file.' }, { type: 'tool-call', id: 'c1', name: 'read', arguments: {} }],
    source: { kind: 'model', replayState: { response: { api: 'openai-completions' }, blocks: [{ type: 'reasoning', thinkingSignature: 'reasoning_content' }, { type: 'tool-call' }] } },
  }];
  const out = fillAssistantContent(msgs, 'seed-continue-reasoning', 0, { mode: 'full', placement: 'assistant', scope: 'task' });
  const text = textOf(out[1]);
  assertOneFrame(text);
  assert.ok(text.indexOf('Need inspect the file.') < text.indexOf(ORIENTATION_FRAME_OPEN), 'the turn own reasoning leads');
  assert.ok(text.indexOf(ORIENTATION_CONTINUE) > text.indexOf(ORIENTATION_FRAME_CLOSE), 'continue is outside the frame');
  assert.ok(text.indexOf(ORIENTATION_CONTINUE) > text.indexOf('Need inspect the file.'), 'continue comes after the real reasoning');
  assert.equal(reasoningTextOf(out[1]).trim(), 'Need inspect the file.', 'reasoning channel remains the turn own reasoning');
}

// 4. post-compaction re-anchor uses the same closed frame, never a bare seed
{
  const assistant = {
    role: 'assistant',
    content: [
      { type: 'reasoning', text: 'Need old plan.' },
      { type: 'tool-call', id: 'c1', name: 'read', arguments: {} },
    ],
    source: { kind: 'model', replayState: { response: { api: 'openai-completions' }, blocks: [{ type: 'reasoning', thinkingSignature: 'reasoning_content' }, { type: 'tool-call' }] } },
  };
  const msgs = [
    user('Need old task.'),
    { role: 'user', content: [{ type: 'text', text: '<compacted-summary>checkpoint</compacted-summary>' }] },
    assistant,
    { role: 'tool', toolCallId: 'c1', content: [{ type: 'text', text: 'ok' }] },
  ];
  const framed = toolStepOrientationSeed(msgs, 'full');
  const out = anchorAfterCompaction(msgs, 'reasoning', framed);
  assert.notEqual(out, msgs, 'post-compaction anchor must land');
  const reasoning = reasoningTextOf(out[2]);
  assertOneFrame(reasoning);
  assert.ok(reasoning.includes(framed), 'inserted block is the framed seed');
  assert.equal(reasoning.split(SEED).length - 1, 1, 'post-compaction seed appears once');
}

console.log('seed-frame-445: all assertions passed');
