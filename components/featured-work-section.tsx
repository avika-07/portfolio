import BookCarousel3D from "@/components/ui/3-d-book-carousel-reading-mode";

import { PROJECTS } from "@/data/portfolio";

const featuredProjects = PROJECTS
  .filter((project) => project.featured)
  .sort((a, b) => Number(Boolean(a.isPlaceholder)) - Number(Boolean(b.isPlaceholder)))
  .slice(0, 4);

const featuredBooks = featuredProjects.map((project) => ({
  title: project.title,
  color: project.spineColor,
  textColor: project.spineTextColor,
  spineW: project.spineWidth,
  h: project.bookHeight,
  rotZ: project.rotZ,
  isMain: project.isMain,
  img: project.image,
  category: project.isPlaceholder ? "Coming soon" : project.status ?? (project.category === "Unspecified" ? "Selected work" : project.category),
  description: project.isPlaceholder ? "Project details will be added here." : project.shortDescription,
  href: project.isPlaceholder ? undefined : project.href,
  repositoryUrl: project.isPlaceholder ? undefined : project.repositoryUrl,
}));

export function FeaturedWorkSection() {
  return (
    <section
      id="work"
      aria-labelledby="featured-work-heading"
      className="featured-surface relative h-svh min-h-[480px] w-full scroll-mt-16"
    >
      {featuredBooks.length ? <BookCarousel3D books={featuredBooks} initialIndex={Math.min(1, featuredBooks.length - 1)} /> : (
        <div className="flex h-full flex-col justify-center gap-4 px-[5vw] text-[var(--ink-on-dark)]">
          <p className="text-sm uppercase tracking-widest text-[var(--ink-on-dark-muted)]">Selected work</p>
          <h2 id="featured-work-heading" className="text-4xl font-medium">Projects are in progress.</h2>
          <p>Check back for case studies as they are completed.</p>
        </div>
      )}
    </section>
  );
}
