<p align="center">
  <img src=".github/readme/banner.gif" alt="An abstract face cycling through feelings — calm, warm, curious, delighted, unsure, deflated" width="880">
</p>

# agent-face-state

A state machine for your agent's face — feelings, activities and gaze-ready state, for any renderer.

Your agent already *has* feelings and a job to do. It sounds unsure, then delighted; it listens, thinks, speaks, works. But its face — if it has one — is usually a static image, or a pile of ad-hoc CSS classes that drift out of sync with what the agent is actually doing.

`agent-face-state` is the small missing layer underneath: one framework-agnostic state machine that tracks **how the agent feels** and **what it is doing**, eases between expressions, and notifies whatever renderer you like — SVG, canvas, CSS, a 3D avatar, a robot — so the face always matches the moment. Zero dependencies. About 300 lines. Yours to read in one sitting.

## Install

```bash
npm install agent-face-state
```

Or just copy `src/index.js` into your project — it's a single self-contained ESM file with hand-written types in `src/index.d.ts`.

## Quick start

```js
import { createFace } from 'agent-face-state';

const face = createFace({ resting: 'calm' });

// Any renderer can follow the state:
face.subscribe(({ feeling, activity, gaze }) => {
  drawMyFace(feeling.pad, activity, gaze);
});

// Feelings ease over time; activities switch instantly; the two are independent.
face.setFeeling('curious', { over: 700 });
face.setActivity('thinking');

// Hold a feeling, then drift back to the resting mood on its own:
face.setFeeling('startled', { over: 200, hold: 1500 });
```

There's a live example in [`demo/index.html`](demo/index.html) — a single static file with a plain SVG face, buttons for every feeling and activity, and a simulated agent. Just open it in a browser.

## Feelings

Feelings live in a continuous **PAD space** — pleasure, arousal and dominance, each from −1 to 1 — so expressions can blend and ease instead of snapping between stickers. Named presets sit on top of the space:

| Feeling    | Pleasure | Arousal | Dominance | Reads as |
|------------|----------|---------|-----------|----------|
| `neutral`  | 0.0 | 0.0 | 0.0 | blank, present |
| `calm`     | 0.3 | −0.4 | 0.2 | settled, unhurried (the default resting mood) |
| `warm`     | 0.6 | 0.1 | 0.3 | friendly, welcoming |
| `curious`  | 0.3 | 0.5 | −0.1 | interested, leaning in |
| `unsure`   | −0.2 | 0.3 | −0.5 | hesitant, checking |
| `delighted`| 0.9 | 0.7 | 0.5 | genuinely pleased |
| `startled` | −0.1 | 0.9 | −0.4 | caught off guard |
| `deflated` | −0.6 | −0.5 | −0.4 | disappointed, low |

You can also pass raw PAD values — `face.setFeeling({ pleasure: 0.4, arousal: 0.8, dominance: 0 })` — and the state reports it as `custom`. Renderers typically map pleasure to the mouth, arousal to eye openness and energy, and dominance to brow and posture, but the mapping is yours.

Transitions take an `over` duration (ms) with ease-in-out interpolation, and an optional `hold`: keep the feeling for that long, then ease back to the resting mood automatically. That's the whole "react, then settle" behaviour a believable face needs, handled for you.

## Activities

What the agent is *doing* is a separate axis, set independently of feeling — an agent can be delighted while speaking, or unsure while thinking:

`idle` · `listening` · `thinking` · `speaking` · `working`

```js
face.setActivity('listening');
face.set({ feeling: 'warm', activity: 'speaking' }); // both at once
face.setGaze(0.5, -0.2); // gaze target, each axis −1..1, for renderers that track a pointer or a speaker
```

## The agent tool

The point of a face is that the *agent* drives it. `agent-face-state` ships a ready-made tool definition — a JSON-schema-shaped function object you can hand to a language model as-is:

```js
import { FACE_TOOL, applyToolCall } from 'agent-face-state';

const tools = [FACE_TOOL]; // give this to your model

// When the model calls it:
applyToolCall(face, toolCallArguments); // { feeling?, activity?, over_ms?, hold_ms? }
```

The tool is called `set_face`. Its description tells the model to call it whenever its emotional tone or current activity changes, so the face the user sees matches what the agent is doing. The demo's "simulated agent" button runs exactly this flow with a scripted sequence.

## What it handles / what you handle

**It handles**

- Feeling state (PAD + named presets) and activity state, kept independent
- Eased transitions between expressions, with durations you control
- `hold` timing and the automatic return to a resting mood
- Gaze target state
- Subscriptions — `face.subscribe(fn)` pushes a fresh snapshot on every change, starting immediately
- The `set_face` tool definition and argument validation

**You handle**

- **Rendering** — drawing the face (SVG, canvas, CSS, WebGL, hardware) from the state snapshots
- **Voice** — speech synthesis, audio, lip sync
- **The brain** — the model, its prompts, and deciding *when* to call `set_face`

That split is deliberate: expression state is the part every animated agent re-implements badly. Rendering is the part that's actually yours.

## Tests

```bash
npm test   # plain node, no test framework
```

## License

MIT — Copyright (c) 2026 Ihab Chenine. See [LICENSE](LICENSE).

---

## Want the whole character?

This library is the expression layer. [getvoiceavatar.com](https://getvoiceavatar.com) is the full character receptionist — a named character who speaks, answers, books appointments and reports to the owner. Owned outright, no per-minute meter. If you're building the face and find yourself also needing the voice, the answers and the booking, that's the finished version of this idea.
