// Signal replay: pure data access, no drawing.
// The trace was recorded in TIA Portal and resampled to a fixed step (dt).
// X and Z are sampled arrays; every other signal is a step list: [time, value] pairs,
// where each value holds until the next pair.

export type Steps = [number, number][];

export interface Trace {
  dt: number; // s between two samples of x and z
  T: number; // s, length of the recording
  x: number[]; // X position, one value per dt
  z: number[]; // Z position, one value per dt (0 = up, grows downward)
  st: Steps; // PLC state number
  run: Steps; // 1 = running
  grab: Steps; // 1 = gripper closed
  det: Steps; // 1 = part detected in the gripper
  es: Steps; // 1 = emergency stop pressed
  cnt: Steps; // parts placed
}

export interface Sample {
  code: number;
  x: number;
  z: number;
  run: number;
  grab: number;
  det: number;
  es: number;
  cnt: number;
}

export const STATE_NAMES: Record<number, string> = {
  0: "IDLE", 1: "ABOVE PICK", 2: "DOWN", 3: "GRAB", 4: "UP", 5: "ABOVE SLOT", 6: "DOWN", 7: "RELEASE", 8: "UP",
  20: "E-STOP", 21: "RESET · Z UP", 22: "RESET · HOME", 30: "FAULT",
};

/** Value of a step list at time t: the last value set at or before t. */
export function stepAt(list: Steps, t: number): number {
  let v = list[0][1];
  for (let i = 0; i < list.length && list[i][0] <= t; i++) v = list[i][1];
  return v;
}

/** State of the cell at time t (seconds). */
export function sampleAt(tr: Trace, t: number): Sample {
  const i = Math.max(0, Math.min(tr.x.length - 1, Math.round(t / tr.dt)));
  return {
    code: stepAt(tr.st, t),
    x: tr.x[i],
    z: tr.z[i],
    run: stepAt(tr.run, t),
    grab: stepAt(tr.grab, t),
    det: stepAt(tr.det, t),
    es: stepAt(tr.es, t),
    cnt: stepAt(tr.cnt, t),
  };
}
