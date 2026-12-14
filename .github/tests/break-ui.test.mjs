import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const noComments = css => css.replace(/\/\*[\s\S]*?\*\//g, "");

/*
 * Regressões da auditoria break-ui (dados extremos: títulos longos, texto sem espaço, fonte ampliada).
 * A medição real roda no navegador fora do CI; aqui ficam as garantias estáticas.
 */

test("Agenda: o card não usa aspect-ratio com overflow cortando (título longo cresce o card)", () => {
  const css = noComments(read("css/pages/agenda.css"));
  const rule = /\n\.agenda-day\s*\{([^}]*)\}/.exec(css)[1];
  assert.doesNotMatch(rule, /aspect-ratio/, "aspect-ratio + overflow:hidden corta o texto");
  assert.match(css, /\.agenda-days:not\(\.is-compact\)\s*\{\s*container-type:\s*inline-size;/);
  for (const floor of ["228px", "205px", "190px", "180px"]) {
    assert.match(css, new RegExp(`min-height:\\s*max\\(${floor},`), `piso ${floor} mantém a proporção antiga via cqw`);
  }
});

test("Blog: texto sem espaço e tags longas quebram em vez de alargar a linha", () => {
  const css = noComments(read("css/components/blog.css"));
  assert.match(css, /\.blog-post-row\s*>\s*div\s*\{\s*min-width:\s*0;/);
  assert.match(css, /\.blog-post-title,\s*\.blog-post-summary,\s*\.blog-post-tag\s*\{\s*overflow-wrap:\s*anywhere;/);
  assert.match(css, /\.blog-post-tag\s*\{\s*max-width:\s*100%;/);
  const page = noComments(read("css/pages/blog.css"));
  assert.match(page, /\.blog-intro h1\s*\{\s*overflow-wrap:\s*anywhere;/);
  assert.match(/\.blog-search-controls\s*\{[^}]*\}/.exec(page)[0], /flex-wrap:\s*wrap;/);
});

test("Rodapé: links de crédito longos quebram em vez de gerar rolagem horizontal", () => {
  const css = noComments(read("css/core/global.css"));
  assert.match(/\.site-footer a\s*\{[^}]*\}/.exec(css)[0], /overflow-wrap:\s*anywhere;/);
});

test("Jogos, ranking e barra superior: sem corte com fonte ampliada", () => {
  const jogos = noComments(read("css/pages/jogos.css"));
  assert.match(/\.jogo-card-title\s*\{[^}]*\}/.exec(jogos)[0], /line-height:\s*1\.3;/);
  const ranking = noComments(read("css/components/ranking.css"));
  assert.match(/\.ranking-tabs \.tab-btn\s*\{[^}]*\}/.exec(ranking)[0], /white-space:\s*normal;/);
  const nav = noComments(read("css/core/navbar.css"));
  assert.match(/\.site-nav-mobile-title-text\s*\{[^}]*\}/.exec(nav)[0], /padding-block:\s*\.08em;/);
});
