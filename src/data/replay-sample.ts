// Sample data for the signal replay (same as the design prototype).
// Two pick-and-place cycles; at 10.9 s the emergency stop is pressed with a part in the air.
// The real PLC trace replaces this file later; the replay only reads `replay`.
import type { Segment } from "../lib/replay";

type Row = [number, number, number, string, number, number, number, number, 0 | 1, 0 | 1, 0 | 1];

// start, end, state code, name, x from, x to, z from, z to, grab, part detected, e-stop
const rows: Row[] = [
  [0.0, 0.6, 10, "WAIT", 5, 5, 0, 0, 0, 0, 0],
  [0.6, 1.6, 20, "ABOVE PICK", 5, 2, 0, 0, 0, 0, 0],
  [1.6, 2.3, 30, "DOWN", 2, 2, 0, 6, 0, 0, 0],
  [2.3, 2.7, 40, "GRAB", 2, 2, 6, 6, 1, 1, 0],
  [2.7, 3.4, 50, "UP", 2, 2, 6, 0, 1, 1, 0],
  [3.4, 4.8, 60, "ABOVE PLACE", 2, 8, 0, 0, 1, 1, 0],
  [4.8, 5.5, 70, "DOWN", 8, 8, 0, 6, 1, 1, 0],
  [5.5, 5.9, 80, "RELEASE", 8, 8, 6, 6, 0, 0, 0],
  [5.9, 6.6, 90, "UP", 8, 8, 6, 0, 0, 0, 0],
  [6.6, 7.2, 10, "WAIT", 8, 8, 0, 0, 0, 0, 0],
  [7.2, 8.4, 20, "ABOVE PICK", 8, 2, 0, 0, 0, 0, 0],
  [8.4, 9.1, 30, "DOWN", 2, 2, 0, 6, 0, 0, 0],
  [9.1, 9.5, 40, "GRAB", 2, 2, 6, 6, 1, 1, 0],
  [9.5, 10.2, 50, "UP", 2, 2, 6, 0, 1, 1, 0],
  [10.2, 10.9, 60, "ABOVE PLACE", 2, 5, 0, 0, 1, 1, 0],
  [10.9, 12.4, 999, "E-STOP", 5, 5, 0, 0, 1, 1, 1],
  [12.4, 13.1, 60, "ABOVE PLACE", 5, 8.6, 0, 0, 1, 1, 0],
  [13.1, 13.8, 70, "DOWN", 8.6, 8.6, 0, 6, 1, 1, 0],
  [13.8, 14.2, 80, "RELEASE", 8.6, 8.6, 6, 6, 0, 0, 0],
  [14.2, 14.9, 90, "UP", 8.6, 8.6, 6, 0, 0, 0, 0],
];

const segments: Segment[] = rows.map(([start, end, code, name, x0, x1, z0, z1, grab, detected, estop]) => ({
  start, end, code, name, x: [x0, x1], z: [z0, z1], grab, detected, estop,
}));

export const replay = {
  segments,
  duration: 14.9, // s, length of the recording
  startAt: 3.1, // s, where the slider starts
  estopAt: 11.2, // s, where "Jump to the emergency stop" goes
};
