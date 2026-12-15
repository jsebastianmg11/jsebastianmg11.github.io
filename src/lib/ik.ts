// Planar IK for a 4-joint arm: base yaw q[0], then shoulder, elbow, wrist bending
// in the vertical plane. Kept free of three.js so a WebAssembly solver can replace it.

export const LINKS = [1.25, 1.05, 0.5] as const;
export const SHOULDER_HEIGHT = 0.8;
export const REACH = LINKS[0] + LINKS[1] + LINKS[2];
/** Limits (rad) for q[1..3]: shoulder, elbow, wrist. */
export const LIMITS = [[-0.15, 2.7], [-2.6, -0.08], [-2.3, 1.0]] as const;

export type Joints = [number, number, number, number];

export function wrapAngle(x: number): number {
  while (x > Math.PI) x -= 2 * Math.PI;
  while (x < -Math.PI) x += 2 * Math.PI;
  return x;
}

/** Tool position in the arm's plane: r = horizontal reach, y = height, phi = tool angle. */
export function forward(q: Joints): { r: number; y: number; phi: number } {
  const a1 = q[1], a2 = a1 + q[2], a3 = a2 + q[3];
  return {
    r: LINKS[0] * Math.cos(a1) + LINKS[1] * Math.cos(a2) + LINKS[2] * Math.cos(a3),
    y: SHOULDER_HEIGHT + LINKS[0] * Math.sin(a1) + LINKS[1] * Math.sin(a2) + LINKS[2] * Math.sin(a3),
    phi: a3,
  };
}

/**
 * Damped least squares on (reach, height, tool angle). Updates q[1..3] in place,
 * clamped to LIMITS, and returns the remaining position error in metres.
 * phi = null leaves the tool angle free (used while following the pointer).
 */
export function solve(q: Joints, rTarget: number, yTarget: number, phi: number | null, iterations = 5): number {
  const lambda = 0.02;
  const wp = phi === null ? 0 : 0.5;
  let err = 0;
  for (let it = 0; it < iterations; it++) {
    const a1 = q[1], a2 = a1 + q[2], a3 = a2 + q[3];
    const c0 = Math.cos(a1), c1 = Math.cos(a2), c2 = Math.cos(a3);
    const s0 = Math.sin(a1), s1 = Math.sin(a2), s2 = Math.sin(a3);
    const r = LINKS[0] * c0 + LINKS[1] * c1 + LINKS[2] * c2;
    const y = SHOULDER_HEIGHT + LINKS[0] * s0 + LINKS[1] * s1 + LINKS[2] * s2;

    // Position error, with the step limited to 0.3 m so far targets do not overshoot.
    let ex = rTarget - r, ey = yTarget - y;
    err = Math.hypot(ex, ey);
    if (err > 0.3) { ex *= 0.3 / err; ey *= 0.3 / err; }
    const e2 = phi === null ? 0 : wp * Math.max(-0.5, Math.min(0.5, wrapAngle(phi - a3)));

    // Jacobian rows: how reach (Jr) and height (Jy) change per joint.
    const Jr = [-(LINKS[0] * s0 + LINKS[1] * s1 + LINKS[2] * s2), -(LINKS[1] * s1 + LINKS[2] * s2), -(LINKS[2] * s2)];
    const Jy = [LINKS[0] * c0 + LINKS[1] * c1 + LINKS[2] * c2, LINKS[1] * c1 + LINKS[2] * c2, LINKS[2] * c2];

    // M = J Jᵀ + λI (symmetric 3×3), solved with its cofactors.
    const m00 = Jr[0] * Jr[0] + Jr[1] * Jr[1] + Jr[2] * Jr[2] + lambda;
    const m01 = Jr[0] * Jy[0] + Jr[1] * Jy[1] + Jr[2] * Jy[2];
    const m02 = wp * (Jr[0] + Jr[1] + Jr[2]);
    const m11 = Jy[0] * Jy[0] + Jy[1] * Jy[1] + Jy[2] * Jy[2] + lambda;
    const m12 = wp * (Jy[0] + Jy[1] + Jy[2]);
    const m22 = 3 * wp * wp + lambda;
    const k00 = m11 * m22 - m12 * m12, k01 = m02 * m12 - m01 * m22, k02 = m01 * m12 - m02 * m11;
    const k11 = m00 * m22 - m02 * m02, k12 = m01 * m02 - m00 * m12, k22 = m00 * m11 - m01 * m01;
    const det = m00 * k00 + m01 * k01 + m02 * k02;
    const w0 = (k00 * ex + k01 * ey + k02 * e2) / det;
    const w1 = (k01 * ex + k11 * ey + k12 * e2) / det;
    const w2 = (k02 * ex + k12 * ey + k22 * e2) / det;

    // Joint step Δq = Jᵀ w, clamped to each joint's limits.
    for (let j = 0; j < 3; j++) {
      const next = q[j + 1] + Jr[j] * w0 + Jy[j] * w1 + wp * w2;
      q[j + 1] = Math.min(LIMITS[j][1], Math.max(LIMITS[j][0], next));
    }
  }
  return err;
}
