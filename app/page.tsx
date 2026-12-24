import { HeroSection } from "@/components/hero-section";
import { FeaturedWorkSection } from "@/components/featured-work-section";
import { AboutSection } from "@/components/about-section";
import { SkillsSection } from "@/components/skills-section";
import { ContactSection } from "@/components/contact-section";
import { SiteFooter } from "@/components/site-footer";

export default function HomePage() {
  return (
    <>
    <main className="relative z-10 flex flex-1 flex-col overflow-hidden bg-[var(--background)]">
      <HeroSection />
      <FeaturedWorkSection />
      <AboutSection />
      <SkillsSection />
      <ContactSection />
    </main>
    <SiteFooter />
    </>
  );
}
