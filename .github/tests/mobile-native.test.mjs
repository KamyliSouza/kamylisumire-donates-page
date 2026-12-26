import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = rel => readFileSync(new URL(rel, root), "utf8");

function cssFiles(dir = "css") {
  return readdirSync(new URL(`${dir}/`, root)).flatMap(name => {
    const rel = `${dir}/${name}`;
    return statSync(new URL(rel, root)).isDirectory() ? cssFiles(rel) : rel.endsWith(".css") ? [rel] : [];
  });
}

const stripComments = css => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Percorre as regras (com @media/@supports aninhados) e devolve cada seletor com `:hover` e se está protegido. */
function hoverSelectors(css) {
  const found = [];
  const walk = (text, gated) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf("{", i);
      if (open === -1) break;
      let depth = 1;
      let j = open + 1;
      while (j < text.length && depth) {
        if (text[j] === "{") depth += 1;
        else if (text[j] === "}") depth -= 1;
        j += 1;
      }
      const prelude = text.slice(i, open).replace(/^[^;{}]*;/, "").trim();
      const body = text.slice(open + 1, j - 1);
      if (prelude.startsWith("@")) {
        if (/^@(media|supports|layer|container)/.test(prelude)) walk(body, gated || /hover:\s*hover/.test(prelude) && /pointer:\s*fine/.test(prelude));
      } else if (prelude.includes(":hover")) {
        found.push({ selector: prelude.replace(/\s+/g, " "), gated });
      }
      i = j;
    }
  };
  walk(stripComments(css), false);
  return found;
}

test("todo :hover do CSS fica dentro de @media (hover: hover) and (pointer: fine)", () => {
  const ungated = [];
  let total = 0;
  for (const rel of cssFiles()) {
    for (const item of hoverSelectors(read(rel))) {
      total += 1;
      if (!item.gated) ungated.push(`${rel}: ${item.selector}`);
    }
  }
  assert.ok(total > 40, `o teste precisa enxergar as regras de hover (viu ${total})`);
  assert.deepEqual(ungated, [], "hover fora do media query gruda depois do toque no celular");
});

test("o foco por teclado não depende do media query de hover", () => {
  const css = stripComments(read("css/core/navbar.css"));
  assert.match(css, /\.site-nav-link:focus-visible,\s*\.site-nav-link\.is-active \{/, "foco e item ativo continuam fora do media query");
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\) \{\s*\.site-nav-link:hover \{/);
});

test("campos de texto têm pelo menos 16px (iOS dá zoom na página abaixo disso)", () => {
  const css = stripComments(read("css/pages/jogos.css"));
  const rule = css.match(/\.jogos-search \{([^}]*)\}/);
  assert.ok(rule, "regra .jogos-search ausente");
  assert.match(rule[1], /font-size:\s*1rem;/);

  for (const rel of cssFiles()) {
    for (const match of stripComments(read(rel)).matchAll(/([^{}]*\b(?:input|textarea|select)\b[^{}]*|[^{}]*-search[^{}]*)\{([^}]*font-size:\s*([\d.]+)(rem|px|em)[^}]*)\}/g)) {
      const size = Number(match[3]) * (match[4] === "px" ? 1 : 16);
      if (/\.jogos-search|\.artes-search|\.blog-search/.test(match[1]) && !/-field|-option|-toggle|-menu|-empty|-label|-hint/.test(match[1])) {
        assert.ok(size >= 16, `${rel}: ${match[1].trim()} tem ${size}px`);
      }
    }
  }
});

test("theme-color: uma tag por esquema em todas as páginas e preferences.js a mantém em dia", () => {
  const pages = ["index.html", "404.html", "agenda/index.html", "lives/index.html", "artes/index.html", "blog/index.html", "doacoes/index.html", "jogos/index.html", "privacidade/index.html", "uso-de-ia/index.html"];
  for (const rel of pages) {
    const html = read(rel);
    const tags = [...html.matchAll(/<meta name="theme-color"[^>]*>/g)].map(m => m[0]);
    assert.equal(tags.length, 2, `${rel}: duas tags theme-color`);
    assert.ok(tags.some(t => /prefers-color-scheme: light/.test(t) && /#B35EAF/.test(t)), `${rel}: tag clara`);
    assert.ok(tags.some(t => /prefers-color-scheme: dark/.test(t) && /#19141B/.test(t)), `${rel}: tag escura`);
  }

  const prefs = read("js/core/preferences.js");
  assert.match(prefs, /THEME_COLORS = \{\s*light: "#B35EAF",\s*dark: "#19141B"\s*\}/);
  assert.match(prefs, /function apply\(\) \{\s*const root = document\.documentElement;\s*syncThemeColor\(\);/, "apply() sincroniza a cor a cada mudança de tema");
});

test("botões respondem ao toque na hora e não selecionam o rótulo; links e texto continuam selecionáveis", () => {
  const css = stripComments(read("css/core/controls.css"));
  const rule = css.match(/\nbutton,\s*\[role="button"\],\s*summary \{([^}]*)\}/);
  assert.ok(rule, "regra global de controles ausente");
  for (const decl of ["touch-action: manipulation;", "-webkit-touch-callout: none;", "-webkit-user-select: none;", "user-select: none;"]) {
    assert.ok(rule[1].includes(decl), `falta ${decl}`);
  }
  assert.ok(!/(^|\n)(body|html|p|a|article|main)\s*[,{][^}]*user-select:\s*none/.test(css), "texto de conteúdo e links não podem perder a seleção");
});

test("iPhone em paisagem não infla a fonte e a 404 usa a altura pequena da tela", () => {
  const global = stripComments(read("css/core/global.css"));
  assert.match(global, /html \{[^}]*-webkit-text-size-adjust: 100%;[^}]*text-size-adjust: 100%;/);

  const notFound = stripComments(read("css/pages/404.css"));
  assert.equal((notFound.match(/min-height: calc\(100svh - \d+px\);/g) || []).length, 2, "100vh com reserva e 100svh nas duas regras");
});
