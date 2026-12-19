import { ClusterExperience } from "@/components/world/ClusterExperience";
import { portfolioData } from "@/data/portfolio";

export default function Home() {
  return (
    <>
      <ClusterExperience />

      {/* Semantic SSR summary for search engines & non-JS crawlers */}
      <section className="sr-only" aria-label="Portfolio summary">
        <h2>
          {portfolioData.identity.name} — {portfolioData.identity.role}
        </h2>
        <p>{portfolioData.identity.headline}</p>
        <p>{portfolioData.identity.subheadline}</p>
        <p>{portfolioData.about.intro}</p>
        <h3>Featured Systems</h3>
        <ul>
          {portfolioData.projects.map((project) => (
            <li key={project.id}>
              <strong>{project.name}</strong>: {project.tagline}.{" "}
              {project.description}
            </li>
          ))}
        </ul>
        <h3>Experience</h3>
        <ul>
          {portfolioData.experience.map((exp) => (
            <li key={exp.commitHash}>
              <strong>
                {exp.role} at {exp.company}
              </strong>{" "}
              ({exp.period}): {exp.summary}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
