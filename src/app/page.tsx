import { ClusterExperience } from "@/components/world/ClusterExperience";
import { portfolioData } from "@/data/portfolio";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://estifanos.dev";

export default function Home() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        name: portfolioData.identity.name,
        url: siteUrl,
        email: `mailto:${portfolioData.identity.email}`,
        jobTitle: portfolioData.identity.role,
        description: portfolioData.identity.subheadline,
        sameAs: portfolioData.identity.socials.map((s) => s.url),
        knowsAbout: portfolioData.stack.flatMap((cat) =>
          cat.items.map((item) => item.name)
        ),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: `${portfolioData.identity.name} — Latent Atelier & Systems`,
        description: portfolioData.identity.subheadline,
        author: { "@id": `${siteUrl}/#person` },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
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
