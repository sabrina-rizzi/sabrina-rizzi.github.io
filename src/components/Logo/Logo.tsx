import styles from "./Logo.module.scss";

// IL LOGO: "sr" con intorno un'orbita e i suoi pianeti, la stessa idea
// della pagina Progetti. È un SVG: un disegno descritto a parole, nitido a
// ogni misura. Il punto (0, 0) sta al centro delle lettere.

// Le lettere sono tracciati (Bricolage Grotesque, grassetto) e non testo: così il
// logo è identico ovunque, anche se il carattere non è ancora caricato.
const S =
  "M-5.18 6.76Q-6.45 6.76 -7.47 6.52Q-8.5 6.28 -9.24 5.81Q-9.99 5.35 -10.44 4.68Q-10.89 4.02 -11 3.17L-8.34 2.2Q-8.24 2.76 -7.83 3.23Q-7.42 3.7 -6.7 3.97Q-5.98 4.24 -4.97 4.24Q-3.91 4.24 -3.31 3.92Q-2.71 3.6 -2.71 2.99Q-2.71 2.54 -3.04 2.29Q-3.37 2.03 -4 1.83Q-4.62 1.64 -5.55 1.46Q-6.47 1.26 -7.38 1Q-8.3 0.75 -9.07 0.32Q-9.84 -0.11 -10.31 -0.8Q-10.78 -1.5 -10.78 -2.56Q-10.78 -3.73 -10.15 -4.59Q-9.53 -5.45 -8.34 -5.94Q-7.14 -6.43 -5.45 -6.43Q-3.91 -6.43 -2.73 -6.01Q-1.56 -5.58 -0.81 -4.78Q-0.06 -3.98 0.15 -2.83L-2.66 -1.98Q-2.73 -2.58 -3.09 -3.02Q-3.46 -3.46 -4.06 -3.68Q-4.66 -3.91 -5.46 -3.91Q-6.46 -3.91 -7.03 -3.57Q-7.59 -3.24 -7.59 -2.68Q-7.59 -2.23 -7.22 -1.95Q-6.86 -1.67 -6.2 -1.49Q-5.53 -1.31 -4.62 -1.11Q-3.69 -0.92 -2.79 -0.67Q-1.89 -0.43 -1.15 -0.01Q-0.41 0.4 0.03 1.07Q0.46 1.74 0.46 2.8Q0.46 4.04 -0.2 4.93Q-0.87 5.82 -2.13 6.29Q-3.38 6.76 -5.18 6.76Z";
const R =
  "M2.66 6.43V0.31L2.66 -6.1H5.52L5.51 -1.72H5.95Q6.13 -3.36 6.58 -4.39Q7.04 -5.41 7.86 -5.9Q8.67 -6.39 9.87 -6.39Q10.11 -6.39 10.38 -6.36Q10.66 -6.33 11 -6.24L10.86 -2.58Q10.47 -2.76 10.04 -2.83Q9.61 -2.9 9.27 -2.9Q8.35 -2.9 7.69 -2.47Q7.03 -2.04 6.64 -1.22Q6.24 -0.4 6.1 0.79V6.43Z";

const RX = 27; // raggio orizzontale dell'orbita
const RY = 10; // raggio verticale
const TILT = -16; // inclinazione, in gradi

// Metà orbita con i pianeti. Il ritaglio (clipPath) lascia vedere solo la
// metà lontana (sopra) o quella vicina (sotto): disegnando la prima PRIMA
// delle lettere e la seconda DOPO, i pianeti sembrano girarci intorno.
function Half({ side }: { side: "back" | "front" }) {
  return (
    <g transform={`rotate(${TILT})`}>
      <g className={styles[side]} clipPath={`url(#logo-${side})`}>
        <ellipse className={styles.orbit} rx={RX} ry={RY} />
        <circle className={`${styles.planet} ${styles.first}`} r="3" />
        <circle className={`${styles.planet} ${styles.second}`} r="2.1" />
        <circle className={`${styles.planet} ${styles.third}`} r="1.5" />
      </g>
    </g>
  );
}

// Decorativo (aria-hidden): il nome lo dice il link che lo contiene.
export default function Logo() {
  return (
    <svg className={styles.logo} viewBox="-31 -17 62 34" aria-hidden="true">
      <clipPath id="logo-back">
        <rect x="-32" y="-20" width="64" height="20" />
      </clipPath>
      <clipPath id="logo-front">
        <rect x="-32" y="0" width="64" height="20" />
      </clipPath>

      <Half side="back" />
      <path className={styles.s} d={S} />
      <path className={styles.r} d={R} />
      <Half side="front" />
    </svg>
  );
}
