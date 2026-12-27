import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import ts from "typescript";
import sharp from "sharp";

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

test("hero grain and reveal photo have matching transparent framing", async () => {
  const photo = await sharp(resolve("public", HERO_CONTENT.portraitSrc.replace(/^\//, ""))).metadata();
  const grain = await sharp(resolve("public", HERO_CONTENT.portraitGrainSrc.replace(/^\//, ""))).metadata();
  assert.equal(photo.width, 470);
  assert.equal(photo.height, 974);
  assert.equal(grain.width / grain.height, photo.width / photo.height);
  assert.ok(photo.hasAlpha && grain.hasAlpha);
});

test("interactive portrait grains match the photo framing", async () => {
  const points = await readFile(resolve("public", HERO_CONTENT.portraitPointsSrc.replace(/^\//, "")));
  const count = points.readUInt32LE(4);
  assert.equal(points.readUInt16LE(0), 470);
  assert.equal(points.readUInt16LE(2), 974);
  assert.ok(count > 100_000);
  assert.equal(points.length, 8 + count * 6);
});

test("skill groups have unique identifiers and readable summaries", () => {
  assert.equal(new Set(SKILLS_GROUPS.map((group) => group.id)).size, SKILLS_GROUPS.length);
  for (const group of SKILLS_GROUPS) assert.ok(group.label && group.summary);
});
