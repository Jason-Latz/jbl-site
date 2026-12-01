type ExperienceItem = {
  role: string;
  organization: string;
  location: string;
  period: string;
  stack: string;
  highlights: string[];
};

export const education = {
  school: "Northwestern University",
  location: "Evanston, IL",
  degree: "B.S. in Computer Science (AI Concentration) and Psychology",
  gpa: "4.00/4.00",
  period: "Expected June 2027"
};

export const experience: ExperienceItem[] = [
  {
    role: "Undergraduate Teaching Assistant",
    organization: "Northwestern University Computer Science",
    location: "Evanston, IL",
    period: "Spring 2025 and Fall 2026",
    stack: "Discrete Mathematics, Data Structures and Algorithms",
    highlights: [
      "I teach discrete mathematics this fall. In spring 2025 I led data structures sessions for more than 50 students, using live coding and whiteboard walkthroughs."
    ]
  },
  {
    role: "Machine Learning Engineering Intern",
    organization: "Epic Systems (MyChart)",
    location: "Madison, WI",
    period: "June – August 2026",
    stack: "Machine learning, clinical data",
    highlights: [
      "Designed a way for a medical event prediction model to learn from the relationships between diagnosis codes.",
      "Compared model variants on rare disease prediction, calibration, and how much training data each needed."
    ]
  },
  {
    role: "Founding Software Engineer",
    organization: "Vulcan (Y Combinator S25)",
    location: "Austin, TX",
    period: "Dec 2025 – March 2026",
    stack: "LLM Integration, Selenium, AWS Lambda, S3",
    highlights: [
      "Created automated scraping tools to amass 200,000+ state statutes across multiple states.",
      "Integrated Anthropic tooling with legislative data to build an autonomous regulation workflow with 50+ tools, including vector search and context-aware document editing, now deployed in CA, TX, WV, and GA state governments."
    ]
  },
  {
    role: "Founding Software Engineer",
    organization: "Nyck.ai (AI Procurement Startup)",
    location: "Evanston, IL",
    period: "March 2025 - Sept 2025",
    stack: "Python, JavaScript, Pydantic AI, Azure AI Foundry",
    highlights: [
      "Developed LLM output testing, evaluation, performance tracking, Supabase integration, and CI to measure quality over time.",
      "Reduced response latency by 72% through model tuning and tool optimization."
    ]
  },
  {
    role: "Research Assistant",
    organization: "Northwestern C3 Artificial Intelligence Lab",
    location: "Evanston, IL",
    period: "Dec 2024 - June 2025",
    stack: "Python, RAG, Real-time Speech Processing",
    highlights: [
      "Engineered an AI-powered Zoom avatar for prospective-student events that could detect relevant context and answer Northwestern-related questions in meetings."
    ]
  },
  {
    role: "Legislative Intern",
    organization: "U.S. House of Representatives",
    location: "Washington, D.C.",
    period: "June 2022 - July 2022",
    stack: "Project Management, Excel, Communication",
    highlights: [
      "Automated collection/reporting workflows in Excel, improving tracking efficiency and accuracy.",
      "Led Capitol tours for groups up to 25 constituents and translated complex political topics into accessible narratives."
    ]
  }
];

export const overview = "I’m a senior at Northwestern studying computer science and psychology. I teach discrete mathematics, and at Epic I worked on rare disease prediction. At home I’ve been building a health database and using it to study my own sleep and strength training.";
