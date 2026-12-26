import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");

test("Lives: a aba padrão da Home é o YouTube e o validador aceita as duas plataformas", () => {
  const lives = JSON.parse(read("data/content/lives.json"));
  assert.equal(lives.defaultPlatform, "youtube");
  const validator = read(".github/scripts/validate-content.py");
  assert.match(validator, /defaultPlatform"\) not in \("twitch", "youtube"\)/);
  assert.doesNotMatch(validator, /deve permanecer 'twitch'/);
});

test("Lives: lives.js aplica a plataforma configurada e cai em Twitch para valores desconhecidos", () => {
  const js = read("js/pages/home/lives.js");
  assert.match(js, /configuredDefault === "youtube" \? "youtube" : "twitch"/);
  assert.match(js, /pageData\.defaultPlatform \|\| "twitch"/);
});
