import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

/*
 * Sincroniza a aba YouTube das Lives (data/content/lives.json) com o canal.
 * Só lives já encerradas entram: vídeos comuns e Shorts não têm `liveStreamingDetails`.
 * Cota (YouTube Data API v3): playlistItems.list e videos.list custam 1 unidade por chamada.
 */

export const DEFAULT_CHANNEL_ID = "UCkhjq3nJqlv5GrBgNRwIBFw";
export const OUT = "data/content/lives.json";
export const LIMIT = 15;
export const MAX_PAGES = 5;
const API = "https://www.googleapis.com/youtube/v3";
const CHANNEL_ID_PATTERN = /^UC[A-Za-z0-9_-]{22}$/;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;

export function uploadsPlaylistId(channelId) {
  if (!CHANNEL_ID_PATTERN.test(channelId)) throw new Error("YOUTUBE_CHANNEL_ID inválido (esperado: UC + 22 caracteres).");
  return `UU${channelId.slice(2)}`;
}

/** Data civil de America/Sao_Paulo (o formato que o site usa em `date`). */
export function saoPauloDate(iso) {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(parsed);
}

export function toLive(item) {
  const id = item?.id;
  const live = item?.liveStreamingDetails;
  const title = String(item?.snippet?.title || "").trim();
  if (!VIDEO_ID_PATTERN.test(String(id || "")) || !live?.actualStartTime || !live?.actualEndTime || !title) return null;
  if (item.snippet.liveBroadcastContent && item.snippet.liveBroadcastContent !== "none") return null;
  if (item.status?.privacyStatus && item.status.privacyStatus !== "public") return null;
  const date = saoPauloDate(live.actualStartTime);
  if (!date) return null;
  return { videoId: id, title, date, startedAt: Date.parse(live.actualStartTime) };
}

function apiError(status, body) {
  const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || "";
  return new Error(`YouTube API: HTTP ${status}${reason ? ` (${reason})` : ""}`);
}

export function createClient(apiKey, fetchImpl = fetch) {
  let units = 0;
  async function get(path, params) {
    const url = new URL(`${API}/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetchImpl(url, { headers: { "x-goog-api-key": apiKey, accept: "application/json" } });
      if (response.ok) {
        units += 1;
        return response.json();
      }
      if (attempt < 2 && response.status >= 500) continue;
      throw apiError(response.status, await response.json().catch(() => null));
    }
  }
  return { get, units: () => units };
}

export async function collectLives(client, channelId, { limit = LIMIT, maxPages = MAX_PAGES } = {}) {
  const playlistId = uploadsPlaylistId(channelId);
  const lives = [];
  let pageToken = "";
  let exhausted = false;
  for (let page = 0; page < maxPages && lives.length < limit; page += 1) {
    const params = { part: "contentDetails", playlistId, maxResults: "50" };
    if (pageToken) params.pageToken = pageToken;
    const list = await client.get("playlistItems", params);
    const ids = (list.items || []).map(item => item?.contentDetails?.videoId).filter(Boolean);
    if (ids.length) {
      const details = await client.get("videos", { part: "snippet,liveStreamingDetails,status", id: ids.join(","), maxResults: "50" });
      for (const item of details.items || []) {
        const live = toLive(item);
        if (live) lives.push(live);
      }
    }
    pageToken = list.nextPageToken || "";
    if (!pageToken) {
      exhausted = true;
      break;
    }
  }
  lives.sort((a, b) => b.startedAt - a.startedAt);
  return { lives: lives.slice(0, limit), exhausted };
}

/**
 * Lista final: as lives encontradas (autoritativas). Se o canal tem menos lives que o limite e a lista inteira foi
 * lida, completa com as entradas antigas do arquivo para a lista não encolher. Entradas já existentes mantêm o
 * título/data atuais do arquivo (edição manual no Kamyli Editor vence o título do YouTube).
 */
export function mergeVideos(existing, found, limit = LIMIT) {
  const current = new Map((Array.isArray(existing) ? existing : []).filter(v => v?.videoId).map(v => [v.videoId, v]));
  const result = found.map(live => {
    const old = current.get(live.videoId);
    return old ? { videoId: old.videoId, title: old.title, date: old.date } : { videoId: live.videoId, title: live.title, date: live.date };
  });
  if (result.length < limit) {
    const seen = new Set(result.map(v => v.videoId));
    for (const old of current.values()) {
      if (result.length >= limit) break;
      if (!seen.has(old.videoId)) result.push({ videoId: old.videoId, title: old.title, date: old.date });
    }
  }
  return result.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export async function run({ env = process.env, fetchImpl = fetch, read = readFile, write = writeFile, log = console } = {}) {
  const apiKey = env.YOUTUBE_API_KEY;
  if (!apiKey) {
    log.log("::notice::YOUTUBE_API_KEY ausente; sincronização das lives do YouTube ignorada.");
    return { changed: false, skipped: true };
  }
  const channelId = (env.YOUTUBE_CHANNEL_ID || DEFAULT_CHANNEL_ID).trim();
  const client = createClient(apiKey, fetchImpl);
  const { lives, exhausted } = await collectLives(client, channelId);
  if (!lives.length) throw new Error("Nenhuma live encerrada encontrada; lives.json mantido sem alterações.");

  const raw = await read(OUT, "utf8");
  const content = JSON.parse(raw);
  const videos = mergeVideos(content.videos, lives);
  const next = `${JSON.stringify({ ...content, videos }, null, 2)}\n`;
  const changed = next !== raw;
  if (changed && !env.DRY_RUN) await write(OUT, next);
  log.log(`Lives: ${lives.length} encontradas (${exhausted ? "canal inteiro lido" : "limite atingido"}), ${videos.length} na lista, ${client.units()} unidade(s) de cota. ${changed ? "Alterado." : "Sem mudanças."}`);
  return { changed, skipped: false, videos };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
