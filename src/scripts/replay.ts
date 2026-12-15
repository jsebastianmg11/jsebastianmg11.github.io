// Signal replay: draws the gantry side view and the signal traces at time t,
// and wires Play, the time slider and "Jump to the emergency stop".
// Plain 2D canvas, no libraries. Data: src/data/replay-sample.ts, math: src/lib/replay.ts.
import { replay } from "../data/replay-sample";
import { sampleAt } from "../lib/replay";

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const FONT = '11px "IBM Plex Mono", monospace';
const RIG_H = 170;
const LANES_H = 262;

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

  const { segments, duration: T } = replay;
  const at = (time: number) => sampleAt(segments, time);
  let t = replay.startAt;
  let playing = false;
  let last = 0;

  function draw() {
    const C = {
      ink: css("--ink"), muted: css("--muted"), line: css("--line"), draw: css("--draw"),
      acc: css("--accent"), accInk: css("--accent-ink"), stop: css("--stop"), ok: css("--ok"),
      panel: css("--panel2"), bg: css("--bg"),
    };
    const s = at(t);

    // Gantry side view.
    const a = fit(rig, RIG_H);
    if (a) {
      const { g, w: W } = a;
      const X = (v: number) => 56 + (v / 10) * (W - 150);
      g.lineWidth = 1.5;
      g.strokeStyle = C.draw;
      g.beginPath(); // frame and floor
      g.moveTo(30, 28); g.lineTo(W - 64, 28);
      g.moveTo(30, 28); g.lineTo(30, 146);
      g.moveTo(W - 64, 28); g.lineTo(W - 64, 146);
      g.moveTo(16, 146); g.lineTo(W - 16, 146);
      g.stroke();
      g.strokeRect(X(2) - 42, 132, 84, 10); // pick conveyor
      g.beginPath(); // box and its legs
      g.moveTo(X(8.3) - 44, 106); g.lineTo(X(8.3) - 44, 132); g.lineTo(X(8.3) + 44, 132); g.lineTo(X(8.3) + 44, 106);
      g.moveTo(X(8.3) - 36, 132); g.lineTo(X(8.3) - 36, 146);
      g.moveTo(X(8.3) + 36, 132); g.lineTo(X(8.3) + 36, 146);
      g.stroke();

      // Parts already in the box, the part in the gripper, or the part waiting on the conveyor.
      const placed = segments.filter((seg) => seg.code === 80 && seg.start <= t).length;
      g.fillStyle = C.draw;
      for (let i = 0; i < placed; i++) g.fillRect(X(i ? 8.6 : 8) - 8, 118, 16, 14);
      const gy = 56 + (s.z / 6) * 62;
      const gx = X(s.x);
      if (s.detected) g.fillRect(gx - 8, gy, 16, 14);
      else if (s.code <= 40) g.fillRect(X(2) - 8, 118, 16, 14);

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

      // Stack lights: running, waiting, emergency stop.
      const lights: [string, boolean][] = [[C.ok, s.code >= 20 && s.code <= 90], [C.acc, s.code === 10], [C.stop, s.code === 999]];
      lights.forEach(([color, on], k) => {
        g.beginPath(); g.arc(W - 34, 54 + k * 26, 8, 0, Math.PI * 2);
        g.fillStyle = on ? color : C.panel; g.fill();
        g.strokeStyle = C.line; g.lineWidth = 1.5; g.stroke();
      });

      g.fillStyle = C.muted; g.font = FONT; g.textAlign = "center";
      g.fillText("PICK", X(2), 162);
      g.fillText("BOX", X(8.3), 162);
      g.fillText(`X ${s.x.toFixed(1)}  Z ${s.z.toFixed(1)}`, gx, 14);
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
      for (let k = 0; k <= T; k += 2) h.fillText(`${k} s`, TX(k), 10);

      rows.forEach(([name, hgt], ri) => {
        h.textAlign = "left"; h.fillStyle = C.muted; h.fillText(name, 12, y + hgt / 2);
        h.strokeStyle = C.line; h.lineWidth = 1; h.strokeRect(TX(0), y, TX(T) - TX(0), hgt);
        if (ri === 0) {
          // One block per state: GRAB and RELEASE in yellow, E-STOP in red.
          for (const seg of segments) {
            const x0 = TX(seg.start), x1 = TX(seg.end);
            const stop = seg.code === 999, key = seg.code === 40 || seg.code === 80;
            h.fillStyle = stop ? C.stop : key ? C.acc : C.panel; h.fillRect(x0, y, x1 - x0, hgt);
            h.strokeStyle = C.line; h.strokeRect(x0, y, x1 - x0, hgt);
            if (x1 - x0 > 20) {
              h.fillStyle = stop ? C.bg : key ? C.accInk : C.ink; h.textAlign = "center";
              h.fillText(stop ? "STOP" : String(seg.code), (x0 + x1) / 2, y + hgt / 2);
            }
          }
        } else {
          h.beginPath(); h.lineWidth = 1.75; h.strokeStyle = ri === 5 ? C.stop : C.draw;
          for (let tt = 0; tt <= T + 0.001; tt += 0.04) {
            const v = at(tt);
            const val = ri === 1 ? v.x / 10 : ri === 2 ? v.z / 6 : ri === 3 ? v.grab : ri === 4 ? v.detected : v.estop;
            const py = y + hgt - 4 - val * (hgt - 8);
            if (tt === 0) h.moveTo(TX(tt), py); else h.lineTo(TX(tt), py);
          }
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

    nowEl.textContent = `t ${t.toFixed(2)} s · ${s.code} ${s.name}`;
    scrub.value = String(t);
  }

  function tick(n: number) {
    if (!playing) return;
    t += Math.min(0.05, (n - last) / 1000);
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
