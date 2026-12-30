import Image from "next/image";
import { useEffect, useRef } from "react";
import Button from "@/components/Button/Button";
import type { ShowcaseItem } from "@/data/showcase";
import { pad } from "./geometry";
import styles from "./DetailSheet.module.scss";

// LA SCHEDA LATERALE. È un <dialog>, l'elemento nativo per le finestre
// sopra la pagina: con showModal() il browser tiene il focus all'interno,
// chiude con Esc e poi riporta il focus dov'era. Non dobbiamo scriverlo noi.

interface DetailSheetProps {
  item: ShowcaseItem;
  index: number;
  total: number;
  open: boolean;
  onClose: () => void;
}

export default function DetailSheet({ item, index, total, open, onClose }: DetailSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      el.scrollTop = 0;
    }
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      aria-labelledby="sheet-title"
      onClose={onClose}
      // Clic sullo sfondo scuro: l'evento arriva al dialog stesso.
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          e.clientX < e.currentTarget.getBoundingClientRect().left
        )
          onClose();
      }}
    >
      <div className={styles.bar}>
        <p>
          <span className={styles.number}>{pad(index + 1)}</span> / {pad(total)} &middot;{" "}
          {item.kind} &middot; {item.meta}
        </p>
        <button type="button" className={styles.close} onClick={onClose}>
          Chiudi <span aria-hidden="true">&times;</span>
        </button>
      </div>

      <div className={styles.body}>
        <Image
          className={styles.image}
          src={item.image}
          alt={item.imageAlt}
          sizes="42rem"
          style={{ objectPosition: `50% ${item.focus * 100}%` }}
        />
        <h2 id="sheet-title" className={styles.title}>
          {item.title}
        </h2>
        {item.subtitle && <p className={styles.subtitle}>{item.subtitle}</p>}
        {item.paragraphs.map((text) => (
          <p key={text} className={styles.text}>
            {text}
          </p>
        ))}

        {item.specs && (
          <dl className={styles.specs}>
            {item.specs.map(({ term, detail }) => (
              <div key={term} className={styles.spec}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        )}

        {item.points && (
          <dl className={styles.points}>
            {item.points.map(({ term, text }) => (
              <div key={term} className={styles.point}>
                <dt>{term}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className={styles.links}>
          {item.links.map((link) => (
            <Button
              key={link.href}
              variant="inline"
              href={link.href}
              external
              ariaLabel={`${link.label}: ${item.title} (si apre in una nuova scheda)`}
            >
              {link.label}
            </Button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
