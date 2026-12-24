import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import ts from "typescript";

const source = await readFile(new URL("../data/portfolio.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { PROJECTS, HERO_CONTENT, SITE_META, SOCIAL_LINKS, SKILLS_GROUPS } =
  await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));
const published = PROJECTS.filter((project) => !project.isPlaceholder);

test("project identifiers are unique", () => {
  assert.equal(new Set(PROJECTS.map((project) => project.id)).size, PROJECTS.length);
});

test("published projects have valid titles, local covers and deep links", async () => {
  for (const project of published) {
    assert.ok(project.title && !project.title.includes("["), project.id);
    assert.ok(project.shortDescription && !project.shortDescription.includes("["), project.id);
    assert.equal(project.href, "/projects#" + project.id);
    assert.ok(project.imageAlt);
    await access(resolve("public", project.image.replace(/^\//, "")));
    for (const url of [project.repositoryUrl, project.demoUrl].filter(Boolean)) {
      assert.equal(new URL(url).protocol, "https:");
    }
  }
});

test("hero artwork and contact destination are configured", async () => {
  await access(resolve("public", HERO_CONTENT.portraitSrc.replace(/^\//, "")));
  assert.ok(SITE_META.email || SITE_META.bookCallUrl || SOCIAL_LINKS.length);
});

test("skill groups have unique identifiers and readable summaries", () => {
  assert.equal(new Set(SKILLS_GROUPS.map((group) => group.id)).size, SKILLS_GROUPS.length);
  for (const group of SKILLS_GROUPS) assert.ok(group.label && group.summary);
});
