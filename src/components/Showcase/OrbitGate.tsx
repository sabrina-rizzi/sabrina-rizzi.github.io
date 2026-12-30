import { useEffect, useEffectEvent, useRef } from "react";
import type { GroupKey, ShowcaseGroup } from "@/data/showcase";
import { cardWidth, pad, RATIO, type Size } from "./geometry";
import { createOrbits, type OrbitElements } from "./orbitEngine";
import styles from "./OrbitGate.module.scss";

// L'INGRESSO: due parole con le loro orbite. Qui c'è solo l'HTML e il
// collegamento con mouse e tastiera; il movimento sta in orbitEngine.ts.

interface OrbitGateProps {
  groups: [ShowcaseGroup, ShowcaseGroup];
  size: Size;
  // Gruppo da cui si sta tornando: la sua parola riprende il focus.
  returning: GroupKey | null;
  onEnter: (group: GroupKey, item: number) => void;
  onEntered: () => void;
}

export default function OrbitGate({
  groups,
  size,
  returning,
  onEnter,
  onEntered,
}: OrbitGateProps) {
  const root = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof createOrbits> | null>(null);
  const width = cardWidth(size);
  const { w, h } = size;

  // useEffectEvent: funzioni che l'effetto può chiamare vedendo sempre i
  // valori aggiornati, senza doversi rieseguire quando cambiano.
  const handleEnter = useEffectEvent((g: number, item: number) =>
    onEnter(groups[g].key, item),
  );
  const handleEntered = useEffectEvent(() => onEntered());
  const collect = useEffectEvent((el: HTMLElement, g: number): OrbitElements => {
    const part = (name: string) =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          `[data-group="${groups[g].key}"][data-part="${name}"]`,
        ),
      );
    return {
      word: part("word")[0],
      meta: part("meta")[0],
      name: part("name")[0],
      shots: part("shot"),
      items: groups[g].items,
    };
  });
  const getKeys = useEffectEvent((): [string, string] => [
    groups[0].key,
    groups[1].key,
  ]);

  // Il motore riparte quando cambia la misura della finestra.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const [back, front] = Array.from(el.querySelectorAll("canvas"));
    let cancelled = false;

    // Le parole vanno misurate con il carattere definitivo già caricato.
    document.fonts.ready.then(() => {
      if (cancelled) return;
      engine.current = createOrbits({
        root: el,
        back,
        front,
        groups: [collect(el, 0), collect(el, 1)],
        keys: getKeys(),
        size: { w, h },
        onEnter: (g, item) => handleEnter(g, item),
        onEntered: () => handleEntered(),
      });
      el.dataset.ready = "";
      // Chi è arrivato su una parola con Tab prima che fosse tutto pronto.
      const focused = el.querySelector<HTMLElement>(
        '[data-part="word"]:focus-visible',
      );
      if (focused) {
        engine.current.setHot(getKeys().indexOf(focused.dataset.group ?? ""));
      }
    });

    return () => {
      cancelled = true;
      engine.current?.destroy();
      engine.current = null;
    };
  }, [w, h]);

  useEffect(() => {
    if (!returning) return;
    root.current
      ?.querySelector<HTMLElement>(`[data-group="${returning}"][data-part="word"]`)
      ?.focus({ preventScroll: true });
  }, [returning]);

  return (
    <div
      ref={root}
      className={styles.gate}
      style={{ "--word": `${Math.min(w * 0.118, h * 0.215)}px` } as React.CSSProperties}
      onPointerMove={(e) =>
        e.pointerType === "mouse" && engine.current?.move(e.clientX, e.clientY)
      }
      onPointerLeave={() => engine.current?.setHot(-1)}
      onClick={(e) =>
        engine.current?.enter(engine.current.current(), {
          x: e.clientX,
          y: e.clientY,
        })
      }
    >
      <canvas className={styles.back} aria-hidden="true" />
      <canvas className={styles.front} aria-hidden="true" />

      {groups.map((group, g) => (
        <div key={group.key} className={styles.group}>
          {/* Le parole sono veri pulsanti: funzionano con Tab e Invio.
              Il focus da tastiera accende l'orbita come il mouse. */}
          <button
            type="button"
            className={styles.word}
            data-group={group.key}
            data-part="word"
            aria-label={`${group.name}: ${group.items.length} ${group.unit}, entra`}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible"))
                engine.current?.setHot(g);
            }}
            onBlur={() => engine.current?.setHot(-1)}
            onClick={(e) => {
              e.stopPropagation(); // il clic non deve contare due volte
              // detail = 0: "clic" fatto con Invio, senza posizione del mouse.
              engine.current?.enter(
                g,
                e.detail ? { x: e.clientX, y: e.clientY } : undefined,
              );
            }}
          >
            <span className={styles.mask}>
              <i>{group.name}</i>
            </span>
          </button>
          <p className={styles.meta} data-group={group.key} data-part="meta" aria-hidden="true">
            {pad(group.items.length)} {group.unit} &middot; Entra &rarr;
          </p>
          <p className={styles.name} data-group={group.key} data-part="name" aria-hidden="true" />
          {group.items.map((item) => (
            <div
              key={item.id}
              className={styles.shot}
              data-group={group.key}
              data-part="shot"
              aria-hidden="true"
              style={{
                width,
                height: width / RATIO,
                backgroundImage: `url("${item.image.src}")`,
                backgroundColor: item.framing.fill,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
