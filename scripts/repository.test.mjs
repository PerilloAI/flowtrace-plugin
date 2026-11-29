import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set([".git", "docs"]);
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  if (SKIP.has(entry.name)) return [];
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? files(full) : [full];
});

test("the plugin names no MCP server", () => {
  assert.equal(existsSync(path.join(root, ".mcp.json")), false);
  for (const folder of [".claude-plugin", ".codex-plugin"]) assert.equal(JSON.parse(readFileSync(path.join(root, folder, "plugin.json"), "utf8")).mcpServers, undefined, folder);
});

test("no file names a temporary tunnel's address", () => {
  const named = files(root).filter((file) => /ngrok(-free)?\.(app|dev|io)/.test(readFileSync(file, "latin1")));
  assert.deepEqual(named.map((file) => path.relative(root, file)), []);
});

test("the two manifests name the same version, repository and license", () => {
  const manifest = (folder) => JSON.parse(readFileSync(path.join(root, folder, "plugin.json"), "utf8"));
  const facts = ({ version, repository, license }) => ({ version, repository, license });
  assert.deepEqual(facts(manifest(".claude-plugin")), facts(manifest(".codex-plugin")));
});

test("every skill reads its shared teaching file, and each shared rule lives only in the shared teaching docs", () => {
  const skills = readdirSync(path.join(root, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  assert.ok(skills.length >= 4);
  assert.equal(existsSync(path.join(root, "skills/verbose-teach")), false, "verbose-teaching.md is a shared internal doc, not a separate slash-command skill");
  for (const skill of skills) {
    const text = readFileSync(path.join(root, "skills", skill, "SKILL.md"), "utf8");
    if (skill.startsWith("verbose-")) {
      assert.match(text, /Read\s+\[verbose-teaching\.md\]\(\.\.\/verbose-teaching\.md\)\s+in\s+full\s+before\s+step\s+1/, skill);
      assert.doesNotMatch(text, /Read\s+\[teaching\.md\]\(\.\.\/teaching\.md\)/, `${skill} reads verbose-teaching.md alone so standard compression caps never conflict`);
      assert.match(text, /--verbose/, skill);
    } else {
      assert.match(text, /Read\s+\[teaching\.md\]\(\.\.\/teaching\.md\)\s+in\s+full\s+before\s+step\s+1/, skill);
    }
  }
  const shared = ["the way this harness starts one", "with the Artifact tool, the same path", "**A question stands on its own.**", "**A wrong call costs a lot.**", "with `at` the moment their answer arrived", "You have never seen this project or this conversation"];
  const teachingDocs = [path.join(root, "skills/teaching.md"), path.join(root, "skills/verbose-teaching.md")];
  const teachingDocSet = new Set(teachingDocs);
  const markdown = files(path.join(root, "skills")).filter((file) => file.endsWith(".md") && !teachingDocSet.has(file));
  for (const words of shared) {
    for (const docPath of teachingDocs) assert.ok(readFileSync(docPath, "utf8").includes(words), `${path.relative(root, docPath)}: ${words}`);
    assert.deepEqual(markdown.filter((file) => readFileSync(file, "utf8").includes(words)).map((file) => path.relative(root, file)), [], words);
  }
  // verbose-teaching.md stays free of standard compression caps while still referencing teaching.md only by contrast.
  const verboseTeaching = readFileSync(path.join(root, "skills/verbose-teaching.md"), "utf8");
  assert.doesNotMatch(verboseTeaching, /1 to 2 tight, focused paragraphs|up to 4 max|2 to 8 standalone frames|90 words or fewer/);
  assert.match(verboseTeaching, /--verbose/);
});

test("in a recorded Claude Code run, each recorded skill's first call reads the shared teaching file", () => {
  const record = JSON.parse(readFileSync(path.join(root, "observations/claude-code/skill-reads-teaching.json"), "utf8"));
  const skills = new Set(readdirSync(path.join(root, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name));
  assert.ok(record.evidence.length >= 3);
  for (const run of record.evidence) {
    assert.ok(skills.has(run.skill), `recorded skill "${run.skill}" exists under skills/`);
    assert.deepEqual(run.toolCalls[0], { tool: "Read", file: "<plugin>/skills/teaching.md", refused: false }, run.skill);
  }
});
