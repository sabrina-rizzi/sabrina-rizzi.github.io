"use client"; // ha uno stato e risponde a mouse, tastiera e finestra

import { useEffect, useRef, useState } from "react";
import type { GroupKey, ShowcaseGroup } from "@/data/showcase";
import DetailSheet from "./DetailSheet";
import type { Size } from "./geometry";
import OrbitGate from "./OrbitGate";
import Room from "./Room";
import styles from "./Showcase.module.scss";

// LA VETRINA della pagina Progetti. Fa da regista e decide cosa è in scena:
//   gate  -> le orbite, dove si sceglie tra progetti e contributi
//   enter -> il passaggio: orbite e rotonda convivono per un attimo
//   room  -> la rotonda con il gruppo scelto
//
// Su telefono e con "riduci movimento" il CSS la nasconde e mostra le
// liste. Nascosta misura zero, quindi non crea nulla e non pesa.

type Phase = "gate" | "enter" | "room";

export default function Showcase({
  groups,
}: {
  groups: [ShowcaseGroup, ShowcaseGroup];
}) {
  const stage = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [phase, setPhase] = useState<Phase>("gate");
  const [groupKey, setGroupKey] = useState<GroupKey | null>(null);
  const [first, setFirst] = useState<number | null>(null);
  // Contenuto nella scheda laterale. "item" resta anche dopo la chiusura,
  // altrimenti la scheda si svuoterebbe mentre scivola via.
  const [sheet, setSheet] = useState({ item: 0, open: false });

  // ResizeObserver: il browser avvisa quando la scena cambia misura.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: Math.round(width), h: Math.round(height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Entrati nella rotonda le parole non ci sono più: il focus passa al
  // pulsante "Torna alla scelta", così chi usa la tastiera non si perde.
  useEffect(() => {
    if (phase === "room") back.current?.focus({ preventScroll: true });
  }, [phase]);

  const visible = size.w > 0;
  const group = groups.find((g) => g.key === groupKey);
  const other = groups.find((g) => g.key !== groupKey);

  function show(key: GroupKey, item: number | null) {
    setGroupKey(key);
    setFirst(item);
    setSheet({ item: 0, open: false });
  }

  return (
    <section ref={stage} className={styles.stage} aria-label="Progetti e contributi">
      {/* Prima della rotonda anche nell'HTML: il tasto Tab segue l'ordine
          del codice, non quello che si vede. */}
      {visible && phase === "room" && other && (
        <div className={styles.switch}>
          <button
            ref={back}
            type="button"
            className={styles.pill}
            onClick={() => setPhase("gate")}
          >
            <span aria-hidden="true">&larr;</span> Torna alla scelta
          </button>
          <button
            type="button"
            className={styles.pill}
            onClick={() => show(other.key, null)}
          >
            Vai ai {other.name.toLowerCase()}
          </button>
        </div>
      )}

      {visible && phase !== "gate" && group && (
        <Room
          key={group.key} // gruppo nuovo = rotonda nuova, da capo
          group={group}
          size={size}
          first={first}
          shifted={sheet.open}
          onOpen={(item) => setSheet({ item, open: true })}
        />
      )}

      {visible && phase !== "room" && (
        <OrbitGate
          groups={groups}
          size={size}
          returning={groupKey}
          onEnter={(key, item) => {
            show(key, item);
            setPhase("enter");
          }}
          onEntered={() => setPhase("room")}
        />
      )}

      {visible && phase === "room" && group && (
        <DetailSheet
          item={group.items[sheet.item]}
          index={sheet.item}
          total={group.items.length}
          open={sheet.open}
          onClose={() => setSheet((s) => ({ ...s, open: false }))}
        />
      )}
    </section>
  );
}
