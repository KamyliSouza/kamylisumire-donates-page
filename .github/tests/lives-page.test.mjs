import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const html = read("lives/index.html");
const js = read("js/pages/lives/lives.js");

function loadModel() {
  const context = { globalThis: {} };
  context.globalThis = context;
  vm.runInNewContext(read("js/pages/lives/lives-model.js"), context);
  return context.KamyliLivesModel;
}
const raw = loadModel();
/* O modelo roda num contexto vm: devolve cópias simples para comparar estruturas. */
const model = { NO_GAME: raw.NO_GAME };
for (const name of ["build", "filterLives", "filterPlaylists", "formatDate", "formatDuration"]) {
  model[name] = (...args) => plainWithMap(raw[name](...args));
}
function plainWithMap(value) {
  if (Array.isArray(value)) return Array.from(value, item => plainWithMap(item));
  if (Object.prototype.toString.call(value) === "[object Map]") return new Map([...value].map(([k, v]) => [k, plainWithMap(v)]));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plainWithMap(v)]));
  return value;
}
const g = (id, name) => ({ id: id.padEnd(24, "0"), name });
const jogos = { games: [g("a1", "Hades (2020)"), g("a2", "Dark Souls II"), g("a3", "Endling")] };
const id = key => key.padEnd(24, "0");
const live = (videoId, date, title, games = [], seconds = 3600) => ({ videoId, date, title, games: games.map(id), seconds });
const catalog = {
  lives: [
    live("AAAAAAAAAAA", "2026-12-05", "Gancho - Hades - pt.2", ["a1"], 7500),
    live("BBBBBBBBBBB", "2026-11-01", "Terminando Endling e Dark Souls II", ["a3", "a2"]),
    live("CCCCCCCCCCC", "2025-04-07", "Conversa sem jogo"),
    live("DDDDDDDDDDD", "2025-03-01", "Áudio com Acentuação", ["a1"], 0),
    live("EEEEEEEEEEE", "2025-01-01", "Jogo removido do Trello", ["zz"]),
  ],
  playlists: [
    { id: "PLaaaaaaaaaaaa", title: "Hades", videoIds: ["AAAAAAAAAAA", "DDDDDDDDDDD"] },
    { id: "PLbbbbbbbbbbbb", title: "Almas", videoIds: ["BBBBBBBBBBB", "AAAAAAAAAAA"] },
    { id: "PLcccccccccccc", title: "Vazia", videoIds: ["NOPE0000000"] },
  ],
};

test("modelo: sugestão do catálogo, jogos desconhecidos descartados e nome sem (ano)", () => {
  const data = model.build(catalog, null, jogos);
  assert.deepEqual(data.lives.map(l => l.games.length), [1, 2, 0, 1, 0]);
  assert.equal(data.games.get(id("a1")).name, "Hades");
  assert.deepEqual(data.gameList.map(x => [x.name, x.count]), [["Dark Souls II", 1], ["Endling", 1], ["Hades", 2]]);
  assert.deepEqual(data.years, ["2026", "2025"]);
  assert.equal(data.withoutGame, 2);
  assert.deepEqual(data.playlists.map(p => [p.title, p.count]), [["Hades", 2], ["Almas", 2]], "playlist sem live conhecida some");
});

test("modelo: correção manual substitui a sugestão; lista vazia = sem jogo; um jogo pode estar em várias playlists", () => {
  const editorial = {
    lives: { CCCCCCCCCCC: { games: [id("a2")] }, AAAAAAAAAAA: { games: [] } },
    playlists: { PLaaaaaaaaaaaa: { games: [id("a1"), id("a3")] }, PLbbbbbbbbbbbb: { games: [id("a1"), id("a3")] } },
  };
  const data = model.build(catalog, editorial, jogos);
  const byId = new Map(data.lives.map(l => [l.videoId, l]));
  assert.deepEqual(byId.get("CCCCCCCCCCC").games, [id("a2")]);
  assert.deepEqual(byId.get("AAAAAAAAAAA").games, [], "manual vazio vence a sugestão");
  assert.deepEqual(byId.get("BBBBBBBBBBB").games, [id("a3"), id("a2")], "sem entrada manual vale a sugestão");
  const playlists = Object.fromEntries(data.playlists.map(p => [p.id, p.games]));
  assert.deepEqual(playlists.PLaaaaaaaaaaaa, [id("a1"), id("a3")]);
  assert.deepEqual(playlists.PLbbbbbbbbbbbb, [id("a1"), id("a3")], "o mesmo jogo em duas playlists");
});

test("modelo: playlist sem entrada manual herda os jogos das suas lives", () => {
  const data = model.build(catalog, { lives: {}, playlists: {} }, jogos);
  const almas = data.playlists.find(p => p.id === "PLbbbbbbbbbbbb");
  assert.deepEqual([...almas.games].sort(), [id("a1"), id("a2"), id("a3")].sort());
});

test("playlist: a capa é a live mais antiga da playlist", () => {
  const data = model.build(catalog, null, jogos);
  const byTitle = Object.fromEntries(data.playlists.map(p => [p.title, p.cover]));
  assert.equal(byTitle.Hades, "DDDDDDDDDDD", "2025-03-01 é anterior a 2026-12-05");
  assert.equal(byTitle.Almas, "BBBBBBBBBBB");
});

test("filtros: busca sem acento, jogo, playlist, ano e 'sem jogo'", () => {
  const data = model.build(catalog, null, jogos);
  const ids = filters => model.filterLives(data, filters).map(l => l.videoId);
  assert.deepEqual(ids({ query: "audio com acentuacao" }), ["DDDDDDDDDDD"]);
  assert.deepEqual(ids({ gameId: id("a1") }), ["AAAAAAAAAAA", "DDDDDDDDDDD"]);
  assert.deepEqual(ids({ playlistId: "PLbbbbbbbbbbbb" }), ["AAAAAAAAAAA", "BBBBBBBBBBB"]);
  assert.deepEqual(ids({ year: "2025" }), ["CCCCCCCCCCC", "DDDDDDDDDDD", "EEEEEEEEEEE"]);
  assert.deepEqual(ids({ gameId: model.NO_GAME }), ["CCCCCCCCCCC", "EEEEEEEEEEE"]);
  assert.deepEqual(ids({ gameId: id("a1"), year: "2026", query: "hades" }), ["AAAAAAAAAAA"]);
  assert.deepEqual(ids({ playlistId: "inexistente" }), ids({}), "playlist desconhecida não filtra");
  assert.deepEqual(model.filterPlaylists(data, { gameId: id("a3") }).map(p => p.title), ["Almas"]);
});

test("formatação: duração e data", () => {
  assert.equal(model.formatDuration(7500), "2 h 05 min");
  assert.equal(model.formatDuration(2700), "45 min");
  assert.equal(model.formatDuration(20), "1 min");
  assert.equal(model.formatDuration(0), "");
  assert.match(model.formatDate("2026-12-05"), /05 dez 2026/);
  assert.equal(model.formatDate("2026-13-40"), "");
});

test("modelo tolera dados quebrados", () => {
  const data = model.build({ lives: [null, { videoId: 1 }, { videoId: "X1234567", title: "ok", date: "ruim" }], playlists: [null, { id: "PLxxxxxxxxxx", title: "p", videoIds: null }] }, "lixo", undefined);
  assert.deepEqual([data.lives.length, data.playlists.length, data.gameList.length], [0, 0, 0]);
  assert.equal(model.build(undefined, undefined, undefined).lives.length, 0);
});

test("página: todo id usado pelo lives.js existe no HTML e a ordem dos scripts está correta", () => {
  const used = [...js.matchAll(/\$\("([A-Za-z]+)"\)/g)].map(m => m[1]);
  assert.ok(used.length >= 15);
  for (const name of used) assert.match(html, new RegExp(`id="${name}"`), `#${name} ausente em lives/index.html`);
  const dropdown = html.indexOf("core/dropdown.js?v=", html.indexOf('<script src="../js/core/footer.js'));
  const model = html.indexOf("lives/lives-model.js?v=", dropdown);
  const page = html.indexOf("lives/lives.js?v=", model);
  const loader = html.indexOf('<script src="../js/core/loader.js');
  assert.ok(dropdown > 0 && model > dropdown && page > model && loader > page, "seletor, modelo, página e depois o loader");
  assert.match(html, /<a class="skip-link" href="#livesPage">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/kamylisumire\.com\/lives\/">/);
  assert.match(html, /id="livesStatus"[^>]*data-state="loading"/, "aviso de carregando reserva a altura da tela (sem pulo)");
});

test("página: sem iframe/player, sem innerHTML e vídeos abrem em outra aba com rel seguro", () => {
  assert.doesNotMatch(html + js, /<iframe|iframe_api|YT\.Player|player\.twitch/i);
  assert.doesNotMatch(js, /innerHTML|insertAdjacentHTML|outerHTML/);
  assert.doesNotMatch(js, /googleapis\.com|api[_-]?key/i);
  assert.equal((js.match(/target = "_blank"/g) || []).length, (js.match(/rel = "noopener noreferrer"/g) || []).length);
});

test("navbar: o item Lives abre /lives/ e fica ativo na página", () => {
  const nav = read("js/core/navbar.js");
  assert.match(nav, /data-nav-key="lives" data-nav-page="lives" href="\$\{sitePath\("\/lives\/"\)\}"/);
  assert.doesNotMatch(nav, /data-nav-section="lives"/);
  assert.match(nav, /onLives && item === livesLink/);
  assert.match(nav, /else if \(onLives\) \{\s*setActiveLink\(livesLink, "auto"\);/);
  assert.match(read("sitemap.xml"), /<loc>https:\/\/kamylisumire\.com\/lives\/<\/loc>/);
});

test("widget da Home continua com o mesmo markup e JavaScript", () => {
  const home = read("index.html");
  for (const id of ["livesTabTwitch", "livesTabYoutube"]) assert.match(home, new RegExp(`id="${id}"`));
  assert.match(home, /js\/pages\/home\/lives\.js\?v=/);
});

test("CSS da página: sem :hover solto, campos com 1rem e nenhuma largura fixa que estoure o celular", () => {
  const css = read("css/pages/lives.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const outside = css.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}\n/g, "");
  assert.doesNotMatch(outside, /:hover/);
  assert.match(/\.lives-input\s*\{[^}]*\}/.exec(css)[0], /font-size:\s*1rem/);
  assert.match(/\.lives-card-title\s*\{[^}]*\}/.exec(css)[0], /overflow-wrap:\s*anywhere/);
  assert.match(/\.lives-chip\s*\{[^}]*\}/.exec(css)[0], /max-width:\s*100%/);
  assert.doesNotMatch(css, /\.lives-button/, "botões vêm do componente compartilhado .button");
  assert.match(js, /"button button-primary lives-action"/);
  assert.match(js, /"button button-outline lives-action"/);
  assert.match(js, /"chip lives-chip"/);
  assert.match(html, /class="segmented segmented-fill"/);
  assert.match(html, /class="button button-primary lives-action" id="livesMore"/, "Mostrar mais é o botão preenchido, não o transparente");
});

test("seletor padrão: Jogo/Playlist/Ano usam KamyliDropdown e atualizam após mudar valor por código", () => {
  const dropdownJs = read("js/core/dropdown.js");
  const controls = read("css/core/controls.css");
  for (const id of ["livesGame", "livesPlaylist", "livesYear"]) {
    assert.match(html, new RegExp(`<select class="lives-input" id="${id}" aria-labelledby="${id}Label">`));
    assert.match(html, new RegExp(`id="${id}Label"`));
  }
  assert.match(js, /KamyliDropdown/);
  assert.ok((js.match(/syncDropdowns\(\)/g) || []).length >= 4, "refresh após preencher e após definir valor por código");
  for (const token of ['aria-haspopup", "listbox"', 'role", "listbox"', 'role", "option"', "aria-selected", "ArrowDown", "Escape", "Home", "End", "is-portaled", 'new Event("change", { bubbles: true })']) {
    assert.ok(dropdownJs.includes(token), `dropdown.js sem ${token}`);
  }
  assert.match(dropdownJs, /instance\.root\.contains\(target\)/, "clique no próprio botão não fecha no pointerdown (o click alterna)");
  assert.doesNotMatch(dropdownJs, /innerHTML|insertAdjacentHTML|outerHTML/);
  for (const selector of [".dropdown-toggle", ".dropdown-menu", ".dropdown-menu.is-portaled", ".dropdown-option", '.dropdown-option[aria-selected="true"]']) {
    assert.ok(controls.includes(selector), `controls.css sem ${selector}`);
  }
  assert.match(controls, /\.dropdown-menu \{[^}]*overflow-y: auto/);
  assert.match(controls, /\.dropdown-toggle \{[^}]*font-size: 1rem/);
  assert.match(controls, /\.dropdown-menu\.is-portaled \{[^}]*font-size: \.86rem/);
});
