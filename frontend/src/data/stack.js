// The technical universe. Only technologies evidenced by the portfolio's own
// skills list, projects or journey are included. `match` lists the project
// tech names that count as evidence for a technology.

export const clusters = [
  {
    id: "frontend",
    angle: -90,
    techs: [
      { name: "React", match: ["React"] },
      { name: "Next.js" },
      { name: "JavaScript / TypeScript", match: ["TypeScript", "JavaScript"] },
      { name: "Tailwind / CSS", match: ["Tailwind CSS"] },
      { name: "Vite" },
      { name: "Framer Motion" },
    ],
  },
  {
    id: "backend",
    angle: -30,
    techs: [
      { name: "Node.js", match: ["Node.js"] },
      { name: "Python", match: ["Python"] },
      { name: "FastAPI", match: ["FastAPI"] },
      { name: "PHP", match: ["PHP"] },
      { name: "WebSocket", match: ["WebSocket"] },
      { name: "PostgreSQL · Redis", match: ["PostgreSQL", "Redis"] },
      { name: "MySQL · MongoDB · SQLite", match: ["MySQL", "MongoDB", "SQLite"] },
    ],
  },
  {
    id: "automation",
    angle: 30,
    techs: [
      { name: "n8n" },
      { name: "Webhooks & APIs", match: ["API", "Google API"] },
      { name: "Google API", match: ["Google API"] },
      { name: "Workflow automation", match: ["Automation"] },
      { name: "Voice / OS control", match: ["SpeechRecognition", "OS"] },
    ],
  },
  {
    id: "ai",
    angle: 90,
    techs: [
      { name: "LLM integration", match: ["AI"] },
      { name: "Prompt engineering" },
      { name: "RAG pipelines" },
      { name: "AI chatbots", match: ["NLP"] },
    ],
  },
  {
    id: "infra",
    angle: 150,
    techs: [
      { name: "Linux & Nginx" },
      { name: "Docker" },
      { name: "VPS · SSL · domains" },
      { name: "GitHub Actions" },
      { name: "CI / CD" },
      { name: "Monitoring & logs" },
    ],
  },
  {
    id: "mobile",
    angle: 210,
    techs: [
      { name: "React Native" },
      { name: "Expo" },
      { name: "PWA" },
      { name: "C# · WinForms", match: ["C#", "WinForms"] },
    ],
  },
];
