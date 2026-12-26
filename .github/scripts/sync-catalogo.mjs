import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { buildIndex, matchGames } from "./lives-games.mjs";
import { createClient, DEFAULT_CHANNEL_ID, toLive, uploadsPlaylistId } from "./sync-lives.mjs";

/*
 * Catálogo completo de lives do canal: todas as lives encerradas e públicas + playlists (com os IDs das lives que contêm).
 * Gera data/content/lives-catalogo.json. Vídeos comuns e Shorts não entram. A ligação live → jogo é só sugestão
 * (título); correções manuais ficam em data/content/lives-catalogo-editorial.json, que este script nunca toca.
 * Cota: ~1 unidade por chamada (50 itens): um canal com 1.000 uploads e 30 playlists gasta ~100 por execução.
 */

export const OUT = "data/content/lives-catalogo.json";
export const JOGOS = "data/content/jogos.json";
export const MAX_PAGES = 80;
const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{10,64}$/;

export function parseDuration(iso) {
  const match = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(iso || ""));
  if (!match) return 0;
  const [, d = 0, h = 0, m = 0, s = 0] = match;
  return Number(d) * 86400 + Number(h) * 3600 + Number(m) * 60 + Number(s);
}

async function allPages(client, path, params, maxPages = MAX_PAGES) {
  const items = [];
  let pageToken = "";
  for (let page = 0; page < maxPages; page += 1) {
    const data = await client.get(path, pageToken ? { ...params, pageToken } : params);
    items.push(...(data.items || []));
    pageToken = data.nextPageToken || "";
    if (!pageToken) return { items, complete: true };
  }
  return { items, complete: false };
}

export async function collectCatalog(client, channelId, gamesIndex) {
  const uploads = await allPages(client, "playlistItems", { part: "contentDetails", playlistId: uploadsPlaylistId(channelId), maxResults: "50" });
  const ids = [...new Set(uploads.items.map(item => item?.contentDetails?.videoId).filter(Boolean))];

  const lives = [];
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const data = await client.get("videos", { part: "snippet,liveStreamingDetails,status,contentDetails", id: batch.join(","), maxResults: "50" });
    for (const item of data.items || []) {
      const live = toLive(item);
      if (live) lives.push({ ...live, seconds: parseDuration(item.contentDetails?.duration) });
    }
  }
  lives.sort((a, b) => b.startedAt - a.startedAt);
  const liveIds = new Set(lives.map(live => live.videoId));

  const lists = await allPages(client, "playlists", { part: "snippet", channelId, maxResults: "50" });
  const playlists = [];
  for (const list of lists.items) {
    const id = list?.id;
    const title = String(list?.snippet?.title || "").trim();
    if (!PLAYLIST_ID_PATTERN.test(String(id || "")) || !title) continue;
    const entries = await allPages(client, "playlistItems", { part: "contentDetails", playlistId: id, maxResults: "50" });
    const videoIds = [...new Set(entries.items.map(item => item?.contentDetails?.videoId).filter(videoId => liveIds.has(videoId)))];
    if (videoIds.length) playlists.push({ id, title, videoIds });
  }
  playlists.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));

  return {
    complete: uploads.complete && lists.complete,
    lives: lives.map(live => ({ videoId: live.videoId, title: live.title, date: live.date, seconds: live.seconds, games: matchGames(live.title, gamesIndex) })),
    playlists,
  };
}

export async function run({ env = process.env, fetchImpl = fetch, read = readFile, write = writeFile, log = console } = {}) {
  const apiKey = env.YOUTUBE_API_KEY;
  if (!apiKey) {
    log.log("::notice::YOUTUBE_API_KEY ausente; catálogo de lives ignorado.");
    return { changed: false, skipped: true };
  }
  const channelId = (env.YOUTUBE_CHANNEL_ID || DEFAULT_CHANNEL_ID).trim();
  const jogos = JSON.parse(await read(JOGOS, "utf8"));
  const client = createClient(apiKey, fetchImpl);
  const catalog = await collectCatalog(client, channelId, buildIndex(jogos.games));

  const previous = JSON.parse(await read(OUT, "utf8"));
  if (!catalog.lives.length) throw new Error("Nenhuma live encerrada encontrada; catálogo mantido sem alterações.");
  if (!catalog.complete) throw new Error(`Leitura incompleta (mais de ${MAX_PAGES} páginas); catálogo mantido sem alterações.`);
  if (previous.lives?.length >= 10 && catalog.lives.length < previous.lives.length / 2) {
    throw new Error(`O catálogo encolheria de ${previous.lives.length} para ${catalog.lives.length} lives; mantido sem alterações (confira a chave e a cota).`);
  }

  const body = { version: 1, channelId, lives: catalog.lives, playlists: catalog.playlists };
  const same = JSON.stringify({ version: previous.version, channelId: previous.channelId, lives: previous.lives, playlists: previous.playlists }) === JSON.stringify(body);
  if (!same && !env.DRY_RUN) await write(OUT, `${JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), channelId, lives: catalog.lives, playlists: catalog.playlists }, null, 2)}\n`);
  const withGame = catalog.lives.filter(live => live.games.length).length;
  log.log(`Catálogo: ${catalog.lives.length} lives (${withGame} com jogo sugerido), ${catalog.playlists.length} playlists, ${client.units()} unidade(s) de cota. ${same ? "Sem mudanças." : "Alterado."}`);
  return { changed: !same, skipped: false, catalog };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
