import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");

/*
 * Regressões da auditoria de layout shift. A medição real (Layout Instability API em Slow 4G, sem cache,
 * 390 px e 1440 px) roda fora do CI; aqui ficam as garantias estáticas de que o espaço é reservado.
 */

test("Agenda: o estado de carregamento reserva a altura de uma tela e volta ao normal em erro", () => {
  const html = read("agenda/index.html");
  const css = read("css/pages/agenda.css");
  const js = read("js/pages/agenda/agenda.js");

  assert.match(html, /id="agendaStatus"[^>]*data-state="loading"/, "o aviso nasce como loading");
  assert.match(css, /\.agenda-state\[data-state="loading"\]:not\(\[hidden\]\)\s*\{[^}]*min-height:\s*100svh;/);
  assert.match(css, /\.agenda-state\[data-state="loading"\]:not\(\[hidden\]\)\s*\{[^}]*min-height:\s*100vh;[^}]*min-height:\s*100svh;/, "100vh como reserva para navegadores sem svh");
  assert.match(js, /els\.status\.dataset\.state = "error"/, "em erro o aviso deixa de ser a caixa alta");
});

test("Jogos: o carregamento reserva a altura de uma tela e os filtros nascem com a altura final", () => {
  const html = read("jogos/index.html");
  const css = read("css/pages/jogos.css");
  const js = read("js/pages/jogos/jogos.js");

  assert.match(html, /id="jogosState"[^>]*data-state="loading"/);
  assert.match(css, /\.jogos-state\[data-state="loading"\]:not\(\[hidden\]\)\s*\{[^}]*min-height:\s*100vh;[^}]*min-height:\s*100svh;/);
  assert.match(css, /\.jogos-filters \{[^}]*min-height: 68px;/, "bloco de filtros com a altura final (28px de padding + 40px de botão)");
  assert.equal((js.match(/els\.status\.dataset\.state = "message"/g) || []).length, 2, "sucesso e erro tiram o estado de carregamento");
});

test("Barra superior: engrenagem e ícone do Apoie! reservam o espaço antes de chegarem", () => {
  const css = read("css/core/navbar.css");
  const content = read("js/core/content.js");

  const slotRule = css.match(/\.site-nav-settings-slot \{([^}]*)\}/);
  assert.ok(slotRule && /min-width: 40px;/.test(slotRule[1]) && /min-height: 40px;/.test(slotRule[1]), "slot reserva o tamanho da engrenagem");
  assert.ok(!/\.site-nav-settings-slot:empty/.test(css), "slot vazio não pode sumir (a barra cresceria quando a engrenagem entra)");
  assert.match(css, /\.site-nav-support-icon\[hidden\] \{[^}]*display: inline-grid;[^}]*visibility: hidden;/);
  assert.match(css, /\.site-nav-support-icon\[hidden\]\[data-icon-none\] \{[^}]*display: none;/);
  assert.match(content, /slot\.toggleAttribute\("data-icon-none", !svg\)/);
});

test("Barra superior: só o ícone do Apoie! reserva espaço (os demais links continuam sem ícone)", () => {
  const css = read("css/core/navbar.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...css.matchAll(/([^{}]*)\[hidden\]\s*\{[^}]*visibility: hidden;/g)].map(m => m[1].trim());
  assert.deepEqual(rules, [".site-nav-support-icon"]);
});
