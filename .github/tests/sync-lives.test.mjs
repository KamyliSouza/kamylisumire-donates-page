import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { collectLives, createClient, mergeVideos, run, saoPauloDate, toLive, uploadsPlaylistId } from "../scripts/sync-lives.mjs";

const CHANNEL = "UCkhjq3nJqlv5GrBgNRwIBFw";
const live = (id, start, title = `Live ${id}`, extra = {}) => ({
  id, snippet: { title, liveBroadcastContent: "none" }, status: { privacyStatus: "public" },
  liveStreamingDetails: { actualStartTime: start, actualEndTime: start.replace("T", "T").replace(/:\d\dZ$/, ":59Z") }, ...extra,
});
const normal = id => ({ id, snippet: { title: `Vídeo ${id}`, liveBroadcastContent: "none" }, status: { privacyStatus: "public" } });

function fakeFetch(pages, videos, calls = []) {
  return async (url, options) => {
    const u = new URL(url);
    calls.push({ path: u.pathname.split("/").pop(), params: Object.fromEntries(u.searchParams), headers: options.headers });
    const json = body => ({ ok: true, status: 200, json: async () => body });
    if (u.pathname.endsWith("/playlistItems")) {
      const index = Number(u.searchParams.get("pageToken") || 0);
      const ids = pages[index];
      return json({ items: ids.map(videoId => ({ contentDetails: { videoId } })), nextPageToken: index + 1 < pages.length ? String(index + 1) : undefined });
    }
    const wanted = u.searchParams.get("id").split(",");
    return json({ items: wanted.map(id => videos[id]).filter(Boolean) });
  };
}

test("playlist de uploads: UC vira UU e IDs inválidos são recusados", () => {
  assert.equal(uploadsPlaylistId(CHANNEL), "UUkhjq3nJqlv5GrBgNRwIBFw");
  assert.throws(() => uploadsPlaylistId("UC123"), /inválido/);
  assert.throws(() => uploadsPlaylistId("PLkhjq3nJqlv5GrBgNRwIBFw"), /inválido/);
});

test("data da live usa o dia civil de America/Sao_Paulo", () => {
  assert.equal(saoPauloDate("2026-12-02T01:30:00Z"), "2026-12-01"); // 22:30 do dia 1 em São Paulo
  assert.equal(saoPauloDate("2026-12-01T12:00:00Z"), "2026-12-01");
  assert.equal(saoPauloDate("lixo"), "");
});

test("só entram lives encerradas, públicas e com título", () => {
  assert.ok(toLive(live("AAAAAAAAAAA", "2026-12-01T22:00:00Z")));
  assert.equal(toLive(normal("BBBBBBBBBBB")), null, "vídeo comum/Short não tem liveStreamingDetails");
  assert.equal(toLive(live("CCCCCCCCCCC", "2026-12-01T22:00:00Z", "x", { snippet: { title: "x", liveBroadcastContent: "live" } })), null, "ao vivo agora");
  assert.equal(toLive(live("DDDDDDDDDDD", "2026-12-01T22:00:00Z", "x", { snippet: { title: "x", liveBroadcastContent: "upcoming" } })), null);
  assert.equal(toLive(live("EEEEEEEEEEE", "2026-12-01T22:00:00Z", "x", { status: { privacyStatus: "unlisted" } })), null);
  const noEnd = live("FFFFFFFFFFF", "2026-12-01T22:00:00Z"); delete noEnd.liveStreamingDetails.actualEndTime;
  assert.equal(toLive(noEnd), null);
  assert.equal(toLive(live("GGGGGGGGGGG", "2026-12-01T22:00:00Z", "   ")), null);
  assert.equal(toLive(live("curto", "2026-12-01T22:00:00Z")), null, "videoId fora do padrão");
});

test("coleta: ignora Shorts/vídeos, ordena do mais novo ao mais antigo e envia a chave por cabeçalho", async () => {
  const calls = [];
  const videos = {
    AAAAAAAAAAA: live("AAAAAAAAAAA", "2026-11-01T22:00:00Z"),
    BBBBBBBBBBB: normal("BBBBBBBBBBB"),
    CCCCCCCCCCC: live("CCCCCCCCCCC", "2026-12-01T22:00:00Z"),
  };
  const client = createClient("SEGREDO", fakeFetch([["AAAAAAAAAAA", "BBBBBBBBBBB", "CCCCCCCCCCC"]], videos, calls));
  const { lives, exhausted } = await collectLives(client, CHANNEL);
  assert.deepEqual(lives.map(l => l.videoId), ["CCCCCCCCCCC", "AAAAAAAAAAA"]);
  assert.equal(exhausted, true);
  assert.equal(client.units(), 2);
  for (const call of calls) {
    assert.equal(call.headers["x-goog-api-key"], "SEGREDO");
    assert.ok(!JSON.stringify(call.params).includes("SEGREDO"), "a chave não vai na URL");
  }
  assert.equal(calls[0].params.playlistId, "UUkhjq3nJqlv5GrBgNRwIBFw");
});

test("coleta: para ao juntar o limite e respeita o máximo de páginas", async () => {
  const ids = Array.from({ length: 5 }, (_, p) => Array.from({ length: 3 }, (_, i) => `V${p}${i}`.padEnd(11, "x")));
  const videos = Object.fromEntries(ids.flat().map((id, n) => [id, live(id, `2026-12-${String(30 - n).padStart(2, "0")}T22:00:00Z`)]));
  const calls = [];
  const { lives, exhausted } = await collectLives(createClient("k", fakeFetch(ids, videos, calls)), CHANNEL, { limit: 4, maxPages: 5 });
  assert.equal(lives.length, 4);
  assert.equal(exhausted, false);
  assert.equal(calls.filter(c => c.path === "playlistItems").length, 2, "2 páginas bastam para 4 lives");
  const capped = await collectLives(createClient("k", fakeFetch(ids, videos)), CHANNEL, { limit: 99, maxPages: 2 });
  assert.equal(capped.lives.length, 6, "maxPages limita a leitura");
});

test("erro da API não vaza a chave e mostra o motivo", async () => {
  const client = createClient("SEGREDO", async () => ({ ok: false, status: 403, json: async () => ({ error: { errors: [{ reason: "quotaExceeded" }] } }) }));
  await assert.rejects(client.get("videos", { id: "x" }), error => /HTTP 403 \(quotaExceeded\)/.test(error.message) && !error.message.includes("SEGREDO"));
});

test("erro 5xx tenta mais uma vez", async () => {
  let n = 0;
  const client = createClient("k", async () => (++n === 1 ? { ok: false, status: 503, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({ items: [] }) }));
  assert.deepEqual(await client.get("videos", { id: "x" }), { items: [] });
  assert.equal(n, 2);
});

test("merge: encontradas vencem, títulos já editados são mantidos e a lista não encolhe", () => {
  const existing = [
    { videoId: "AAAAAAAAAAA", title: "Título editado à mão", date: "2026-12-01" },
    { videoId: "OLDOLDOLDOL", title: "Antiga", date: "2026-01-01" },
  ];
  const found = [
    { videoId: "NEWNEWNEWNE", title: "Nova", date: "2026-12-05", startedAt: 2 },
    { videoId: "AAAAAAAAAAA", title: "Título do YouTube", date: "2026-12-01", startedAt: 1 },
  ];
  assert.deepEqual(mergeVideos(existing, found, 15).map(v => [v.videoId, v.title]), [
    ["NEWNEWNEWNE", "Nova"], ["AAAAAAAAAAA", "Título editado à mão"], ["OLDOLDOLDOL", "Antiga"],
  ]);
  assert.deepEqual(mergeVideos(existing, found, 2).map(v => v.videoId), ["NEWNEWNEWNE", "AAAAAAAAAAA"], "no limite, só as encontradas");
  assert.deepEqual(mergeVideos(undefined, found, 15).map(v => Object.keys(v).join()), ["videoId,title,date", "videoId,title,date"], "sem campos internos");
});

test("run: sem chave não faz nada; sem lives não apaga o arquivo; grava só `videos`", async () => {
  const messages = [];
  const log = { log: m => messages.push(m) };
  assert.deepEqual(await run({ env: {}, log, read: async () => { throw new Error("não deveria ler"); } }), { changed: false, skipped: true });
  assert.match(messages[0], /ignorada/);

  const file = JSON.stringify({ titulo: "Últimas lives", maxItems: 10, videos: [{ videoId: "OLDOLDOLDOL", title: "Antiga", date: "2026-01-01" }] }, null, 2) + "\n";
  await assert.rejects(run({ env: { YOUTUBE_API_KEY: "k" }, log, read: async () => file, fetchImpl: fakeFetch([["BBBBBBBBBBB"]], { BBBBBBBBBBB: normal("BBBBBBBBBBB") }), write: async () => { throw new Error("não deveria gravar"); } }), /Nenhuma live/);

  let written = "";
  const result = await run({
    env: { YOUTUBE_API_KEY: "k" }, log, read: async () => file, write: async (_path, data) => { written = data; },
    fetchImpl: fakeFetch([["AAAAAAAAAAA"]], { AAAAAAAAAAA: live("AAAAAAAAAAA", "2026-12-01T22:00:00Z", "Pães 🥐") }),
  });
  assert.equal(result.changed, true);
  const saved = JSON.parse(written);
  assert.equal(saved.titulo, "Últimas lives");
  assert.equal(saved.maxItems, 10);
  assert.deepEqual(saved.videos.map(v => v.videoId), ["AAAAAAAAAAA", "OLDOLDOLDOL"]);
  assert.ok(written.endsWith("}\n") && written.includes("Pães 🥐"), "formato estável, sem escapar Unicode");
});

test("workflow: agenda horária, segredo só no Actions, commit restrito a lives.json", () => {
  const yaml = readFileSync(new URL("../workflows/sync-lives.yml", import.meta.url), "utf8");
  assert.match(yaml, /cron:\s*"17 \* \* \* \*"/);
  assert.match(yaml, /YOUTUBE_API_KEY:\s*\$\{\{ secrets\.YOUTUBE_API_KEY \}\}/);
  assert.match(yaml, /git add data\/content\/lives\.json/);
  const source = readFileSync(new URL("../scripts/sync-lives.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /AIza/);
});
