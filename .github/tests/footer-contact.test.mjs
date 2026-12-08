import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = rel => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");

const footerJs = read("js/core/footer.js");
const sanitizeJs = read("js/core/sanitize.js");
const footerJson = JSON.parse(read("data/content/footer.json"));
const PUBLIC_EMAIL = "contato@kamylisumire.com";

/**
 * Executa sanitize.js + footer.js num ambiente mínimo e devolve o HTML montado em #site-footer.
 * `data` é o que footer.json "devolveria"; `fail` simula footer.json fora do ar.
 */
async function renderFooter({ data, fail = false } = {}) {
  const mount = { innerHTML: "" };
  const events = [];
  const snapshots = [];
  const window = {
    location: { href: "https://kamylisumire.com/" },
    dispatchEvent: event => events.push(event.detail?.key),
    KamyliContent: {
      getJSON: async () => {
        snapshots.push(mount.innerHTML); // o que já estava na tela antes do JSON chegar
        if (fail) throw new Error("footer.json indisponível");
        return data;
      },
    },
  };
  const context = vm.createContext({
    window,
    document: { getElementById: id => (id === "site-footer" ? mount : null) },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    URL,
    Date,
    console: { error() {} },
  });

  vm.runInContext(sanitizeJs, context);
  vm.runInContext(footerJs, context);
  await new Promise(resolve => setImmediate(resolve));

  return { html: mount.innerHTML, beforeJson: snapshots[0], events };
}

function contactAnchor(html) {
  const match = html.match(/<a\s+href="mailto:([^"]*)"\s+title="([^"]*)"\s*>\s*([\s\S]*?)\s*<\/a>/);
  return match && { email: match[1], title: match[2], text: match[3], index: match.index, tag: match[0] };
}

test("footer.json declara o contato e ele é o mesmo e-mail da Política de Privacidade", () => {
  assert.deepEqual(footerJson.contato, { texto: "Contato", email: PUBLIC_EMAIL });

  const privacy = read("privacidade/index.html");
  const policyEmails = new Set([...privacy.matchAll(/href="mailto:([^"]+)"/g)].map(match => match[1]));
  assert.ok(policyEmails.has(footerJson.contato.email), "o e-mail do rodapé precisa existir na Política de Privacidade");
});

test("o rodapé mostra o link Contato (mailto:) no fim da linha de links", async () => {
  const { html, events } = await renderFooter({ data: footerJson });
  const anchor = contactAnchor(html);

  assert.ok(anchor, "link mailto: ausente");
  assert.equal(anchor.email, PUBLIC_EMAIL);
  assert.equal(anchor.title, PUBLIC_EMAIL, "o endereço aparece no title para quem não tem app de e-mail");
  assert.equal(anchor.text, "Contato");
  assert.ok(!/target=|rel=/.test(anchor.tag), "mailto: não abre nova aba nem usa rel de link externo");

  const metaStart = html.indexOf('class="site-footer-meta"');
  const creditsStart = html.indexOf('class="site-footer-credits"');
  const aiUse = html.indexOf('href="/uso-de-ia/"');
  assert.ok(metaStart >= 0 && creditsStart > metaStart, "estrutura do rodapé");
  assert.ok(anchor.index > aiUse && anchor.index < creditsStart, "Contato fica depois de Uso de IA, na linha de links");
  assert.equal((html.match(/mailto:/g) || []).length, 1);
  assert.deepEqual(events, ["footer"], "o rodapé continua sinalizando o loader uma única vez");
});

test("sem footer.json (falha de rede) o fallback já traz o Contato", async () => {
  const { html, beforeJson, events } = await renderFooter({ fail: true });

  assert.equal(contactAnchor(beforeJson)?.email, PUBLIC_EMAIL, "o fallback aparece antes do JSON chegar");
  assert.equal(contactAnchor(html)?.email, PUBLIC_EMAIL, "e permanece quando o JSON falha");
  assert.deepEqual(events, ["footer"]);
});

test("footer.json antigo, sem a chave contato, também mostra o Contato", async () => {
  const { contato, ...legacy } = footerJson;
  const { html } = await renderFooter({ data: legacy });

  assert.equal(contactAnchor(html)?.email, PUBLIC_EMAIL);
});

test("e-mail fora do formato volta para o endereço padrão e nada entra como HTML", async () => {
  const hostile = [
    "javascript:alert(1)",
    'a@b.com"><script>alert(1)</script>',
    "contato@kamylisumire.com?subject=oi",
    "contato@kamylisumire.com,outra@example.org",
    "sem arroba",
    "contato@@kamylisumire.com",
    "contato@kamylisumire",
    "mailto:contato@kamylisumire.com",
    "",
    "   ",
    null,
    42,
    { email: PUBLIC_EMAIL },
    `${"a".repeat(70)}@kamylisumire.com`,
  ];

  for (const email of hostile) {
    const { html } = await renderFooter({ data: { ...footerJson, contato: { texto: "Contato", email } } });
    const anchor = contactAnchor(html);

    assert.equal(anchor?.email, PUBLIC_EMAIL, `e-mail ${JSON.stringify(email)} deveria cair no padrão`);
    assert.ok(!html.includes("<script"), `HTML injetado por ${JSON.stringify(email)}`);
    assert.equal((html.match(/mailto:/g) || []).length, 1);
  }
});

test("e-mail válido editado em footer.json é usado (com espaços das pontas removidos)", async () => {
  for (const email of ["  contato@kamylisumire.com  ", "outra.pessoa+site@exemplo.com.br"]) {
    const { html } = await renderFooter({ data: { ...footerJson, contato: { texto: "Fale comigo", email } } });
    const anchor = contactAnchor(html);

    assert.equal(anchor.email, email.trim());
    assert.equal(anchor.text, "Fale comigo");
  }
});

test("texto do link é escapado e, vazio, volta para Contato", async () => {
  const injected = await renderFooter({
    data: { ...footerJson, contato: { texto: '<img src=x onerror="alert(1)">', email: PUBLIC_EMAIL } },
  });
  assert.ok(!injected.html.includes("<img"), "HTML no texto do link deve ser escapado");
  assert.equal(contactAnchor(injected.html).text, "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");

  for (const texto of ["", "   ", null, undefined, 7]) {
    const { html } = await renderFooter({ data: { ...footerJson, contato: { texto, email: PUBLIC_EMAIL } } });
    assert.equal(contactAnchor(html).text, "Contato", `texto ${JSON.stringify(texto)}`);
  }
});

test("o mailto: nunca é montado direto do JSON nem passa pelo aviso de link externo", () => {
  assert.match(footerJs, /function safeEmail\(/);
  assert.ok(footerJs.includes("mailto:${escapeHtml(contactEmail)}"));
  assert.ok(!/mailto:\$\{[^}]*contato\.email/.test(footerJs), "o e-mail do JSON precisa passar por safeEmail()");
  assert.ok(!/safeHttpUrl\(\s*contato/.test(footerJs), "mailto: não é URL http(s)");

  const external = read("js/core/external-links.js");
  assert.match(external, /if\s*\(\s*!isHttpProtocol\(url\)\s*\)\s*\{\s*return null;/, "só links http(s) abrem o aviso de saída");
});

test("em telas largas os créditos empilham à direita para a linha de links caber numa linha", () => {
  const css = read("css/core/global.css");
  const block = css.match(/@media \(min-width: 1100px\) \{([\s\S]*?)\n\}\n/);

  assert.ok(block, "media query de telas largas do rodapé ausente");
  assert.match(block[1], /\.site-footer-credits \{[^}]*flex: 0 0 auto;[^}]*flex-direction: column;[^}]*align-items: flex-end;/);
  assert.match(block[1], /\.site-footer-credits \.site-footer-separator \{\s*display: none;/);
  assert.ok(!/\.site-footer-meta \{[^}]*flex: 0 0 auto/.test(block[1]), "a linha de links precisa continuar podendo encolher (texto editável)");
});
