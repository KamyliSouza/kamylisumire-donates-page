/*
 * Sugere jogos (IDs do Trello em jogos.json) a partir do título de uma live.
 * Casamento por sequência inteira de palavras, sem acento/caixa/pontuação; o maior trecho vence e trechos não se sobrepõem.
 * É só uma sugestão: `lives-catalogo-editorial.json` sempre vence.
 */

const TRAILING = new Set(["remastered", "remaster", "hd", "edition", "definitive", "collection", "remake", "complete", "deluxe"]);

const ROMAN = new Map([["ii", "2"], ["iii", "3"], ["iv", "4"], ["vi", "6"], ["vii", "7"], ["viii", "8"], ["ix", "9"]]);

export function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`´]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map(token => ROMAN.get(token) || token)
    .join(" ");
}

export function nameVariants(name) {
  const raw = String(name || "").replace(/\(\s*\d{4}\s*\)/g, " ");
  const bases = new Set([raw, raw.split(":")[0], raw.split(" - ")[0], raw.split(" — ")[0]]);
  const out = new Set();
  for (const base of bases) {
    const tokens = normalize(base).split(" ").filter(Boolean);
    while (tokens.length) {
      out.add(tokens.join(" "));
      if (tokens.length > 1 && TRAILING.has(tokens[tokens.length - 1])) tokens.pop();
      else break;
    }
  }
  return [...out].filter(variant => variant.length >= 4 && !/^[0-9 ]+$/.test(variant));
}

export function buildIndex(games) {
  const entries = [];
  for (const game of games || []) {
    if (!game?.id || !game?.name) continue;
    for (const variant of nameVariants(game.name)) entries.push({ id: game.id, variant });
  }
  return entries.sort((a, b) => b.variant.length - a.variant.length);
}

/**
 * Títulos do canal seguem "Gancho - Jogo - pt.N": quando há ao menos dois trechos (fora "pt.N"/"final"), o gancho (primeiro
 * trecho) é ignorado, porque costuma citar outros jogos ("Dez vezes melhor que Dark Souls II"). Com exatamente dois
 * trechos e nenhum jogo no segundo, tenta o primeiro ("Jogo - subtítulo").
 */
export function titleParts(title) {
  const parts = String(title || "").replace(/【[^】]*】/g, " ").split(/\s*[-–—]\s+/).map(part => part.trim()).filter(Boolean);
  while (parts.length > 1 && /^(pt|parte|part|ep|epis[oó]dio)\b\.?\s*\d*|^final$/i.test(parts[parts.length - 1])) parts.pop();
  return parts;
}

function scan(text, index) {
  const padded = ` ${normalize(text)} `;
  const taken = [];
  const found = [];
  for (const { id, variant } of index) {
    const needle = ` ${variant} `;
    let from = 0;
    for (;;) {
      const at = padded.indexOf(needle, from);
      if (at < 0) break;
      const start = at + 1;
      const end = at + needle.length - 1;
      if (!taken.some(([s, e]) => start < e && end > s)) {
        taken.push([start, end]);
        if (!found.some(item => item.id === id)) found.push({ id, at: start });
        break;
      }
      from = at + 1;
    }
  }
  return found.sort((a, b) => a.at - b.at).map(item => item.id);
}

export function matchGames(title, index) {
  const parts = titleParts(title);
  if (parts.length < 2) return scan(parts[0] || "", index);
  const found = scan(parts.slice(1).join(" - "), index);
  return found.length || parts.length > 2 ? found : scan(parts[0], index);
}
