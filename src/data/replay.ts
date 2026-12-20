// The recorded run shown by the signal replay on the case study.
// Trace: TIA Portal, 13 Dec 2026, resampled to 0.1 s (p1-trace.json, same as the design prototype).
import type { Trace } from "../lib/replay";
import trace from "./p1-trace.json";

export const replay = {
  trace: trace as Trace,
  startAt: 17.6, // s, the slider starts in the first cycle, during the grab
  estopAt: 47.9, // s, just after the emergency stop is pressed (47.82 s)
};
