export const healthDatabase = {
  id: "health-harness",
  name: "Health Harness",
  short: "A personal health database",
  description: "My watch, lab reports, and clinical records all describe the same person in different formats. I built a local SQLite database to read them together. By November 2026 it held more than 2.3 million observations across 78 metrics. I can trace a point on a chart back to the document it came from.",
  href: null,
  linkLabel: null
};

export const experiments = {
  id: "experiments",
  name: "Personal experiments",
  short: "Sleep and strength studies",
  description: "I use the database to ask questions about my own routines. For a sleep study, I wrote a scheduler that randomly assigns combinations of four changes across nights and records what I actually did. For strength training, I built an analysis that compares sessions for the same exercise and accounts for progress over time.",
  href: null,
  linkLabel: null
};

export const projects = [
  healthDatabase,
  experiments,
  {
    id: "pencil",
    name: "Pencil",
    description: "I co-created an open-source extension that brings course evaluations, prerequisites, and class search into Northwestern’s registration tools. The Chrome Web Store dashboard reported more than 2,600 weekly users in November 2026.",
    href: "https://www.pencil.nu/",
    linkLabel: "Explore Pencil"
  },
  {
    id: "kindle-translator",
    name: "Kindle PDF Translator",
    description: "Turns book PDFs into language-learning materials in five languages, with chapter flashcards and an EPUB export for Kindle.",
    href: "https://github.com/Jason-Latz/Kindle_pdf_translation",
    linkLabel: "View the source"
  }
];

export const hackathonProjects = [
  {
    id: "frontier-sentinel",
    name: "Frontier Sentinel",
    description: "At Health Frontier NYC, I built an offline voice assistant that turns community health workers’ spoken reports into case records and helps district teams spot clusters of related cases.",
    href: "https://frontier-sentinel.vercel.app/",
    linkLabel: "View project and slides"
  }
];
