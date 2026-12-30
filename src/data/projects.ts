// CONTENUTI COME DATI: i Progetti.
// Per aggiungere un progetto basta aggiungere un oggetto a questa lista:
// la pagina si aggiorna da sola. L'ordine è quello della lista
// (dal più recente).

import type { StaticImageData } from "next/image";
import fareShare from "@/assets/progetti/fare-share.jpg";
import logistica from "@/assets/progetti/logistica-copertina.png";
import scudo from "@/assets/progetti/scudo.jpg";
import aiReadiness from "@/assets/progetti/ai-readiness.png";

export interface ProjectLink {
  label: string; // es. "Demo", "Repository"
  href: string;
}

export interface Project {
  id: string; // chiave stabile per React
  title: string;
  year: string;
  description: string;
  type: string; // che cos'è (riga "Tipo")
  role?: string; // cosa ho fatto io (riga "Ruolo"): solo nei lavori di squadra
  stack?: string[]; // con cosa è fatto (riga "Stack")
  note?: string; // avviso breve, es. codice non pubblico
  links: ProjectLink[];
  image: StaticImageData; // schermata della demo (per la rotonda)
  imageAlt?: string; // se manca: "Schermata di <titolo>"
}

export const projectsSection = {
  label: "Selezione",
  title: "Progetti",
};

export const projects: Project[] = [
  // Il repository è privato (è del team leader): per ora il link porta al
  // post. Se diventa pubblico, aggiungerlo a links.
  {
    id: "scudo",
    title: "Scudo",
    year: "2026",
    description:
      "Assistente anti-truffa per le persone più esposte. Si inoltra un messaggio sospetto, o la foto dello schermo, e Scudo risponde con un semaforo, i segnali d'allarme in parole semplici e cosa fare. Se il rischio è alto avvisa una persona di fiducia, senza mostrarle il testo del messaggio.",
    type: "Bot Telegram con dashboard web, prototipo di squadra da hackathon",
    role: "Branding, landing page e dashboard per la persona di fiducia.",
    stack: [
      "Python",
      "FastAPI",
      "Jinja",
      "Tailwind CSS",
      "python-telegram-bot",
      "Claude",
    ],
    links: [
      {
        label: "Post su LinkedIn",
        href: "https://www.linkedin.com/posts/sabrina-rizzi14_scudo-il-tuo-scudo-contro-le-truffe-activity-7535641553290067968-Lk8l",
      },
    ],
    image: scudo,
  },
  // Progetto aziendale: solo informazioni già pubbliche.
  {
    id: "logistica-intermodale",
    title: "Piattaforma per la logistica intermodale",
    year: "2026",
    description:
      "Riunisce in un'unica piattaforma i flussi ferroviari, stradali e documentali di un terminal intermodale e digitalizza i documenti di trasporto. Il progetto ha ricevuto il premio “Il Logistico dell'Anno 2026” per l'innovazione in ambito ICT e tecnologico.",
    type: "Progetto aziendale, Metline",
    role: "Prefatturazione: analisi con il cliente, disegno del modello con regole di fatturazione configurabili, collegamento all'ERP.",
    note: "Progetto aziendale: codice e schermate non sono pubblici.",
    links: [
      {
        label: "Post su LinkedIn",
        href: "https://www.linkedin.com/posts/sabrina-rizzi14_login-business-wms-activity-7538177672628252672-nMJ7",
      },
    ],
    image: logistica,
    imageAlt: "Copertina con la scritta Logistica intermodale, premio Il Logistico dell'Anno 2026",
  },
  {
    id: "fare-share",
    title: "Fare Share",
    year: "2026",
    description:
      "Calcola il costo di un tragitto in auto — carburante, traffico, spese accessorie — e lo divide in modo equo tra chi lo condivide. Funziona offline, senza account e senza backend: i dati restano sul dispositivo.",
    type: "Web app installabile (PWA)",
    stack: [
      "HTML",
      "CSS",
      "JavaScript",
      "Leaflet",
      "Service Worker",
      "GitHub Actions",
    ],
    links: [
      { label: "Demo", href: "https://sabrina-rizzi.github.io/fare-share/" },
      {
        label: "Repository",
        href: "https://github.com/sabrina-rizzi/fare-share",
      },
    ],
    image: fareShare,
  },
  {
    id: "ai-readiness",
    title: "AI Readiness Assessment Pro",
    year: "2026",
    description:
      "Valuta quanto un'organizzazione è pronta ad adottare l'intelligenza artificiale, su sei aree: strategia, dati, processi, competenze, infrastruttura, etica e conformità. Allineato all'EU AI Act, con confronto sui benchmark di settore, simulatore “what-if” e report in PDF ed Excel.",
    type: "Strumento di analisi",
    stack: ["Python", "Streamlit"],
    links: [
      { label: "Demo", href: "https://ai-readiness-pro.streamlit.app/" },
      {
        label: "Repository",
        href: "https://github.com/sabrina-rizzi/ai-readiness-assessment-pro",
      },
    ],
    image: aiReadiness,
  },
];
