export type ProjectCategory = "Development" | "AI/ML";

export interface PortfolioProject {
  id: string;
  slug: string;
  title: string;
  category: ProjectCategory | "Unspecified";
  year: string;
  shortDescription: string;
  /** Cover image placed in /public. Replace with your own project artwork. */
  image: string;
  imageAlt: string;
  /** Accent spine colour for the Featured work 3D book carousel. */
  spineColor: string;
  spineTextColor: string;
  spineWidth: number;
  bookHeight: number;
  rotZ?: number;
  isMain?: boolean;
  /** Featured in the Home book carousel (6–8 projects). */
  featured: boolean;
  /** Case study or external demo URL. Replace with your real project link. */
  href: string;
  /** Placeholder flag so you can easily find entries still awaiting real copy. */
  isPlaceholder?: boolean;
  status?: "In progress" | "Completed";
  repositoryUrl?: string;
  demoUrl?: string;
}

export interface SkillGroup {
  id: string;
  label: string;
  category: ProjectCategory;
  summary: string;
  tools: string[];
}

export interface SocialLink {
  label: string;
  href: string;
  handle: string;
}

export const SITE_META = {
  name: "Avika Pandey",
  monogram: "AP",
  role: "Aspiring full-stack developer · AI/ML enthusiast",
  availability: "Open to internships",
  location: "Kanpur, Uttar Pradesh, India",
  title: "Avika Pandey — Developer Portfolio",
  description: "Avika Pandey is a BCA student at PSIT Kanpur exploring full-stack development and AI/ML.",
  email: "pandeyavika.knp19@gmail.com",
  bookCallUrl: "",
} as const;

export const NAV_LINKS = [
  { label: "Work", href: "/#work" },
  { label: "About", href: "/#about" },
  { label: "Skills", href: "/#skills" },
  { label: "Contact", href: "/#contact" },
  { label: "All projects", href: "/projects" },
] as const;

export const HERO_CONTENT = {
  /** Cropped photo and fine grain generated from portrait.jpg.png. */
  portraitSrc: "/portrait/hero-portrait.webp",
  portraitGrainSrc: "/portrait/hero-grain.webp",
  portraitPointsSrc: "/portrait/hero-grains.bin",
  portraitAlt: "Portrait of Avika Pandey. Move the pointer or use the arrow keys to reveal the photograph.",
  resumeHref: "/Avika-Pandey-Resume.pdf",
  primaryCta: { label: "View work", href: "/#work" },
  secondaryCta: { label: "Contact me", href: "/#contact" },
  interactionHint: "Move to scatter · Click for a shockwave",
} as const;

export const FEATURED_WORK_CONTENT = {
  eyebrow: "Selected work",
  heading: "Featured projects",
  hint: "Drag or scroll to browse. Select a book to open it; use the arrow keys when a book is focused.",
  cta: { label: "View all projects", href: "/projects" },
} as const;

export const ABOUT_CONTENT = {
  displayWord: "About",
  bio: "I’m a second-year BCA student at PSIT Kanpur, interested in full-stack development and AI/ML. I’m strengthening my C++ and Python fundamentals while researching ideas for my first academic project. I plan to share what I learn as I build, and I’m open to internships and conversations with developers and fellow learners.",
  education: "Bachelor of Computer Applications · PSIT Kanpur",
  educationDetail: "Pranveer Singh Institute of Technology",
  cta: { label: "See all work", href: "/projects" },
} as const;

export const SKILLS_GROUPS: SkillGroup[] = [
  {
    id: "programming",
    label: "Programming",
    category: "Development",
    summary: "Strengthening my programming fundamentals in C++ and Python.",
    tools: ["C++", "Python"],
  },
  {
    id: "full-stack",
    label: "Full-stack development",
    category: "Development",
    summary: "Exploring full-stack development. Specific tools and completed examples have not been provided yet.",
    tools: [],
  },
  {
    id: "ai-ml",
    label: "AI / ML",
    category: "AI/ML",
    summary: "Interested in AI and machine learning. Specific tools and project examples have not been provided yet.",
    tools: [],
  },
];

export const CONTACT_CONTENT = {
  eyebrow: "Contact",
  headline: "Let’s work together",
  subline: "I’m open to internship opportunities. Connect with me to discuss a role or project.",
  ctaLabel: "Get in touch",
} as const;

export const SOCIAL_LINKS: SocialLink[] = [
  { label: "GitHub", href: "https://github.com/avika-07", handle: "avika-07" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/avika-pandeyy", handle: "avika-pandeyy" },
];

export const PROJECT_FILTERS: Array<"All" | ProjectCategory> = [
  "All",
  "Development",
  "AI/ML",
];

/**
 * Replace these placeholder entries with your real projects, clients, and artwork in /public.
 * 8 featured items keep the 3D book carousel balanced; `initialIndex` defaults to the middle index.
 */
export const PROJECTS: PortfolioProject[] = [
  {
    id: "project-01",
    slug: "project-01",
    title: "[Project 01]",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "[Add the project overview and your contribution.]",
    image: "/projects/placeholder-01.webp",
    imageAlt: "Placeholder artwork for project 01",
    spineColor: "#2A2A2C",
    spineTextColor: "#F2EFE9",
    spineWidth: 46,
    bookHeight: 330,
    featured: true,
    href: "/projects#project-01",
    isPlaceholder: true,
  },
  {
    id: "project-02",
    slug: "project-02",
    title: "Academic project research",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "Exploring ideas for my first academic project while strengthening my programming fundamentals. The concept and technology choices are still being researched.",
    image: "/projects/academic-research-cover.webp",
    imageAlt: "Abstract cover artwork for academic project research",
    spineColor: "#C9C2B6",
    spineTextColor: "#0F0F10",
    spineWidth: 34,
    bookHeight: 310,
    rotZ: -2,
    featured: true,
    href: "/projects#project-02",
    isPlaceholder: false,
    status: "In progress",
  },
  {
    id: "project-03",
    slug: "project-03",
    title: "[Project 03]",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "[Add the project overview and your contribution.]",
    image: "/projects/placeholder-03.webp",
    imageAlt: "Placeholder artwork for project 03",
    spineColor: "#2A2A2C",
    spineTextColor: "#F2EFE9",
    spineWidth: 56,
    bookHeight: 365,
    featured: true,
    href: "/projects#project-03",
    isPlaceholder: true,
  },
  {
    id: "project-04",
    slug: "project-04",
    title: "[Project 04]",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "[Add the project overview and your contribution.]",
    image: "/projects/placeholder-04.webp",
    imageAlt: "Placeholder artwork for project 04",
    spineColor: "#C9C2B6",
    spineTextColor: "#0F0F10",
    spineWidth: 48,
    bookHeight: 350,
    isMain: true,
    featured: true,
    href: "/projects#project-04",
    isPlaceholder: true,
  },
  {
    id: "project-05",
    slug: "project-05",
    title: "[Project 05]",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "[Add the project overview and your contribution.]",
    image: "/projects/placeholder-05.webp",
    imageAlt: "Placeholder artwork for project 05",
    spineColor: "#0F0F10",
    spineTextColor: "#F2EFE9",
    spineWidth: 42,
    bookHeight: 335,
    featured: true,
    href: "/projects#project-05",
    isPlaceholder: true,
  },
  {
    id: "project-06",
    slug: "project-06",
    title: "[Project 06]",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "[Add the project overview and your contribution.]",
    image: "/projects/placeholder-06.webp",
    imageAlt: "Placeholder artwork for project 06",
    spineColor: "#5B5B5E",
    spineTextColor: "#F2EFE9",
    spineWidth: 38,
    bookHeight: 360,
    rotZ: 1.5,
    featured: true,
    href: "/projects#project-06",
    isPlaceholder: true,
  },
  {
    id: "project-07",
    slug: "project-07",
    title: "[Project 07]",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "[Add the project overview and your contribution.]",
    image: "/projects/placeholder-07.webp",
    imageAlt: "Placeholder artwork for project 07",
    spineColor: "#F2EFE9",
    spineTextColor: "#0F0F10",
    spineWidth: 50,
    bookHeight: 325,
    featured: true,
    href: "/projects#project-07",
    isPlaceholder: true,
  },
  {
    id: "project-08",
    slug: "project-08",
    title: "[Project 08]",
    category: "Unspecified",
    year: "[Year]",
    shortDescription: "[Add the project overview and your contribution.]",
    image: "/projects/placeholder-08.webp",
    imageAlt: "Placeholder artwork for project 08",
    spineColor: "#2A2A2C",
    spineTextColor: "#F2EFE9",
    spineWidth: 44,
    bookHeight: 345,
    featured: true,
    href: "/projects#project-08",
    isPlaceholder: true,
  },
  {
    id: "portfolio-site",
    slug: "portfolio-site",
    title: "Portfolio website",
    category: "Development",
    year: "[Year]",
    shortDescription: "A personal portfolio with an interactive stippled portrait, a 3D book project shelf, and responsive profile and contact sections. Codebase: Next.js, React, TypeScript, and Tailwind CSS. Source code is available on GitHub.",
    image: "/projects/portfolio-site-cover.svg",
    imageAlt: "Dark portfolio project cover with an ivory monogram and a stylized open book",
    spineColor: "#2A2A2C",
    spineTextColor: "#F2EFE9",
    spineWidth: 44,
    bookHeight: 340,
    featured: true,
    href: "/projects#portfolio-site",
    isPlaceholder: false,
    status: "In progress",
    repositoryUrl: "https://github.com/avika-07/portfolio",
  },
];
