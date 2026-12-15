// The home page arm: a three.js scene driven by the IK solver in ../lib/ik.
// Loaded on demand by ArmView.astro; the static SVG stays if anything here fails.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, EdgesGeometry, Group,
  HemisphereLight, Line, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
  type Material,
} from "three";
import { LIMITS, LINKS, REACH, SHOULDER_HEIGHT, forward, solve, wrapAngle, type Joints } from "../lib/ik";

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function mountArm(view: HTMLElement): void {
  const canvas = view.querySelector<HTMLCanvasElement>("[data-arm-canvas]");
  const still = view.querySelector<SVGElement>("[data-arm-still]");
  if (!canvas) return;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return; // No WebGL: keep the drawing.
  }
  canvas.hidden = false;
  if (still) still.style.display = "none";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const look = new Vector3(0.3, 0.85, 0.3);
  camera.position.set(4.1, 3.0, 5.6);
  camera.lookAt(look);
  // Intensities × π keep the prototype's look (it used three r128's legacy light units).
  scene.add(new HemisphereLight(0xe4ecff, 0x1a2740, 0.95 * Math.PI));
  const sun = new DirectionalLight(0xffffff, 0.8 * Math.PI);
  sun.position.set(-3, 6, 4);
  scene.add(sun);
  const rim = new DirectionalLight(0x5c8fff, 0.7 * Math.PI);
  rim.position.set(3, 2.5, -5);
  scene.add(rim);

  // Materials. Line colours follow the theme tokens, like the rest of the site.
  const paint = new MeshStandardMaterial({ color: 0xffc21a, roughness: 0.5, metalness: 0.05 });
  const dark = new MeshStandardMaterial({ color: 0x24344f, roughness: 0.6, metalness: 0.2 });
  const steel = new MeshStandardMaterial({ color: 0xc9d6ea, roughness: 0.4, metalness: 0.35 });
  const partMat = new MeshStandardMaterial({ color: 0x7fb2ff, roughness: 0.55 });
  const partHot = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const edge = new LineBasicMaterial({ color: 0x07101d, transparent: true, opacity: 0.55 });
  const mFaint = new LineBasicMaterial({ transparent: true, opacity: 0.4 });
  const mLine = new LineBasicMaterial();
  const mAccent = new LineBasicMaterial();
  const mStop = new LineBasicMaterial();
  const trayMat = new MeshBasicMaterial({ transparent: true, opacity: 0.55 });
  const applyTokens = () => {
    mFaint.color.set(css("--draw"));
    mLine.color.set(css("--draw"));
    mAccent.color.set(css("--accent"));
    mStop.color.set(css("--stop"));
    trayMat.color.set(css("--panel2"));
  };
  applyTokens();
  new MutationObserver(applyTokens).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  for (const m of [paint, dark, steel, partMat, partHot]) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = 1;
    m.polygonOffsetUnits = 1;
  }
  const solid = (geo: BufferGeometry, mat: Material) => {
    const g = new Group();
    g.add(new Mesh(geo, mat));
    g.add(new LineSegments(new EdgesGeometry(geo, 25), edge));
    return g;
  };
  const H = SHOULDER_HEIGHT;

  // Floor: soft contact shadow, reach circle, axis ticks.
  const sc = document.createElement("canvas");
  sc.width = sc.height = 128;
  const sg = sc.getContext("2d");
  if (sg) {
    const gr = sg.createRadialGradient(64, 64, 6, 64, 64, 62);
    gr.addColorStop(0, "rgba(0,0,0,0.55)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    sg.fillStyle = gr;
    sg.fillRect(0, 0, 128, 128);
  }
  const shadow = new Mesh(new PlaneGeometry(2.6, 2.6), new MeshBasicMaterial({ map: new CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  scene.add(shadow);
  const ring: Vector3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    ring.push(new Vector3(Math.cos(a) * REACH, 0, Math.sin(a) * REACH));
  }
  scene.add(new Line(new BufferGeometry().setFromPoints(ring), mFaint));
  const ticks: Vector3[] = [];
  for (let k = -3; k <= 3; k++) {
    ticks.push(new Vector3(k, 0, -0.08), new Vector3(k, 0, 0.08), new Vector3(-0.08, 0, k), new Vector3(0.08, 0, k));
  }
  ticks.push(new Vector3(-3, 0, 0), new Vector3(3, 0, 0), new Vector3(0, 0, -3), new Vector3(0, 0, 3));
  scene.add(new LineSegments(new BufferGeometry().setFromPoints(ticks), mFaint));

  // The arm, built from the same link lengths the solver uses.
  const base = solid(new CylinderGeometry(0.5, 0.58, 0.22, 32), dark);
  base.position.y = 0.11;
  scene.add(base);
  const yaw = new Group();
  yaw.position.y = 0.22;
  scene.add(yaw);
  const column = solid(new BoxGeometry(0.3, H - 0.22, 0.3), paint);
  column.position.y = (H - 0.22) / 2;
  yaw.add(column);
  const joint = (r: number, len: number) => {
    const j = solid(new CylinderGeometry(r, r, len, 24), dark);
    j.rotation.x = Math.PI / 2;
    return j;
  };
  const link = (len: number, t: number, mat: Material) => {
    const b = solid(new BoxGeometry(len, t, t), mat);
    b.position.x = len / 2;
    return b;
  };
  const j1 = new Group();
  j1.position.y = H - 0.22;
  yaw.add(j1);
  j1.add(joint(0.2, 0.44), link(LINKS[0], 0.21, paint));
  const j2 = new Group();
  j2.position.x = LINKS[0];
  j1.add(j2);
  j2.add(joint(0.16, 0.32), link(LINKS[1], 0.17, paint));
  const j3 = new Group();
  j3.position.x = LINKS[1];
  j2.add(j3);
  j3.add(joint(0.12, 0.25), link(LINKS[2] - 0.18, 0.12, steel));
  const palm = solid(new BoxGeometry(0.05, 0.36, 0.14), dark);
  palm.position.x = LINKS[2] - 0.16;
  j3.add(palm);
  const jawA = solid(new BoxGeometry(0.16, 0.03, 0.1), dark);
  const jawB = solid(new BoxGeometry(0.16, 0.03, 0.1), dark);
  jawA.position.x = jawB.position.x = LINKS[2] - 0.08;
  j3.add(jawA, jawB);
  let jaw = 0.16, jawGoal = 0.16; // half-opening of the gripper jaws

  // The box and its four slots.
  const BOX = new Vector3(1.15, 0, 1.25);
  const tray = new Group();
  tray.position.copy(BOX);
  const tb = new BoxGeometry(0.66, 0.24, 0.66);
  const tl = new LineSegments(new EdgesGeometry(tb), mLine);
  tl.position.y = 0.12;
  tray.add(tl);
  const tf = new Mesh(new PlaneGeometry(0.66, 0.66), trayMat);
  tf.rotation.x = -Math.PI / 2;
  tf.position.y = 0.004;
  tray.add(tf);
  scene.add(tray);

  // Parts on the floor, in batches of 4: one box worth.
  type Part = { g: Group; mesh: Mesh; state: "free" | "held" | "boxed"; dropAt?: number };
  const parts: Part[] = [];
  const pg = new BoxGeometry(0.2, 0.2, 0.2);
  const BATCH = 4, GAP = 0.42, DROP_HEIGHT = 0.6, DROP_MS = 350, DROP_STAGGER = 80;
  let lastSpots: Vector3[] = [];
  const spawnBatch = (dropFrom: number | null) => {
    // Random spots on a ring all around the arm (1.0-1.8 m from the base, any direction,
    // inside the reach), GAP apart, away from the box and, if possible, off the previous batch's spots.
    const spots: Vector3[] = [];
    const clear = (v: Vector3, list: Vector3[]) => list.every((s) => Math.hypot(s.x - v.x, s.z - v.z) >= GAP);
    for (let tries = 0; spots.length < BATCH && tries < 500; tries++) {
      const r = 1.0 + Math.random() * 0.8, a = Math.random() * 2 * Math.PI;
      const v = new Vector3(r * Math.cos(a), 0, -r * Math.sin(a));
      if (Math.hypot(v.x - BOX.x, v.z - BOX.z) < 0.8 || !clear(v, spots)) continue;
      if (tries < 300 && !clear(v, lastSpots)) continue; // relax only if the ring is crowded
      spots.push(v);
    }
    lastSpots = spots;
    spots.forEach((v, i) => {
      const g = solid(pg, partMat);
      g.position.set(v.x, 0.1 + (dropFrom === null ? 0 : DROP_HEIGHT), v.z);
      g.rotation.y = Math.random() * 1.5;
      scene.add(g);
      parts.push({ g, mesh: g.children[0] as Mesh, state: "free", dropAt: dropFrom === null ? undefined : dropFrom + i * DROP_STAGGER });
    });
  };
  spawnBatch(null); // the first batch is already on the floor
  const slots = [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]] as const;
  let inBox: Part[] = [];
  let nParts = 0, nBoxes = 0;

  // Target marker: a crosshair that always faces the camera.
  const marker = new Group();
  const mp = [
    new Vector3(-0.2, 0, 0), new Vector3(-0.06, 0, 0), new Vector3(0.06, 0, 0), new Vector3(0.2, 0, 0),
    new Vector3(0, -0.2, 0), new Vector3(0, -0.06, 0), new Vector3(0, 0.06, 0), new Vector3(0, 0.2, 0),
  ];
  const mr: Vector3[] = [];
  for (let m = 0; m <= 40; m++) {
    const b = (m / 40) * Math.PI * 2;
    mr.push(new Vector3(Math.cos(b) * 0.12, Math.sin(b) * 0.12, 0));
  }
  const cross = new LineSegments(new BufferGeometry().setFromPoints(mp), mAccent);
  const circle = new Line(new BufferGeometry().setFromPoints(mr), mAccent);
  marker.add(cross, circle);
  scene.add(marker);

  // Kinematic state. q[0] is the base yaw; q[1..3] bend in the vertical plane through it.
  const q: Joints = [0.5, 1.9, -2.3, -0.6];
  const shoulder = new Vector3(0, H, 0);
  const goal = new Vector3(1.5, 1.5, 0.7), cmd = new Vector3(0.9, 1.0, 0.5);
  const pointer = new Vector3(), tip = new Vector3();
  const forwardDir = new Vector3();
  camera.getWorldDirection(forwardDir);
  const plane = new Plane().setFromNormalAndCoplanarPoint(forwardDir.clone().negate(), look);
  const ray = new Raycaster(), ndc = new Vector2(), hit = new Vector3();
  let lastMove = -1e9, lastEnd = 0;
  let hot: Part | null = null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const clampTarget = (p: Vector3) => {
    if (p.y < 0.2) p.y = 0.2;
    const d = p.clone().sub(shoulder), n = d.length(), max = REACH * 1.12, min = 0.6;
    if (n > max) p.copy(shoulder).add(d.multiplyScalar(max / n));
    else if (n < min) p.copy(shoulder).add(d.multiplyScalar(min / (n || 1)));
  };
  const cast = (ev: PointerEvent | MouseEvent) => {
    const r = view.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -(((ev.clientY - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(ndc, camera);
  };
  const tipNow = () => {
    const t = forward(q);
    tip.set(t.r * Math.cos(q[0]), t.y, -t.r * Math.sin(q[0]));
    return t.phi;
  };

  const partAt = () => {
    const free = parts.filter((p) => p.state === "free");
    const h = ray.intersectObjects(free.map((p) => p.mesh));
    return h.length ? (free.find((p) => p.mesh === h[0].object) ?? null) : null;
  };
  const nearest = () => {
    let best: Part | null = null, d = 1e9;
    for (const p of parts) {
      if (p.state !== "free" || p.dropAt !== undefined) continue; // only parts that have landed
      const dd = p.g.position.distanceTo(tip);
      if (dd < d) { d = dd; best = p; }
    }
    return best;
  };

  // The pick-and-place sequence: the same states as the PLC program on sheet 01.
  const host = view.parentElement ?? document;
  const chips = [...(host.querySelector("[data-arm-seq]")?.children ?? [])] as HTMLElement[];
  const hint = view.querySelector<HTMLElement>("[data-hint]");
  const countParts = host.querySelector<HTMLElement>("[data-arm-parts]");
  const countBoxes = host.querySelector<HTMLElement>("[data-arm-boxes]");
  const chipOn = ["bg-accent", "border-accent", "text-accent-ink"], chipOff = ["border-line", "text-muted"];
  const DOWN = -Math.PI / 2; // tool pointing straight down
  const SAFE_HEIGHT = 1.0, GRIP_HEIGHT = 0.245;
  let st = 0, stT = 0, auto = false, refilling = false;
  let cur: Part | null = null, held: Part | null = null;
  const pick = new Vector3(), place = new Vector3();
  // Current sequence move: from -> to over segDur ms, with a smoothstep speed profile.
  const V_MAX = 3.5; // peak tool speed, m/s
  const segFrom = new Vector3(), segTo = new Vector3(Infinity, Infinity, Infinity);
  let segStart = 0, segDur = 250;

  const setState = (n: number, now: number) => {
    st = n;
    stT = now;
    chips.forEach((c, i) => {
      c.classList.remove(...(i === n ? chipOff : chipOn));
      c.classList.add(...(i === n ? chipOn : chipOff));
    });
    showHint();
  };
  function showHint() {
    if (hint) hint.textContent = refilling ? "NEW BATCH" : st && auto ? "AUTO CYCLE · MOVE YOUR POINTER TO TAKE OVER" : "";
  }
  const startPick = (p: Part | null, isAuto: boolean, now: number) => {
    if (st === 0 && p) beginPick(p, isAuto, now);
  };
  const beginPick = (p: Part, isAuto: boolean, now: number) => {
    if (p.dropAt !== undefined) {
      // Picked while still falling: land it now so the gripper grabs it at floor height.
      p.g.position.y = 0.1;
      p.dropAt = undefined;
    }
    cur = p;
    auto = isAuto;
    pick.copy(p.g.position);
    const slot = slots[inBox.length % 4];
    place.set(BOX.x + slot[0], 0, BOX.z + slot[1]);
    setState(1, now);
  };
  const sequence = (now: number, a3: number) => {
    // A state ends when the tool reaches the goal pointing down (or after 2.6 s, so it never sticks).
    const arrived = (tip.distanceTo(goal) < 0.035 && Math.abs(wrapAngle(DOWN - a3)) < 0.15) || now - stT > 2600;
    const settled = arrived && now - stT > 80;
    if (st === 1) { goal.set(pick.x, SAFE_HEIGHT, pick.z); if (settled) setState(2, now); }
    else if (st === 2) { goal.set(pick.x, GRIP_HEIGHT, pick.z); if (settled) setState(3, now); }
    else if (st === 3) {
      jawGoal = 0.115;
      if (now - stT > 320 && cur) { held = cur; cur.state = "held"; setState(4, now); }
    }
    else if (st === 4) { goal.set(pick.x, SAFE_HEIGHT, pick.z); if (settled) setState(5, now); }
    else if (st === 5) { goal.set(place.x, SAFE_HEIGHT, place.z); if (settled) setState(6, now); }
    else if (st === 6) { goal.set(place.x, GRIP_HEIGHT, place.z); if (settled) setState(7, now); }
    else if (st === 7) {
      jawGoal = 0.16;
      if (now - stT > 320 && held) {
        held.g.position.set(place.x, 0.1, place.z);
        held.g.rotation.y = 0;
        held.state = "boxed";
        inBox.push(held);
        held = null;
        nParts++;
        if (countParts) countParts.textContent = String(nParts);
        if (inBox.length === 4) {
          // Box full: pause, clear it, count it, then drop in a new batch.
          const full = inBox;
          inBox = [];
          refilling = true;
          setTimeout(() => {
            for (const p of full) {
              scene.remove(p.g);
              parts.splice(parts.indexOf(p), 1);
            }
            nBoxes++;
            if (countBoxes) countBoxes.textContent = String(nBoxes);
            spawnBatch(performance.now());
            setTimeout(() => {
              refilling = false;
              showHint();
            }, DROP_MS + (BATCH - 1) * DROP_STAGGER);
          }, 900);
        }
        setState(8, now);
      }
    }
    else if (st === 8) {
      goal.set(place.x, SAFE_HEIGHT, place.z);
      if (settled) {
        lastEnd = now;
        if (!auto) setState(0, now); // the visitor is in control: back to FOLLOW (pause and rest pose)
        else {
          // Auto: go straight to the next part, or hold above the box until a new part lands.
          const next = nearest();
          if (next) beginPick(next, true, now);
        }
      }
    }
  };

  view.addEventListener("pointermove", (ev) => {
    cast(ev);
    const p = partAt();
    if (hot && hot !== p) hot.mesh.material = partMat;
    hot = p;
    if (p) p.mesh.material = partHot;
    view.style.cursor = p ? "pointer" : "crosshair";
    if (ray.ray.intersectPlane(plane, hit)) {
      pointer.copy(hit);
      clampTarget(pointer);
      lastMove = performance.now();
    }
    // Moving the pointer takes over from the auto cycle before it grabs or after it releases.
    if (auto && (st === 1 || st === 2 || st === 8)) {
      auto = false;
      jawGoal = 0.16;
      setState(0, performance.now());
    }
  });
  view.addEventListener("pointerleave", () => {
    if (hot) { hot.mesh.material = partMat; hot = null; }
  });
  view.addEventListener("click", (ev) => {
    cast(ev);
    const p = partAt();
    if (p) {
      p.mesh.material = partMat;
      startPick(p, false, performance.now());
    }
  });
  host.querySelector("[data-arm-pick]")?.addEventListener("click", () => {
    if (refilling) return;
    tipNow();
    startPick(nearest(), false, performance.now());
  });

  // Readouts under the view.
  const out = {
    q: [...host.querySelectorAll<HTMLElement>("[data-arm-q]")],
    bar: [...host.querySelectorAll<HTMLElement>("[data-arm-bar]")],
    time: host.querySelector<HTMLElement>("[data-arm-time]"),
    err: host.querySelector<HTMLElement>("[data-arm-err]"),
    pos: host.querySelector<HTMLElement>("[data-arm-pos]"),
    chip: host.querySelector<HTMLElement>("[data-arm-chip]"),
  };
  const chipColor = { ok: "text-ok", mv: "text-draw", out: "text-stop" } as const;
  const span: (readonly [number, number])[] = [[-Math.PI, Math.PI], ...LIMITS];
  const deg = (x: number) => ((x * 180) / Math.PI).toFixed(1) + "°";

  // Render only while the stage is on screen.
  let visible = true;
  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
  }).observe(view);

  let ema = 0, frame = 0, prev = performance.now();
  const step = (now: number) => {
    requestAnimationFrame(step);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!visible) return;

    const a3 = tipNow();
    let phi: number | null = DOWN;
    if (st === 0) {
      // Follow: the pointer if it moved in the last 2.5 s, else start an auto cycle, else rest.
      phi = null;
      if (now - lastMove < 2500) goal.copy(pointer);
      else {
        // Auto cycle: take the nearest free part; wait at rest while a new batch arrives.
        const next = !reduced && now - lastEnd > 900 && now > 1800 ? nearest() : null;
        if (next) startPick(next, true, now);
        else goal.set(1.45, 1.55, 0.75);
      }
    }
    if (st !== 0) sequence(now, a3);
    // Move the commanded point toward the goal: smooth chase while following; in the sequence,
    // each move accelerates and decelerates (smoothstep: peak speed is 1.5x the average).
    if (st === 0) cmd.addScaledVector(goal.clone().sub(cmd), Math.min(1, dt * 9));
    else {
      if (!goal.equals(segTo)) {
        segFrom.copy(cmd);
        segTo.copy(goal);
        segStart = now;
        segDur = Math.max(250, ((1.5 * segFrom.distanceTo(segTo)) / V_MAX) * 1000);
      }
      const t = Math.min(1, (now - segStart) / segDur);
      cmd.lerpVectors(segFrom, segTo, t * t * (3 - 2 * t));
    }
    const rr = Math.hypot(cmd.x, cmd.z);
    if (rr > 0.25) q[0] += wrapAngle(Math.atan2(-cmd.z, cmd.x) - q[0]) * Math.min(1, dt * 9);

    const t0 = performance.now();
    const err = solve(q, rr, cmd.y, phi, 5);
    const us = (performance.now() - t0) * 1000;
    ema = ema ? ema * 0.95 + us * 0.05 : us;

    yaw.rotation.y = q[0];
    j1.rotation.z = q[1];
    j2.rotation.z = q[2];
    j3.rotation.z = q[3];
    jaw += (jawGoal - jaw) * Math.min(1, dt * 14);
    jawA.position.y = jaw;
    jawB.position.y = -jaw;
    // New parts fall into place (ease-in, like gravity).
    for (const p of parts) {
      if (p.dropAt === undefined || p.state !== "free") continue;
      const t = Math.min(1, Math.max(0, (now - p.dropAt) / DROP_MS));
      p.g.position.y = 0.1 + DROP_HEIGHT * (1 - t * t);
      if (t === 1) p.dropAt = undefined;
    }
    tipNow();
    if (held) {
      held.g.position.set(tip.x, tip.y - 0.14, tip.z);
      held.g.rotation.y = q[0];
    }
    marker.position.copy(goal);
    marker.quaternion.copy(camera.quaternion);
    marker.visible = st === 0 ? now - lastMove < 2500 : st !== 3 && st !== 7;

    if (frame++ % 6 === 0) {
      for (let j = 0; j < 4; j++) {
        const v = j ? q[j] : wrapAngle(q[0]);
        const f = (v - span[j][0]) / (span[j][1] - span[j][0]);
        const atLimit = j > 0 && (f < 0.03 || f > 0.97);
        if (out.q[j]) out.q[j].textContent = deg(v);
        if (out.bar[j]) {
          out.bar[j].style.left = (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + "%";
          out.bar[j].classList.toggle("bg-accent", atLimit);
          out.bar[j].classList.toggle("bg-draw", !atLimit);
        }
      }
      const far = err > 0.01 && cmd.distanceTo(shoulder) > REACH * 0.94;
      const state = err < 0.005 ? "ok" : far ? "out" : "mv";
      if (out.chip) {
        out.chip.classList.remove(...Object.values(chipColor));
        out.chip.classList.add(chipColor[state]);
        out.chip.textContent = state === "ok" ? "ON TARGET" : far ? "OUT OF REACH" : "MOVING";
      }
      if (out.time) out.time.textContent = (ema < 1 ? "<1" : ema.toFixed(0)) + " µs";
      if (out.err) {
        out.err.textContent = (err * 1000).toFixed(0) + " mm";
        out.err.style.color = far ? "var(--stop)" : "";
      }
      if (out.pos) out.pos.textContent = `x ${tip.x.toFixed(2)}  y ${tip.y.toFixed(2)}  z ${tip.z.toFixed(2)} m`;
      const mm = far ? mStop : mAccent;
      cross.material = mm;
      circle.material = mm;
    }
    renderer.render(scene, camera);
  };

  const size = () => {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1.15 ? 38 : 30;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(view);
  size();
  requestAnimationFrame(step);
}
