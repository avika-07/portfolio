import { PrismaHero } from "@/components/ui/prisma-hero";

export function AboutSection() {
  return (
    <div
      id="about"
      className="about-surface scroll-mt-16 [--primary:var(--color-stone)]"
    >
      <PrismaHero />
    </div>
  );
}
