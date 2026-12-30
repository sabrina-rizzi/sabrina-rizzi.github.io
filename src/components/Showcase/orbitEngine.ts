import gsap from "gsap";
import type { ShowcaseItem } from "@/data/showcase";
import { cardWidth, clamp, lerp, nearest, RATIO, type Size } from "./geometry";

// IL MOTORE DELLE ORBITE. Non è un componente React: qui le posizioni
// cambiano 60 volte al secondo, e far ridisegnare React ogni volta sarebbe
// uno spreco. React crea gli elementi, questo file li muove.
//
// La regia ha tre momenti:
//  riposo -> due parole, due orbite sottili, un punto luminoso per contenuto
//  scelta -> una parola si accende, i suoi punti si aprono in "pianeti"
//            (immagini rotonde con un anello), l'altra si fa da parte
//  clic   -> il pianeta davanti diventa rettangolo, cresce e diventa la prima della rotonda

const TAU = Math.PI * 2; // un giro completo, in radianti
const SEGMENTS = 90; // in quanti trattini è divisa la linea dell'orbita
const TRAIL = 22; // lunghezza della scia
const KEPLER = 0.42; // quanto rallentano davanti (0 = velocità costante)

// Un gruppo di elementi HTML: la parola, la riga "Entra", il titolo
// dell'immagine davanti e le immagini.
export interface OrbitElements {
  word: HTMLElement;
  meta: HTMLElement;
  name: HTMLElement;
  shots: HTMLElement[];
  items: ShowcaseItem[];
}

// Il contorno del ritaglio è una serie di punti, alla stessa angolazione
// sul cerchio e sul rettangolo: per passare da una forma all'altra basta
// spostare ogni punto. Ai 72 punti regolari si aggiungono i 4 angoli.
const CORNER = Math.atan2(1, RATIO);
const ANGLES = [
  ...Array.from({ length: 72 }, (_, i) => (i / 72) * TAU),
  CORNER,
  Math.PI - CORNER,
  Math.PI + CORNER,
  TAU - CORNER,
].sort((a, b) => a - b);

// k = 0 cerchio, k = 1 rettangolo. hw e hh: metà larghezza e metà altezza.
function outline(hw: number, hh: number, k: number) {
  const points = ANGLES.map((angle) => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    // Distanza dal centro al bordo del rettangolo in quella direzione.
    const edge = Math.min(hw / Math.abs(c), hh / Math.abs(s));
    const r = lerp(hh, edge, k);
    return `${(hw + c * r).toFixed(1)}px ${(hh + s * r).toFixed(1)}px`;
  });
  return `polygon(${points.join()})`;
}

interface EngineOptions {
  root: HTMLElement;
  back: HTMLCanvasElement; // disegno dietro le parole
  front: HTMLCanvasElement; // disegno davanti
  groups: [OrbitElements, OrbitElements]; // sopra, sotto
  keys: [string, string];
  size: Size;
  onEnter: (group: number, item: number) => void; // comincia l'ingresso
  onEntered: () => void; // l'ingresso è finito
}

interface Pose {
  y: number; // altezza del centro (0-1)
  s: number; // scala della parola
  a: number; // raggio orizzontale (quota della larghezza)
  b: number; // raggio verticale (quota dell'altezza)
  open: number; // 0 = punti, 1 = immagini
  on: number; // quanto è "accesa"
  off: number; // quanto è messa da parte
}

type PoseName = "rest" | "hot" | "aside";

// Le pose: tutto il movimento è il passaggio dall'una all'altra.
// Ogni posa ha due versioni: gruppo in alto (0) e gruppo in basso (1).
const REST = { s: 1, a: 0.37, b: 0.115, open: 0, on: 0, off: 0 };
const HOT = { s: 1, a: 0.4, b: 0.27, open: 1, on: 1, off: 0 };
const ASIDE = { s: 0.3, a: 0.15, b: 0.03, open: 0, on: 0, off: 1 };
const POSES: Record<PoseName, [Pose, Pose]> = {
  rest: [{ ...REST, y: 0.3 }, { ...REST, y: 0.66 }],
  hot: [{ ...HOT, y: 0.37 }, { ...HOT, y: 0.47 }],
  aside: [{ ...ASIDE, y: 0.1 }, { ...ASIDE, y: 0.845 }],
};

export function createOrbits(options: EngineOptions) {
  const { root, back, front, groups, keys, size, onEnter, onEntered } = options;
  const { w, h } = size;
  const full = cardWidth(size); // larghezza d'arrivo, nella rotonda
  const hw = full / 2;
  const hh = full / RATIO / 2; // è anche il raggio del pianeta
  const small = Math.min(w * 0.185, h * 0.325); // larghezza in orbita
  const fontSize = parseFloat(getComputedStyle(groups[0].word).fontSize);

  // Schermi ad alta densità: il canvas ha più pixel di quanti ne occupa,
  // altrimenti le linee risulterebbero sfocate.
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const contexts = [back, front].map((canvas) => {
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    const context = canvas.getContext("2d")!;
    context.scale(ratio, ratio);
    return context;
  });
  const [B, F] = contexts;

  // Fase in cui il contenuto 01 sta per arrivare davanti (davanti = un
  // quarto di giro). Il piccolo anticipo gli lascia più tempo in vista.
  const frontPhase = (dir: number) => Math.PI / 2 - dir * 0.25;

  const state = groups.map((els, i) => ({
    pose: { ...POSES.rest[i] },
    tilt: i === 0 ? -0.11 : 0.11,
    dir: i === 0 ? 1 : -1,
    phase: frontPhase(i === 0 ? 1 : -1),
    // Dov'è ogni pianeta: depth 1 = davanti, -1 = dietro.
    spots: els.shots.map(() => ({ x: 0, y: 0, r: 0, depth: 0 })),
    shown: -1,
    word: { w: els.word.offsetWidth, h: els.word.offsetHeight },
    metaWidth: els.meta.offsetWidth,
    nameWidth: 0,
  }));

  const intro = { line: 0, dots: 0 };
  // Il "volo" dell'immagine scelta: k da 0 (in orbita) a 1 (nella rotonda).
  const fly = { k: 0, fade: 1, group: -1, item: -1 };
  let hot = -1;
  let leaving = false;

  // Il canvas non conosce le variabili CSS: leggiamo i colori del tema,
  // e li rileggiamo solo quando il tema cambia.
  let theme: string | null = null;
  let soft = ""; // --accent-2: linee delle orbite e anelli
  let accent = "";
  function readColors() {
    const now = document.documentElement.dataset.theme ?? "dark";
    if (now === theme) return;
    theme = now;
    const css = getComputedStyle(document.documentElement);
    soft = css.getPropertyValue("--accent-2");
    accent = css.getPropertyValue("--accent");
  }

  // Sfondo dell'immagine: con k = 0 l'inquadratura scelta per il cerchio
  // (showcase.ts), con k = 1 il ritaglio della scheda nella rotonda.
  function frame(shot: HTMLElement, item: ShowcaseItem, k: number) {
    const ratio = item.image.width / item.image.height;
    const { x, y, size: part } = item.framing;
    const circle = (hh * 2) / part;
    const card = Math.max(full, hh * 2 * ratio); // come "cover"
    const width = lerp(circle, card, k);
    const left = lerp(hw - x * circle, hw - card / 2, k);
    const top = lerp(
      hh - (y * circle) / ratio,
      -(card / ratio - hh * 2) * item.focus,
      k,
    );
    shot.style.backgroundSize = `${width}px ${width / ratio}px`;
    shot.style.backgroundPosition = `${left}px ${top}px`;
  }
  groups.forEach((els) =>
    els.shots.forEach((shot, i) => frame(shot, els.items[i], 0)),
  );

  function drawGroup(g: number, dt: number) {
    const s = state[g];
    const els = groups[g];
    const o = s.pose;
    const cx = w / 2;
    const cy = o.y * h;
    const a = o.a * w;
    const b = o.b * h;
    const cos = Math.cos(s.tilt);
    const sin = Math.sin(s.tilt);

    // Punto dell'ellisse a un certo angolo, inclinata di "tilt".
    const point = (angle: number): [number, number] => {
      const x = Math.cos(angle) * a;
      const y = Math.sin(angle) * b;
      return [cx + x * cos - y * sin, cy + x * sin + y * cos];
    };
    const line = (c: CanvasRenderingContext2D, from: number, to: number) => {
      c.beginPath();
      c.moveTo(...point(from));
      c.lineTo(...point(to));
      c.stroke();
    };

    s.phase += dt * s.dir * 0.32 * (1 - fly.k);

    // Alone dietro la parola accesa.
    if (o.on > 0.01) {
      const glow = B.createRadialGradient(cx, cy, 0, cx, cy, w * 0.42);
      glow.addColorStop(0, soft);
      glow.addColorStop(1, "transparent");
      B.globalAlpha = o.on * 0.13 * fly.fade;
      B.fillStyle = glow;
      B.fillRect(0, 0, w, h);
    }

    // La linea dell'orbita: metà lontana tenue e DIETRO la parola, metà
    // vicina più netta e DAVANTI. È questo che dà la profondità.
    const start = -Math.PI * 0.75;
    for (let i = 0; i < SEGMENTS * intro.line; i++) {
      const from = start + (i / SEGMENTS) * TAU;
      const z = Math.sin(from + TAU / SEGMENTS / 2);
      const c = z > 0 ? F : B;
      c.globalAlpha =
        lerp(0.25, 0.8, (z + 1) / 2) * (1 - o.off * 0.6) * fly.fade;
      c.strokeStyle = o.on > 0.5 ? accent : soft;
      c.lineWidth = 1;
      line(c, from, from + TAU / SEGMENTS);
    }

    const count = els.shots.length;
    // KEPLERO: i pianeti non hanno velocità costante. Qui rallentano
    // davanti e accelerano dietro, così ogni contenuto ha il suo momento.
    const kepler = (f: number) => f + KEPLER * Math.cos(f);
    let near = { z: -2, x: 0, y: 0, item: 0, open: 0 };

    els.shots.forEach((shot, i) => {
      // "- dir": dopo lo 01 passa davanti lo 02, poi lo 03...
      const f = s.phase - s.dir * (i / count) * TAU;
      const angle = kepler(f);
      const z = Math.sin(angle);
      const d = (z + 1) / 2; // vicinanza: 0 dietro, 1 davanti
      const [x, y] = point(angle);

      // Le immagini si aprono una dopo l'altra, non tutte insieme.
      const open = clamp(o.open * (1 + 0.18 * (count - 1)) - 0.18 * i);

      // Scia e punto luminoso: svaniscono quando il punto è un'immagine.
      if (open < 1) {
        for (let j = 0; j < TRAIL; j++) {
          const from = f - s.dir * j * 0.028;
          const c = Math.sin(kepler(from)) > 0 ? F : B;
          const left = 1 - j / TRAIL;
          c.globalAlpha =
            left ** 2 *
            lerp(0.35, 0.95, d) *
            intro.dots *
            (1 - o.off * 0.5) *
            (1 - open) *
            fly.fade;
          c.strokeStyle = accent;
          c.lineCap = "round";
          c.lineWidth = lerp(1, 2.6, d) * left;
          line(c, kepler(from), kepler(from - s.dir * 0.028));
        }
        const c = z > 0 ? F : B;
        c.globalAlpha = lerp(0.5, 1, d) * (1 - open) * fly.fade;
        c.fillStyle = accent;
        c.beginPath();
        c.arc(x, y, lerp(2.2, 5, d) * lerp(1, 0.6, o.off) * intro.dots, 0, TAU);
        c.fill();
      }

      const chosen = fly.group === g && fly.item === i;
      const k = chosen ? fly.k : 0;
      const width = small * lerp(0.5, 1.28, d);
      s.spots[i] = { x, y, r: (width / RATIO / 2) * open, depth: z };
      const scale = lerp(width, full, k) / full;
      const left = lerp(x, w / 2, k) - full / 2;
      const top = lerp(y, h / 2, k) - full / RATIO / 2;
      // Il colore arriva avvicinandosi: lontano è grigio e in ombra.
      const color = Math.max(clamp((d - 0.45) / 0.45), k);
      const solid = lerp(0.3, 1, clamp(d * 2));

      shot.style.visibility = open > 0.004 || chosen ? "visible" : "hidden";
      shot.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
      // Il cerchio cresce dal punto luminoso; al clic diventa rettangolo.
      shot.style.clipPath =
        k > 0 ? outline(hw, hh, k) : `circle(${open * hh}px at 50% 50%)`;
      if (chosen) frame(shot, els.items[i], k);

      // L'anello intorno al pianeta.
      if (open > 0.01) {
        const c = z > 0 ? F : B;
        c.globalAlpha = open * lerp(0.25, 0.9, d) * (1 - k) * fly.fade;
        c.strokeStyle = soft;
        c.lineWidth = lerp(0.75, 1.5, d);
        c.beginPath();
        c.arc(x, y, (width / RATIO / 2) * open + lerp(3, 7, d), 0, TAU);
        c.stroke();
      }
      shot.style.filter = `grayscale(${(1 - color).toFixed(2)})`;
      shot.style.opacity = String(
        chosen ? lerp(solid, 1, k) : solid * (leaving ? fly.fade : 1),
      );
      shot.style.zIndex = String(
        chosen ? 90 : z > 0 ? 45 + Math.round(z * 10) : 5,
      );

      if (z > near.z) {
        near = { z, x, y: y + width / RATIO / 2, item: i, open };
      }
    });

    // Titolo sotto l'immagine più vicina.
    if (s.shown !== near.item) {
      s.shown = near.item;
      // Dei titoli lunghi basta la parte prima dei due punti.
      els.name.textContent = els.items[near.item].title.split(":")[0];
      s.nameWidth = els.name.offsetWidth;
    }
    els.name.style.transform = `translate(${near.x - s.nameWidth / 2}px, ${near.y + 16}px)`;
    els.name.style.opacity = String(
      clamp((near.z - 0.8) / 0.15) * near.open * fly.fade,
    );

    els.word.style.transform = `translate(${cx - s.word.w / 2}px, ${cy - s.word.h / 2}px) scale(${o.s})`;
    els.word.style.opacity = String(lerp(1, 0.45, o.off) * fly.fade);
    els.meta.style.transform = `translate(${cx - s.metaWidth / 2}px, ${cy + fontSize * o.s * 0.6}px)`;
    els.meta.style.visibility = o.off > 0.4 || leaving ? "hidden" : "visible";
  }

  // L'orologio: GSAP chiama tick a ogni fotogramma. dt = secondi passati.
  function tick(_time: number, delta: number) {
    readColors();
    B.clearRect(0, 0, w, h);
    F.clearRect(0, 0, w, h);
    const dt = Math.min(delta, 50) / 1000; // dopo una pausa niente balzi
    drawGroup(0, dt);
    drawGroup(1, dt);
  }

  const pose = (g: number, name: PoseName, duration = 1.15) =>
    gsap.to(state[g].pose, {
      ...POSES[name][g],
      duration,
      ease: "expo.out",
      overwrite: true,
    });

  // Accende un gruppo (0 o 1) oppure nessuno (-1).
  function setHot(g: number) {
    if (leaving || g === hot) return;
    hot = g;
    if (g < 0) delete root.dataset.hot;
    else root.dataset.hot = keys[g];
    // Il gruppo acceso ruota, per la via più breve, fino a mostrare lo 01.
    if (g >= 0) {
      const s = state[g];
      gsap.to(s, {
        phase: s.phase + nearest(frontPhase(s.dir) - s.phase, TAU),
        duration: 1.15,
        ease: "power3.out",
        overwrite: true,
      });
    }
    [0, 1].forEach((i) =>
      pose(i, g < 0 ? "rest" : i === g ? "hot" : "aside"),
    );
  }

  // Zone sensibili ampie e "adesive": la scena si muove sotto il mouse, ma
  // la scelta cambia solo quando ci si sposta davvero verso l'altra parola.
  function move(clientX: number, clientY: number) {
    const box = root.getBoundingClientRect();
    const x = (clientX - box.left) / w;
    const y = (clientY - box.top) / h;
    if (hot === 0) setHot(y > 0.78 ? 1 : 0);
    else if (hot === 1) setHot(y < 0.19 ? 0 : 1);
    else if (Math.abs(x - 0.5) < 0.4) {
      if (y > 0.14 && y < 0.47) setHot(0);
      else if (y > 0.5 && y < 0.84) setHot(1);
    }
  }

  let exit: gsap.core.Timeline | null = null;

  // Pianeta sotto il mouse; se non ce n'è, lo 01.
  function pick(g: number, at?: { x: number; y: number }) {
    if (!at) return 0;
    const box = root.getBoundingClientRect();
    const hit = state[g].spots.findIndex(
      ({ x, y, r, depth }) =>
        depth > 0 && Math.hypot(at.x - box.left - x, at.y - box.top - y) < r,
    );
    return Math.max(hit, 0);
  }

  // Si entra dal contenuto 01, a meno di cliccare proprio su un pianeta.
  function enter(g: number, at?: { x: number; y: number }) {
    if (leaving || g < 0) return;
    const item = pick(g, at);
    setHot(g);
    leaving = true;
    fly.group = g;
    fly.item = item;
    onEnter(g, fly.item);

    pose(1 - g, "aside", 0.8);
    exit = gsap
      .timeline({ onComplete: finish })
      .to(
        state[g].pose,
        { open: 1, a: 0.95, b: 0.62, duration: 1.1, ease: "power3.inOut", overwrite: true },
        0,
      )
      .to(fly, { fade: 0, duration: 0.5, ease: "power2.out" }, 0)
      .to(fly, { k: 1, duration: 1.1, ease: "expo.inOut" }, 0)
      .to(root, { opacity: 0, duration: 0.3, ease: "none" }, 1.3);
  }

  function finish() {
    if (!leaving) return;
    leaving = false;
    onEntered();
  }

  // Ingresso: le parole salgono, le linee si disegnano, i punti compaiono.
  const opening = gsap
    .timeline()
    .fromTo(
      groups.map((els) => els.word.querySelector("i")),
      { yPercent: 115 },
      { yPercent: 0, duration: 1.3, ease: "expo.out", stagger: 0.12 },
      0,
    )
    .fromTo(
      groups.map((els) => els.meta),
      { opacity: 0 },
      { opacity: 1, duration: 0.8 },
      0.9,
    )
    .to(intro, { line: 1, duration: 1.8, ease: "power3.inOut" }, 0)
    .to(intro, { dots: 1, duration: 1, ease: "power2.out" }, 1);

  tick(0, 0);
  gsap.ticker.add(tick);

  return {
    move,
    setHot,
    enter,
    current: () => hot,
    destroy() {
      gsap.ticker.remove(tick);
      opening.kill();
      exit?.kill();
      state.forEach((s) => gsap.killTweensOf([s, s.pose]));
      gsap.set(root, { clearProps: "opacity" });
      delete root.dataset.hot;
      // Se la finestra cambia proprio durante l'ingresso, lo concludiamo:
      // altrimenti si resterebbe a metà strada.
      finish();
    },
  };
}
