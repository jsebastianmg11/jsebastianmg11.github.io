// Signal replay: pure math, no drawing.
// A recorded cycle is a list of segments. Inside a segment the axes move from one
// position to another with a smoothstep curve (soft start and stop, like a real axis).

export interface Segment {
  start: number; // s
  end: number; // s
  code: number; // PLC state number (999 = E-STOP)
  name: string; // state name, e.g. "ABOVE PICK"
  x: [number, number]; // X position, from -> to
  z: [number, number]; // Z position, from -> to (0 = up)
  grab: 0 | 1; // gripper closed
  detected: 0 | 1; // part detected in the gripper
  estop: 0 | 1; // emergency stop pressed
}

export interface Sample {
  code: number;
  name: string;
  x: number;
  z: number;
  grab: 0 | 1;
  detected: 0 | 1;
  estop: 0 | 1;
}

/** State of the cell at time t (seconds). */
export function sampleAt(segments: Segment[], t: number): Sample {
  const s = segments.find((q) => t < q.end) ?? segments[segments.length - 1];
  let f = Math.max(0, Math.min(1, (t - s.start) / (s.end - s.start)));
  f = f * f * (3 - 2 * f); // smoothstep
  return {
    code: s.code,
    name: s.name,
    x: s.x[0] + (s.x[1] - s.x[0]) * f,
    z: s.z[0] + (s.z[1] - s.z[0]) * f,
    grab: s.grab,
    detected: s.detected,
    estop: s.estop,
  };
}
