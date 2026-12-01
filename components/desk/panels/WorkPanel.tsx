import { overview } from "@/content/experience";
import { projects } from "@/content/projects";

export default function WorkPanel() {
  return (
    <>
      <section className="desk-panel-section">
        <p>{overview}</p>
      </section>
      <section className="desk-panel-section">
        <h3 className="desk-panel-section-title">Selected projects</h3>
        <ul className="desk-panel-list">
          {projects.map(project => (
            <li key={project.id}>
              <a href={`/experience#${project.id}`}>{project.name}</a>
            </li>
          ))}
        </ul>
      </section>
      <a href="/experience">Experience and education →</a>
    </>
  );
}
