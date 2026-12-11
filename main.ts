// main.ts — Boost make.fun's newest posts on X (boost-x-daily-20261210-2000).
//
// Reads POSTS.json from the repository root, validates the list of our own
// X posts (1 to 4 quote/reply posts, all from one X account, each pointing
// at a different make.fun pool post), and writes a canonical copy to the
// output directory. Standard library only, no network access. The run is
// deterministic: the same POSTS.json always produces the same output bytes.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const POST_URL =
  /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/(?:i\/web\/)?status\/(\d+)(?:[?#].*)?$/;

function fail(message: string): never {
  throw new Error(`main.ts: ${message}`);
}

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
const data: unknown = JSON.parse(raw);
if (typeof data !== "object" || data === null || Array.isArray(data)) {
  fail("POSTS.json must be an object like {\"posts\": [...]}");
}
const posts = (data as { posts?: unknown }).posts;
if (!Array.isArray(posts)) {
  fail("POSTS.json must carry a \"posts\" array");
}
if (posts.length < 1 || posts.length > 4) {
  fail(`expected 1 to 4 posts, got ${posts.length}`);
}

const handles = new Set<string>();
const ids = new Set<string>();
const clean: string[] = [];
for (const entry of posts) {
  if (typeof entry !== "string") {
    fail("every post entry must be a URL string");
  }
  const match = POST_URL.exec(entry);
  if (match === null) {
    fail(`not an X post URL: ${entry}`);
  }
  const handle = match[3];
  const id = match[4];
  if (id === "0".repeat(id.length)) {
    fail(`placeholder post id, replace with a real post URL: ${entry}`);
  }
  handles.add(handle.toLowerCase());
  if (ids.has(id)) {
    fail(`duplicate post id: ${id}`);
  }
  ids.add(id);
  clean.push(`https://x.com/${handle}/status/${id}`);
}
if (handles.size !== 1) {
  fail("all posts must come from one X account");
}
if (handles.has("makefunai")) {
  fail("posts must be our own, never @makefunai's");
}

mkdirSync(outputDir, { recursive: true });
const out = `${JSON.stringify({ posts: clean }, null, 2)}\n`;
writeFileSync(join(outputDir, "POSTS.json"), out, "utf8");
console.log(
  `wrote ${clean.length} post(s) from @${[...handles][0]} to ${join(outputDir, "POSTS.json")}`,
);
