import gsap from "gsap";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import Button from "@/components/Button/Button";
import type { ShowcaseGroup } from "@/data/showcase";
import { cardWidth, clamp, mod, nearest, pad, RATIO, type Size } from "./geometry";
import styles from "./Room.module.scss";

// LA ROTONDA: una stanza cilindrica vista dall'INTERNO. Le schede sono
// appese alla parete; girando la stanza, una alla volta arriva davanti.
// Tre file: quella centrale si legge, le altre due fanno ambiente.

interface RoomProps {
  group: ShowcaseGroup;
  size: Size;
  // Contenuto da cui partire se si arriva dall'orbita (null = dal primo,
  // con la stanza che entra girando).
  first: number | null;
  shifted: boolean; // la scheda laterale è aperta: la stanza le fa posto
  onOpen: (item: number) => void;
}

const STRIPS = 13; // strisce per scheda: più sono, più la curva è liscia
const MIN_SLOTS = 12; // posti minimi sul giro
const FAR = 75; // oltre questi gradi la scheda è alle spalle: spenta

const DRAG_THRESHOLD = 6; // sotto è un clic, non un trascinamento
const THROW = 0.3; // secondi di "corsa" dopo il rilascio
const MAX_THROW = 2; // al massimo due schede di slancio
const WHEEL_STEP = 120; // pixel di rotella per una scheda
const WHEEL_PAUSE = 160; // ms senza rotella prima di assestarsi

// side: -1 sopra, 0 centro, 1 sotto. shift: da quale contenuto parte la
// fila, così l'immagine al centro non si ripete subito sopra o sotto.
const ROWS = [
  { side: -1, shift: 2, offset: 0.5 },
  { side: 0, shift: 0, offset: 0 },
  { side: 1, shift: 3, offset: 0.5 },
];

export default function Room({ group, size, first, shifted, onOpen }: RoomProps) {
  const { items } = group;
  const count = items.length;
  // Con pochi contenuti la lista si ripete finché il giro è pieno.
  const slots = count * Math.ceil(MIN_SLOTS / count);
  const step = 360 / slots;

  // ---- Misure della stanza ----
  const W = cardWidth(size);
  const H = W / RATIO;
  const R = W * Math.max(2.6, slots * 0.186); // raggio: cresce con i posti
  const arc = ((W / R) * 180) / Math.PI; // gradi occupati da una scheda
  const cell = W / STRIPS;
  const above = Math.max(118, H * 0.3); // spazio per il titolo
  const below = Math.max(76, H * 0.2);
  const stepPx = R * ((step * Math.PI) / 180); // pixel tra due schede

  const [active, setActive] = useState(first ?? 0);
  const [dragging, setDragging] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  // Appunti che cambiano a ogni fotogramma: niente stato, niente ridisegni.
  const pos = useRef({ value: first ?? -2.5, spread: first === null ? 1 : 1.9 });
  const target = useRef(first ?? 0);
  const press = useRef<{ x: number; value: number } | null>(null);
  const moved = useRef(false);
  const speed = useRef({ x: 0, time: 0, value: 0 });
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scrive la posizione nel DOM: angolo delle file, velo e titoli.
  function draw() {
    if (!world.current) return;
    const { value, spread } = pos.current;
    Array.from(world.current.children).forEach((row, r) => {
      const { side, offset } = ROWS[r];
      const y = side < 0 ? -(H + above) : side * (H + below);
      (row as HTMLElement).style.transform =
        `translate3d(0, ${y * spread}px, ${R}px) rotateY(${value * step}deg)`;
      Array.from(row.children).forEach((el, i) => {
        const card = el as HTMLElement;
        // Distanza dal centro, in schede.
        const d = Math.abs(nearest(i + offset - value, slots));
        card.style.display = d * step > FAR ? "none" : "";
        // Velo del colore di sfondo: più è lontana, più è coperta.
        card.style.setProperty(
          "--veil",
          (side === 0 ? Math.min(d, 1) * 0.5 : 0.62).toFixed(2),
        );
        if (side === 0) {
          card.style.setProperty("--label", clamp(1 - d * 1.6).toFixed(2));
        }
      });
    });
  }

  function update() {
    draw();
    setActive(mod(Math.round(pos.current.value), count));
  }

  function spin(to: number, duration = 1.1) {
    target.current = to;
    gsap.to(pos.current, {
      value: to,
      duration,
      ease: "power3.out",
      overwrite: "auto", // sostituisce solo l'animazione di "value"
      onUpdate: update,
    });
  }

  const move = (n: number) => spin(Math.round(target.current) + n);
  const goTo = (i: number) =>
    move(nearest(i - mod(Math.round(target.current), count), count));

  // ---- Entrata in scena ----
  const start = useEffectEvent(() => {
    draw();
    if (first === null) {
      spin(0, 2);
      return;
    }
    // Si arriva dall'orbita: la scheda davanti è già "in volo" (la muove
    // l'orbita). Quando atterra, dietro compare la stanza e le due file
    // si avvicinano. I tempi combaciano con enter() di orbitEngine.ts.
    gsap.fromTo(
      view.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.35, delay: 0.95, ease: "none" },
    );
    gsap.to(pos.current, {
      spread: 1,
      duration: 1.1,
      delay: 0.95,
      ease: "expo.out",
      onUpdate: () => draw(),
    });
  });

  useEffect(() => {
    const position = pos.current;
    const el = view.current;
    const timer = wheelTimer;
    start();
    return () => {
      gsap.killTweensOf(position);
      gsap.killTweensOf(el);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // La finestra è cambiata: React ha ricalcolato le misure, ridisegniamo.
  const redraw = useEffectEvent(() => draw());
  useEffect(() => redraw(), [W, R]);

  // ---- Rotella ----
  // Ascoltatore "a mano" con passive: false, altrimenti preventDefault non
  // può fermare lo scorrimento della pagina.
  const onWheel = useEffectEvent((e: WheelEvent) => {
    if (e.ctrlKey) return; // Ctrl + rotella è lo zoom del browser
    e.preventDefault();
    const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    spin(target.current + (e.deltaMode === 1 ? raw * 16 : raw) / WHEEL_STEP, 0.6);
    if (wheelTimer.current) clearTimeout(wheelTimer.current);
    wheelTimer.current = setTimeout(
      () => spin(Math.round(target.current)),
      WHEEL_PAUSE,
    );
  });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const handler = (e: WheelEvent) => onWheel(e);
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  // ---- Trascinamento con slancio, e inclinazione verso il mouse ----
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    press.current = { x: e.clientX, value: pos.current.value };
    speed.current = { x: e.clientX, time: e.timeStamp, value: 0 };
    moved.current = false;
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!press.current) {
      gsap.to(world.current, {
        rotationY: (e.clientX / window.innerWidth - 0.5) * 3,
        rotationX: -(e.clientY / window.innerHeight - 0.5) * 2,
        duration: 0.9,
        ease: "power2.out",
        overwrite: "auto",
      });
      return;
    }
    const dx = e.clientX - press.current.x;
    if (!moved.current) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      moved.current = true;
      setDragging(true);
      gsap.killTweensOf(pos.current, "value"); // la mano prende il comando
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const dt = e.timeStamp - speed.current.time;
    if (dt > 0) {
      const now = ((e.clientX - speed.current.x) / dt) * 1000;
      speed.current = {
        x: e.clientX,
        time: e.timeStamp,
        value: now * 0.7 + speed.current.value * 0.3,
      };
    }
    pos.current.value = press.current.value - dx / stepPx;
    update();
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    if (!press.current) return;
    press.current = null;
    if (!moved.current) return;
    setDragging(false);
    const paused = e.timeStamp - speed.current.time > 80;
    const push = paused ? 0 : (-speed.current.value / stepPx) * THROW;
    const limited = Math.max(-MAX_THROW, Math.min(MAX_THROW, push));
    spin(Math.round(pos.current.value + limited), 1.2);
  }

  function onCardClick(side: number, slot: number, item: number) {
    if (moved.current) return; // era un trascinamento
    if (side !== 0) return goTo(item);
    const d = nearest(slot - Math.round(pos.current.value), slots);
    if (d === 0) onOpen(item);
    else spin(Math.round(target.current) + d);
  }

  // ---- Frecce della tastiera ----
  // Ascoltate su tutta la pagina: la rotonda è l'unica cosa in scena, non
  // serve cliccarci sopra prima. Con la scheda aperta restano ferme.
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (shifted || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") move(1);
    if (e.key === "ArrowLeft") move(-1);
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const current = items[active];

  return (
    <div
      ref={root}
      className={styles.room}
      role="group"
      aria-roledescription="carosello"
      aria-label={group.name}
    >
      {/* La scena 3D è per gli occhi: agli screen reader pensano il testo
          aria-live e il pulsante "Apri la scheda" qui sotto. */}
      <div
        className={`${styles.shift} ${shifted ? styles.shifted : ""}`}
        aria-hidden="true"
      >
        <div
          ref={view}
          className={`${styles.view} ${dragging ? styles.dragging : ""}`}
          style={
            {
              perspective: W * 1.75, // chi guarda sta DENTRO il cerchio
              "--title": `${Math.max(18, Math.min(32, W * 0.052))}px`,
            } as CSSProperties
          }
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div ref={world} className={styles.world}>
            {ROWS.map((row) => (
              <div key={row.side} className={styles.row}>
                {Array.from({ length: slots }, (_, i) => {
                  const n = mod(i + Math.min(row.shift, count - 1), count);
                  const item = items[n];
                  // "cover" fatto a mano: serve sapere quanto è grande
                  // l'immagine intera per darne una fetta a ogni striscia.
                  const ratio = item.image.width / item.image.height;
                  const bw = Math.max(W, H * ratio);
                  const bh = bw / ratio;
                  return (
                    <div
                      key={i}
                      className={styles.card}
                      style={{ transform: `rotateY(${-(i + row.offset) * step}deg)` }}
                      onClick={() => onCardClick(row.side, i, n)}
                    >
                      {/* CSS non sa curvare un'immagine: la tagliamo in
                          strisce piatte e le mettiamo lungo il cerchio. */}
                      {Array.from({ length: STRIPS }, (_, s) => (
                        <div
                          key={s}
                          className={styles.strip}
                          style={{
                            width: cell + 2, // 1px in più per lato: niente fessure
                            height: H,
                            left: -cell / 2 - 1,
                            top: -H / 2,
                            backgroundImage: `url("${item.image.src}")`,
                            backgroundSize: `${bw}px ${bh}px`,
                            backgroundPosition: `${1 - s * cell - (bw - W) / 2}px ${-(bh - H) * item.focus}px`,
                            transform: `rotateY(${-((s + 0.5) / STRIPS - 0.5) * arc}deg) translateZ(${-R}px)`,
                          }}
                        />
                      ))}
                      {row.side === 0 && (
                        <>
                          <div
                            className={styles.caption}
                            style={{
                              width: W,
                              height: above,
                              left: -W / 2,
                              top: -H / 2 - above - 14,
                              transform: `translateZ(${-R}px)`,
                            }}
                          >
                            <p className={styles.mono}>
                              <span className={styles.number}>{pad(n + 1)}</span> /{" "}
                              {pad(count)} &middot; {item.kind}
                            </p>
                            <p className={styles.title}>{item.title}</p>
                          </div>
                          <div
                            className={`${styles.foot} ${styles.mono}`}
                            style={{
                              width: W,
                              left: -W / 2,
                              top: H / 2 + 12,
                              transform: `translateZ(${-R}px)`,
                            }}
                          >
                            <span>{item.meta}</span>
                            <span className={styles.number}>Apri la scheda &rarr;</span>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.shade} />

      <p className={styles.live} aria-live="polite">
        {`${active + 1} di ${count}: ${current.title}`}
      </p>

      <div className={styles.controls}>
        <p className={styles.mono} aria-hidden="true">
          Trascina &middot; Rotella &middot; Frecce &larr; &rarr;
        </p>
        {/* Con il mouse si clicca la scheda; da tastiera compare questo. */}
        <div className={styles.openByKey}>
          <Button
            variant="inline"
            ariaLabel={`Apri la scheda: ${current.title}`}
            onClick={() => onOpen(active)}
          >
            Apri la scheda
          </Button>
        </div>
        <div className={styles.steps}>
          <div className={styles.dashes} role="group" aria-label="Vai a una scheda">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.dash} ${i === active ? styles.dashActive : ""}`}
                aria-label={`Scheda ${i + 1}: ${item.title}`}
                aria-current={i === active ? "true" : undefined}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
          <Button variant="icon" ariaLabel="Scheda precedente" onClick={() => move(-1)}>
            &larr;
          </Button>
          <Button variant="icon" ariaLabel="Scheda successiva" onClick={() => move(1)}>
            &rarr;
          </Button>
        </div>
      </div>
    </div>
  );
}
