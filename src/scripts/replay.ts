// Signal replay: draws the gantry side view and the signal traces at time t,
// and wires Play, the time slider and "Jump to the emergency stop".
// Plain 2D canvas, no libraries. Data: src/data/replay.ts, data access: src/lib/replay.ts.
import { replay } from "../data/replay";
import { sampleAt, STATE_NAMES, type Steps } from "../lib/replay";

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const FONT = '11px "IBM Plex Mono", monospace';
const RIG_H = 170;
const LANES_H = 262;
const SPEED = 4; // Play runs at 4x

// Size the canvas for the screen's pixel density and return a clean 2D context in CSS pixels.
function fit(c: HTMLCanvasElement, h: number) {
  const w = c.clientWidth;
  const d = Math.min(devicePixelRatio || 1, 2);
  if (!w) return null;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
  }
  const g = c.getContext("2d");
  if (!g) return null;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w };
}

export function mountReplay(root: HTMLElement) {
  const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const rig = q<HTMLCanvasElement>("[data-replay-rig]");
  const lanes = q<HTMLCanvasElement>("[data-replay-lanes]");
  const scrub = q<HTMLInputElement>("[data-replay-scrub]");
  const nowEl = q<HTMLElement>("[data-replay-now]");
  const play = q<HTMLButtonElement>("[data-replay-play]");
  const estop = q<HTMLButtonElement>("[data-replay-estop]");

  const tr = replay.trace;
  const T = tr.T;
  let t = replay.startAt;
  let playing = false;
  let last = 0;

  function draw() {
    const C = {
      ink: css("--ink"), muted: css("--muted"), line: css("--line"), draw: css("--draw"),
      acc: css("--accent"), accInk: css("--accent-ink"), stop: css("--stop"), ok: css("--ok"),
      panel: css("--panel2"), bg: css("--bg"),
    };
    const s = sampleAt(tr, t);

    // Gantry side view. X runs 0-9, Z grows downward (pick at Z 5, pallet at Z 10).
    const a = fit(rig, RIG_H);
    if (a) {
      const { g, w: W } = a;
      const X = (v: number) => 70 + (v / 9) * (W - 170);
      const Y = (z: number) => 44 + z * 8.4;
      const px = X(8.1); // pick conveyor
      const sx = X(3.15); // pallet slot
      g.lineWidth = 1.5;
      g.strokeStyle = C.draw;
      g.beginPath(); // frame and floor
      g.moveTo(30, 28); g.lineTo(W - 70, 28);
      g.moveTo(30, 28); g.lineTo(30, 152);
      g.moveTo(W - 70, 28); g.lineTo(W - 70, 152);
      g.moveTo(16, 152); g.lineTo(W - 16, 152);
      g.stroke();
      g.strokeRect(px - 40, Y(5) + 14, 80, 8); // pick conveyor and its legs
      g.beginPath();
      g.moveTo(px - 32, Y(5) + 22); g.lineTo(px - 32, 152);
      g.moveTo(px + 32, Y(5) + 22); g.lineTo(px + 32, 152);
      g.stroke();
      g.strokeRect(sx - 44, Y(10) + 14, 88, 6); // pallet and its legs
      g.beginPath();
      g.moveTo(sx - 36, Y(10) + 20); g.lineTo(sx - 36, 152);
      g.moveTo(sx + 36, Y(10) + 20); g.lineTo(sx + 36, 152);
      g.stroke();

      // The part in the gripper, or the part waiting on the conveyor.
      const gy = Y(s.z);
      const gx = X(s.x);
      g.fillStyle = C.draw;
      if (s.det) g.fillRect(gx - 8, gy, 16, 14);
      else if (s.code === 1 || s.code === 2) g.fillRect(px - 8, Y(5), 16, 14);

      // Z axis and gripper jaws (closer together when closed).
      g.beginPath(); g.moveTo(gx, 36); g.lineTo(gx, gy - 8); g.stroke();
      const jaw = s.grab ? 9 : 13;
      g.beginPath();
      g.moveTo(gx - jaw, gy - 8); g.lineTo(gx + jaw, gy - 8);
      g.moveTo(gx - jaw, gy - 8); g.lineTo(gx - jaw, gy + 4);
      g.moveTo(gx + jaw, gy - 8); g.lineTo(gx + jaw, gy + 4);
      g.stroke();

      // Carriage on the X beam.
      g.fillStyle = C.acc; g.fillRect(gx - 22, 20, 44, 16);
      g.strokeStyle = C.accInk; g.lineWidth = 1; g.strokeRect(gx - 22, 20, 44, 16);

      // Stack light: green running, red in E-STOP or FAULT, yellow otherwise.
      const red = s.code === 20 || s.code === 30;
      const green = !!s.run && !red;
      const lights: [string, boolean][] = [[C.ok, green], [C.acc, !green && !red], [C.stop, red]];
      lights.forEach(([color, on], k) => {
        g.beginPath(); g.arc(W - 38, 54 + k * 26, 8, 0, Math.PI * 2);
        g.fillStyle = on ? color : C.panel; g.fill();
        g.strokeStyle = C.line; g.lineWidth = 1.5; g.stroke();
      });

      g.fillStyle = C.muted; g.font = FONT; g.textAlign = "center";
      g.fillText("PICK", px, 166);
      g.fillText("PALLET", sx, 166);
      g.fillText(`X ${s.x.toFixed(2)}  Z ${s.z.toFixed(2)}`, gx, 14);
      g.textAlign = "right";
      g.fillText(`PARTS ${s.cnt}`, W - 20, 140);
    }

    // Signal traces.
    const b = fit(lanes, LANES_H);
    if (b) {
      const { g: h, w: Wd } = b;
      const G = Wd < 520 ? 76 : 96; // room for the row names
      const R = 14;
      const TX = (v: number) => G + (v / T) * (Wd - G - R);
      const rows: [string, number][] = [["STATE", 36], ["POS X", 44], ["POS Z", 44], ["GRAB", 26], ["DETECTED", 26], ["E-STOP", 26]];
      let y = 24;
      h.font = FONT; h.textBaseline = "middle";
      h.fillStyle = C.muted; h.textAlign = "center";
      const tickStep = Wd < 520 ? 20 : 10;
      for (let k = 0; k <= T; k += tickStep) h.fillText(`${k} s`, TX(k), 10);

      // End time of entry i of a step list: the next entry's time, or the end of the trace.
      const endOf = (list: Steps, i: number) => (i + 1 < list.length ? list[i + 1][0] : T);

      rows.forEach(([name, hgt], ri) => {
        h.textAlign = "left"; h.fillStyle = C.muted; h.fillText(name, 12, y + hgt / 2);
        h.strokeStyle = C.line; h.lineWidth = 1; h.strokeRect(TX(0), y, TX(T) - TX(0), hgt);
        if (ri === 0) {
          // One block per state: GRAB and RELEASE in yellow, E-STOP and FAULT in red.
          tr.st.forEach(([start, code], i) => {
            const x0 = TX(start), x1 = TX(endOf(tr.st, i));
            const stop = code === 20 || code === 30, hot = code === 3 || code === 7;
            h.fillStyle = stop ? C.stop : hot ? C.acc : C.panel; h.fillRect(x0, y, x1 - x0, hgt);
            h.strokeStyle = C.line; h.strokeRect(x0, y, x1 - x0, hgt);
            if (x1 - x0 > 16) {
              h.fillStyle = stop ? C.bg : hot ? C.accInk : C.ink; h.textAlign = "center";
              h.fillText(String(code), (x0 + x1) / 2, y + hgt / 2);
            }
          });
        } else if (ri <= 2) {
          // Positions from the sampled arrays: X up is larger, Z down is larger.
          const arr = ri === 1 ? tr.x : tr.z;
          const max = ri === 1 ? 9 : 10;
          h.beginPath(); h.lineWidth = 1.5; h.strokeStyle = C.draw;
          arr.forEach((v, i) => {
            const px = TX(i * tr.dt);
            const py = ri === 1 ? y + hgt - 4 - (v / max) * (hgt - 8) : y + 4 + (v / max) * (hgt - 8);
            if (i) h.lineTo(px, py); else h.moveTo(px, py);
          });
          h.stroke();
        } else {
          // On/off signals as square steps.
          const list = ri === 3 ? tr.grab : ri === 4 ? tr.det : tr.es;
          h.beginPath(); h.lineWidth = 1.75; h.strokeStyle = ri === 5 ? C.stop : C.draw;
          list.forEach(([start, v], i) => {
            const py = y + hgt - 4 - v * (hgt - 8);
            if (i) h.lineTo(TX(start), py); else h.moveTo(TX(start), py);
            h.lineTo(TX(endOf(list, i)), py);
          });
          h.stroke();
        }
        y += hgt + 6;
      });

      // Time cursor.
      const cx = TX(t);
      h.strokeStyle = C.acc; h.lineWidth = 2;
      h.beginPath(); h.moveTo(cx, 18); h.lineTo(cx, y - 6); h.stroke();
      h.fillStyle = C.acc;
      h.beginPath(); h.moveTo(cx - 6, 16); h.lineTo(cx + 6, 16); h.lineTo(cx, 24); h.closePath(); h.fill();
    }

    nowEl.textContent = `t ${t.toFixed(1)} s · ${s.code} ${STATE_NAMES[s.code] ?? ""}`;
    scrub.value = String(t);
  }

  function tick(n: number) {
    if (!playing) return;
    t += Math.min(0.1, (n - last) / 1000) * SPEED;
    last = n;
    if (t >= T) t = 0;
    draw();
    requestAnimationFrame(tick);
  }
  function setPlay(on: boolean) {
    playing = on;
    play.textContent = on ? "Pause" : "Play";
    if (on) {
      last = performance.now();
      requestAnimationFrame(tick);
    }
  }

  play.addEventListener("click", () => setPlay(!playing));
  scrub.addEventListener("input", () => { t = parseFloat(scrub.value); setPlay(false); draw(); });
  estop.addEventListener("click", () => { t = replay.estopAt; setPlay(false); draw(); });

  new ResizeObserver(() => draw()).observe(lanes);
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.fonts?.ready.then(() => draw()); // redraw once IBM Plex Mono is in

  for (const el of [play, scrub, estop]) el.disabled = false;
  draw();
}
