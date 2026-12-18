import { ClusterExperience } from "@/components/world/ClusterExperience";
import { portfolioData } from "@/data/portfolio";

export default function Home() {
  return (
    <>
      <ClusterExperience />

      {/* Semantic SSR summary for search engines & non-JS crawlers */}
      <div className="sr-only">
        <h1>
          {portfolioData.identity.name} — {portfolioData.identity.role}
        </h1>
        <p>{portfolioData.identity.headline}</p>
        <p>{portfolioData.identity.subheadline}</p>
        <p>{portfolioData.about.intro}</p>
        <h2>Featured Systems</h2>
        <ul>
          {portfolioData.projects.map((project) => (
            <li key={project.id}>
              <strong>{project.name}</strong>: {project.tagline}.{" "}
              {project.description}
            </li>
          ))}
        </ul>
        <h2>Experience</h2>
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
      </div>
    </>
  );
}
