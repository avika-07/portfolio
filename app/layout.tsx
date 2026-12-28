import type { Metadata } from "next";
import { SITE_META } from "@/data/portfolio";
import { SITE_URL } from "@/lib/site-url";
import { SiteLoader } from "@/components/site-loader";
import { SiteNav } from "@/components/site-nav";
import { MotionProvider } from "@/components/page-transition";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: SITE_META.title,
  description: SITE_META.description,
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: SITE_META.name,
    title: SITE_META.title,
    description: SITE_META.description,
    images: SITE_URL
      ? [{ url: new URL("/api/og", SITE_URL).toString(), width: 1200, height: 630, alt: `${SITE_META.name} — developer portfolio` }]
      : [],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_META.title,
    description: SITE_META.description,
    images: SITE_URL ? [{ url: new URL("/api/og", SITE_URL).toString(), alt: `${SITE_META.name} — developer portfolio` }] : [],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-[var(--bg-dark)] font-sans text-[var(--ink-on-dark)]">
        <svg aria-hidden="true" width="0" height="0" className="pointer-events-none absolute">
          <defs>
            <filter id="portfolio-palette" colorInterpolationFilters="sRGB">
              <feColorMatrix type="saturate" values="0" />
              <feComponentTransfer>
                <feFuncR type="table" tableValues="0.0588 0.1647 0.3569 0.7882 0.9490" />
                <feFuncG type="table" tableValues="0.0588 0.1647 0.3569 0.7608 0.9373" />
                <feFuncB type="table" tableValues="0.0627 0.1725 0.3686 0.7137 0.9137" />
              </feComponentTransfer>
            </filter>
          </defs>
        </svg>
        <MotionProvider>
          <a
            href="#main-content"
            className="sr-only fixed left-4 top-4 z-[60] rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--bg-dark)] focus:not-sr-only"
          >
            Skip to content
          </a>
          <SiteLoader />
          <SiteNav />
          <div id="main-content" className="flex flex-1 flex-col">
            {children}
          </div>
        </MotionProvider>
      </body>
    </html>
  );
}
