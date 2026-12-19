/**
 * agent-face-state
 *
 * A tiny, zero-dependency, renderer-agnostic state machine for an AI agent's
 * face. It tracks two independent axes:
 *
 *   - feeling  — where the agent is in PAD space (pleasure / arousal /
 *                dominance, each -1..1), with named presets on top.
 *   - activity — what the agent is doing right now: idle, listening,
 *                thinking, speaking or working.
 *
 * Plus a gaze target a renderer can follow. The library owns state,
 * transitions, timing and subscriptions. Rendering, voice and the agent's
 * brain are yours.
 *
 * MIT — Copyright (c) 2026 Ihab Chenine
 */

export const FEELINGS = Object.freeze({
  neutral:  { pleasure:  0.0, arousal:  0.0, dominance:  0.0 },
  calm:     { pleasure:  0.3, arousal: -0.4, dominance:  0.2 },
  warm:     { pleasure:  0.6, arousal:  0.1, dominance:  0.3 },
  curious:  { pleasure:  0.3, arousal:  0.5, dominance: -0.1 },
  unsure:   { pleasure: -0.2, arousal:  0.3, dominance: -0.5 },
  delighted: { pleasure:  0.9, arousal:  0.7, dominance:  0.5 },
  startled: { pleasure: -0.1, arousal:  0.9, dominance: -0.4 },
  deflated: { pleasure: -0.6, arousal: -0.5, dominance: -0.4 },
});

export const ACTIVITIES = Object.freeze([
  'idle',
  'listening',
  'thinking',
  'speaking',
  'working',
]);

const clamp = (v) => Math.max(-1, Math.min(1, Number(v) || 0));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function resolveFeeling(input) {
  if (typeof input === 'string') {
    const pad = FEELINGS[input];
    if (!pad) throw new Error(`agent-face-state: unknown feeling "${input}"`);
    return { name: input, pad: { ...pad } };
  }
  if (input && typeof input === 'object') {
    const pad = {
      pleasure: clamp(input.pleasure),
      arousal: clamp(input.arousal),
      dominance: clamp(input.dominance),
    };
    for (const [name, preset] of Object.entries(FEELINGS)) {
      if (
        Math.abs(preset.pleasure - pad.pleasure) < 0.01 &&
        Math.abs(preset.arousal - pad.arousal) < 0.01 &&
        Math.abs(preset.dominance - pad.dominance) < 0.01
      ) {
        return { name, pad };
      }
    }
    return { name: 'custom', pad };
  }
  throw new Error('agent-face-state: feeling must be a preset name or a PAD object');
}

export class AgentFace {
  /**
   * @param {object} [options]
   * @param {string|object} [options.resting='calm'] feeling returned to after a hold expires
   * @param {string} [options.activity='idle']
   * @param {(state: object) => void} [options.onChange]
   */
  constructor(options = {}) {
    const resting = resolveFeeling(options.resting ?? 'calm');
    this._resting = resting;
    this._feeling = { name: resting.name, pad: { ...resting.pad } };
    this._activity = 'idle';
    if (options.activity !== undefined) this.setActivity(options.activity);
    this._gaze = { x: 0, y: 0 };
    this._listeners = new Set();
    if (typeof options.onChange === 'function') this._listeners.add(options.onChange);
    this._anim = null; // { from, to, name, start, duration, holdUntil, phase }
    this._timer = null;
    this._holdTimer = null;
  }

  /** Current immutable snapshot: { feeling: {name, pad}, activity, gaze } */
  get state() {
    return {
      feeling: { name: this._feeling.name, pad: { ...this._feeling.pad } },
      activity: this._activity,
      gaze: { ...this._gaze },
    };
  }

  /** Subscribe to state changes. Returns an unsubscribe function. */
  subscribe(fn) {
    if (typeof fn !== 'function') throw new Error('agent-face-state: subscribe needs a function');
    this._listeners.add(fn);
    fn(this.state);
    return () => this._listeners.delete(fn);
  }

  _emit() {
    const snapshot = this.state;
    for (const fn of this._listeners) fn(snapshot);
  }

  /**
   * Set the feeling, easing from the current PAD position.
   * @param {string|object} feeling preset name or { pleasure, arousal, dominance }
   * @param {object} [opts]
   * @param {number} [opts.over=600] transition duration in ms
   * @param {number} [opts.hold=0] if > 0, stay this long (ms) then ease back to the resting feeling
   */
  setFeeling(feeling, opts = {}) {
    const target = resolveFeeling(feeling);
    const over = Math.max(0, opts.over ?? 600);
    const hold = Math.max(0, opts.hold ?? 0);
    this._clearTimers();
    if (over === 0) {
      this._feeling = target;
      this._emit();
      if (hold > 0) this._scheduleReturn(hold);
      return this;
    }
    this._anim = {
      from: { ...this._feeling.pad },
      to: target.pad,
      name: target.name,
      start: Date.now(),
      duration: over,
      hold,
    };
    const step = () => {
      const t = Math.min(1, (Date.now() - this._anim.start) / this._anim.duration);
      const e = easeInOut(t);
      this._feeling = {
        name: t >= 1 ? this._anim.name : this._feeling.name,
        pad: t >= 1
          ? { ...this._anim.to }
          : {
              pleasure: this._anim.from.pleasure + (this._anim.to.pleasure - this._anim.from.pleasure) * e,
              arousal: this._anim.from.arousal + (this._anim.to.arousal - this._anim.from.arousal) * e,
              dominance: this._anim.from.dominance + (this._anim.to.dominance - this._anim.from.dominance) * e,
            },
      };
      this._emit();
      if (t < 1) {
        this._timer = setTimeout(step, 16);
        if (this._timer && typeof this._timer.unref === 'function') this._timer.unref();
      } else {
        const { hold } = this._anim;
        this._anim = null;
        if (hold > 0) this._scheduleReturn(hold);
      }
    };
    step();
    return this;
  }

  _scheduleReturn(hold) {
    this._holdTimer = setTimeout(() => {
      this._holdTimer = null;
      // Return to resting mood with a gentle ease. setFeeling with a PAD
      // object names the result by preset match; force the resting name.
      const resting = this._resting;
      this.setFeeling({ ...resting.pad }, { over: 600 });
      if (this._anim) this._anim.name = resting.name;
    }, hold);
    if (this._holdTimer && typeof this._holdTimer.unref === 'function') this._holdTimer.unref();
  }

  _clearTimers() {
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    if (this._holdTimer) { clearTimeout(this._holdTimer); this._holdTimer = null; }
    this._anim = null;
  }

  /** Set the activity. Independent of feeling. */
  setActivity(activity) {
    if (!ACTIVITIES.includes(activity)) {
      throw new Error(`agent-face-state: unknown activity "${activity}" (expected one of ${ACTIVITIES.join(', ')})`);
    }
    this._activity = activity;
    this._emit();
    return this;
  }

  /** Set a gaze target, each axis -1..1. Renderers ease toward it. */
  setGaze(x, y) {
    this._gaze = { x: clamp(x), y: clamp(y) };
    this._emit();
    return this;
  }

  /** Convenience: set feeling and/or activity (and timing) in one call. */
  set({ feeling, activity, over, hold, gaze } = {}) {
    if (activity !== undefined) this.setActivity(activity);
    if (gaze) this.setGaze(gaze.x, gaze.y);
    if (feeling !== undefined) this.setFeeling(feeling, { over, hold });
    return this;
  }

  /** Stop any running transition/hold timers. */
  destroy() {
    this._clearTimers();
    this._listeners.clear();
  }
}

/** Factory shortcut: createFace({ resting: 'warm' }) */
export function createFace(options) {
  return new AgentFace(options);
}

/**
 * The agent-callable tool definition. Hand this to your LLM as a tool /
 * function definition; when the model calls `set_face`, pass the arguments
 * to applyToolCall(face, args).
 */
export const FACE_TOOL = Object.freeze({
  type: 'function',
  function: {
    name: 'set_face',
    description:
      "Set the agent's facial expression and current activity. Call this whenever your emotional tone or what you are doing changes, so the face the user sees matches. Feeling and activity are independent: pick the feeling that matches your tone and the activity that matches what you are doing.",
    parameters: {
      type: 'object',
      properties: {
        feeling: {
          type: 'string',
          enum: Object.keys(FEELINGS),
          description: 'The emotion to show on the face.',
        },
        activity: {
          type: 'string',
          enum: [...ACTIVITIES],
          description: 'What the agent is doing right now.',
        },
        over_ms: {
          type: 'number',
          description: 'How long the expression change should take, in milliseconds. Default 600.',
        },
        hold_ms: {
          type: 'number',
          description: 'If set, keep this feeling for this many milliseconds, then return to the resting mood.',
        },
      },
      additionalProperties: false,
    },
  },
});

export const faceTool = FACE_TOOL;

/** Apply a `set_face` tool call's arguments to a face instance. */
export function applyToolCall(face, args = {}) {
  const { feeling, activity, over_ms, hold_ms } = args ?? {};
  face.set({
    feeling,
    activity,
    over: over_ms,
    hold: hold_ms,
  });
  return face.state;
}

export default AgentFace;
