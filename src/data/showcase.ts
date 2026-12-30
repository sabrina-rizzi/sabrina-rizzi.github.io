// VETRINA: progetti e contributi "tradotti" nella stessa forma, così
// orbite, rotonda e scheda laterale non devono sapere da dove arrivano.
// I testi restano in projects.ts e contributions.ts: qui non si scrive
// nulla di nuovo, si trasforma soltanto.

import type { StaticImageData } from "next/image";
import { contributions } from "@/data/contributions";
import { projects } from "@/data/projects";

// Come inquadrare un'immagine nel cerchio dell'orbita. Sono frazioni
// dell'immagine: x e y dicono dove sta il centro (0.5 = a metà), size
// quanto è largo il cerchio rispetto alla larghezza (più piccolo = più
// zoom). Il cerchio deve restare dentro l'immagine; se esce, "fill" è il
// colore che riempie il vuoto (lo stesso dello sfondo dell'immagine).
export interface Framing {
  x: number;
  y: number;
  size: number;
  fill?: string;
}

const framings: Record<string, Framing> = {
  scudo: { x: 0.305, y: 0.48, size: 0.6 },
  "logistica-intermodale": { x: 0.5, y: 0.5, size: 0.6 },
  "fare-share": { x: 0.41, y: 0.11, size: 0.35, fill: "#f4f5f0" },
  "ai-readiness": { x: 0.575, y: 0.5, size: 0.62 },
  "beautiful-minds-2026": { x: 0.51, y: 0.5, size: 0.62 },
  "itscybergame-2026": { x: 0.5, y: 0.3, size: 0.56 },
  "digitale-europeo": { x: 0.52, y: 0.48, size: 0.62 },
  "job-orienta-2025": { x: 0.55, y: 0.42, size: 0.9 },
};

// Per un contenuto nuovo, finché non gli si dà un'inquadratura.
const centered: Framing = { x: 0.5, y: 0.5, size: 0.6 };

export interface ShowcaseItem {
  id: string;
  kind: string; // "Progetto" o "Contributo"
  title: string;
  meta: string; // anno o data
  subtitle?: string;
  paragraphs: string[];
  specs?: { term: string; detail: string }[]; // Tipo, Ruolo, Stack, Nota
  points?: { term: string; text: string }[];
  links: { label: string; href: string }[];
  image: StaticImageData;
  imageAlt: string;
  focus: number; // parte da tenere nel ritaglio: 0 = alto, 1 = basso
  framing: Framing; // inquadratura nel cerchio dell'orbita
}

export type GroupKey = "projects" | "contributions";

export interface ShowcaseGroup {
  key: GroupKey;
  name: string; // la parola grande al centro dell'orbita
  unit: string; // "04 lavori", "04 interventi"
  items: ShowcaseItem[];
}

export const showcase: [ShowcaseGroup, ShowcaseGroup] = [
  {
    key: "projects",
    name: "Progetti",
    unit: "lavori",
    items: projects.map((p) => ({
      id: p.id,
      kind: "Progetto",
      title: p.title,
      meta: p.year,
      paragraphs: [p.description],
      // flatMap: come map, ma restituendo [] la riga viene saltata.
      // Così le voci facoltative compaiono solo se ci sono.
      specs: [
        { term: "Tipo", detail: p.type },
        { term: "Ruolo", detail: p.role },
        { term: "Stack", detail: p.stack?.join(" · ") },
        { term: "Nota", detail: p.note },
      ].flatMap(({ term, detail }) => (detail ? [{ term, detail }] : [])),
      links: p.links,
      image: p.image,
      imageAlt: p.imageAlt ?? `Schermata di ${p.title}`,
      focus: 0,
      framing: framings[p.id] ?? centered,
    })),
  },
  {
    key: "contributions",
    name: "Contributi",
    unit: "interventi",
    items: contributions.map((c) => ({
      id: c.id,
      kind: "Contributo",
      title: c.title,
      meta: c.date,
      subtitle: c.subtitle,
      paragraphs: c.paragraphs,
      points: c.points,
      links: [c.link],
      image: c.image,
      imageAlt: c.imageAlt,
      focus: c.imageFocus ?? 0,
      framing: framings[c.id] ?? centered,
    })),
  },
];
