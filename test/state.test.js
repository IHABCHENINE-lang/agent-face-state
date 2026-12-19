// Sanity tests for agent-face-state. Run with plain node:
//   node test/state.test.js
import assert from 'node:assert/strict';
import {
  AgentFace,
  createFace,
  FEELINGS,
  ACTIVITIES,
  FACE_TOOL,
  applyToolCall,
} from '../src/index.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// 1. Defaults: resting feeling is calm, activity idle.
{
  const face = createFace();
  assert.equal(face.state.feeling.name, 'calm');
  assert.deepEqual(face.state.feeling.pad, FEELINGS.calm);
  assert.equal(face.state.activity, 'idle');
  assert.deepEqual(face.state.gaze, { x: 0, y: 0 });
  face.destroy();
  ok('defaults: resting calm, idle, centred gaze');
}

// 2. Instant feeling change (over: 0).
{
  const face = new AgentFace();
  face.setFeeling('delighted', { over: 0 });
  assert.equal(face.state.feeling.name, 'delighted');
  assert.deepEqual(face.state.feeling.pad, FEELINGS.delighted);
  face.destroy();
  ok('instant transition lands exactly on the preset');
}

// 3. Eased transition reaches the target and names it.
{
  const face = createFace();
  face.setFeeling('startled', { over: 60 });
  await wait(150);
  assert.equal(face.state.feeling.name, 'startled');
  assert.deepEqual(face.state.feeling.pad, FEELINGS.startled);
  face.destroy();
  ok('eased transition completes on target PAD');
}

// 4. Custom PAD input clamps to -1..1 and is named "custom".
{
  const face = createFace();
  face.setFeeling({ pleasure: 5, arousal: -0.25, dominance: 0 }, { over: 0 });
  assert.equal(face.state.feeling.name, 'custom');
  assert.equal(face.state.feeling.pad.pleasure, 1);
  face.destroy();
  ok('custom PAD clamps and is named custom');
}

// 5. Activity is independent of feeling.
{
  const face = createFace();
  face.setActivity('listening');
  face.setFeeling('curious', { over: 0 });
  assert.equal(face.state.activity, 'listening');
  assert.equal(face.state.feeling.name, 'curious');
  assert.throws(() => face.setActivity('dancing'), /unknown activity/);
  face.destroy();
  ok('activity independent of feeling; bad activity throws');
}

// 6. Hold expiry returns to the resting mood.
{
  const face = createFace({ resting: 'warm' });
  face.setFeeling('startled', { over: 0, hold: 80 });
  assert.equal(face.state.feeling.name, 'startled');
  await wait(80 + 700); // hold + return ease
  assert.equal(face.state.feeling.name, 'warm');
  assert.deepEqual(face.state.feeling.pad, FEELINGS.warm);
  face.destroy();
  ok('hold expiry returns to resting feeling');
}

// 7. Subscribe notifies immediately and on change; unsubscribe stops it.
{
  const face = createFace();
  const seen = [];
  const unsub = face.subscribe((s) => seen.push(s.feeling.name + ':' + s.activity));
  assert.equal(seen.length, 1); // immediate snapshot
  face.setActivity('thinking');
  assert.equal(seen.at(-1), 'calm:thinking');
  unsub();
  face.setActivity('idle');
  assert.equal(seen.length, 2);
  face.destroy();
  ok('subscribe/unsubscribe semantics');
}

// 8. Gaze clamps and notifies through state.
{
  const face = createFace();
  face.setGaze(2, -0.5);
  assert.deepEqual(face.state.gaze, { x: 1, y: -0.5 });
  face.destroy();
  ok('gaze clamps to -1..1');
}

// 9. The agent tool definition is a well-formed function schema.
{
  assert.equal(FACE_TOOL.type, 'function');
  assert.equal(FACE_TOOL.function.name, 'set_face');
  const props = FACE_TOOL.function.parameters.properties;
  assert.deepEqual(props.feeling.enum, Object.keys(FEELINGS));
  assert.deepEqual(props.activity.enum, [...ACTIVITIES]);
  ok('FACE_TOOL schema matches the state machine');
}

// 10. applyToolCall drives the face like an agent would.
{
  const face = createFace();
  const state = applyToolCall(face, { feeling: 'unsure', activity: 'thinking', over_ms: 0 });
  assert.equal(state.feeling.name, 'unsure');
  assert.equal(state.activity, 'thinking');
  face.destroy();
  ok('applyToolCall applies a set_face call');
}

console.log(`\n${passed} tests passed`);
