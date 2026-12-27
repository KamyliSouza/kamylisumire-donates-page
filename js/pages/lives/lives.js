/*
 * Página /lives/ — catálogo de todas as lives do canal, com playlists e filtro por jogo.
 *
 * - Dados: data/content/lives-catalogo.json (gerado pelo Actions), lives-catalogo-editorial.json (correções manuais)
 *   e jogos.json (nomes dos jogos). O navegador nunca chama a YouTube Data API nem o Trello.
 * - As regras de junção e filtro vivem em lives-model.js; aqui só há DOM.
 * - Todo texto entra por textContent; os vídeos abrem no YouTube em outra aba (sem player nem iframe).
 */
(() => {
    "use strict";

    const model = window.KamyliLivesModel;
    const CATALOG_URL = "/data/content/lives-catalogo.json";
    const EDITORIAL_URL = "/data/content/lives-catalogo-editorial.json";
    const JOGOS_URL = "/data/content/jogos.json";
    const PAGE_SIZE = 24;

    const $ = id => document.getElementById(id);
    const els = {
        status: $("livesStatus"), panel: $("livesPanel"),
        tabLives: $("livesTabLives"), tabPlaylists: $("livesTabPlaylists"),
        search: $("livesSearch"), game: $("livesGame"), playlist: $("livesPlaylist"), year: $("livesYear"),
        playlistField: $("livesPlaylistField"), yearField: $("livesYearField"),
        clear: $("livesClear"), count: $("livesCount"), grid: $("livesGrid"), playlists: $("livesPlaylists"),
        empty: $("livesEmpty"), more: $("livesMore"), toolbar: $("livesToolbar")
    };

    const state = { data: null, tab: "lives", query: "", gameId: "", playlistId: "", year: "", visible: PAGE_SIZE };

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    async function fetchJson(url) {
        const response = await fetch(url, { cache: "no-cache" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    }

    function plural(count, one, other) {
        return `${count} ${count === 1 ? one : other}`;
    }

    /* ---------- URL: ?jogo=ID&playlist=ID&ano=2026&q=texto&aba=playlists ---------- */
    function readUrl() {
        const params = new URLSearchParams(window.location.search);
        state.query = (params.get("q") || "").slice(0, 120);
        state.gameId = params.get("jogo") || "";
        state.playlistId = params.get("playlist") || "";
        state.year = params.get("ano") || "";
        state.tab = params.get("aba") === "playlists" ? "playlists" : "lives";
    }

    function writeUrl() {
        const params = new URLSearchParams();
        if (state.query) params.set("q", state.query);
        if (state.gameId) params.set("jogo", state.gameId);
        if (state.playlistId) params.set("playlist", state.playlistId);
        if (state.year) params.set("ano", state.year);
        if (state.tab === "playlists") params.set("aba", "playlists");
        const text = params.toString();
        try {
            window.history.replaceState(null, "", `${window.location.pathname}${text ? `?${text}` : ""}`);
        } catch { /* sem history: o filtro vale só nesta visita */ }
    }

    /* ---------- controles ---------- */
    function fillSelect(select, options, value) {
        select.textContent = "";
        for (const [optionValue, label] of options) {
            const option = element("option", "", label);
            option.value = optionValue;
            select.append(option);
        }
        select.value = options.some(([optionValue]) => optionValue === value) ? value : "";
    }

    function fillControls() {
        const { data } = state;
        const games = [["", "Todos os jogos"], [model.NO_GAME, `Sem jogo definido (${data.withoutGame})`]]
            .concat(data.gameList.map(game => [game.id, `${game.name} (${game.count})`]));
        fillSelect(els.game, games, state.gameId);
        state.gameId = els.game.value;
        fillSelect(els.playlist, [["", "Todas as playlists"]].concat(data.playlists.map(item => [item.id, `${item.title} (${item.count})`])), state.playlistId);
        state.playlistId = els.playlist.value;
        fillSelect(els.year, [["", "Todos os anos"]].concat(data.years.map(year => [year, year])), state.year);
        state.year = els.year.value;
        els.search.value = state.query;
        syncDropdowns();
    }

    /* Seletores no padrão do site (js/core/dropdown.js); sem o script, os <select> nativos continuam funcionando. */
    const dropdowns = [];
    function setupDropdowns() {
        const dropdownApi = window.KamyliDropdown;
        if (!dropdownApi) return;
        for (const select of [els.game, els.playlist, els.year]) {
            const handle = dropdownApi.enhance(select, { labelId: select.getAttribute("aria-labelledby") || "" });
            if (handle) dropdowns.push(handle);
        }
    }
    function syncDropdowns() {
        for (const handle of dropdowns) handle.refresh();
    }

    function setTab(tab) {
        state.tab = tab;
        const playlists = tab === "playlists";
        els.tabLives.setAttribute("aria-pressed", String(!playlists));
        els.tabPlaylists.setAttribute("aria-pressed", String(playlists));
        els.playlistField.hidden = playlists;
        els.yearField.hidden = playlists;
        els.grid.hidden = playlists;
        els.playlists.hidden = !playlists;
    }

    /* ---------- cards ---------- */
    function gameChips(ids) {
        const wrap = element("div", "lives-chips");
        if (!ids.length) {
            wrap.append(element("span", "lives-chip-muted", "Sem jogo definido"));
            return wrap;
        }
        for (const id of ids) {
            const game = state.data.games.get(id);
            if (!game) continue;
            const button = element("button", "chip lives-chip", game.name);
            button.type = "button";
            button.dataset.gameId = id;
            button.setAttribute("aria-label", `Filtrar por ${game.name}`);
            wrap.append(button);
        }
        return wrap;
    }

    function liveCard(live) {
        const url = `https://www.youtube.com/watch?v=${encodeURIComponent(live.videoId)}`;
        const item = element("li", "lives-card");

        const media = element("a", "lives-card-media");
        media.href = url;
        media.target = "_blank";
        media.rel = "noopener noreferrer";
        media.tabIndex = -1;
        media.setAttribute("aria-hidden", "true");
        const image = element("img");
        image.src = `https://i.ytimg.com/vi/${encodeURIComponent(live.videoId)}/mqdefault.jpg`;
        image.alt = "";
        image.width = 320;
        image.height = 180;
        image.loading = "lazy";
        image.decoding = "async";
        media.append(image);
        const duration = model.formatDuration(live.seconds);
        if (duration) media.append(element("span", "lives-duration", duration));

        const body = element("div", "lives-card-body");
        const title = element("h3", "lives-card-title");
        const link = element("a", "", live.title);
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        title.append(link);
        const meta = element("p", "lives-card-meta");
        const time = element("time", "", model.formatDate(live.date));
        time.dateTime = live.date;
        meta.append(time);
        body.append(title, meta, gameChips(live.games));
        item.append(media, body);
        return item;
    }

    function playlistCard(playlist) {
        const item = element("li", "lives-card lives-card-playlist");
        const cover = element("button", "lives-card-media");
        cover.type = "button";
        cover.dataset.playlistId = playlist.id;
        cover.tabIndex = -1;
        cover.setAttribute("aria-hidden", "true");
        if (playlist.cover) {
            const image = element("img");
            image.src = `https://i.ytimg.com/vi/${encodeURIComponent(playlist.cover)}/mqdefault.jpg`;
            image.alt = "";
            image.width = 320;
            image.height = 180;
            image.loading = "lazy";
            image.decoding = "async";
            cover.append(image);
        }
        cover.append(element("span", "lives-duration", plural(playlist.count, "live", "lives")));
        const body = element("div", "lives-card-body");
        body.append(element("h3", "lives-card-title", playlist.title));
        body.append(gameChips(playlist.games));
        const actions = element("div", "lives-actions");
        const open = element("button", "button button-primary lives-action", "Ver as lives");
        open.type = "button";
        open.dataset.playlistId = playlist.id;
        const youtube = element("a", "button button-outline lives-action", "Abrir no YouTube");
        youtube.href = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlist.id)}`;
        youtube.target = "_blank";
        youtube.rel = "noopener noreferrer";
        actions.append(open, youtube);
        body.append(actions);
        item.append(cover, body);
        return item;
    }

    /* ---------- render ---------- */
    function render() {
        const { data } = state;
        const playlists = state.tab === "playlists";
        const filters = { query: state.query, gameId: state.gameId, playlistId: state.playlistId, year: state.year };
        const list = playlists ? model.filterPlaylists(data, filters) : model.filterLives(data, filters);
        const shown = playlists ? list : list.slice(0, state.visible);
        const target = playlists ? els.playlists : els.grid;

        const fragment = document.createDocumentFragment();
        for (const entry of shown) fragment.append(playlists ? playlistCard(entry) : liveCard(entry));
        target.replaceChildren(fragment);

        els.empty.hidden = list.length > 0;
        els.count.textContent = list.length
            ? `${plural(list.length, playlists ? "playlist" : "live", playlists ? "playlists" : "lives")}${!playlists && list.length > shown.length ? `, mostrando ${shown.length}` : ""}.`
            : "";
        const rest = list.length - shown.length;
        els.more.hidden = playlists || rest <= 0;
        els.more.textContent = `Mostrar mais (${rest})`;
        const active = state.query || state.gameId || (!playlists && (state.playlistId || state.year));
        els.clear.disabled = !active;
        writeUrl();
    }

    function resetPaging() {
        state.visible = PAGE_SIZE;
    }

    function applyFilters(patch) {
        Object.assign(state, patch);
        resetPaging();
        render();
    }

    function bind() {
        els.tabLives.addEventListener("click", () => { setTab("lives"); resetPaging(); render(); });
        els.tabPlaylists.addEventListener("click", () => { setTab("playlists"); render(); });
        els.toolbar.addEventListener("submit", event => event.preventDefault());
        let timer = 0;
        els.search.addEventListener("input", () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => applyFilters({ query: els.search.value.trim().slice(0, 120) }), 140);
        });
        els.game.addEventListener("change", () => applyFilters({ gameId: els.game.value }));
        els.playlist.addEventListener("change", () => applyFilters({ playlistId: els.playlist.value }));
        els.year.addEventListener("change", () => applyFilters({ year: els.year.value }));
        els.clear.addEventListener("click", () => {
            state.query = state.gameId = state.playlistId = state.year = "";
            fillControls();
            resetPaging();
            render();
        });
        els.more.addEventListener("click", () => { state.visible += PAGE_SIZE; render(); });
        els.panel.addEventListener("click", event => {
            const chip = event.target.closest("[data-game-id]");
            if (chip) {
                state.gameId = chip.dataset.gameId;
                els.game.value = state.gameId;
                syncDropdowns();
                setTab("lives");
                resetPaging();
                render();
                els.toolbar.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                return;
            }
            const open = event.target.closest("[data-playlist-id]");
            if (open) {
                state.playlistId = open.dataset.playlistId;
                els.playlist.value = state.playlistId;
                syncDropdowns();
                setTab("lives");
                resetPaging();
                render();
                els.toolbar.scrollIntoView({ block: "start", behavior: "auto" });
            }
        });
    }

    async function init() {
        try {
            if (!model) throw new Error("Modelo das lives não carregado.");
            const [catalog, editorial, jogos] = await Promise.all([
                fetchJson(CATALOG_URL),
                fetchJson(EDITORIAL_URL).catch(error => { console.warn("Correções manuais indisponíveis:", error); return null; }),
                fetchJson(JOGOS_URL).catch(error => { console.warn("Lista de jogos indisponível:", error); return null; })
            ]);
            state.data = model.build(catalog, editorial, jogos);
            if (!state.data.lives.length) {
                els.status.dataset.state = "message";
                els.status.textContent = "O catálogo de lives ainda está sendo gerado. Volte daqui a pouco.";
                return;
            }
            readUrl();
            fillControls();
            setupDropdowns();
            bind();
            setTab(state.tab);
            render();
            els.status.hidden = true;
            els.panel.hidden = false;
        } catch (error) {
            console.error("Não foi possível carregar o catálogo de lives:", error);
            els.status.dataset.state = "error";
            els.status.textContent = "Não foi possível carregar as lives agora. Tente novamente em instantes.";
        }
    }

    init();
})();
