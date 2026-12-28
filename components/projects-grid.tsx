"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, X } from "lucide-react";
import { PROJECTS, PROJECT_FILTERS, type PortfolioProject } from "@/data/portfolio";

const projects = PROJECTS.filter((project) => !project.isPlaceholder);
const filters = PROJECT_FILTERS.filter((filter) => filter === "All" || projects.some((project) => project.category === filter));

function ProjectDialog({ project, onClose }: { project: PortfolioProject; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    if (!element) return;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="project-dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[90svh] w-[min(92vw,672px)] overflow-y-auto rounded-2xl border border-[var(--border-dark)] bg-[var(--bg-dark-elevated)] p-0 text-[var(--ink-on-dark)] backdrop:bg-black/75">
      <div className="relative">
        <button type="button" onClick={onClose} aria-label="Close project details" autoFocus
          className="absolute right-4 top-4 z-10 flex size-11 items-center justify-center rounded-full bg-[var(--bg-dark)] text-[var(--ink-on-dark)]"><X size={20} /></button>
        <div className="relative aspect-[16/8] w-full">
          <Image src={project.image} alt={project.imageAlt} fill sizes="(max-width: 768px) 92vw, 672px" className="object-cover portfolio-grade" />
        </div>
        <div className="space-y-4 p-6 sm:p-8">
          <p className="text-sm font-medium text-[var(--ink-on-dark-muted)]">{project.status ?? "Selected work"}{project.category !== "Unspecified" ? ` · ${project.category}` : ""}</p>
          <h2 id="project-dialog-title" className="text-3xl font-medium tracking-tight">{project.title}</h2>
          <p className="leading-relaxed text-[var(--ink-on-dark-muted)]">{project.shortDescription}</p>
          <div className="flex flex-wrap gap-5">
            {project.repositoryUrl && <a className="inline-flex items-center gap-2 underline underline-offset-4" href={project.repositoryUrl} target="_blank" rel="noopener noreferrer">Repository <ArrowUpRight size={16} /></a>}
            {project.demoUrl && <a className="inline-flex items-center gap-2 underline underline-offset-4" href={project.demoUrl} target="_blank" rel="noopener noreferrer">Live demo <ArrowUpRight size={16} /></a>}
          </div>
        </div>
      </div>
    </dialog>
  );
}

export function ProjectsGrid() {
  const [filter, setFilter] = useState<string>("All");
  const [selected, setSelected] = useState<PortfolioProject | null>(null);
  useEffect(() => {
    const syncHash = () => {
      const project = projects.find((item) => item.id === window.location.hash.slice(1));
      setSelected(project ?? null);
      if (project) setFilter("All");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);
  const filtered = filter === "All" ? projects : projects.filter((project) => project.category === filter);
  const close = () => {
    setSelected(null);
    if (projects.some((project) => `#${project.id}` === window.location.hash))
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        {filters.length > 1 && <div role="group" aria-label="Filter projects" className="flex flex-wrap gap-2">
          {filters.map((item) => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}
            className={`min-h-11 rounded-full border border-[var(--border-dark-strong)] px-4 text-sm ${filter === item ? "bg-[var(--color-ivory)] text-[var(--color-ink)]" : ""}`}>{item}</button>)}
        </div>}
        <p className="text-sm text-[var(--ink-on-dark-muted)]">Showing {filtered.length} {filtered.length === 1 ? "project" : "projects"}</p>
      </div>
      {filtered.length ? <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((project) => (
          <article key={project.id} id={project.id}>
            <button type="button" onClick={() => {
              window.history.replaceState(null, "", `#${project.id}`);
              setSelected(project);
            }} aria-haspopup="dialog" aria-expanded={selected?.id === project.id}
              aria-label={`View details for ${project.title}, ${project.status ?? "selected work"}`}
              className="group block w-full overflow-hidden rounded-2xl border border-[var(--border-dark)] text-left transition-[border-color,transform] duration-300 hover:border-[var(--border-dark-strong)] active:scale-[0.99]">
              <div className="relative aspect-[16/9]">
                <Image src={project.image} alt={project.imageAlt} fill sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover portfolio-grade transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
              </div>
              <div className="flex items-center justify-between gap-4 p-5">
                <div><p className="text-sm text-[var(--ink-on-dark-muted)]">{project.status ?? "Selected work"}</p>
                  <h2 className="mt-1 text-xl font-medium">{project.title}</h2></div>
                <ArrowUpRight size={20} aria-hidden="true" />
              </div>
            </button>
          </article>
        ))}
      </div> : <p className="py-12 text-[var(--ink-on-dark-muted)]">No projects in this category yet.</p>}
      {selected && <ProjectDialog project={selected} onClose={close} />}
    </>
  );
}
