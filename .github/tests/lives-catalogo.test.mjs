import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildIndex, matchGames, nameVariants, normalize, titleParts } from "../scripts/lives-games.mjs";
import { collectCatalog, parseDuration, run } from "../scripts/sync-catalogo.mjs";
import { createClient } from "../scripts/sync-lives.mjs";

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const G = (id, name) => ({ id: id.padEnd(24, "0"), name });
const games = [
  G("a1", "The Witch's Bakery"), G("a2", "Dark Souls II"), G("a3", "Phantom Blade Zero"), G("a4", "Baldur's Gate III (2023)"),
  G("a5", "Endling - Extinction is Forever"), G("a6", "A Lenda do Herói"), G("a7", "OneShot: World Machine Edition"),
  G("a8", "Red Dead Redemption II (2018)"), G("a9", "Resident Evil 7: Biohazard"), G("b1", "Hollow Knight: Silksong"),
];
const index = buildIndex(games);
const ids = title => matchGames(title, index).map(id => games.find(g => g.id === id).name);

test("normalização: sem acento, caixa, apóstrofo; algarismo romano vira número", () => {
  assert.equal(normalize("Ōkami HD — Baldur's Gate III"), "okami hd baldurs gate 3");
  assert.deepEqual(nameVariants("Baldur's Gate III (2023)"), ["baldurs gate 3"]);
  assert.ok(nameVariants("OneShot: World Machine Edition").includes("oneshot"));
  assert.ok(nameVariants("Life is Strange Remastered").includes("life is strange"));
});

test("título do canal: o gancho é ignorado e o jogo é o trecho antes de pt.N", () => {
  assert.deepEqual(titleParts("Gancho 🔥- Jogo - pt.10【Kamyli Sumire】"), ["Gancho 🔥", "Jogo"]);
  assert.deepEqual(ids("DEZ Vezes Melhor que DARK SOULS II 🔥- Phantom Blade Zero - pt.10【Kamyli Sumire】"), ["Phantom Blade Zero"]);
  assert.deepEqual(ids("Pães que Curam Corações 🥐 - The Witch's Bakery - pt.7【Kamyli Sumire】"), ["The Witch's Bakery"]);
  assert.deepEqual(ids("Chegando no TERCEIRO ATO! 🎲 - Baldur's Gate III - pt.14"), ["Baldur's Gate III (2023)"]);
  assert.deepEqual(ids("Aquele Que a Epic Nunca Vai Dar de Graça - Red Dead Redemption 2 - pt.3"), ["Red Dead Redemption II (2018)"]);
});

test("sem trechos: varre o título; vários jogos na mesma live; sem jogo fica vazio", () => {
  assert.deepEqual(ids("Terminando Endling e Começando A Lenda do Herói 【Kamyli Sumire】"), ["Endling - Extinction is Forever", "A Lenda do Herói"]);
  assert.deepEqual(ids("Bate-papo de fim de ano"), []);
  assert.deepEqual(ids("Resident Evil 7 - Biohazard"), ["Resident Evil 7: Biohazard"], "dois trechos sem jogo no segundo: tenta o primeiro");
  assert.deepEqual(ids("Gancho - Jogo Que Não Existe - pt.1"), [], "o gancho não vira sugestão quando há jogo desconhecido");
  assert.deepEqual(ids("Não Virou Outro JOGO?! 🍪 -  Hollow Knight: Silksong – Sea of Sorrow - pt.3"), ["Hollow Knight: Silksong"]);
});

test("duração ISO 8601 em segundos", () => {
  assert.equal(parseDuration("PT1H2M3S"), 3723);
  assert.equal(parseDuration("PT45M"), 2700);
  assert.equal(parseDuration("P0D"), 0);
  assert.equal(parseDuration(undefined), 0);
});

const live = (id, start, title) => ({
  id, snippet: { title, liveBroadcastContent: "none" }, status: { privacyStatus: "public" }, contentDetails: { duration: "PT2H" },
  liveStreamingDetails: { actualStartTime: start, actualEndTime: start.replace(/:\d\dZ$/, ":59Z") },
});
const short = id => ({ id, snippet: { title: `Short ${id}`, liveBroadcastContent: "none" }, status: { privacyStatus: "public" }, contentDetails: { duration: "PT30S" } });

function fakeApi({ uploads, videos, playlists = [], items = {} }) {
  const calls = [];
  const fetchImpl = async url => {
    const u = new URL(url);
    const path = u.pathname.split("/").pop();
    calls.push(path + ":" + (u.searchParams.get("playlistId") || ""));
    const json = body => ({ ok: true, status: 200, json: async () => body });
    const page = (list, size = 2) => {
      const start = Number(u.searchParams.get("pageToken") || 0);
      const slice = list.slice(start, start + size);
      return { slice, next: start + size < list.length ? String(start + size) : undefined };
    };
    if (path === "playlistItems") {
      const pid = u.searchParams.get("playlistId");
      const list = pid.startsWith("UU") ? uploads : items[pid] || [];
      const { slice, next } = page(list);
      return json({ items: slice.map(videoId => ({ contentDetails: { videoId } })), nextPageToken: next });
    }
    if (path === "playlists") return json({ items: playlists.map(([id, title]) => ({ id, snippet: { title } })) });
    return json({ items: u.searchParams.get("id").split(",").map(id => videos[id]).filter(Boolean) });
  };
  return { fetchImpl, calls };
}

const CHANNEL = "UCkhjq3nJqlv5GrBgNRwIBFw";
const videos = {
  AAAAAAAAAAA: live("AAAAAAAAAAA", "2026-12-01T22:00:00Z", "Gancho - The Witch's Bakery - pt.1"),
  BBBBBBBBBBB: short("BBBBBBBBBBB"),
  CCCCCCCCCCC: live("CCCCCCCCCCC", "2026-12-05T22:00:00Z", "Gancho - Dark Souls II - pt.2"),
  DDDDDDDDDDD: live("DDDDDDDDDDD", "2026-11-20T22:00:00Z", "Conversa livre"),
};
const api = () => fakeApi({
  uploads: ["CCCCCCCCCCC", "BBBBBBBBBBB", "AAAAAAAAAAA", "DDDDDDDDDDD"], videos,
  playlists: [["PLzzzzzzzzzzzz", "Dark Souls"], ["PLaaaaaaaaaaaa", "Só Shorts"], ["PLbbbbbbbbbbbb", "Culinária"]],
  items: { PLzzzzzzzzzzzz: ["CCCCCCCCCCC", "BBBBBBBBBBB"], PLaaaaaaaaaaaa: ["BBBBBBBBBBB"], PLbbbbbbbbbbbb: ["AAAAAAAAAAA", "CCCCCCCCCCC"] },
});

test("catálogo: só lives, mais novas primeiro, playlists só com lives e sem playlists vazias", async () => {
  const { fetchImpl, calls } = api();
  const result = await collectCatalog(createClient("k", fetchImpl), CHANNEL, index);
  assert.equal(result.complete, true);
  assert.deepEqual(result.lives.map(l => l.videoId), ["CCCCCCCCCCC", "AAAAAAAAAAA", "DDDDDDDDDDD"]);
  assert.equal(result.lives[0].date, "2026-12-05");
  assert.equal(result.lives[0].seconds, 7200);
  assert.deepEqual(result.lives.map(l => l.games.length), [1, 1, 0]);
  assert.deepEqual(result.playlists.map(p => [p.title, p.videoIds]), [["Culinária", ["AAAAAAAAAAA", "CCCCCCCCCCC"]], ["Dark Souls", ["CCCCCCCCCCC"]]]);
  assert.ok(calls.some(c => c === "playlistItems:UUkhjq3nJqlv5GrBgNRwIBFw"), "lê os uploads do canal");
});

test("run: grava o catálogo; sem mudança não regrava; recusa encolhimento e catálogo vazio", async () => {
  const jogos = JSON.stringify({ games });
  const empty = JSON.stringify({ version: 1, updatedAt: "", channelId: CHANNEL, lives: [], playlists: [] });
  const log = { log: () => {} };
  let written = "";
  const read = (file) => Promise.resolve(file.endsWith("jogos.json") ? jogos : written || empty);
  const write = (_f, data) => { written = data; return Promise.resolve(); };

  const first = await run({ env: { YOUTUBE_API_KEY: "k" }, fetchImpl: api().fetchImpl, read, write, log });
  assert.equal(first.changed, true);
  const saved = JSON.parse(written);
  assert.equal(saved.version, 1);
  assert.match(saved.updatedAt, /^\d{4}-\d\d-\d\dT/);
  assert.equal(saved.lives.length, 3);

  const before = written;
  const second = await run({ env: { YOUTUBE_API_KEY: "k" }, fetchImpl: api().fetchImpl, read, write, log });
  assert.equal(second.changed, false);
  assert.equal(written, before, "updatedAt não muda sozinho");

  const many = JSON.stringify({ ...saved, lives: Array.from({ length: 12 }, (_, i) => ({ ...saved.lives[0], videoId: `V${i}`.padEnd(11, "x") })) });
  written = many;
  await assert.rejects(run({ env: { YOUTUBE_API_KEY: "k" }, fetchImpl: api().fetchImpl, read, write, log }), /encolheria/);

  const none = fakeApi({ uploads: ["BBBBBBBBBBB"], videos });
  await assert.rejects(run({ env: { YOUTUBE_API_KEY: "k" }, fetchImpl: none.fetchImpl, read, write, log }), /Nenhuma live/);
  assert.deepEqual(await run({ env: {}, read, write, log }), { changed: false, skipped: true });
});

test("arquivos do catálogo: semente válida, editorial separado e workflow sem commitar o editorial", () => {
  const catalog = JSON.parse(read("data/content/lives-catalogo.json"));
  assert.equal(catalog.version, 1);
  assert.ok(Array.isArray(catalog.lives) && Array.isArray(catalog.playlists));
  const editorial = JSON.parse(read("data/content/lives-catalogo-editorial.json"));
  assert.deepEqual(Object.keys(editorial).sort(), ["lives", "playlists", "version"]);
  const yaml = read(".github/workflows/sync-catalogo.yml");
  assert.match(yaml, /git add data\/content\/lives-catalogo\.json\n/);
  assert.match(yaml, /cron:\s*"43 \*\/6 \* \* \*"/);
  assert.doesNotMatch(read(".github/scripts/sync-catalogo.mjs"), /writeFile\([^)]*editorial/);
});
