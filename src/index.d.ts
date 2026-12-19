// Hand-written type definitions for agent-face-state (zero-build: the
// runtime is plain ESM in src/index.js; these types ship alongside it).

export interface Pad {
  pleasure: number;
  arousal: number;
  dominance: number;
}

export type FeelingName =
  | 'neutral'
  | 'calm'
  | 'warm'
  | 'curious'
  | 'unsure'
  | 'delighted'
  | 'startled'
  | 'deflated';

export type FeelingInput = FeelingName | 'custom' | Partial<Pad> | Pad;

export type Activity = 'idle' | 'listening' | 'thinking' | 'speaking' | 'working';

export interface Gaze {
  x: number;
  y: number;
}

export interface FaceState {
  feeling: { name: string; pad: Pad };
  activity: Activity;
  gaze: Gaze;
}

export interface SetFeelingOptions {
  over?: number;
  hold?: number;
}

export interface SetOptions extends SetFeelingOptions {
  feeling?: FeelingInput;
  activity?: Activity;
  gaze?: Gaze;
}

export interface AgentFaceOptions {
  resting?: FeelingInput;
  activity?: Activity;
  onChange?: (state: FaceState) => void;
}

export declare const FEELINGS: Readonly<Record<FeelingName, Pad>>;
export declare const ACTIVITIES: Readonly<Activity[]>;

export declare class AgentFace {
  constructor(options?: AgentFaceOptions);
  readonly state: FaceState;
  subscribe(fn: (state: FaceState) => void): () => boolean;
  setFeeling(feeling: FeelingInput, opts?: SetFeelingOptions): this;
  setActivity(activity: Activity): this;
  setGaze(x: number, y: number): this;
  set(opts?: SetOptions): this;
  destroy(): void;
}

export declare function createFace(options?: AgentFaceOptions): AgentFace;

export interface FaceToolDefinition {
  type: 'function';
  function: {
    name: 'set_face';
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, unknown>;
      additionalProperties: boolean;
    };
  };
}

export declare const FACE_TOOL: FaceToolDefinition;
export declare const faceTool: FaceToolDefinition;

export interface SetFaceArgs {
  feeling?: FeelingInput;
  activity?: Activity;
  over_ms?: number;
  hold_ms?: number;
}

export declare function applyToolCall(face: AgentFace, args?: SetFaceArgs): FaceState;

export default AgentFace;
