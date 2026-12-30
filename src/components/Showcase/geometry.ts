// Misure e piccole funzioni condivise da orbite e rotonda.

export interface Size {
  w: number;
  h: number;
}

// Proporzione delle schede: 16:10.
export const RATIO = 1.6;

// Larghezza della scheda centrale della rotonda. La usano in due: la
// rotonda per disegnarla e l'orbita per sapere quanto deve crescere
// l'immagine scelta. Se il numero è lo stesso, il passaggio non si vede.
export function cardWidth({ w, h }: Size) {
  return Math.min(w * 0.44, 680, h * 0.47 * RATIO);
}

// Resto sempre positivo: in JavaScript -1 % 5 fa -1, a noi serve 4.
export const mod = (n: number, m: number) => ((n % m) + m) % m;

// Interpolazione: k = 0 dà a, k = 1 dà b, 0.5 la via di mezzo.
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export const clamp = (v: number) => Math.max(0, Math.min(1, v));

// Differenza più breve su un cerchio di "size" posti.
export function nearest(diff: number, size: number) {
  const d = mod(diff, size);
  return d > size / 2 ? d - size : d;
}

export const pad = (n: number) => String(n).padStart(2, "0");
