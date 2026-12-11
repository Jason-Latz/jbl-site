import type { Metadata } from "next";
import "./experience.css";
import { education, experience, overview } from "@/content/experience";
import { hackathonProjects, projects } from "@/content/projects";

export const metadata: Metadata = {
  title: "Experience",
  description:
    "Jason Latz's education, software engineering experience, projects, and technical skills."
};

const technicalSkills = {
  programming:
    "Python, C, C++, TypeScript, Node.js, Anthropic Agents SDK, NumPy, FastAPI",
  tools: "Git, Azure AI Foundry, Supabase, GitHub Actions, pytest"
};

const activities = [
  { name: "Northwestern AI Safety Group", period: "Technical Fellow · Fall 2026" },
  { name: "Northwestern Crew Team", period: "Fall 2026" },
  { name: "Northwestern Club Tennis", period: "Since 2024" },
  { name: "University of Edinburgh Collegiate Tennis Team", period: "Study abroad · Fall 2025" }
];

export default function ExperiencePage() {
  return (
    <section className="section experience-page">
      <header className="page-header">
        <h1>Experience</h1>
        <p className="standfirst">{overview}</p>
      </header>

      <section className="section">
        <div className="section-head">
          <h2>Education</h2>
        </div>
        <article className="cv-entry">
          <div className="cv-rail">
            <span className="cv-org">{education.school}</span>
            <span className="cv-period">{education.period}</span>
            <span className="cv-location">{education.location}</span>
          </div>
          <div>
            <h3 className="cv-role">{education.degree}</h3>
            <p className="cv-note">GPA {education.gpa}</p>
          </div>
        </article>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Professional Experience</h2>
        </div>
        {experience.map((item) => (
          <article
            key={`${item.role}-${item.organization}`}
            className="cv-entry"
          >
            <div className="cv-rail">
              <span className="cv-org">{item.organization}</span>
              <span className="cv-period">{item.period}</span>
              <span className="cv-location">{item.location}</span>
            </div>
            <div>
              <h3 className="cv-role">{item.role}</h3>
              <p className="cv-stack">{item.stack}</p>
              <ul className="cv-highlights">
                {item.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      {[
        { id: "projects", title: "Selected projects", entries: projects },
        { id: "hackathons", title: "Hackathons", entries: hackathonProjects }
      ].map(({ id, title, entries }) => (
        <section className="section" id={id} key={id}>
          <div className="section-head"><h2>{title}</h2></div>
          {entries.map(project => (
            <article key={project.id} id={project.id} className="cv-entry">
              <div className="cv-rail"><h3 className="cv-role">{project.name}</h3></div>
              <div>
                <p className="cv-project-description">{project.description}</p>
                {project.href && <a className="cv-link" href={project.href}>{project.linkLabel} ↗</a>}
              </div>
            </article>
          ))}
        </section>
      ))}

      <section className="section">
        <div className="section-head">
          <h2>Technical Skills</h2>
        </div>
        <div className="cv-skill-group">
          <p className="eyebrow">Programming and Libraries</p>
          <p className="cv-stack">{technicalSkills.programming}</p>
        </div>
        <div className="cv-skill-group">
          <p className="eyebrow">Tools and Platforms</p>
          <p className="cv-stack">{technicalSkills.tools}</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Activities</h2>
        </div>
        {activities.map((activity) => (
          <article key={activity.name} className="cv-entry">
            <div className="cv-rail">
              <span className="cv-period">{activity.period}</span>
            </div>
            <div>
              <h3 className="cv-role">{activity.name}</h3>
            </div>
          </article>
        ))}
      </section>
    </section>
  );
}
