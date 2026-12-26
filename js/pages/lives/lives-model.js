/*
 * Modelo da página /lives/ — funções puras (sem DOM) que juntam o catálogo gerado
 * (data/content/lives-catalogo.json), as correções manuais (lives-catalogo-editorial.json) e os jogos (jogos.json).
 * Regra: uma entrada manual substitui a sugestão do catálogo por inteiro (lista vazia = "sem jogo").
 */
(() => {
    "use strict";

    const NO_GAME = "__sem-jogo";

    function normalizeText(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();
    }

    function cleanGameName(name) {
        return String(name || "").replace(/\s*\(\s*\d{4}\s*\)\s*$/, "").trim();
    }

    function ownList(map, key) {
        if (!map || typeof map !== "object" || !Object.prototype.hasOwnProperty.call(map, key)) return null;
        const entry = map[key];
        return entry && Array.isArray(entry.games) ? entry.games : null;
    }

    function parseIsoDate(value) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
        if (!match) return null;
        const [, year, month, day] = match.map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
    }

    function formatDate(value) {
        const date = parseIsoDate(value);
        if (!date) return "";
        const parts = Object.fromEntries(
            new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
                .formatToParts(date)
                .map(part => [part.type, part.value])
        );
        return `${parts.day} ${String(parts.month).replace(/\./g, "")} ${parts.year}`;
    }

    function formatDuration(seconds) {
        const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
        if (!total) return "";
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        if (!hours) return `${Math.max(1, minutes)} min`;
        return `${hours} h ${String(minutes).padStart(2, "0")} min`;
    }

    function build(catalog, editorial, jogos) {
        const games = new Map();
        for (const game of Array.isArray(jogos?.games) ? jogos.games : []) {
            if (game && typeof game.id === "string" && typeof game.name === "string") {
                games.set(game.id, { id: game.id, name: cleanGameName(game.name) });
            }
        }
        const known = ids => (Array.isArray(ids) ? ids : []).filter((id, index, all) => games.has(id) && all.indexOf(id) === index);

        const playlistsOf = new Map();
        const rawPlaylists = (Array.isArray(catalog?.playlists) ? catalog.playlists : [])
            .filter(playlist => playlist && typeof playlist.id === "string" && typeof playlist.title === "string");
        for (const playlist of rawPlaylists) {
            for (const videoId of Array.isArray(playlist.videoIds) ? playlist.videoIds : []) {
                if (!playlistsOf.has(videoId)) playlistsOf.set(videoId, []);
                playlistsOf.get(videoId).push(playlist.id);
            }
        }

        const lives = (Array.isArray(catalog?.lives) ? catalog.lives : [])
            .filter(live => live && typeof live.videoId === "string" && typeof live.title === "string" && parseIsoDate(live.date))
            .map(live => {
                const manual = ownList(editorial?.lives, live.videoId);
                return {
                    videoId: live.videoId,
                    title: live.title,
                    date: live.date,
                    year: live.date.slice(0, 4),
                    seconds: Number.isFinite(live.seconds) ? live.seconds : 0,
                    games: known(manual !== null ? manual : live.games),
                    playlists: playlistsOf.get(live.videoId) || [],
                    search: normalizeText(live.title)
                };
            });
        const byId = new Map(lives.map(live => [live.videoId, live]));

        const playlists = rawPlaylists
            .map(playlist => {
                const members = (Array.isArray(playlist.videoIds) ? playlist.videoIds : []).map(id => byId.get(id)).filter(Boolean);
                const manual = ownList(editorial?.playlists, playlist.id);
                let ids;
                if (manual !== null) {
                    ids = known(manual);
                } else {
                    const counts = new Map();
                    for (const live of members) for (const id of live.games) counts.set(id, (counts.get(id) || 0) + 1);
                    ids = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
                }
                /* Capa: a live mais antiga da playlist (o "pt.1" costuma ser a melhor apresentação). */
                const cover = members.reduce((oldest, live) => (!oldest || live.date < oldest.date ? live : oldest), null);
                return { id: playlist.id, title: playlist.title, search: normalizeText(playlist.title), videoIds: members.map(live => live.videoId), count: members.length, games: ids, cover: cover ? cover.videoId : "" };
            })
            .filter(playlist => playlist.count > 0);

        const gameCounts = new Map();
        for (const live of lives) for (const id of live.games) gameCounts.set(id, (gameCounts.get(id) || 0) + 1);
        const gameList = [...gameCounts.entries()]
            .map(([id, count]) => ({ id, name: games.get(id).name, count }))
            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        const years = [...new Set(lives.map(live => live.year))].sort((a, b) => b.localeCompare(a));

        return { lives, playlists, games, gameList, years, withoutGame: lives.filter(live => !live.games.length).length };
    }

    function filterLives(model, { query = "", gameId = "", playlistId = "", year = "" } = {}) {
        const text = normalizeText(query);
        const playlist = playlistId ? model.playlists.find(item => item.id === playlistId) : null;
        const members = playlist ? new Set(playlist.videoIds) : null;
        return model.lives.filter(live => {
            if (text && !live.search.includes(text)) return false;
            if (year && live.year !== year) return false;
            if (members && !members.has(live.videoId)) return false;
            if (gameId === NO_GAME) return live.games.length === 0;
            if (gameId && !live.games.includes(gameId)) return false;
            return true;
        });
    }

    function filterPlaylists(model, { query = "", gameId = "" } = {}) {
        const text = normalizeText(query);
        return model.playlists.filter(playlist => {
            if (text && !playlist.search.includes(text)) return false;
            if (gameId === NO_GAME) return playlist.games.length === 0;
            if (gameId && !playlist.games.includes(gameId)) return false;
            return true;
        });
    }

    globalThis.KamyliLivesModel = Object.freeze({ NO_GAME, normalizeText, cleanGameName, formatDate, formatDuration, build, filterLives, filterPlaylists });
})();
