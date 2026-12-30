// CONTENUTI COME DATI: la sezione About.

export interface AboutPoint {
  term: string; // l'etichetta: "Background", "Metodo"...
  detail: string; // la riga che la spiega
}

export const about = {
  label: "Profilo",
  title: "Chi sono",
  // La frase guida: l'idea centrale, in grande.
  statement:
    "Prima di progettare uno strumento, cerco di capire chi dovrà usarlo e per cosa.",
  paragraphs: [
    // Il primo paragrafo compare anche nella home.
    "Il filo che unisce il mio percorso sono i linguaggi. Ho iniziato con le lingue straniere al liceo, poi ho scoperto il vino: un linguaggio universale, in cui si incontrano popoli e culture. Nell'ospitalità ho imparato ad ascoltare le persone e a tradurre ciò che chiedono. La programmazione è arrivata come passo naturale: un altro linguaggio, con cui oggi do forma a strumenti digitali.",
    "La svolta è stata seguire la digitalizzazione di un wine resort di lusso, dove ho scoperto il piacere di progettare strumenti facili da usare. Con l'avvento dell'era dell'AI ho scelto di farne parte, invece di lasciarmi travolgere, e sono tornata a studiare: AI Development e Data Science all'ITS Digital Academy \"Mario Volpato\".",
    "Oggi lavoro all'integrazione di soluzioni AI nei processi aziendali: traduco le esigenze di business in soluzioni tecniche, perché la tecnologia resti uno strumento pragmatico e sostenibile.",
  ],
  points: [
    {
      term: "Background",
      detail: "Luxury Hospitality Management e relazioni B2B executive.",
    },
    {
      term: "Metodo",
      detail: "Design Thinking: si parte dal problema reale, non dallo strumento.",
    },
    {
      term: "Ruolo",
      detail: "Ponte tra esigenze di business e soluzioni tecniche.",
    },
  ] satisfies AboutPoint[],
};
