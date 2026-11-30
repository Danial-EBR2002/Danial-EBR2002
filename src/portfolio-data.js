export const GITHUB_PROFILE = "https://github.com/Danial-EBR2002";

export const PANELS = Object.freeze({
  "player-profile": { title: "Player Profile", sectionId: "player-profile", file: "FILE 00 / IDENTITY" },
  "command-center": { title: "Command Center", sectionId: "command-center", file: "FILE 01 / LEADERSHIP" },
  "tech-inventory": { title: "Tech Inventory", sectionId: "tech-inventory", file: "FILE 02 / SKILLS" },
  "server-room": { title: "Server Room", sectionId: "server-room", file: "FILE 03 / SYSTEMS" },
  "research-lab": { title: "Research Lab", sectionId: "research-lab", file: "FILE 04 / RESEARCH" },
  "quest-log": { title: "Quest Log", sectionId: "quest-log", file: "FILE 05 / SELECTED PROJECTS" },
  "communication-terminal": { title: "Communication Terminal", sectionId: "communication-terminal", file: "FILE 06 / CONTACT" },
});

// Public project descriptions follow their repository READMEs; the ERP entry
// is grounded in the owner's supplied worktree. No API call is needed when
// a visitor loads the static site. Projects without public links use a note.
export const PROJECTS = Object.freeze([
  Object.freeze({
    title: "Jupiter ERP & BI",
    focus: "jupiter-erp",
    note: "Jupiter · customized per company · active development",
    description: "A company-specific ERP and business-intelligence foundation developed under Jupiter, using MOBIC as a customizable base rather than a packaged product. Its modules cover procurement and AI-assisted proposals, proforma invoicing, internal accounting and finance, HR and payroll, warehousing, CRM, project tracking, and management reporting. The architecture uses a Next.js/TypeScript frontend and FastAPI/MySQL backend, with organization-scoped access, audit trails, and human approval gates. Module integration and deployment verification are ongoing.",
    technologies: ["Next.js", "TypeScript", "Python", "FastAPI", "MySQL", "Docker"],
  }),
  // Internal project: it has no public repository, so it carries a `note`
  // instead of a `repository`/`url` pair and renders without a link.
  Object.freeze({
    title: "VM Center Inventory",
    focus: "vm-center",
    note: "Built for the VM Center of Chamran University · no public repository",
    description: "A role-based web inventory for the VM Center of Chamran University. It tracks the center's virtual machines — name, power state, DNS name, IP address, ESXi host, vCenter, usage, OS, sensitivity level, and support details — from the center's Excel workbooks. Readers can search, filter, inspect, and export the shared inventory; editors can update records and import workbooks, with role checks enforced on the server. Persian text is supported.",
    technologies: ["React", "TypeScript", "Express", "SQLite", "Excel import/export"],
  }),
  Object.freeze({
    title: "Error Graph",
    repository: "Error-Graph",
    url: "https://github.com/Danial-EBR2002/Error-Graph",
    description: "An open-source, graph-first debugging platform that reconstructs how failures propagate across browser requests, APIs, services, and database errors. Its README describes browser and Node instrumentation, trace-context propagation, event correlation, PostgreSQL storage, and an interactive incident graph.",
    technologies: ["TypeScript", "PostgreSQL", "W3C Trace Context", "React Flow"],
  }),
  Object.freeze({
    title: "Spooky Author Attribution",
    repository: "Spooky-Author-Attribution",
    url: "https://github.com/Danial-EBR2002/Spooky-Author-Attribution",
    description: "A BERT-based NLP project for classifying text excerpts by H. P. Lovecraft, Edgar Allan Poe, or Mary Shelley, using the Spooky Author dataset supplemented with public literary texts.",
    technologies: ["Python", "PyTorch", "BERT", "NLP"],
  }),
  Object.freeze({
    title: "N-Queens Visualizer",
    repository: "n-queen",
    url: "https://github.com/Danial-EBR2002/n-queen",
    description: "A Pygame visualizer for the N-Queens problem with an exact backtracking solver and a genetic-algorithm approach, plus an adjustable board size.",
    technologies: ["Python", "Pygame", "Backtracking", "Genetic algorithm"],
  }),
  Object.freeze({
    title: "BattleGrid · Tank Battle",
    repository: "Tank-battle",
    url: "https://github.com/Danial-EBR2002/Tank-battle",
    description: "A turn-based Pygame tank duel on a 15 × 15 grid, with AI-controlled tanks, obstacles, power-ups, and a shrinking safe zone.",
    technologies: ["Python", "Pygame", "Game AI"],
  }),
]);
