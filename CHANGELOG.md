# Changelog

Histórico de versões do site, da mais recente para a mais antiga. Este é o **único** lugar para o
histórico: `README.md`, `AGENTS.md`, `DESIGN-SYSTEM.md` e `docs/` descrevem apenas o estado vigente.

Formato de cada entrada: `## Vx.y.z — título curto`, seguido de uma lista do que mudou e do impacto em
contratos (JSON, Worker/KV, Helpers). Nem toda versão numerada gerou entrada; as ausentes não foram
publicadas ou não foram registradas aqui.

## V48.8.3 — Seletor: clicar no botão aberto fecha o menu

- Corrigido: com o menu aberto, clicar de novo no botão do seletor fechava e reabria na hora (o `pointerdown` fechava e o `click` abria). Agora o botão alterna abrir/fechar; clique fora, Escape e Tab continuam fechando.

## V48.8.2 — Consistência das barras de busca e filtros

- Novos componentes compartilhados em `css/core/controls.css`: `.search-input` (busca: 44 px, cantos de 14 px, Nunito 1rem/700, placeholder padrão, foco igual) e `.tool-button` (ação da barra, como "Limpar filtros").
  Jogos, Artes, Blog e Lives passam a usar `.search-input`; antes a busca de Artes e Blog usava a fonte padrão do navegador (13 px, peso 400).
- Blog e Artes: o campo "Buscar em" e a busca ficam lado a lado no desktop (no Blog empilhavam) e a busca tem 360 px nas três páginas (Lives, Artes e Blog).
- Lives: "Limpar filtros" usa `.tool-button` (mesma altura e cantos dos campos) em vez do botão de contorno.
- Seletor padrão: o menu usa a mesma tipografia do menu de Artes e Blog (0,86 rem / 800; opções 0,88 rem).
- Pins `?v=48.8.2`: `controls.css` (todas as páginas), `artes.css`, `blog.css`, `jogos.css` (+ `jogos.js`), `lives.css`.

## V48.8.1 — Aviso de live no Discord

- O Worker avisa por **webhook do Discord** (sem bot) quando uma live começa na Twitch ou no YouTube, depois das duas sincronizações do Cron. Segredo `DISCORD_LIVE_WEBHOOK_URL`
  (só aceita `https://discord.com/api/webhooks/...`); opcionais `LIVE_NOTIFY_MENTION` (padrão `@everyone`; vazio = sem marcação; cargo `<@&id>`) e `LIVE_NOTIFY_YOUTUBE_URL`
  (padrão `https://www.youtube.com/@Kamyli/live`). Sem o segredo, nada é enviado.
- Formato: título da live, `@everyone`, link da Twitch, link do YouTube. Uma mensagem por sessão (termina após 25 min sem nenhuma plataforma ao vivo), mesmo que as duas comecem em momentos diferentes.
  Se o Discord falhar, nada é marcado e a próxima rodada tenta de novo; o URL do webhook nunca aparece em logs.
- `GET /debug/live-notify-test` (Bearer) manda uma mensagem de teste sem marcação.

## V48.8.0 — Live do YouTube na Home (Worker + Hero)

- **Worker (`workers.js`):** status ao vivo do YouTube a cada ~8 min dentro do Cron já existente (`playlistItems` + `videos.list`, 1 unidade de cota cada;
  nunca `search.list`). Segredo `YOUTUBE_API_KEY` (opcional `YOUTUBE_CHANNEL_ID`); sem a chave a rotina é ignorada. Snapshot em `youtube:live` (TTL 2 h),
  gravado só quando algo muda ou como sinal de vida (10 min ao vivo, 30 min fora). Rotas novas: `GET /live/status` (Twitch + YouTube, cache de 60 s) e
  `GET /debug/youtube-live-sync` (Bearer, `?force=1`). `/twitch/live` não mudou.
- **Hero da Home:** pede `/live/status` (reserva: `/twitch/live`). Com as duas plataformas ao vivo mostra a Twitch em destaque e o botão **Assistir no YouTube**; só YouTube: destaca o YouTube.
- **Privacidade:** seção 5 declara o uso dos serviços de API do YouTube e linka os Termos de Serviço do YouTube e a Política de Privacidade do Google.
- Testes: `worker-youtube-live.test.mjs`. Requer publicar o `workers.js` e criar o segredo no Worker (ver `docs/ARQUITETURA.md`).

## V48.7.5 — /lives/: "Mostrar mais" preenchido

- O botão **Mostrar mais** passa de `.button-outline` (transparente, sem contraste sobre o fundo da página) para `.button-primary`, o botão preenchido do site.

## V48.7.4 — /lives/: cards em vidro e contador junto aos filtros

- Os cards de lives e playlists usam `--card-bg` com blur (`--blur-card`), como o `.glass-panel`, e seguem a opção de blur do site.
- O contador ("406 lives, mostrando 24.") passou para dentro do bloco de busca e filtros, onde há contraste.

## V48.7.3 — /lives/ no layout de Artes e Blog; menu translúcido

- `/lives/`: bloco de vidro separado com abas, busca e filtros (Jogo, Playlist, Ano em campos de cápsula com rótulo ao lado, **Limpar filtros**), e os resultados abaixo, sem moldura; mesmo desenho de Artes e Blog, com o blur seguindo a opção do site.
- Seletor padrão: novo `.dropdown-field` em `controls.css`; o menu volta a ser translúcido com blur (`:root[data-blur="off"]` usa `--card-bg`, sem blur) e se alinha à largura do campo.

## V48.7.2 — Seletor padrão (.dropdown)

- Novo componente compartilhado `js/core/dropdown.js` + `.dropdown*` em `css/core/controls.css`, com o visual do "Buscar em" de Artes e Blog
  (menu em vidro levado ao `<body>`, opção atual em pílula com ✓, teclado, busca por digitação, abre para cima se faltar espaço).
- Melhoria progressiva: o `<select>` continua no HTML como fonte do valor (oculto quando o script roda) e recebe `change`.
- `/lives/`: Jogo, Playlist e Ano usam o seletor padrão. Artes e Blog seguem com a versão própria.
- `controls.css` passa a `?v=48.7.2` em todas as páginas.

## V48.7.1 — /lives/ no padrão visual do site

- Botões de texto (**Ver as lives**, **Abrir no YouTube**, **Limpar filtros**, **Mostrar mais**) e os jogos de cada card passam a usar
  os componentes compartilhados (`.button-primary`, `.button-outline`, `.chip`), o que corrige o contraste do botão "Abrir no
  YouTube" nos dois temas. O alternador Lives/Playlists volta a ser o `.segmented` padrão (antes estava esticado e desalinhado).
- Cada playlist ganha **capa**: a miniatura da live mais antiga dela (normalmente o "pt.1"), com o número de lives sobre a imagem;
  clicar na capa abre a lista de lives da playlist.
- `lives-page.test.mjs` cobre a capa e o uso dos componentes compartilhados. Cache-busters dos três arquivos da página: `?v=48.7.1`.

## V48.7.0 — Página /lives/ (catálogo de lives)

- Nova página `/lives/`: todas as lives do canal (`lives-catalogo.json`), aba de **playlists** e filtros por jogo, playlist, ano e
  busca; o jogo de cada live vem da sugestão do catálogo ou da correção manual (`lives-catalogo-editorial.json`), e um jogo pode
  estar em várias playlists. Filtros na URL; vídeos abrem no YouTube em outra aba (sem player/iframe/API no navegador).
- O item **Lives** da barra de navegação passa a abrir `/lives/` (`navbar.json` e fallback do `content.js`; `navbar.js` marca o item
  como página atual). O widget de Lives da Home não foi alterado.
- Novos `lives/index.html`, `css/pages/lives.css`, `js/pages/lives/lives-model.js` e `lives.js`; página no `sitemap.xml` e nas listas
  do validador e dos testes. Novo `.github/tests/lives-page.test.mjs` (11 testes).
- Cache-busters: `navbar.js` e `content.js` → `?v=48.7.0` em todas as páginas; novos arquivos em `?v=48.7.0`.

## V48.6.11 — Catálogo de lives (dados)

- Primeira parte do catálogo que alimentará a página `/lives/` (a página vem num patch seguinte; este não muda nenhuma tela).
- Novo `.github/workflows/sync-catalogo.yml` (manual + a cada 6 h) e `.github/scripts/sync-catalogo.mjs`: lê **todos** os uploads do
  canal e as playlists pela YouTube Data API v3 (só no Actions) e grava `data/content/lives-catalogo.json` com as lives encerradas
  e públicas (Shorts e vídeos comuns ficam de fora) e as playlists que contêm lives. Cota ~100 unidades por execução.
- `.github/scripts/lives-games.mjs` sugere o jogo de cada live pelo título ("Gancho - Jogo - pt.N"): ignora o gancho, ignora acento,
  caixa, sufixo de ano `(2023)` e troca II/III… por 2/3…; aceita mais de um jogo por live. Nos 15 títulos reais atuais, 12 casam
  (os 3 restantes não estão no Trello). É só sugestão.
- Novo `data/content/lives-catalogo-editorial.json` (manual, vazio): `lives[videoId].games` e `playlists[playlistId].games` com IDs
  do Trello; vence a sugestão e nunca é escrito pelo script. O Kamyli Editor ganhará a tela para editá-lo.
- Segurança do sync: falha antes do commit sem nenhuma live, com leitura incompleta ou se o catálogo encolher mais de 50 %; sem o
  secret `YOUTUBE_API_KEY` se ignora.
- Validador (`validate_lives_catalogo`) cobre os dois arquivos; novo `.github/tests/lives-catalogo.test.mjs` (7 testes, API simulada).
- Sem alteração de HTML/CSS/JS: nenhum cache-buster mudou. `lives-catalogo.json` entra como semente vazia até a primeira execução.

## V48.6.10 — YouTube como aba padrão das Lives

- `data/content/lives.json`: `defaultPlatform` passa de `"twitch"` para `"youtube"`. O `lives.js` já aceitava os dois valores;
  o que impedia era o validador (`deve permanecer 'twitch' na V47.4`), que agora aceita `"twitch"` ou `"youtube"`.
- Efeito: a Home abre a aba YouTube; a Twitch só é consultada ao clicar na aba. Voltar a Twitch = trocar o valor no JSON.
- Sem alteração de HTML/CSS/JS: nenhum cache-buster mudou. Novo `.github/tests/lives-default.test.mjs`.

## V48.6.9 — Sync automático das lives do YouTube

- Novo `.github/workflows/sync-lives.yml` (manual + de hora em hora) e `.github/scripts/sync-lives.mjs`: atualiza a
  aba YouTube das Lives (`data/content/lives.json`, só `videos`) a partir dos uploads do canal, pela YouTube Data API
  v3 — **somente no GitHub Actions**, com o secret `YOUTUBE_API_KEY`; o navegador continua sem API, chave, player ou iframe.
  - Só entram lives encerradas e públicas (vídeos comuns e Shorts são ignorados); até 15, da mais nova para a mais
    antiga; `date` no fuso America/Sao_Paulo. Estreias (premieres) contam como live para o YouTube.
  - Entradas já existentes mantêm título/data do arquivo (edição manual vence); se o canal tiver menos lives que o limite,
    as antigas completam a lista. Sem nenhuma live encontrada ou com erro da API o sync falha antes do commit; sem o
    secret ele se ignora com um aviso. Custo ~2 a 10 unidades de cota por execução.
  - ID do canal padrão no script; `vars.YOUTUBE_CHANNEL_ID` opcional sobrescreve.
- Novo `.github/tests/sync-lives.test.mjs` (10 testes, API simulada); `workflow-hardening.test.mjs` cobre o novo workflow.
- Sem alteração de HTML/CSS/JS: nenhum cache-buster mudou. AGENTS.md, README, docs/ atualizados.
- Editor: o Kamyli Editor continua editando os textos da seção; a lista de vídeos passa a ser reescrita pelo bot, então
  faça `git pull` antes de editar `lives.json` por lá.

## V48.6.8 — Dados extremos sem corte (break-ui)

- Auditoria com dados no pior caso (títulos de 100+ caracteres, texto sem espaço, fonte do sistema a 200%, 320/390/1440 px).
  Só CSS; nenhum contrato de JSON mudou. Corrigido:
  - **Agenda:** o card tinha `aspect-ratio` e `overflow: hidden`, então título e descrição longos eram cortados no meio.
    O card agora cresce com o texto; a proporção virou piso (`min-height: max(<piso>, … cqw)`) e os tamanhos com dados
    normais não mudaram (medido de 320 a 1440 px). Um card a 320 px, que já estava cortado, passou de 180 para 198 px.
  - **Blog:** uma tag ou título sem espaço alargava a linha do post para ~960 px e cortava também o texto vizinho; agora quebra.
    Cabeçalho e barra de busca deixam de transbordar com fonte ampliada.
  - **Rodapé:** crédito com nome de usuário muito longo gerava rolagem horizontal em todas as páginas.
  - **Jogos / Doações / barra superior:** título do cartão sem corte vertical, aba "Todos os tempos" do ranking quebra linha
    a 320 px e o título mobile da barra não corta descendentes com fonte ampliada.
- Novo `.github/tests/break-ui.test.mjs` (4 testes estáticos).
- Cache-busters `?v=48.6.8` nos CSS alterados (agenda, blog, blog de componentes, global, jogos, ranking, navbar) e em
  `agenda.js`/`jogos.js` (o par js+css de view-mode usa a mesma versão).
- Não é bug: o "x"/"sem icon" visto no teste do ícone da Agenda era a descrição da fixture; o código já remove a imagem
  quebrada.

## V48.6.7 — Toque no celular (mobile-native)

- Auditoria de "jeito de app" no celular (hover, zoom de campo, barra do navegador, toque). Mudanças:
  - **Hover que grudava:** os 49 seletores `:hover` que estavam soltos (Jogos, Artes, Agenda, Lives, Blog, Home, menu,
    rodapé, redes, botões) foram movidos para `@media (hover: hover) and (pointer: fine)`. `:focus-visible` e estados
    ativos ficaram fora do media query. 13 arquivos de CSS.
  - **Zoom no iPhone:** `#jogosSearch` passa de 14,4 px para `1rem`.
  - **`theme-color` por tema:** duas tags por `prefers-color-scheme` em todas as páginas (claro `#B35EAF`, escuro
    `#19141B`); `preferences.js` atualiza as duas conforme o tema resolvido, inclusive na escolha manual.
  - **Botões:** `touch-action: manipulation`, `-webkit-touch-callout: none` e `user-select: none` em `button`,
    `[role="button"]` e `summary` (`controls.css`).
  - **Menores:** `html { text-size-adjust: 100% }` e `100svh` na 404.
- Novo `.github/tests/mobile-native.test.mjs` (6 testes): varre todo o CSS e falha se um `:hover` voltar a ficar sem
  proteção; cobre os demais pontos. Contra o código anterior, os 6 falham.
- Cache-busters `?v=48.6.7` nos 13 CSS alterados e em `preferences.js` (HTML, `validate-content.py` e testes).
- Não feito de propósito: alvos de toque abaixo de 44 px (muda a aparência) e verificação em aparelho real.

## V48.6.6 — Barra superior sem deslocamento

- Auditoria de layout shift: em todas as páginas os botões da barra superior se deslocavam para a esquerda em dois passos
  depois do loader sair — a engrenagem de Configurações entrava no `#site-nav-settings-slot` (vazio e `display: none` até
  `settings.js` rodar, +40 px) e o ícone do "Apoie!" aparecia quando `content.js` aplicava a `navbar.json` (+22 px), empurrando
  os links do menu.
- `.site-nav-settings-slot` agora reserva `min-width/min-height: 40px` (o tamanho da engrenagem), sem a regra `:empty`.
  `.site-nav-support-icon[hidden]` reserva o espaço do ícone de forma invisível; `applyNavbarIcon()` em `content.js` marca
  `data-icon-none` quando a configuração diz "sem ícone", e aí o espaço some.
- `navbar.css` e `content.js` passam a `?v=48.6.6` em todas as páginas (HTML, preloads, `validate-content.py`,
  `reading-mode.test.mjs` e `settings-placement.test.mjs`).

## V48.6.5 — Jogos sem pulo no carregamento

- Mesma auditoria de layout shift, agora em Jogos (CLS 0,50 no celular, 0,32 no desktop): o aviso legal e o rodapé
  saltavam quando a lista chegava, e a busca e o alternador Pôsteres/Compacto desciam de 8 a 40 px porque o bloco de
  filtros nascia vazio (28 px) e crescia para 68 px.
- `#jogosState` nasce com `data-state="loading"` e ocupa a altura de uma tela; `jogos.js` passa para `data-state="message"`
  quando os dados chegam (lista vazia, filtro sem resultado) ou falham, e o aviso volta ao tamanho normal.
  `.jogos-filters` ganha `min-height: 68px` (a altura final com os botões).
- `jogos.css` e `jogos.js` passam a `?v=48.6.5` (HTML, `validate-content.py` e `view-mode.test.mjs`).

## V48.6.4 — Agenda sem pulo no carregamento

- Auditoria de layout shift (Slow 4G, sem cache, 390 px e 1440 px): na Agenda, o aviso legal e o rodapé saltavam
  para fora da tela quando o painel da semana chegava (CLS 0,62 no celular, 0,31 no desktop). A linha
  "Carregando agenda..." agora ocupa a altura de uma tela (`.agenda-state[data-state="loading"]`), então o que fica abaixo
  já está fora da dobra e não se mexe. Em erro, `agenda.js` troca para `data-state="error"` e o aviso volta ao tamanho normal.
- `agenda.css` e `agenda.js` passam a `?v=48.6.4` (HTML, `validate_view_mode()` e `view-mode.test.mjs`).
- Novo `.github/tests/layout-shift.test.mjs`, que vai reunir os testes de regressão desta auditoria.

## V48.6.3 — Contato no rodapé

- O rodapé ganha o link **Contato** (`mailto:contato@kamylisumire.com`) no fim da linha de links, depois de "Uso de IA".
  Quem tem um problema com doação, quer pedir anonimato no ranking ou falar de uma arte não precisa mais abrir a
  Política de Privacidade para achar o e-mail. O endereço aparece no `title` do link, para quem não tem app de e-mail.
- Contrato de JSON: `data/content/footer.json` ganha `contato` (`texto`, `email`). Editores que não conhecem o campo o
  preservam ao salvar, e `footer.js` mostra o Contato padrão mesmo se a chave faltar ou o `footer.json` não carregar.
- `footer.js` monta o `mailto:` só com `safeEmail()` (formato simples, até 254 caracteres; qualquer outro valor volta ao
  endereço padrão), escapa o texto do link e não usa `target`/`rel`. `external-links.js` continua avisando só links http(s).
- `footer.js?v=48.6.3` em todas as páginas públicas; o validador passa a fixar o `footer.js` separado do `settings.js`
  (`FOOTER_JS_VERSION`).
- Novo `validate_footer_contact()`: `contato` válido, e-mail igual a um `mailto:` de `/privacidade/`, regras do `footer.js` e
  do `external-links.js`. Novo `.github/tests/footer-contact.test.mjs` (9 testes: link e posição, fallback sem JSON,
  JSON antigo sem a chave, e-mails e textos hostis, e-mail e texto editados, layout largo).
- `global.css?v=48.6.3`: a partir de 1100 px de largura os créditos do rodapé empilham à direita (um por linha, sem o
  separador `·`) e a linha de links fica inteira numa linha; sem isso, com o Contato, os dois blocos dividiam o rodapé ao
  meio e "Contato" ia sozinho para a segunda linha. O rodapé fica ~20 px mais alto nessas telas. Abaixo de 1100 px e no
  móvel nada muda (a linha de links já quebrava e centralizava).

## V48.6.2 — Sem JavaScript: aviso no padrão do site e Doações centralizada

- O aviso das páginas que exigem JavaScript agora é um card `.glass-panel` (mesmo fundo, borda, raio e sombra do site),
  centralizado na tela. Navbar, link de pular, `main`, rodapé e loader ficam escondidos e o `body` ocupa `100svh`,
  então a página não rola mais.
- Doações sem JavaScript: o rodapé (barra vazia) e o ranking ficam escondidos e o card de doação é centralizado, com
  coluna única de até 560 px.
- Hash CSP do `<noscript>` atualizado nas nove páginas; `validate_no_js` e `no-js.test.mjs` cobrem o novo estilo.
  Artigos do Blog gerados pelo helper copiam o aviso a partir do helper 1.0.11.

## V48.6.1 — Sem JavaScript: aviso curto e Doações sem ranking

- Home, Agenda, Jogos, Artes, Blog, Privacidade, Uso de IA e 404 deixam de mostrar a ordem fixa do HTML quando o
  JavaScript está desligado: o `<noscript>` esconde `main` e o rodapé e mostra só "Este site precisa de JavaScript.
  Ative-o no navegador e recarregue a página." O conteúdo continua no HTML (prévias, buscadores, textos espelhados).
- Doações segue carregando sem JavaScript (links do LivePix e do Pixie estáticos), mas o ranking fica escondido.
- O estilo do `<noscript>` mudou, então o hash CSP de cada página foi atualizado. O validador (`validate_no_js`) e
  `no-js.test.mjs` exigem o aviso, o estilo e o hash. Artigos do Blog gerados pelo helper herdam o estilo; o aviso é
  copiado a partir do helper 1.0.10.

## V48.6.0 — Controles padronizados e botão de apoio único

- Novo `css/core/controls.css` (carregado antes do CSS da página, depois de `navbar.css`) com quatro componentes:
  `.chip`, `.segmented`, `.icon-button` e `.button-donate`. Medidas e regras em `DESIGN-SYSTEM.md`, seção 6.
- Migrados: alternadores da Agenda e de Jogos, abas de Lives, do Hero e do ranking de Doações, filtros de Jogos,
  Blog e Galeria, números e setas da paginação, setas dos filtros e dos carrosséis. O CSS de página manteve só
  posição e layout (o validador deixou de exigir o realce ativo em cada página e passou a exigir `controls.css`).
- Setas e paginação chegam a 44 px no celular; os carrosséis da Home passam de 46 para 40/44 px.
- Botão de apoio: Navbar, menu mobile, card da Home e página de Doações usam `.button-donate` (tamanhos `-sm`, padrão
  e `-lg`; `-outline` para a segunda opção). O rótulo padrão de `homeDonation` passa a "Apoie!", igual ao da Navbar.
- Cache-busters 48.6.0 nos CSS/JS alterados; `color-contrast.test.mjs` passou a cobrir os componentes novos.
- Sem mudança de contrato JSON além do texto padrão de `homeDonation`.

## V48.5.4 — Hero: botão da Agenda e links dos botões editáveis

- o botão "Apoie!" do Hero foi trocado por **"Agenda"**, com o ícone SVG de calendário da biblioteca (`calendar`), apontando para `/agenda/`; a chave `heroSupport` virou `heroAgenda` (`#heroAgendaButton`). O Apoiar continua na Navbar e no card de apoio da Home;
- `buttons.json` ganha o campo opcional **`url`** em `heroAgenda`, `heroLive` e `homeDonation`: `/caminho/` do site ou `http(s)://`; qualquer outro valor é ignorado e vale o link do HTML. Link externo abre em nova aba com `noopener`. `buttons.js` aplica o link e o guarda em `data-button-url`;
- o status ao vivo do Hero (`twitch-live.js`) passa a marcar `data-live-override` ao apontar "Abrir live" para a Twitch e, fora do ar, volta ao link configurado, em qualquer ordem de carregamento;
- a Twitch padrão do Hero (`#heroLivePreview`, `#heroLiveWatchButton`) passa a vir de `lives.json` → `twitchCanalUrl`, a mesma fonte do botão de canal da seção de lives, em vez de endereços escritos no código;
- `validate-content.py` valida `url` (`BUTTON_URL_KEYS`) e a troca de chave; novo `.github/tests/button-urls.test.mjs`; cache-busters de `buttons.js` (todas as páginas) e `twitch-live.js` em `48.5.4`.

## V48.5.3 — Agenda compacta: arte em faixa

- no modo compacto da `/agenda/`, a arte do jogo deixa de ser o fundo da linha inteira e passa a ocupar só uma **faixa à direita** (28% da largura, entre 120 e 300 px; 36% no celular) que se dissolve na superfície do card. O texto fica sempre sobre a superfície, então a leitura não depende da capa e a imagem não é esticada;
- por isso as linhas deixam de passar pela análise de contraste: `planRow()` e o véu chapado da V48.5.2 foram **removidos** (`agenda-contrast.js` volta ao conteúdo anterior e ao `?v=48.3.78`); os cartões do modo Padrão não mudam;
- no celular a segunda linha (horário e jogo) termina antes da faixa de arte;
- `agenda.js` e `agenda.css` passam a `?v=48.5.3`; `validate_view_mode()` e `view-mode.test.mjs` aceitam a versão por página.

## V48.5.2 — Modo compacto da Agenda e preferência de visualização salva

- `/agenda/` ganha o alternador **Padrão/Compacto** no cabeçalho do painel. O modo compacto mostra uma linha por dia (dia e data, horário, jogo, plataformas e selo) com a **mesma arte do cartão como fundo** e sem descrição, para ver a semana inteira de relance; no celular o jogo desce para uma segunda linha do mesmo cartão;
- o contraste adaptativo vale também nas linhas: novo `planRow()` em `agenda-contrast.js` analisa a faixa inteira (o texto atravessa a linha, sem "topo" e "base") e aplica o mesmo tom e o mesmo véu mínimo ao dia, ao jogo e às plataformas; o véu da linha é chapado (`agenda.css`). `agenda-contrast.js` passa a `?v=48.5.2`;
- a escolha de visualização passa a ser **lembrada neste navegador**, na Agenda (`kamyli:ui-view-agenda` = `standard`/`compact`) e na lista de Jogos (`kamyli:ui-view-jogos` = `poster`/`compact`), uma chave por página; antes, Jogos sempre abria em Pôsteres. Sem preferência, valor inválido ou `localStorage` indisponível, vale o modo padrão e a escolha continua valendo na visita;
- novo `js/core/view-mode.js` (`window.KAMYLI_VIEW_MODE.get/set`), carregado só por `/agenda/` e `/jogos/`; não altera `preferences.js`, então o cache-buster dele e o bootstrap inline do `<head>` ficam como estavam;
- a Política de Privacidade (seção 6) passa a citar o modo de visualização entre as preferências guardadas em `localStorage`;
- novos `.github/tests/view-mode.test.mjs` e `validate_view_mode()` (chaves, ordem dos scripts, botões, uso nos dois scripts de página, privacidade); cache-busters de `agenda.js`, `agenda.css`, `jogos.js`, `jogos.css` e do novo `view-mode.js` em `48.5.2`;
- corrigido: o parágrafo introdutório deste arquivo tinha ficado abaixo da entrada V48.5.1; voltou ao topo.

## V48.5.1 — Fichas editoriais na página de Jogos

- `/jogos/` passa a combinar o catálogo automático do Trello com `data/content/jogos-editorial.json`, arquivo manual associado pelo ID original de cada cartão; o sync Trello/Steam não lê nem reescreve o conteúdo editorial;
- cartões seguem com pôsteres como visualização padrão e ganham modo compacto; clicar no cartão abre um dialog acessível com review, nota, recomendação, aviso de spoilers, playlist, histórico de vídeos/datas, links adicionais e acesso à Steam;
- playlists, episódios e links abrem externamente; nenhum player/iframe ou YouTube Data API é usado;
- quando o arquivo editorial não está disponível, o catálogo permanece funcional e os detalhes básicos do jogo continuam acessíveis;
- validador e testes passam a conferir o contrato do arquivo editorial, os IDs do Trello e a segurança dos links; atualizados cache-busters de `jogos.js` e `jogos.css` para `48.5.1`.
- acessibilidade e responsividade: o título de cada cartão continua sendo um `<h2>` real e o cartão inteiro é clicável por um botão sobreposto; no celular o popup mostra a capa pequena ao lado do título, com a review logo abaixo; o fundo do popup é opaco e a página atrás não rola enquanto ele está aberto; clicar-e-arrastar para selecionar texto não fecha mais o popup ao soltar sobre o fundo;
- jogos sem ficha não exibem seção vazia no popup, e o selo "Ficha editorial" também considera recomendação e links adicionais;
- popup reorganizado: coluna lateral com capa e ações externas (Steam, playlist completa, última transmissão); nota em destaque com a recomendação; resumo da jornada (primeira/última live e total) calculado dos episódios; lista numerada de transmissões com a linha inteira clicável e recolhida acima de seis itens; links adicionais como botões; o painel volta ao topo ao abrir outro jogo;
- documentação atualizada: `README.md`, `AGENTS.md`, `DESIGN-SYSTEM.md`, `docs/ARQUITETURA.md`, `docs/VALIDACAO.md`, `docs/AGENDA-E-JOGOS.md` e `data/content/README.md` descrevem a ficha editorial, a interface de Jogos (modos, popup, acessibilidade) e as novas checagens.

## V48.5.0 — Remoção da página independente de transmissão

- removida a rota `/live/` e seus arquivos exclusivos de HTML, CSS, JavaScript e testes; a URL deixa de constar no sitemap;
- a Home permanece inalterada: carrossel de VODs Twitch/YouTube, links para as plataformas oficiais, status ao vivo e Hero continuam funcionando com os módulos e o Worker existentes;
- nenhuma página pública incorpora player ou chat de Twitch/YouTube; os visitantes reproduzem transmissões diretamente nas plataformas oficiais;
- Política de Privacidade atualizada para descrever o comportamento vigente e remover informações sobre embeds, carregamento sob demanda e preferências locais que pertenciam à página removida;
- o validador passa a exigir `frame-src 'none'` em todas as páginas e um teste de regressão garante a ausência da rota e dos endpoints de embed no frontend; documentação de arquitetura, operação Twitch, manutenção e README atualizadas;
- impacto: nenhum Worker, segredo, API, JSON editorial, sincronização Trello/Steam, ranking, layout global ou conteúdo das demais páginas foi alterado.

## V48.4.2 — Largura responsiva do player Twitch

- em telas de até 960 px, a página mede a largura útil do shell e do viewport: mantém as margens existentes quando o player já dispõe de 400 px; quando não dispõe, mas o viewport tem pelo menos 400 px, somente o vídeo se expande até as bordas, sem remover as margens do cabeçalho, chat ou demais painéis;
- quando o viewport tem menos de 400 px, o embed não é carregado e a orientação sugere girar o celular ou abrir a Twitch diretamente;
- o layout é reavaliado por `ResizeObserver`, `resize` e `orientationchange`; se o embed já foi autorizado na visita, é removido quando deixa de cumprir o mínimo e remontado quando volta a caber;
- novos testes cobrem os três modos (`contained`, `edge`, `external`) e garantem que o shell e as margens gerais não sejam alterados;
- impacto: somente `/live/` (CSS, JavaScript, modelo de layout, testes e cache-busters); nenhum Worker, JSON editorial, política de privacidade ou integração externa foi alterado.

## V48.4.1 — Conformidade dos embeds na página /live/

- `/live/` deixa de incorporar o player e o chat do YouTube e remove a IFrame Player API; a aba YouTube permanece e direciona ao canal oficial em nova guia/aplicativo. Não há integração com YouTube Data API nem credenciais Google Cloud;
- a CSP de `/live/` deixa de liberar scripts e frames do YouTube; somente os domínios oficiais necessários aos embeds Twitch permanecem autorizados;
- o player Twitch só é carregado quando a largura disponível é de pelo menos 400 px; em telas mais estreitas, a página mantém o acesso direto à Twitch. O chat toggle fica restrito à aba Twitch;
- a Política de Privacidade passa a descrever o comportamento atualizado; testes e validador verificam a ausência de embeds/API do YouTube e a dimensão mínima da Twitch;
- impacto: sem alteração de Worker, APIs, JSON editorial, integrações externas ou layout global. O YouTube continua acessível por link, mas sem player/chat incorporados.

## V48.4.0 — Página /live/ com player e chat da Twitch e do YouTube

- nova página `live/index.html` (`css/pages/live.css`, `js/pages/live/live-model.js`, `js/pages/live/live.js`):
  abas Twitch/YouTube, player e chat lado a lado no desktop (altura da janela, 16:9) e empilhados no celular;
- nada de terceiros carrega antes do clique em “Carregar a transmissão” (o clique vale só
  enquanto a página está aberta; só a última aba escolhida fica em `localStorage`, chave `kamyli:live-platform`); só um player existe
  por vez, trocar de aba desmonta o outro;
- Twitch: embeds oficiais com `parent` = host da página; espectadores vindos do Worker (`/twitch/live`);
- YouTube: embed por canal (`live_stream?channel=UC…`, sem chave de API) e IFrame Player API para ler o ID da
  live atual e abrir o chat (`live_chat?v=…&embed_domain=…`); o YouTube não mostra contagem de espectadores
  (exigiria a YouTube Data API, via Google Cloud);
- CSP: `/live/` é a única página com `frame-src` (Twitch e YouTube) e `script-src https://www.youtube.com`;
  as demais seguem com `frame-src 'none'` e o validador confere isso;
- desktop: modos de exibição **Compacto** (padrão: container de 1120px, margens 28/56, espaçamento 14px e
  cantos `--radius-card`, como as outras páginas; cabeçalho em uma linha), **Amplo** (até 1560px, usa a altura da
  janela) e **Teatro** (player no máximo da janela, chat estreito), mais o botão **Chat** para ocultar/mostrar;
  a escolha fica em `localStorage` (`kamyli:live-view`, `kamyli:live-chat`) e os controles só aparecem a partir
  de 961px (no celular o layout continua empilhado, com o player fixo);
- YouTube: só marca “ao vivo” quando o player confirma transmissão (`isLive` ou duração 0, e tocando/pausado/em
  buffer); canal offline também devolve um ID de vídeo e não conta como live;
- jogo e título da live vêm da Twitch (`gameName`/`title` do Worker) e valem para as duas abas, pois as
  transmissões são simultâneas; o texto entra por `textContent`, nunca como HTML;
- conformidade com os termos: no celular o player tem altura mínima de 300px (mínimo da Twitch) e fica fixo
  abaixo da barra superior ao rolar o chat; a cápsula flutuante “@ Redes” fica oculta em `/live/` para não
  cobrir player/chat (o YouTube proíbe cobrir o player); a Política de Privacidade passa a descrever o
  carregamento sob demanda de Twitch/YouTube e as chaves de `localStorage` das preferências de interface;
- `sitemap.xml` inclui `/live/`; novo `.github/tests/live-page.test.mjs`.
- impacto: nenhum contrato de JSON/Worker alterado; Helper (Editor) precisa de 1.0.7 para não remover
  `/live/` do sitemap.

## V48.3.78 — Contraste adaptativo da Agenda com véu mínimo

- novo `js/pages/agenda/agenda-contrast.js` (regras puras): para o topo e a base de cada card, escolhe texto claro ou escuro e calcula o menor véu que atinge 4,5:1 (teto de 0,40); capas que já têm contraste não recebem véu. A decisão usa percentil alto/baixo de luminância (pior pixel) e o véu aplicado, em vez da média;
- a adaptação vale nos temas claro e escuro (antes só no claro) e é reanalisada quando o card muda de tamanho;
- o véu padrão (sem análise, por CORS ou sem JS) ficou mais leve nos dois temas para a capa aparecer mais;
- `forced-colors` oculta a arte dos cards; novo teste `agenda-contrast.test.mjs`;
- `agenda.css` e `agenda.js` passam a `?v=48.3.78`; novo `agenda-contrast.js?v=48.3.78` com preload.

## V48.3.77 — Favicon adaptativo e contraste da Agenda

- o favicon passa a reutilizar `logo.webp` como máscara, preenchida pela cor `--primary-color` do tema ativo, seguindo o mesmo tratamento visual da logo da Navbar; a imagem é convertida em PNG no navegador e atualizada quando a preferência de tema muda;
- a conversão usa Canvas com CORS anônimo. Se a logo não carregar, o Canvas não estiver disponível ou a exportação falhar, os favicons originais (`favicon.webp`/`favicon.png`) continuam como fallback; `data:` foi liberado somente em `img-src` para permitir o ícone PNG gerado, sem ampliar `script-src`;
- na `/agenda/`, o véu claro foi reduzido para preservar as capas. O JavaScript analisa a luminosidade das regiões superior e inferior de cada arte e adapta separadamente os textos, sombras e selo de horário, sem modificar a imagem; falhas de CORS mantêm o contraste padrão;
- atualiza `agenda.css` para `?v=48.3.76` e `agenda.js` para `?v=48.3.70`; novo `js/core/favicon.js?v=48.3.77` em todas as páginas, com preload compartilhado e teste de regressão para tema, fallback e CSP.

## V48.3.72 — Quinas dos dias sem live na /agenda/

- a camada de desfoque dos cards "sem live" tinha `inset: -3px` sem raio: com Blur ligado o `backdrop-filter` vazava um quadrado claro para fora das quinas arredondadas e a borda parecia quebrada. Agora a camada fica dentro da borda, com raio de 22px; a borda desses cards também ficou um pouco mais visível (.28 → .40 no escuro, .32 → .42 no claro). `agenda.css` sobe para `?v=48.3.72`.

## V48.3.71 — Tema claro/escuro na página /agenda/

- o painel da agenda passa a seguir o tema do site: as cores viraram variáveis `--ag-*` em `.agenda-panel`; escuro continua idêntico ao anterior (conferido pixel a pixel) e o claro vale com `data-theme="light"` ou, sem preferência salva, quando o sistema não pede escuro. No claro o véu sobre a arte é claro e o texto escuro, para manter a leitura sobre qualquer capa;
- `agenda.css` sobe para `?v=48.3.71`.

## V48.3.70 — Carregamento paralelo e dia atual na Agenda do Home

- **desempenho:** a CSP declarada em `<meta>` fazia o Chromium deixar de descobrir antecipadamente os scripts do fim do `<body>`, e os 13–21 scripts de cada página eram baixados **um depois do outro**. Todas as páginas agora têm `<link rel="preload" as="script">` para os próprios scripts (mesma ordem; a execução não muda). Medido com latência simulada de 80 ms: Home pronta em ~1,8 s → ~0,8 s; página revelada em ~2,7 s → ~1,3 s. Com 150 ms: 4,5 s → 1,9 s;
- o loader não foi alterado: o mínimo de exibição (320 ms inicial / 240 ms na navegação) continua igual e, passado o mínimo, o reveal começa assim que o conteúdo está pronto;
- novo `.github/tests/script-preload.test.mjs` garante que o preload de cada página acompanhe seus scripts;
- **Home:** o card do dia em que a pessoa acessa o site ganha realce sutil na data (pílula suave e leve brilho no topo), além dos destaques já existentes nos dias com live. "Hoje" vem da data do aparelho do visitante (não do servidor), é refeito na virada do dia e ao voltar para a aba, e usa `aria-current="date"` e "(hoje)" para leitores de tela;
- ao abrir a Home, o carrossel da agenda rola sozinho (só na horizontal, sem mover a página) até o card de hoje quando ele não está visível; para assim que a pessoa interage e não roda na virada do dia;
- `home.js` e `home.css` sobem para `?v=48.3.70`; novo `.github/tests/agenda-today.test.mjs`.

## V48.3.69 — Página /agenda/

- nova página **`/agenda/`** com a semana publicada em `data/agenda.json`: sete dias de domingo a sábado (inclusive sem nenhuma live), painel com arte panorâmica própria e cards horizontais com a arte do jogo, na mesma composição do gerador de PNG do Discord;
- dia sem live usa o placeholder de `/jogos/` (superfície translúcida, halo e logo como máscara); o desfoque usa `--blur-card`, então respeita Blur desligado e modo leitura;
- arte por `steamAppId` **somente** a partir de `data/content/jogos-artwork.json` (nenhuma URL inventada); card usa `header` → `main-capsule` → `library-hero`, o fundo usa só `library-hero`/`library-hero-2x` e capas verticais nunca são promovidas; hosts limitados aos de imagem da Steam; sem arte, o card mantém o gradiente da marca;
- o fundo da semana é escolhido de forma determinística pelo início da semana entre os jogos elegíveis; Save-Data e perfil reduzido dispensam o fundo decorativo;
- o navegador não consulta Steam Web API nem Trello: apenas `/data/agenda.json` e `/data/content/jogos-artwork.json` (o manifesto é opcional);
- `data/content/navbar.json` e o fallback de `content.js`: o item **Agenda** passa a apontar para `/agenda/` (necessário para a navbar marcar a página como ativa). Efeito na Home: o clique nesse item abre a página em vez de rolar até a seção #agenda, e o scrollspy deixa de destacá-lo naquela seção;
- `content.js` sobe para `?v=48.3.69` (e o validador/testes separam `CONTENT_JS_VERSION` de `SETTINGS_VERSION`); navbar, footer, redes, tema, loader e demais scripts globais não mudaram;
- novos `js/pages/agenda/agenda-model.js` (puro, testável), `agenda.js`, `css/pages/agenda.css` e `.github/tests/agenda-page.test.mjs`; `/agenda/` entra no `sitemap.xml` e no validador.

## V48.3.68 — Datas da Agenda acompanham a semana atual

- corrige a Agenda sincronizada pelo Trello que atualizava as lives, mas deixava as **datas presas numa semana antiga**: `sync-agenda.mjs` só obtinha a semana da linha `Semana: AAAA-MM-DD` da descrição do quadro (ou das linhas `Data:` dos cards) e nunca da data de hoje, então, sem alguém reescrever essa linha toda semana, `data/agenda.json` continuava com os dias da semana anterior (ex.: lives atualizadas em 21/10 com datas de 20 a 26/09);
- novo `.github/scripts/agenda-week.mjs` (funções puras, testáveis): a semana publicada agora é, nesta ordem, (1) `Semana:` do quadro, **se for a semana atual ou futura**; (2) `Data:` dos cards, se alguma for da semana atual ou futura; (3) a **semana atual em America/Sao_Paulo** (domingo a sábado). Uma semana que já passou nunca é publicada: a linha `Semana:` antiga é ignorada com aviso, e `Data:` antiga em card é ignorada card a card. `Semana: automática` (ou apagar a linha) deixa tudo por conta da data de hoje; planejar a próxima semana com `Semana:` futura continua funcionando;
- `Data:` no dia errado da semana publicada (ou em semana posterior) continua barrando a publicação, preservando o último `data/agenda.json` válido;
- `sync-agenda.yml` ganha uma rodada extra **domingo 00:10 em São Paulo** (`10 3 * * 0`, UTC-3), para a semana virar logo depois da meia-noite em vez de esperar as 06:29; as rodadas das 06:29 e 18:29 continuam;
- **atualização manual:** o botão *Run workflow* (`workflow_dispatch`) já existia, mas não era documentado. Agora a execução mostra, no resumo da página do GitHub Actions, a semana publicada, a origem dela (`Semana:`, `Data:` ou automática), o número de lives e os avisos; os avisos também aparecem como anotações `::warning`;
- novos `.github/tests/agenda-week.test.mjs` (14 testes: fuso e virada de domingo, `Semana:` antiga/futura/automática, `Data:` antiga/atual/futura/mistura, e o `sync-agenda.mjs` de ponta a ponta com Trello e relógio simulados, incluindo o caso do quadro preso em 20/09) e `validate_agenda_week()` na validação de conteúdo; `node --check` de `agenda-week.mjs` nos dois workflows;
- sem mudança de HTML, CSS ou JavaScript do site: nenhum cache-buster muda.

## V48.3.67 — Destaque da engrenagem só com o painel aberto

- corrige o destaque da engrenagem de Configurações que podia ficar preso com o painel fechado: o preenchimento era compartilhado entre `:hover`, `:focus-visible` e `[aria-expanded="true"]`, então fechar pelo próprio botão (mouse em cima ou toque, que "gruda" o hover) ou com Esc (o foco volta ao botão) deixava a engrenagem destacada;
- agora **só** `.site-settings-toggle[aria-expanded="true"]` preenche o botão (`--button-bg`/`--button-text`); o foco de teclado mostra apenas o contorno (3 px), e o hover — restrito a `@media (hover: hover) and (pointer: fine)` — só realça a borda e levanta 1 px;
- `settings-placement.test.mjs` e `validate_settings_placement()` passam a falhar se hover, foco ou toque voltarem a alterar o fundo/cores de ação do botão, se o hover sair do `@media` de mouse ou se mais de uma regra preencher a engrenagem;
- atualiza o cache-buster de `css/core/navbar.css` para `48.3.67` nas 8 páginas.

## V48.3.66 — Configurações na barra superior

- move o botão de **Configurações** do rodapé para a barra superior, ao lado de "Apoiar", como um ícone de engrenagem (40 px no desktop, 38 px no celular): as pessoas deixam de descer a página inteira para trocar tema, modo leitura ou blur;
- novo `js/core/settings.js`: monta o botão no slot `#site-nav-settings-slot` (criado por `navbar.js` dentro de `.site-nav-actions`, antes do slot opcional de Apoiar, que pode ficar oculto via `navbar.json`) e o painel em `<body>`, fora de `.site-nav` (que usa `backdrop-filter`);
- o painel é fixo logo abaixo da barra, alinhado à borda direita do conteúdo no desktop e centralizado no celular; rola por dentro em telas baixas e ganhou superfície **opaca** (`--card-bg` composto sobre `--bg-color`), porque agora flutua sobre o texto da página; some durante o loader e a troca de página;
- no celular o painel se registra no controlador de overlays (`mobile-overlay.js`): Menu, Redes e Configurações nunca ficam abertos juntos e o botão Voltar do navegador fecha o painel sem sair da página; Esc, clique fora e o × continuam fechando, e o foco volta para a engrenagem;
- `footer.js` perde o widget de Configurações (e `uiPrefs`/`bindSettings`); `content.js` passa a aplicar os textos editoriais ao novo DOM (`applySettings`); ids renomeados de `footerSettings*`/`footerReadingStatus*` para `siteSettings*`/`siteReadingStatus*`;
- `settingsOpen` em `buttons.json` (e no fallback de `buttons.js`) vira botão só de ícone: `text` vazio + `ariaLabel` "Abrir configurações" (o validador e o Kamyli Editor passam a aceitar texto vazio para essa chave);
- adiciona `.github/tests/settings-placement.test.mjs` e `validate_settings_placement()` no validador; atualiza os pins de cache-buster para `48.3.66` (`navbar.js`, `settings.js`, `footer.js`, `content.js`, `buttons.js`, `global.css`, `navbar.css`, `reading.css`) nas 8 páginas; `preferences.js` continua em `48.3.64`.

## V48.3.65 — Correção dos botões no modo leitura

- corrige o contraste dos botões "Voltar ao início", "Uso de IA" e "Política de Privacidade" no modo leitura: a regra que dá cor e sublinhado aos links de texto também atingia os botões `.button` dentro de `.privacy-section`, deixando o botão primário com texto roxo sobre fundo roxo; agora ela usa `a:not(.button)` e os botões mantêm as próprias cores;
- reforça o contorno do botão vazado (`.button-outline`) com `--primary-text` no modo leitura (texto e contorno acima de 4,5:1 e 3:1 sobre o painel, nos dois temas);
- dá fundo sólido ao selo "Ver na Steam" no modo leitura, para o contraste do texto branco não depender da capa do jogo;
- adiciona testes de regressão em `reading-mode.test.mjs` (link de texto não atinge `.button`, contraste dos botões primário/vazado nos dois temas) e a mesma checagem no validador, que agora aceita qualquer `?v=` de `reading.css` nos artigos gerados pelo editor e só fixa a versão nas 8 páginas do site;
- atualiza o cache-buster de `css/core/reading.css` para `48.3.65` nas 8 páginas.

## V48.3.64 — Modo leitura

- adiciona o **modo leitura** ao site inteiro (Configurações → Leitura): superfícies 100% opacas, sem blur e sem a arte decorativa de fundo, com mais contraste de texto/bordas nos temas claro e escuro, entrelinha/peso de leitura, coluna na medida de ~68 caracteres e links de texto sempre sublinhados;
- permite escolher o tamanho do texto (padrão, grande, maior) escalando o `rem` do site; o modo leitura é uma preferência explícita (`kamyli:ui-reading` e `kamyli:ui-reading-size`) e nunca é ligado automaticamente;
- ligar o modo leitura desliga o blur com o motivo `reading` sem apagar a escolha manual de blur, que volta ao desligar a leitura; as opções de blur ficam desabilitadas enquanto a leitura está ligada;
- o bootstrap inline do `<head>` aplica `data-reading`/`data-reading-size` antes da primeira pintura (sem flash) nas 8 páginas, com o hash CSP atualizado;
- novo `css/core/reading.css`, carregado por último em todas as páginas, sem `!important`, sem `backdrop-filter` e com tokens próprios (`--reading-*`);
- artigos gerados pelo editor local ganham o atalho "Modo leitura" (`data-reading-toggle`) no topo, sincronizado com `aria-pressed`;
- textos novos em `data/content/interface.json` (`configuracoes.leitura*`) com fallback espelhado em `js/core/content.js`;
- adiciona `.github/tests/reading-mode.test.mjs` (contraste AA/AAA dos tokens, bootstrap idêntico e com hash correto, `preferences.js`, atalho, textos) e checagens equivalentes no validador; os cache-busters de `preferences.js`, `footer.js` e `content.js` foram atualizados para `48.3.64`.

## V48.3.63 — Hardening e limites da CI

- adiciona `timeout-minutes` explícito aos três jobs: 10 minutos para validação e 20 minutos para as sincronizações editoriais de Jogos/Agenda;
- fixa `actions/checkout` v4.2.2 pelo SHA completo `11bd71901bbe5b1630ceea73d27597364c9af683`, evitando referência mutável por tag nos workflows;
- desabilita persistência de credenciais no checkout somente-leitura da validação e cancela execuções antigas da mesma ref quando uma validação nova começa;
- mantém os syncs editoriais serializados e não canceláveis, preservando rebase/push seguro;
- troca a lista manual de testes por descoberta automática de `.github/tests/*.test.mjs` e adiciona uma suíte dedicada para proteger os contratos da CI.

## V48.3.62 — Autenticação administrativa e OAuth endurecidos

- restringe `?key=` exclusivamente a `/oauth/authorize`; rotas `/debug/*` passam a aceitar somente `Authorization: Bearer`;
- exige pelo menos 32 caracteres em `OAUTH_SETUP_TOKEN` e introduz `OAUTH_STATE_SECRET` separado, também com mínimo de 32 caracteres, para a assinatura HMAC do state;
- atualiza o OAuth Streamlabs para state v2 e registra nonce temporário no KV por 10 minutos, consumido no callback antes da troca do `code`;
- preserva tokens Streamlabs existentes no KV e documenta a ordem segura de configuração/deploy;
- adiciona testes automatizados para Bearer-only em debug, mínimo dos segredos, separação de chaves e consumo único do state.

## V48.3.61 — Fallback e timeout do cliente API

- limita o fallback `workers.dev` a falhas de transporte/timeout; respostas HTTP 4xx/5xx do domínio principal passam a ser devolvidas como erro sem repetir a mesma requisição no host de contingência;
- mantém o `AbortController` ativo até `response.json()` terminar, permitindo interromper também um corpo que trave depois de os headers já terem chegado;
- trata JSON inválido como erro da resposta recebida, sem mascará-lo com fallback para outro host;
- atualiza o cache-buster de `api.js` na Home e em Doações e adiciona testes dedicados do cliente API à CI.

## V48.3.60 — Segurança de URLs e retenção local do ranking

- centraliza a validação de URLs HTTP(S) em `KamyliSanitize.safeHttpUrl()` e faz Créditos, Footer, Steam e links da Twitch passarem pelo helper antes de chegar a `href`;
- restringe links de Steam a HTTPS em `store.steampowered.com` e links vindos da Twitch a HTTPS em `twitch.tv`/`www.twitch.tv`, mantendo thumbnails remotas apenas em HTTPS;
- mantém o cache `kamyli-ranking-cache-v4` com TTL de 30 minutos, mas agora agenda remoção proativa em todas as páginas e revalida expiração em `pageshow`, foco, visibilidade e mudanças de storage;
- faz `ranking.js` notificar cada gravação/remoção do cache para que o temporizador global seja rearmado sem depender de nova visita a `/doacoes/`;
- atualiza a Política de Privacidade e a documentação para descrever corretamente a retomada após suspensão do navegador e adiciona testes de regressão para URLs e retenção.

## V48.3.59 — Acessibilidade semântica de navegação e resultados

- adiciona “Pular para o conteúdo” nas oito páginas, apontando diretamente para o `<main>` focável sem alterar os IDs já usados por Artes, Blog e Jogos;
- adiciona os utilitários globais `.skip-link` e `.sr-only`, com foco visível, tokens de ação AA e respeito aos estados bloqueantes do loader;
- remove `aria-live` das grades inteiras de Artes e Jogos e cria regiões `role="status"` curtas para anunciar somente a quantidade de resultados;
- faz filtros e busca anunciarem contagens como “1 arte encontrada”/“12 jogos encontrados”, evitando releitura completa das grades por leitores de tela;
- adiciona `.github/tests/accessibility-semantics.test.mjs` à CI para proteger skip links, alvos focáveis e regiões live reduzidas.

## V48.3.58 — Contraste AA em superfícies de ação

- separa a cor de marca dos fundos de botões por meio de `--button-bg`, `--button-bg-hover` e `--button-text`;
- mantém branco sobre rosa escuro no tema claro e usa texto escuro sobre rosa claro no tema escuro, garantindo contraste WCAG AA para texto normal;
- aplica os novos tokens aos CTAs, filtros/abas ativos, seletores, controles do rodapé, carrosséis e botão Apoiar, sem alterar títulos, ícones e detalhes decorativos;
- troca textos pequenos de marca que não atingiam 4,5:1 no tema claro para `--primary-text`;
- adiciona `.github/tests/color-contrast.test.mjs` à CI para calcular contraste e proteger os componentes primários contra regressão.

## V48.3.57 — Fail-safe e latência do loader

- adiciona um fail-safe inline de 6 s em todas as páginas para liberar conteúdo, interação e rolagem caso `loader.js` não carregue ou falhe antes do reveal;
- impede que um `loader.js` tardio ressuscite o overlay depois de o fail-safe já ter liberado a página e cancela o timer quando o fluxo normal assume o reveal;
- reduz o mínimo do loader inicial de 500 ms para 320 ms, preservando o teto de 2,5 s e os timings próprios da navegação interna;
- atualiza o cache-buster do loader e os hashes CSP do bootstrap inline em todas as páginas;
- adiciona `.github/tests/loader-failsafe.test.mjs` à CI para verificar o fail-safe, CSP e contratos de timing.

## V48.3.56 — Robustez do Worker

- envolve o roteamento HTTP em tratamento global de exceções, devolvendo JSON `500` com CORS e `Cache-Control: no-store` em vez de erro 1101 sem cabeçalhos úteis;
- protege o callback OAuth contra resposta de token com JSON inválido;
- limita a paginação de doações da Streamlabs a 50 páginas e detecta cursor `before` sem progresso, falhando antes de qualquer persistência parcial;
- passa a renovar VODs da Twitch após 20 h, mantendo o snapshot público/KV válido por no máximo 24 h e eliminando a janela diária esperada de 503 entre expiração e próximo Cron;
- envia `Vary: Origin` em todas as respostas com CORS restrito, inclusive para requisições sem origem permitida;
- adiciona `.github/tests/worker-robustness.test.mjs` à CI para cobrir erro global, CORS, paginação e janela de VODs.

## V48.3.55 — Ledger atômico do ranking

- introduz `ledger:v1` como fonte primária do estado do ranking (`lastId`, mês, totais geral e mensal) em uma única chave KV, eliminando avanço parcial entre totais e cursor de deduplicação;
- migra automaticamente das chaves legadas somente após uma consulta bem-sucedida à Streamlabs e mantém essas chaves como espelhos de compatibilidade, sem apagá-las nesta versão;
- deriva `ranking:monthly` e `ranking:allTime` em toda sincronização bem-sucedida com `putKVIfChanged`, permitindo autorreparo no cron seguinte se um snapshot falhar depois do commit do ledger;
- trata `ledger:v1` inválido de forma fail-closed, sem recuar silenciosamente para estado legado possivelmente obsoleto;
- expande a suíte do Worker para 14 testes, incluindo migração, prioridade do ledger, commit fail-closed, reparo dos espelhos e retry sem dupla contagem após falha de snapshot.

## V48.3.54 — Testes automatizados do Worker e ranking

- adiciona uma suíte `node:test` sem dependências externas para exercitar diretamente a lógica real de `workers.js` em memória, sem alterar o módulo publicado em produção;
- cobre virada mensal em `America/Sao_Paulo`, parsing de datas, ordenação Top 5, anonimização, deduplicação entre sincronizações, reset mensal, paginação e falhas fechadas da API/JSON;
- integra a suíte ao workflow `Validate public site` e faz o validador exigir tanto o arquivo de testes quanto sua execução na CI;
- estabelece uma rede de segurança antes da futura migração atômica do estado do ranking.

## V48.3.53 — Ranking mensal no fuso de Brasília

- calcula a chave mensal do ranking em `America/Sao_Paulo`, em vez de UTC, para que a virada ocorra à meia-noite de Brasília;
- aplica o mesmo critério tanto ao mês corrente quanto à data de cada doação durante a sincronização;
- protege o contrato no validador para impedir regressão silenciosa para `getUTCFullYear()`/`getUTCMonth()` ou remoção do timezone explícito.

## V48.3.52 — Estado assíncrono do ranking e diálogo da Galeria

- mantém o ranking na aba atualmente selecionada quando a resposta da API/cache chega, em vez de forçar novamente “Este mês”;
- durante a carga, trocar entre “Este mês” e “Todos os tempos” preserva o estado “Carregando ranking...” em vez de exibir uma lista vazia como se não houvesse doações;
- invalida carregamentos full antigos da Galeria quando o diálogo é fechado ou uma nova obra assume o estado, impedindo que uma imagem atrasada sobrescreva título/legenda de outra obra;
- atualiza cache-busters de `ranking.js`/`artes.js` e adiciona contratos de regressão ao validador.

## V48.3.51 — Consistência de doações, loader de Jogos e SEO runtime

- alinha o fallback estático do Pixie ao valor editorial atual de R$ 1,00 e remove do HTML o aviso legado de mínimo de R$ 6,00;
- valida na CI que descrições e aviso estáticos de Doações repetem `data/content/doacoes.json`, evitando nova divergência entre fallback e conteúdo carregado;
- faz `/jogos/` sinalizar `KAMYLI_PAGE_CONTENT_READY` ao concluir `init()`, inclusive em falha tratada, permitindo que o loader libere a página sem esperar o teto de 2,5 s;
- impede `applyRuntimeSeo()` de usar os metadados da Home como fallback em páginas sem entrada própria, preservando os títulos e descriptions estáticos de Jogos, Privacidade e Uso de IA;
- atualiza os cache-busters dos scripts alterados e adiciona contratos de regressão ao validador.

## V48.3.50 — Hotfix: alinhamento dos controles do Blog

- reorganiza a barra de ferramentas do Blog para seguir a mesma ordem visual da Galeria: tags/filtros à esquerda e busca + seletor à direita no desktop;
- no mobile, mantém a faixa de tags antes dos controles de busca, preservando a mesma hierarquia da Galeria;
- não altera filtros, pesquisa, dropdown, rolagem horizontal, conteúdo editorial ou comportamento responsivo existente.

## V48.3.49 — Hotfix: estado aberto e scroll de Redes

- mantém `@ Redes` com a superfície `--card-bg` quando aberto, evitando que `--primary-soft` translúcido + blur deixe o gatilho visualmente lavado;
- indica o estado aberto por borda primária e halo suave, preservando as cores do `@` e do rótulo;
- troca o fechamento externo de `click` para `pointerdown`, fazendo um gesto de scroll iniciado fora do popup fechá-lo antes que a página role;
- mantém links internos, exclusão mútua com Menu, Voltar/Escape, History API e desktop inalterados.

## V48.3.48 — Hotfix: Menu oculto durante o loader

- oculta toda a camada mobile do Menu enquanto `site-loading-pending`, `site-loading-visible`, `site-navigation-loading` ou `site-page-leaving` estiver ativo;
- replica no drawer, que vive fora de `.site-nav`, o mesmo contrato de visibilidade já usado por `@ Redes`;
- usa `visibility: hidden` e `pointer-events: none` além de opacidade zero, impedindo que gatilho, backdrop ou faixa de swipe recebam interação durante o carregamento;
- não altera o comportamento normal do drawer, Redes ou Navbar desktop.

## V48.3.47 — Hotfix: Redes não reabre na Home

- torna o estado de Menu/Redes no History API estritamente temporário e vinculado ao documento atual, impedindo que `socials` seja restaurado após reload, navegação ou retorno via BFCache;
- limpa qualquer marcador de overlay herdado de versões anteriores na inicialização e ao sair/restaurar a página;
- preserva `history.state` quando a Home altera apenas o hash da seção, evitando apagar o estado do controlador durante navegação interna;
- mantém Voltar do Android, Escape, exclusão mútua Menu/Redes e restauração de foco da V48.3.46.

## V48.3.46 — Polimento coordenado de Menu e Redes no mobile

- adiciona `mobile-overlay.js` como controlador único das camadas temporárias mobile, garantindo que apenas `Menu` ou `Redes` possa ficar aberto por vez;
- unifica o comportamento do botão/gesto Voltar, `Escape`, troca entre overlays e restauração de foco sem acumular entradas artificiais no histórico;
- converte `@ Redes` de `<details>` autônomo para popup controlado, com `aria-expanded`, `inert` e animação curta de opacidade/deslocamento;
- harmoniza os estados abertos de `Menu` e `Redes` com `--primary-soft`, mantendo dimensões/safe areas equivalentes e sem hover persistente em touch;
- oculta temporariamente os dois gatilhos quando um campo de texto abre o teclado virtual e reduz significativamente a viewport;
- preserva drawer por gesto, backdrop, foco confinado no Menu, navbar desktop e comportamento editorial existentes.

## V48.3.45 — Hotfix: drawer mobile sem cabeçalho e integrado ao Voltar

- remove do drawer mobile o cabeçalho visual `Menu` e o botão `×`, reduzindo carga visual sem retirar os demais meios de fechamento;
- mantém fechamento por swipe para a esquerda, toque no backdrop e `Esc`, com foco inicial transferido para o primeiro link do drawer;
- integra a abertura do drawer ao histórico do navegador: no Android/navegador, o botão ou gesto `Voltar` fecha primeiro o drawer antes de navegar para a página anterior;
- consome a entrada temporária do histórico antes de executar links do drawer, evitando uma etapa fantasma ao voltar;
- preserva acessibilidade com `role="dialog"`, `aria-modal` e `aria-label="Navegação principal"`, além de `inert` quando fechado.

## V48.3.44 — Drawer mobile refinado, ícones e gestos

- reduz o drawer para `clamp(248px, 74vw, 288px)`, mantendo uma faixa visível do site e proporção mais natural para rótulos curtos;
- posiciona o drawer explicitamente abaixo da Navbar mobile, removendo a separação superior redundante e mantendo apenas a borda lateral;
- agrupa os links no topo com espaçamento constante e mantém `Apoiar` fixo no rodapé, sem distribuir itens verticalmente em telas altas;
- aproxima os links do estilo da Navbar desktop: sem bordas individuais, fundo transparente e destaque suave apenas em ativo/foco/hover;
- adiciona SVGs genéricos locais para Lives, Artes, Blog, Jogos, Regras e Créditos e usa fallbacks visuais apenas no drawer mobile; ícones editoriais continuam tendo prioridade;
- adiciona gesto pela faixa de 24 px da borda esquerda para abrir e swipe do drawer para a esquerda para fechar, acompanhando o dedo com painel/backdrop e preservando scroll vertical;
- mantém botão `Menu`, `@ Redes`, teclado, foco, `prefers-reduced-motion`, safe areas, conteúdo editorial e Navbar desktop.

## V48.3.43 — Navegação mobile em drawer lateral

- substitui a caixa flutuante do `Menu` por um drawer retrátil que desliza da lateral esquerda, com largura responsiva de até 320 px e backdrop sobre o conteúdo;
- mantém a lista de páginas rolável e o CTA `Apoiar` fixo no rodapé, agora com alvos de toque de 48 px;
- adiciona cabeçalho próprio com botão de fechar, fechamento por backdrop/Escape/seleção, foco inicial e ciclo de Tab dentro do drawer;
- bloqueia o scroll do documento enquanto o drawer está aberto e respeita `prefers-reduced-motion` e a preferência global de blur;
- preserva `@ Redes` como popup rápido e corrige a exclusão mútua para que abrir Redes feche o drawer;
- mantém Header mobile, animação do título, conteúdo editorial e Navbar desktop inalterados.

## V48.3.42 — Hotfix: rótulos completos no Menu mobile

- troca o layout interno dos links do Menu de Grid para Flex, evitando que rótulos caiam na coluna fixa de 24 px quando o ícone está `hidden`;
- mantém ícones visíveis ao lado do texto quando existirem e permite que o rótulo use todo o espaço restante quando o ícone estiver oculto;
- preserva largura integral dos botões, alinhamento à esquerda, truncamento apenas quando realmente faltar espaço, CTA `Apoiar` fixo e Navbar desktop.

## V48.3.41 — Hotfix: itens do Menu ocupam a largura útil real

- corrige a regra da V48.3.40 que mirava `.site-nav-item`, wrapper que não existe no markup da Navbar;
- aplica a geometria diretamente aos links filhos de `.site-nav-links`, com `justify-self: stretch`, largura inline de 100% e sem `max-width`;
- mantém lista e rodapé com o mesmo recuo lateral de 8 px, fazendo os botões comuns e `Apoiar` compartilharem as mesmas bordas úteis;
- preserva painel de 220 px, alinhamento esquerdo, scroll interno, título animado, comportamento Android/Brave e Navbar desktop.

## V48.3.40 — Hotfix: largura útil dos itens do Menu mobile

- restaura o painel `Menu` para 220 px de largura-base, mantendo limite responsivo pela viewport;
- força a grade rolável e cada `.site-nav-item` a ocupar toda a largura útil do painel, eliminando o aspecto de botões estreitos/centralizados;
- mantém a margem interna de 8 px, fazendo os botões comuns acompanharem a mesma geometria lateral do CTA `Apoiar`;
- preserva alinhamento esquerdo, animação do título, rodapé fixo, comportamento Android/Brave e Navbar desktop.

## V48.3.39 — Hotfix: proporção do Menu e alinhamento do título mobile

- reduz o painel `Menu` mobile para a mesma largura-base de `@ Redes` e usa a mesma grade `ícone + texto`, deixando a escala dos controles coerente;
- força os rótulos dos itens do Menu a permanecerem alinhados à esquerda, com truncamento seguro quando necessário;
- alinha novamente à esquerda o título contextual entre as divisórias de Logo e Apoiar, mantendo cor, tamanho, truncamento e animação vertical da V48.3.38;
- mantém `Apoiar` fixo no rodapé do Menu, agora com a mesma altura-base dos demais itens, sem alterar Navbar desktop ou o contrato editorial.

## V48.3.38 — Menu mobile refinado e título animado

- harmoniza a escala do botão/painel `Menu` com `@ Redes`, incluindo dimensões, cartões internos, ícones, bordas e estados de interação;
- separa o painel mobile em uma área de navegação rolável e um rodapé fixo, mantendo uma representação sincronizada de `Apoiar` sempre acessível no fim do Menu;
- centraliza novamente o título contextual no topo e preserva as divisórias visuais entre Logo, título e Apoiar;
- anima verticalmente a troca do título entre seções e, ao navegar pela Navbar entre páginas, transporta temporariamente o título anterior via `sessionStorage` para completar a transição no destino;
- mantém `navbar.json` funcional mesmo com os nós mobile fora de `.site-nav`, respeita `prefers-reduced-motion`, preserva o workaround de viewport para Chromium/Brave Android e não altera a Navbar de desktop.

## V48.3.37 — Hotfix: Menu mobile no viewport e título contextual

- corrige no Chromium/Brave Android o botão `Menu` que podia aparecer junto ao topo porque `backdrop-filter` da Navbar cria um containing block para descendentes com `position: fixed`;
- move, somente no breakpoint mobile, o gatilho e o painel de Menu para uma camada irmã da Navbar, mantendo os mesmos nós/links e restaurando-os à estrutura desktop ao sair do breakpoint;
- preserva blur da Navbar, safe areas, fechamento Menu/Redes, Escape, clique externo, navegação editorial, estado ativo e todas as rotas/seções existentes;
- altera o título contextual mobile para rosa, maior e alinhado à esquerda entre Logo e Apoiar, com `ellipsis` para não deslocar o CTA;
- atualiza cache-buster e CI da Navbar para proteger a correção.

## V48.3.36 — Navegação mobile por menu flutuante

- substitui apenas no mobile a antiga faixa horizontal rolável por um botão flutuante `Menu` no canto inferior esquerdo, reaproveitando os mesmos links e a mesma ordem editorial da Navbar;
- reorganiza o topo mobile para `Logo / título da página atual / Apoiar`, mantendo o CTA no slot superior quando `apoioFixoNoFim: true` e preservando o modo livre quando `false`;
- mantém `@ Redes` flutuante à direita e torna Menu/Redes mutuamente exclusivos, com fechamento por seleção, clique externo, Escape e mudança para viewport desktop;
- preserva scroll animado/estabilizado das seções da Home, estado ativo, transições, links externos, ícones/URLs editoriais, safe areas, teclado, touch e `prefers-reduced-motion`;
- mantém desktop/tablet largo com a Navbar tradicional e atualiza cache-busters, documentação e CI para proteger o novo contrato responsivo.

## V48.3.35 — Hotfix: estado touch do botão de redes no Android

- corrige o gatilho mobile `@ Redes` que podia permanecer visualmente translúcido após toque em navegadores Chromium/Brave no Android por causa de `:hover` persistente;
- restringe o efeito de hover do gatilho a dispositivos que realmente suportam hover e ponteiro fino, sem alterar o hover de desktop;
- mantém o estado aberto/foco do botão sobre a superfície `--card-bg`, preservando borda de destaque e legibilidade enquanto o menu está aberto;
- adiciona `touch-action: manipulation` e remove o highlight de toque do WebKit/Chromium para estabilizar a resposta visual sem JavaScript adicional;
- atualiza cache-buster do CSS social e amplia a CI para impedir o retorno do hover mobile global.

## V48.3.34 — Hotfix: posição do dock social e clareza no mobile

- move o dock social de desktop/tablet da direita para a esquerda da viewport, preservando safe area, posição fixa e independência da geometria do conteúdo;
- move os tooltips para o lado interno do conteúdo, à direita do dock, e ajusta o microdeslocamento de hover/foco para acompanhar a nova lateral;
- substitui no mobile o glyph ambíguo de compartilhamento por uma cápsula textual `@ Redes`, mantendo o menu expansível nativo e o `aria-label` editorial;
- preserva fechamento por Escape/clique externo, navegação por teclado, `prefers-reduced-motion`, links editoriais e z-index abaixo da Navbar/listboxes;
- atualiza cache-busters, documentação e CI para impedir regressão à lateral direita ou ao ícone de compartilhamento no gatilho mobile.

## V48.3.33 — Redes sociais globais editoriais

- centraliza as redes sociais em `data/content/redes.json`, com ordem, nome, URL, ícone e visibilidade editoriais;
- adiciona um dock vertical fixo para desktop/tablet e um botão expansível nativo no mobile, disponível em todas as páginas públicas;
- remove a lista social hardcoded do Hero para evitar duplicidade visual e manter uma única fonte editorial global;
- amplia a biblioteca segura de ícones com Twitch, TikTok, X, Instagram, Discord e o glyph genérico de compartilhamento, sem aceitar SVG/HTML bruto no JSON;
- mantém links externos em HTTPS, `noopener noreferrer`, foco por teclado, fechamento por Escape/clique externo e `prefers-reduced-motion`;
- mantém o dock abaixo da Navbar/listboxes no empilhamento e oculta o componente durante loader/transição de página;
- amplia CI, documentação e cache-busters para proteger o novo contrato editorial e garantir o carregamento do componente em todas as páginas públicas.

## V48.3.32 — Paginação editorial de Jogos

- altera a página de Jogos de 12 para 15 cards por página;
- adiciona `data/content/jogos-config.json` com `jogosPorPagina`, permitindo alterar a quantidade editorialmente sem editar JavaScript ou sincronizar Trello/Steam;
- valida `jogosPorPagina` como inteiro entre 1 e 60 e mantém fallback resiliente de 15 no frontend caso a configuração não possa ser carregada;
- faz busca, filtros e paginação reutilizarem o mesmo valor editorial, preservando o limite visual de até cinco botões numéricos;
- atualiza cache-buster, documentação e CI para impedir o retorno do limite fixo legado de 12 jogos.

## V48.3.31 — Manutenção: fallbacks, CI, Agenda, sync e privacidade de mídia

- sincroniza os fallbacks embutidos de Navbar e Blog em `js/core/content.js` com `navbar.json`/`config.json` e faz a CI exigir paridade exata, evitando retorno silencioso de ordem, link ou placeholder antigos quando um JSON editorial falhar;
- torna o conteúdo interno da Agenda focável somente quando houver overflow vertical real, inclusive com uma única live longa, recalculando após render, resize e carregamento de fontes sem alterar a altura fixa de 210 px;
- serializa `Sync games from Trello` e `Sync agenda from Trello` no mesmo grupo editorial e adiciona `git pull --rebase` antes do push, reduzindo colisões entre commits automáticos sem force push;
- inclui `sync-jogos.mjs` nos checks explícitos de sintaxe da CI e nas validações do próprio workflow de Jogos;
- aplica `referrerPolicy = "no-referrer"` às imagens e ao preload da Galeria e documenta na Política de Privacidade que hosts editoriais externos ainda podem receber metadados de rede necessários à entrega do arquivo;
- remove `lastmod` manual do `sitemap.xml`, amplia a CI para canonicals/indexação de Jogos, Privacidade e Uso de IA e rejeita URLs obsoletas ou `lastmod` não automatizado;
- corrige a documentação do ranking para deixar explícito que cache local expirado é removido, nunca reutilizado como fallback;
- endurece a agregação interna do ranking com objetos sem protótipo, evitando colisões de chaves especiais em identificadores de exibição autodeclarados;
- atualiza cache-busters dos JavaScripts alterados e a matriz de manutenção/validação.

## V48.3.30 — Hotfix: aviso Steam expansível e alinhamento da Navbar

- transforma o aviso local da Steam abaixo da Agenda em um disclosure nativo `<details>`/`<summary>`, mantendo `Dados e ícones da Steam · Aviso legal` sempre visível;
- preserva integralmente o texto de disponibilidade/garantias, limitação de responsabilidade e independência/não afiliação dentro da área expansível;
- usa interação nativa acessível por teclado, sem JavaScript adicional e sem alterar a geometria dos cards da Agenda;
- corrige o posicionamento horizontal da Navbar após a aplicação assíncrona da ordem editorial de `navbar.json`, realinhando o item ativo depois de `kamyli:global-ui-ready`;
- evita que Artes/Galeria, Blog e Jogos abram com a Navbar centralizada na posição fallback anterior ao reordenamento;
- atualiza os cache-busters públicos da Navbar, as regras de manutenção e a validação arquitetural para impedir regressões.

## V48.3.29 — Hotfix: aviso Steam na Agenda

- adiciona um aviso compacto imediatamente abaixo da Agenda para cobrir os ícones e dados de jogos provenientes da Steam sem depender de o visitante abrir a página de Jogos;
- informa apresentação conforme disponível/sem garantias, limitação de responsabilidade na extensão permitida pela lei e independência/não afiliação com Valve/Steam;
- mantém o aviso fora dos cards e das lives individuais para preservar a geometria de 210 px e evitar repetição visual;
- atualiza somente o CSS/cache-buster e a validação necessários para tornar o aviso um requisito de manutenção da Home.

## V48.3.28 — Hotfix: ícones da Steam na Agenda

- troca a miniatura vertical da Library Capsule na Agenda por um ícone quadrado oficial da Steam, mantendo as capas verticais exclusivamente na página de Jogos;
- enriquece `data/content/jogos.json` com `icon` opcional derivado de `community_icon` nos metadados oficiais da Steam, sem expor novas credenciais no frontend;
- faz o sincronizador da Agenda reutilizar somente esse ícone pelo `SteamAppID:`, sem realizar chamadas próprias à Steam e sem duplicar cache;
- mantém compatibilidade transitória com `agenda.json` anterior, mas deixa de renderizar a capa vertical antiga na Home após a migração;
- reduz a mídia da Agenda para 48 × 48 px, preservando o hotfix de altura fixa de 210 px e removendo o ícone visualmente caso o asset externo falhe;
- atualiza validação, documentação, privacidade e cache-busters da Home para o novo asset compacto.

## V48.3.27 — Hotfix: tamanho estável dos cards da Agenda

- fixa os cards da Agenda na altura visual original de 210 px, evitando que um dia com várias lives aumente a altura dos demais cards do carrossel;
- move o conteúdo excedente para rolagem vertical interna, mantendo cabeçalho, largura e geometria do carrossel estáveis;
- mantém a região com múltiplas lives acessível por teclado e preserva capas, ordem cronológica, click + arrasta, touch e scroll-snap existentes;
- atualiza apenas os cache-busters da Home afetados pelo hotfix.

## V48.3.26 — Agenda no Trello e múltiplas lives por dia

- adiciona sincronização independente da Agenda por GitHub Actions usando um quadro Trello dedicado, sem chamadas à API do Trello feitas pelo navegador;
- usa sete listas de dias da semana e um card por live, permitindo zero, uma ou várias transmissões no mesmo dia;
- introduz o campo aditivo `lives` em cada dia de `data/agenda.json`, preservando `temLive`, `horario`, `titulo`, `descricao` e `plataformas` como espelho da primeira live para compatibilidade com Helpers antigos;
- mantém o frontend compatível com o JSON legado sem `lives` e passa a exibir várias lives dentro do mesmo card diário, em ordem cronológica e com fallback para a ordem do Trello;
- permite `Semana: YYYY-MM-DD` e `Observacao:` na descrição do quadro, além de `Horario:`, `Plataformas:`, `Descricao:`, `Data:` e `SteamAppID:` opcionais/estruturados nos cards, com validação estrita antes de qualquer commit;
- quando `SteamAppID:` é informado, reutiliza exclusivamente a Library Capsule oficial já resolvida em `data/content/jogos.json`, sem fazer uma segunda consulta à Steam e sem duplicar cache/credenciais; a ausência de capa não impede a publicação da live;
- exibe a capa opcional ao lado da live na Agenda, inclusive quando há várias transmissões no mesmo dia, usando `loading=lazy` e `referrerpolicy=no-referrer`;
- adiciona o workflow `Sync agenda from Trello`, reutiliza `TRELLO_API_KEY`/`TRELLO_TOKEN` e lê o quadro pela Repository Variable `TRELLO_AGENDA_BOARD_ID`;
- atualiza README, regras de manutenção, validação CI, cache-busters da Home e Política de Privacidade para refletir a nova sincronização server-side.

## V48.3.25 — Migração: catálogo de Jogos com Steam Web API

- remove o SteamGridDB da sincronização e substitui a identificação automática pelo método documentado `IStoreService/GetAppList` da Steam Web API;
- usa `STEAM_WEB_API_KEY` apenas no GitHub Actions e envia a chave pelo header `x-webapi-key`, sem expô-la no frontend ou em URLs/logs;
- mantém `SteamAppID:` na descrição do Trello como override autoritativo para títulos ambíguos ou com nome editorial diferente;
- migra o cache de artwork para V3, preservando somente associações já confirmadas com Steam App ID e asset oficial e descartando dependências/proveniência do SteamGridDB;
- mantém somente Library Capsules oficiais da Steam, tentando caminhos determinísticos antes do fallback de metadados para assets modernos com hash;
- atualiza o workflow, a Política de Privacidade e o aviso da página Jogos para a arquitetura Steam-only e adiciona os avisos de disponibilidade/garantia e não afiliação previstos nos termos da Steam Web API.

## V48.3.24 — Hotfix: Library Capsules modernas da Steam

- passa a consultar os metadados oficiais de assets da Steam antes do caminho CDN legado, suportando Library Capsules recentes armazenadas em caminhos versionados/hash;
- prefere a variante vertical 2x quando publicada e mantém `library_600x900_2x.jpg`/`library_600x900.jpg` como fallback para jogos no formato legado;
- preserva a política de usar somente assets originais da Steam, sem voltar a selecionar grids comunitários do SteamGridDB;
- invalida apenas falhas antigas de `no-original-steam-portrait` para que jogos afetados sejam reavaliados na próxima sincronização, sem limpar todo o cache;
- permite ignorar somente um ano editorial final, como `(2026)`, durante a identificação automática, preservando integralmente o nome exibido vindo do Trello;
- amplia a validação de `jogos.json` para aceitar somente Library Capsules oficiais nos hosts/caminhos esperados da Steam.

## V48.3.23 — Hotfix: Steam App ID gratuito pela descrição do Trello

- substitui o override por Custom Field pago por uma linha opcional `SteamAppID: 123456` na descrição do card do Trello;
- o marcador da descrição continua tendo prioridade sobre a resolução automática pelo nome e alimenta tanto **Ver na Steam** quanto a tentativa de capa vertical original;
- aceita `SteamAppID`/`Steam App ID` sem diferenciar maiúsculas e minúsculas, mas rejeita valores inválidos ou IDs conflitantes e mantém o fallback automático nesses casos;
- remove a consulta a `/customFields` e `customFieldItems`, reduzindo uma chamada ao Trello e eliminando a dependência de Campos Personalizados;
- a descrição completa do card nunca é publicada em `jogos.json` nem registrada nos logs; somente o App ID validado é utilizado.

## V48.3.22 — Hotfix: fade sem recorte nos filtros

- substitui as camadas de degradê sobrepostas das faixas de Jogos, Blog e Galeria por máscaras de borda aplicadas diretamente ao conteúdo rolável, eliminando o recorte retangular visível sobre superfícies translúcidas;
- mantém as setas laterais flutuantes e contextuais sem reservar espaço quando somem;
- torna o realce do filtro selecionado autocontido no próprio botão, com sombra compacta e anel interno, preservando legibilidade sem depender de uma sombra espalhada sob o fade;
- preserva click + arrasta, touch/trackpad, teclado, animações e `prefers-reduced-motion`, sem alterar busca, paginação ou integrações externas.

## V48.3.21 — Hotfix: fades dos filtros, Steam App ID no Trello e privacidade

- transforma as setas laterais de Jogos, Blog e Galeria em controles sobrepostos, sem reservar espaço quando uma direção deixa de estar disponível;
- adiciona degradês contextuais nas extremidades das faixas para indicar conteúdo oculto sem recorte brusco entre tag e seta;
- amplia o respiro vertical das faixas para preservar por completo a sombra do chip selecionado e mantém click + arrasta, touch, teclado e `prefers-reduced-motion`;
- permite usar o Custom Field opcional `Steam App ID` do Trello como override prioritário por card, mantendo a resolução automática pelo nome quando o campo estiver ausente, vazio ou inválido;
- usa o App ID informado no Trello para o link **Ver na Steam** e para a capa vertical original quando ela existir, sem publicar outros Custom Fields no JSON;
- atualiza a Política de Privacidade para explicar a sincronização server-side de Jogos e o carregamento direto de capas pela infraestrutura da Steam com `no-referrer`;
- corrige o aviso da página Jogos para refletir que o SteamGridDB auxilia a identificação, enquanto as capas exibidas são assets originais da Steam.

## V48.3.20 — Hotfix: sombras e setas dos filtros horizontais

- amplia o respiro interno das faixas de filtros para que a sombra do chip selecionado não seja recortada;
- adiciona setas laterais contextuais em Jogos, Blog e Galeria, exibidas somente quando há mais filtros ocultos naquela direção;
- as setas rolam apenas a própria faixa horizontal e desaparecem quando não há overflow, preservando o layout quando todos os filtros cabem;
- mantém click + arrasta com mouse/caneta, touch nativo, teclado, seleção animada e `prefers-reduced-motion`;
- aplica o mesmo padrão visual e funcional às listas de Jogos, tags do Blog e categorias da Galeria;
- não altera busca, paginação de Jogos, cards, Trello, Steam, Worker nem dados editoriais.

## V48.3.19 — Hotfix: filtros móveis e click + arrasta

- corrige a faixa horizontal de filtros de Jogos, Blog e Galeria para preservar respiro interno dos chips, evitando que bordas/realces sejam cortados nas extremidades;
- reforça a contenção de largura do painel de ferramentas no mobile e evita que a própria faixa horizontal desloque/alargue o layout da página;
- substitui `scrollIntoView()` dos chips por rolagem horizontal local, mantendo o item escolhido visível sem movimentar ancestrais ou a viewport;
- aplica às três faixas o mesmo padrão de click + arrasta com mouse/caneta usado em Lives e Agenda, preservando touch nativo, teclado e clique comum;
- suprime o clique imediatamente após um arraste para impedir seleção acidental de tag/categoria;
- não altera busca, paginação, cards, Trello, Steam, Worker nem dados editoriais.

## V48.3.18 — Hotfix: filtros roláveis, paginação compacta e transições

- mantém categorias/listas de Jogos em uma única linha horizontal rolável, impedindo que o painel de ferramentas cresça verticalmente quando o Trello ganha novas listas;
- aplica o mesmo padrão aos filtros de tags do Blog e de categorias da Galeria, preservando consistência visual entre as três páginas;
- limita o seletor de Jogos a cinco números visíveis por vez: primeira e última página permanecem fixas, enquanto as páginas intermediárias acompanham a posição atual;
- acrescenta setas de página anterior/próxima nas laterais, desabilitadas quando não há navegação possível, e reticências para indicar saltos entre faixas;
- adiciona uma transição curta ao trocar categoria/tag ou página, além de realce suave no controle selecionado, sempre respeitando `prefers-reduced-motion`;
- em telas menores, filtros e busca continuam ocupando linhas próprias e a paginação fica mais compacta para evitar estouro horizontal;
- não altera dados editoriais, cards, Worker ou integrações externas.

## V48.3.17 — Hotfix: resolução Steam e paginação de Jogos

- desacopla `steamAppId`/`steamUrl` da existência de capa: jogos identificados com segurança na Steam passam a exibir **Ver na Steam ↗** mesmo quando usam o placeholder;
- mantém o Original Steam Asset somente quando a cápsula vertical oficial está disponível, sem reintroduzir grids comunitários;
- torna o link Steam mais perceptível e acessível dentro da sobreposição do card;
- limita a grade a 12 jogos por página e adiciona paginação local abaixo dos cards, respeitando busca e filtros sem novas chamadas externas;
- ao alterar busca ou categoria, retorna à página 1; o seletor some quando há no máximo uma página de resultados.

## V48.3.16 — Hotfix: cards de Jogos e link Steam

- aproxima os cards de `/jogos/` da linguagem visual da Galeria, com borda/sombra, elevação discreta e zoom suave da capa;
- move título e categoria/lista para uma sobreposição no rodapé da imagem com gradiente/sombra, preservando legibilidade;
- remove a borda interna do placeholder, mantendo apenas o fallback visual integrado ao site;
- publica `steamUrl` somente quando a sincronização já confirmou um `steamAppId`, e exibe **Ver na Steam** apenas nesses casos;
- mantém Trello, Original Steam Assets, Worker e demais páginas sem mudanças de contrato ou comportamento.

## V48.3.15 — Hotfix: assets originais e placeholder de Jogos

- deixa de publicar automaticamente grids comunitários do SteamGridDB: a busca passa a servir somente para confirmar uma correspondência Steam exata e inequívoca;
- usa a cápsula vertical `library_600x900.jpg` da Steam CDN quando o título também possui uma correspondência exata e única na loja Steam; na ausência de confirmação ou do asset original, mantém o jogo sem imagem;
- invalida o cache de artwork V48.3.14 para impedir que grids comunitários já resolvidos continuem sendo reutilizados;
- substitui o emoji genérico do fallback por um placeholder integrado ao design do site, usando tokens existentes e a marca já hospedada em `assets.kamylisumire.com`;
- não altera Trello, Navbar, Worker, Blog, Galeria, Ranking nem contratos editoriais alheios à página Jogos.

## V48.3.14 — Jogos das Lives

- adiciona `/jogos/` sem alterar o sistema visual global, reutilizando Navbar, footer, tokens, glass, preferências e padrões de acessibilidade existentes;
- troca somente o destino do item **Jogos** da Navbar para a nova página interna;
- adiciona sincronização somente-leitura Trello → `jogos.json` via GitHub Actions, com listas/cards dinâmicos e preservação de ordem;
- usa SteamGridDB apenas como enriquecimento visual, com cache, filtros 600×900/estático/sem NSFW/humor, fallback local e sem expor chaves no frontend;
- mantém o Worker fora do fluxo de Jogos e inclui validações de contrato na CI.

## V48.3.11 — Hotfix: nomes longos no ranking

- impede identificadores de exibição muito longos de aumentarem a largura do card de ranking ou da página;
- reforça a contenção horizontal em `.ranking-list` e `.ranking-item` e torna `.ranking-name` explicitamente encolhível com `flex: 1 1 0` + `width: 0`;
- preserva o nome completo no DOM e exibe visualmente `...` quando o espaço disponível termina, sem alterar valor, posição ou dados recebidos da API;
- atualiza o cache-buster de `ranking.css` para `48.3.11` e adiciona guarda de CI contra regressão de overflow.

## V48.3.10 — Hotfix: blur contínuo sob a borda externa

- corrige Galeria e Blog para que a borda externa de 2 px participe da mesma superfície com `backdrop-filter`, eliminando trechos da moldura que ainda mostravam o fundo sem desfoque;
- mantém `.artes-tools`/`.blog-tools` sem `backdrop-filter` para preservar a arquitetura sem Backdrop Root ancestral, mas torna a borda original transparente e move borda + vidro para o `::before`, que passa a usar `inset: -2px`;
- preserva o raio externo de 24 px, sombra, transparência, portal do seletor, filtros, busca e preferência **Blur desligado**;
- atualiza os cache-busters de `artes.css` e `blog.css` para `48.3.10` e fortalece a CI para impedir que a moldura volte a ficar fora da superfície desfocada.

## V48.3.9 — Hotfix visual da moldura de busca

- corrige a geometria do fundo translúcido dos painéis de ferramentas da Galeria e do Blog: `::before` passa de `inset: 2px` para `inset: 0`, eliminando o recuo duplo que fazia a borda parecer maior que a caixa;
- preserva `border-radius`, blur, transparência, stacking e o portal do seletor **Buscar em**, sem alterar comportamento de busca, tags ou dados editoriais;
- atualiza os cache-busters de `artes.css` e `blog.css` para `48.3.9` e a CI passa a exigir `inset: 0` nas duas superfícies.

## V48.3.8 — Privacidade LGPD e retenção do ranking

- identifica publicamente a responsável pelo tratamento como **Kamyli Souza** (nome social) e estabelece `contato@kamylisumire.com` como canal de privacidade e exercício de direitos, sem expor e-mail pessoal de destino, nome civil, endereço ou telefone;
- reescreve `/privacidade/` a partir do mapa técnico de dados: infraestrutura, preferências locais, ranking, créditos editoriais, provedores externos, transferências internacionais, retenção, direitos LGPD, segurança e incidentes;
- esclarece que LivePix/Pixie processam a contribuição fora do site e que o ranking usa um **identificador de exibição autodeclarado e não autenticado** + valor acumulado; documenta que Pixie possui ranking público nativo e LivePix oferece alertas/integrações de exibição, reforçando a expectativa contextual sem tratar os termos de terceiros como consentimento específico ao ranking deste site; textos iguais podem ser agregados sem provar que pertencem à mesma pessoa;
- transforma os 30 minutos do cache local do ranking em limite real de retenção: cache vencido é apagado, não há fallback expirado e a chave `v3` é removida ao carregar a nova `v4`, preservando a economia de API dentro da janela válida;
- mantém no card do ranking apenas um aviso contextual curto, com link para a Política de Privacidade; a explicação completa sobre identificador não verificado, contestação/personificação e pedidos internos fica centralizada na Política e no procedimento de governança;
- preserva o SEO condicional de Blog e Galeria sem forçar indexação: rotas vazias permanecem `noindex, follow` e fora do sitemap, e a CI passa a exigir `index, follow` somente quando houver conteúdo editorial público;
- adiciona `docs/PRIVACIDADE-RANKING.md` com o procedimento interno simplificado de moderação e atendimento, e amplia a CI para impedir regressão da política, do canal de contato, da semântica de identidade, do hard TTL e do aviso junto à funcionalidade.

## V48.3.7 — Hardening de segurança, contraste AA e indexação condicional

- remove `unsafe-inline` da CSP e autoriza apenas os blocos inline atuais por hashes SHA-256; a CI recalcula os hashes a partir dos bytes reais e bloqueia atributos `style=`/`on*=` incompatíveis com essa política;
- adiciona `--primary-text` para texto normal no tema claro, preservando `--primary-color` em fundos, bordas, ícones e títulos grandes;
- mantém a hierarquia cromática dos títulos principais de Home, Galeria e Blog sem escurecimento desnecessário;
- endurece `twitch-live.js` para aceitar thumbnail apenas quando o valor é string HTTPS;
- deixa `/artes/` e `/blog/` em `noindex, follow` e fora do sitemap enquanto não houver conteúdo público; a CI exige automaticamente `index, follow` + sitemap quando surgir a primeira arte ou o primeiro post publicado;
- remove os patches V48.3.5/V48.3.6 já incorporados que haviam ficado como resíduos na raiz;
- atualiza cache-busters dos assets CSS/JS alterados e documentação de manutenção.

## V48.3.6 — Hotfix: carregamento e observers sem perder navegação por seção

- reduz reaplicações de DOM: o observer editorial reage apenas à montagem de Navbar, Footer e diálogo externo, em vez de qualquer `childList` do documento;
- torna a ordenação da Navbar idempotente, evitando `appendChild()` quando links/slot Apoiar já estão na posição correta;
- filtra o observer de botões para reagir apenas quando novos elementos `[data-button-key]` são realmente inseridos;
- mantém integralmente `runAfterSiteReveal`, `hashchange`, scrollspy e estabilização de seção, preservando links diretos como `/#creditos`;
- reduz o mínimo do loader inicial para 500 ms e o fallback para 2500 ms, remove Agenda e decode do fundo do caminho crítico e rebaixa o preload do fundo para prioridade baixa;
- não altera contratos editoriais, JSONs, Workers, Helpers ou comportamento de navegação interna.

## V48.3.5 — Hotfix: menu de busca fora da Backdrop Root

- corrige definitivamente o blur do drop-down **Buscar em** da Galeria e do Blog movendo o menu aberto temporariamente para `document.body`;
- posiciona o menu por `getBoundingClientRect()`, acompanha resize/scroll e devolve o nó ao wrapper original ao fechar, preservando ARIA e teclado;
- torna campo/menu mais translúcidos e reforça blur/saturação sem alterar os tokens globais de tema;
- mantém **Blur desligado** sem `backdrop-filter` e com superfície `--card-bg`;
- atualiza cache-busters, Design System e CI sem alterar dados editoriais.

## V48.3.4 — Hotfix: blur real nos seletores de busca

- corrige Galeria e Blog para que o `backdrop-filter` dos seletores e menus não fique limitado pela Backdrop Root do `glass-panel` externo;
- move o blur visual do painel de ferramentas para uma camada `::before`, preservando fundo, borda e stacking sem bloquear os filtros descendentes;
- usa `--nav-bg` nos seletores/menus enquanto o blur está ativo e reforça `--card-bg` quando o usuário desliga o blur;
- atualiza cache-busters, Design System e validação arquitetural.

## V48.3.3 — Hotfix: seletores de busca e cabeçalho do Blog

- corrige o drop-down **Buscar em** da Galeria e do Blog para ancorar o menu ao controle do valor selecionado, evitando desalinhamento causado pelo rótulo lateral;
- preserva o componente customizado, ARIA, teclado, stacking e identidade visual já estabelecidos;
- faz o título principal do Blog usar `--primary-color`, seguindo a hierarquia cromática da Galeria e do restante do site;
- atualiza cache-busters, Design System e validação arquitetural sem alterar arquivos editoriais ou contratos dos Helpers.

## V48.3.2 — Hotfix: slot histórico real do CTA Apoiar

- corrige `apoioFixoNoFim: true` para restaurar o slot dedicado à direita, em vez de apenas colocar Apoiar por último no grupo central;
- mantém `apoioFixoNoFim: false` com reordenação livre via `ordem`;
- usa um único nó do CTA e o move entre o wrapper fixo e `.site-nav-links`;
- atualiza validação, documentação e cache-busters para V48.3.2.

## V48.3.1 — Hotfix: Apoiar fixo opcional na Navbar

- adiciona `apoioFixoNoFim` a `data/content/navbar.json`; quando `true` (ou ausente por compatibilidade), o CTA **Apoiar** é renderizado por último, preservando sua posição histórica à direita;
- quando `apoioFixoNoFim: false`, **Apoiar** volta a obedecer integralmente a posição declarada em `ordem`;
- os demais oito itens continuam totalmente reordenáveis e o CTA mantém seu estilo visual;
- mantém `version: 2` e não altera as nove chaves estáveis, URLs, ícones ou estrutura DOM da Navbar;
- atualiza validação, documentação e o cache-buster de `content.js` para V48.3.1.


## V48.3.0 — Ordem editorial da Navbar

- adiciona `ordem` a `data/content/navbar.json`, mantendo as nove chaves estáveis e permitindo reorganizar todos os itens, inclusive **Apoiar**;
- o runtime normaliza a ordem, ignora duplicatas/chaves desconhecidas em fallback e completa itens ausentes com a ordem padrão antes de reorganizar o DOM;
- o CTA Apoiar passa a participar do mesmo fluxo horizontal de `.site-nav-links`, preservando seu estilo visual e permitindo qualquer posição;
- mantém `version: 2`, `texto`/`icone`/`url`, Blog permanente e compatibilidade de leitura com dados V48.2.0 sem `ordem`;
- atualiza validação, documentação e cache-busters de Navbar para V48.3.0.


## V48.2.0 — Navbar editorial completa e Blog sempre visível

- evolui `data/content/navbar.json` para `version: 2`; cada item da navbar passa a ter `texto`, `icone` e `url` editáveis, mantendo chaves estáveis para Início, Lives, Agenda, Artes, Blog, Jogos, Regras, Créditos e Apoiar;
- move o botão **Apoiar** para o mesmo contrato da navbar e remove a dependência de `navbarSupport` em `data/content/buttons.json`;
- usa somente a biblioteca interna de ícones SVG construída por código (`button-icons.js`), sem adicionar assets gráficos locais; URLs editoriais aceitam caminhos internos iniciados por `/` ou HTTP(S);
- mantém links externos em nova aba e preserva o aviso global de saída; links da Home continuam usando scroll/scrollspy quando a URL configurada aponta para uma seção da Home;
- torna o Blog permanentemente visível: o link permanece na navbar, a seção da Home exibe o estado vazio quando não há posts e `/blog/` permanece no sitemap mesmo com zero publicações;
- adiciona `data/content/home-cards.json` como contrato de composição da Home: os sete cards nativos podem ser reordenados, ocultados/exibidos, alternados entre `compacto` e `grande` e usar as variantes `padrao`, `suave` ou `destaque`;
- permite adicionar até 17 cards `personalizado` além dos sete nativos (máximo de 24 cards), com eyebrow, título, descrição, ícone allowlisted, alinhamento e CTA interno/HTTP(S), sem HTML/SVG bruto, CSS arbitrário ou assets gráficos;
- mantém os conteúdos dos cards nativos em seus JSONs existentes; `home-cards.json` controla composição/apresentação, evitando duplicar contratos de Hero, Lives, Agenda, Blog, Regras, Créditos e Apoio;
- substitui a composição fixa da Home por uma grade editorial responsiva de duas colunas: `grande` ocupa toda a largura, `compacto` ocupa uma coluna e ambos voltam a largura total no mobile;
- atualiza CI, documentação e cache-busters para proteger os contratos V48.2.0;
- esta versão altera contratos editoriais e requer Helpers Web/Desktop compatíveis com `navbar.json` v2 e `home-cards.json` v1.

## V48.1.4 — Hotfix do painel externo da busca do Blog

- completa a paridade visual com a Galeria aplicando `glass-panel` ao bloco `.blog-tools`, para que filtros de tags, seletor **Buscar em** e campo textual compartilhem o mesmo fundo translúcido;
- padroniza padding, gap, margem inferior, alinhamento e comportamento mobile do painel externo com `.artes-tools`;
- mantém o drop-down customizado, filtros de tags, lógica de busca e campos editoriais introduzidos anteriormente;
- atualiza somente o cache-buster de `blog.css` para `v=48.1.4`; `blog.js` permanece em `v=48.1.3`;
- reforça Design System e validação para impedir que o Blog volte a exibir controles soltos sem o painel compartilhado;
- não modifica `data/blog/*`, `data/content/*`, schemas editoriais, Worker/KV ou contratos consumidos pelos Helpers.

## V48.1.3 — Hotfix de paridade visual da busca do Blog

- padroniza a busca por campo do Blog com o componente visual já adotado pela Galeria: mesmo desenho de superfície, borda, radius, foco, drop-down e estados de seleção;
- substitui o `<select>` nativo do Blog pelo mesmo padrão acessível de `listbox`/`option`, com navegação por teclado, fechamento por `Escape`/clique externo e chevron/check desenhados apenas em CSS;
- simplifica o campo textual do Blog para a mesma linguagem visual da Galeria, removendo o wrapper/ícone de busca exclusivo que produzia uma aparência divergente;
- protege o menu do Blog contra sobreposição por painéis subsequentes com stacking explícito em `.blog-tools`;
- documenta em `DESIGN-SYSTEM.md` que Galeria e Blog devem manter paridade visual nos controles de busca por campo, preservando campos editoriais e filtros próprios de cada página;
- atualiza cache-busters de `blog.css` e `blog.js` para `v=48.1.3`;
- não modifica `data/blog/*`, `data/content/*`, schemas editoriais, Worker/KV ou contratos consumidos pelos Helpers.

## V48.1.2 — Hotfix de empilhamento do drop-down da Galeria

- corrige o drop-down **Buscar em** que podia aparecer atrás dos cards/imagens da masonry;
- eleva o `stacking context` de `.artes-tools` acima de `.artes-grid`, necessário porque o `backdrop-filter` de `.glass-panel` cria um contexto de empilhamento próprio;
- mantém `overflow: visible` no painel de ferramentas para o menu poder ultrapassar seus limites visuais sem corte;
- atualiza somente o cache-buster do CSS da Galeria para `v=48.1.2`; o JavaScript continua em `v=48.1.1` porque não foi alterado;
- não modifica nenhum arquivo editorial, schema, Worker/KV ou contrato consumido pelos Helpers.

## V48.1.0 — Busca por campo na Galeria e no Blog

- adiciona escopo explícito de busca sem alterar os schemas editoriais: na Galeria, os campos são Todos, Artista, Título, Categoria e Tags; no Blog, Todos, Título, Resumo e Tags;
- aceita prefixos diretamente no texto (`artista:`/`artist:`, `titulo:`, `categoria:`, `tag:`/`tags:` na Galeria; `titulo:`, `resumo:`, `tag:`/`tags:` no Blog), com precedência sobre o seletor visual;
- a comparação ignora maiúsculas/minúsculas e acentos e usa somente metadados já existentes, sem exigir campos novos em `data/content/artes.json`, `data/blog/posts.json` ou no front matter.

*Entrada reconstruída a partir da documentação técnica (`docs/ARQUITETURA.md`, `docs/VALIDACAO.md`), pois não havia registro desta versão no changelog.*

## V48.1.1 — Refinamento visual da Galeria e documentação

- substitui o `<select>` nativo do escopo de busca da Galeria por um drop-down acessível próprio, desenhado apenas com HTML/CSS/JS e os tokens visuais já existentes; nenhum SVG, PNG, logo ou outro asset gráfico é adicionado;
- preserva os mesmos valores de busca (`todos`, `artista`, `titulo`, `categoria`, `tags`) e a precedência dos prefixos textuais introduzida na V48.1.0;
- simplifica os cards da grade: a preview exibe somente título e artista, removendo categoria e data da sobreposição;
- move categoria, data e tags para o dialog da obra, junto ao crédito já existente, mantendo a imagem full carregada apenas sob demanda;
- reforça `validate-content.py` para proteger o drop-down customizado, o cache-buster V48.1.1 e a separação entre metadados da preview e detalhes do dialog;
- sincroniza README, AGENTS, DESIGN-SYSTEM e documentação de arquitetura/produção/validação com o comportamento atual;
- não modifica `data/content/artes.json`, `data/blog/*`, schemas editoriais, Worker/KV, endpoints ou contratos dos Helpers.

## V48.0.2 — Hardening de segurança (sem mudança funcional esperada)

- adiciona `Content-Security-Policy` via `<meta http-equiv>` às páginas HTML públicas atuais, restringindo fontes de script/estilo/conexão, bloqueando objetos e frames carregados pela página e preservando apenas os hosts já usados pelo frontend; `frame-ancestors` não é declarado porque exige cabeçalho HTTP, e `upgrade-insecure-requests` é deliberadamente omitido para preservar desenvolvimento/testes locais via HTTP sem reduzir a segurança do deploy HTTPS atual;
- `workers.js`: `isAdminAuthorized` passa a usar `crypto.subtle.timingSafeEqual`, disponível no runtime Cloudflare Workers, sem retorno antecipado apenas por diferença de comprimento; rotas, payloads e forma de fornecer o token permanecem inalterados;
- extrai `escapeHtml` para `js/core/sanitize.js` (`window.KamyliSanitize.escapeHtml`) e mantém consumidores com falha explícita caso a dependência não tenha sido carregada;
- amplia `.github/scripts/validate-content.py` para exigir CSP nas páginas HTML versionadas, impedir `frame-ancestors` e `upgrade-insecure-requests` em meta CSP, garantir `sanitize.js` antes de `footer.js`, impedir o retorno de implementações duplicadas de `escapeHtml` e verificar o hardening timing-safe do Worker;
- não modifica `data/content/artes.json`, o contrato `preview`/`imagem`, conteúdo editorial, endpoints, payloads, OAuth, KV, CORS ou frequências de sincronização;
- o patch V48.0.2 é independente e não adiciona/remove patches históricos ou outros artefatos de processo do repositório.

## V48.0.1 — Preview otimizada da Galeria

- evolui `data/content/artes.json` para `version: 2`, separando `preview` (imagem leve usada na grade) de `imagem` (arquivo em alta qualidade usado no lightbox);
- a grade passa a baixar somente `preview`, com `loading="lazy"` e o mesmo loader visual do site; a imagem em alta qualidade só é solicitada quando a obra é aberta;
- o lightbox abre imediatamente com a preview já disponível e exibe o loader Kamyli enquanto a versão full é carregada, fazendo a troca ao concluir;
- mantém fallback de runtime para entradas V48.0 sem `preview`, evitando quebra visual durante uma migração, embora o validador V48.0.1 exija os dois campos;
- atualiza contrato editorial, documentação e validação sem alterar outras páginas, navbar, footer ou `workers.js`.
- inclui `.github/scripts/migrate-artes-v2.py` para migrar instalações V48.0 sem sobrescrever obras já cadastradas; o patch incremental não modifica diretamente `data/content/artes.json`.

## V48.0 — Galeria de Artes

- adiciona a nova página pública `/artes/`, integrada ao design system atual, com Navbar e Footer compartilhados e sem duplicação manual de componentes;
- adiciona `data/content/artes.json` como fonte editorial da galeria, com metadados da página e lista de obras contendo ID, título, artista, crédito opcional, URL HTTPS da imagem, texto alternativo, data, categoria, tags e dimensões opcionais;
- organiza imagens de proporções variadas em grade fluida estilo masonry, preservando a proporção original e exibindo informações sobrepostas na base com gradiente/sombra para contraste;
- reutiliza o mesmo símbolo visual do loader global (`.site-loader-logo`) durante o carregamento individual das imagens, com tratamento de erro e `loading=lazy`;
- adiciona filtros por categoria, busca textual e visualização ampliada em dialog nativo, mantendo créditos externos sujeitos ao aviso global de links externos;
- adiciona `Artes` à Navbar compartilhada e ao conteúdo editorial de `navbar.json`, sem alterar o conteúdo das demais páginas;
- adiciona SEO/canonical/Open Graph/JSON-LD próprios para `/artes/` e inclui a rota no `sitemap.xml`;
- amplia `validate-content.py` para validar o contrato de `artes.json`, URLs HTTPS, IDs únicos, datas, tags, dimensões e arquivos obrigatórios da nova página;
- a galeria permanece 100% estática no frontend: imagens externas não usam Worker, KV, Twitch ou Streamlabs.
- sincroniza `README.md`, `AGENTS.md`, `DESIGN-SYSTEM.md`, `docs/ARQUITETURA.md`, `docs/PRODUCAO.md`, `docs/VALIDACAO.md` e `data/content/README.md` com a arquitetura e o contrato editorial da Galeria V48.0.

## V47.4.8 — Correções estruturais e cobertura de validação

- corrige os caminhos locais de assets em `/privacidade/` e `/uso-de-ia/`, que agora resolvem `../assets`, `../css` e `../js` corretamente a partir das páginas aninhadas;
- amplia `validate-content.py` para validar referências locais de toda página HTML versionada, incluindo páginas institucionais e futuros artigos estáticos, e passa a exigir as rotas institucionais como arquivos públicos;
- inclui `/privacidade/` e `/uso-de-ia/` no conjunto obrigatório do `sitemap.xml`;
- amplia os gatilhos do GitHub Actions para qualquer HTML, Markdown editorial do Blog e `workers.js`;
- adiciona `node --check workers.js` à CI, cobrindo explicitamente a sintaxe do backend além dos scripts em `js/**`;
- sincroniza `AGENTS.md`, `README.md` e documentação operacional com a arquitetura vigente de Blog em `data/blog/*`;
- documenta a tolerância intencional de até 2 minutos do Twitch Live, mantendo o código V47.4.7 como fonte de verdade e sem regredir o código para o valor documental anterior;
- não altera endpoints, payloads, OAuth, KV, cache, frequências de sincronização, frontend funcional ou Helpers.

## V47.4.7 — Otimização de quota sem alteração funcional

- mantém as frequências operacionais existentes: Streamlabs e status ao vivo da Twitch continuam na janela de aproximadamente 10 minutos, a validação do App Access Token da Twitch permanece em intervalos menores que 1 hora (50 min) e os VODs continuam com atualização mínima de 24 horas;
- torna o roteamento do Worker explícito: somente `/` atende o ranking e caminhos desconhecidos passam a responder `404` antes de qualquer leitura do KV, impedindo scanners/bots de consumirem duas leituras de ranking por URL inválida;
- restringe o Worker a `GET` e `OPTIONS` nas rotas HTTP existentes; outros métodos respondem `405` sem acessar integrações ou KV;
- adiciona `caches.default` ao ranking e a `/twitch/videos`, com cache keys canônicas sem query string, preservando os payloads públicos e reduzindo leituras repetidas do KV por data center; `/twitch/live` mantém o cache de 60 s já existente;
- preserva os mesmos cabeçalhos/contratos públicos do ranking, Twitch Live e Twitch VOD para o frontend;
- deduplica a gravação de mensagens de erro recorrentes no KV, trocando writes repetidos por uma leitura de comparação quando a mensagem não mudou;
- consolida o estado OAuth da Streamlabs em `tokens:streamlabs_state`, reduzindo três leituras recorrentes para uma; a primeira leitura após o deploy aceita e migra automaticamente `tokens:access`, `tokens:refresh` e `tokens:expires_at`;
- consolida token, expiração e última validação da Twitch em `twitch:app_access_token_state`, mantendo validação oficial a cada 50 min e retry único após Helix `401`; as chaves V47.4.6 continuam aceitas para migração automática;
- consolida login/ID do canal em `twitch:user_state`; as chaves V47.4.6 continuam aceitas até o TTL original terminar, sem renová-lo artificialmente, preservando o limite de 24 h para resolução do canal;
- mantém KV como snapshot persistente, não move Twitch/Streamlabs para polling por visitante e não altera o Helpers;
- deixa preparada uma arquitetura mais resistente a tráfego elevado sem adicionar R2 ou nova dependência nesta versão.

## V47.4.6 — Robustez do status ao vivo da Twitch

- corrige a janela de atualização do status ao vivo: o Cron continua em 10 minutos, mas `syncTwitchLiveIfDue()` passa a aceitar uma tolerância de até 2 minutos para compensar a latência entre o disparo agendado e a gravação de `checkedAt`, evitando que um ciclo seja pulado e a consulta real caia para aproximadamente 20 minutos;
- centraliza chamadas Helix em um helper com retry único: se `/users`, `/videos` ou `/streams` responder `401`, o Worker invalida o App Access Token, obtém e valida um token novo e repete a mesma chamada uma única vez; um segundo `401` limpa novamente o token e a operação falha normalmente;
- mantém inalterados os TTLs, o cache público, o Hero, o frontend e a frequência recomendada do Cron (`*/10 * * * *`);
- não adiciona variáveis de ambiente nem exige nova autorização da Streamlabs.

**Cloudflare:** manter somente o Cron de 10 minutos (`*/10 * * * *`). O trigger legado de 30 minutos é redundante e deve permanecer removido.

## V47.4.5 — Conformidade das APIs Twitch e Streamlabs

- adiciona `state` assinado por HMAC ao OAuth da Streamlabs e valida o valor no callback, reduzindo risco de CSRF sem criar estado temporário no KV;
- o `state` usa `OAUTH_SETUP_TOKEN` apenas como chave de assinatura, expira em 10 minutos e não expõe o segredo na URL;
- adiciona validação periódica do App Access Token da Twitch em `https://id.twitch.tv/oauth2/validate`; tokens novos são validados imediatamente e tokens reutilizados são revalidados em janelas de 50 minutos, mantendo margem para a exigência horária da Twitch;
- registra `twitch:app_access_token_validated_at` no KV e expõe o estado da validação em `/debug/status`; respostas `401` do Helix também invalidam imediatamente o token local para impedir reutilização;
- `twitch:user_id` e `twitch:user_login` passam a expirar automaticamente após 24 horas e são resolvidos novamente por `helix/users` quando necessário;
- CORS deixa de usar `*` como fallback implícito: sem `ALLOWED_ORIGINS`/`ALLOWED_ORIGIN`, o Worker permite por padrão apenas `https://kamylisumire.com` e `https://www.kamylisumire.com`; wildcard continua possível apenas quando configurado explicitamente;
- a Política de Privacidade esclarece que miniaturas da Twitch podem ser carregadas diretamente da infraestrutura da plataforma pelo navegador;
- atualiza documentação e validação automatizada para os novos invariantes de OAuth, retenção e CORS.

**Compatibilidade:** tokens Streamlabs já existentes continuam válidos e não exigem nova autorização apenas por causa deste patch. Na próxima autorização manual, o fluxo deve ser iniciado novamente por `/oauth/authorize` para que o callback receba o novo `state`. As variáveis existentes do Cloudflare permanecem compatíveis.

## V47.4.4 — Âncoras estáveis após carregamento assíncrono

- corrige a abertura direta de URLs com hash, como `/#creditos`, `/#regras`, `/#agenda` e `/#lives`, quando seções anteriores mudam de altura durante o carregamento assíncrono;
- a navegação inicial aguarda `kamyli:site-revealed` antes de calcular a posição final da seção, com fallback temporizado caso o evento não seja emitido;
- após o scroll, `navbar.js` estabiliza temporariamente a âncora com `ResizeObserver` e verificações leves, recalculando o offset quando Hero, Lives, imagens ou outros conteúdos alteram o layout;
- a estabilização é cancelada imediatamente se o usuário usar roda do mouse, toque, ponteiro ou teclas de rolagem, evitando disputar o controle da página;
- adiciona tratamento de `hashchange` para mudanças de âncora realizadas depois que a Home já está carregada;
- durante a estabilização, o scrollspy mantém o destino selecionado para não alternar a navbar enquanto o layout ainda está se acomodando;
- atualiza o cache-buster de `js/core/navbar.js` para `?v=47.4.4` em todas as páginas públicas que carregam a navbar.

## V47.4.3 — Status ao vivo da Twitch e Hero dinâmico

- adiciona `GET /twitch/live`, que lê somente um snapshot no KV e nunca consulta a Twitch durante a visita do usuário;
- adiciona `/debug/twitch-live-sync`, protegido por `OAUTH_SETUP_TOKEN`, com `?force=1` opcional para diagnóstico manual;
- consulta `helix/streams` no máximo uma vez a cada 10 minutos e reutiliza o mesmo App Access Token e `user_id` já usados pela integração de VODs;
- grava o status ao vivo em um único snapshot `twitch:live` com TTL de 30 minutos e considera o dado indisponível após 20 minutos sem atualização válida;
- usa `caches.default` por 60 segundos em `/twitch/live`, reduzindo leituras repetidas do KV no mesmo data center sem transformar visitas em chamadas à Twitch;
- otimiza `syncDonations()`: snapshots idênticos deixam de ser regravados, e o marcador legado `ranking:updated_at` deixa de gerar writes sem consumidor; isso preserva a cota de KV Free com Cron a cada 10 minutos;
- corrige a virada mensal do ranking para persistir `totals:monthly` vazio mesmo quando o novo mês começa sem doações;
- quando o canal está ao vivo, o Hero exibe as abas acessíveis `Sobre | Ao vivo`, abre `Ao vivo` por padrão e mostra thumbnail, título, categoria e espectadores;
- quando o canal está offline ou o status está indisponível, o Hero permanece exatamente no modo `Sobre` atual e as abas ficam ocultas;
- adiciona um anel visual de status ao vivo ao redor do avatar com o selo `AO VIVO` acoplado à borda, respeitando `prefers-reduced-motion`;
- as thumbnails da Twitch recebem uma revisão baseada em `updatedAt`/`checkedAt`, evitando reutilização de imagem antiga após uma nova sincronização sem aumentar consultas à API Helix;
- atualiza `home.css`, `lives.js` e o novo `twitch-live.js` para cache-buster `?v=47.4.3`.

**Cloudflare:** configurar o Cron Trigger como `*/10 * * * *` para que o status possa ser atualizado a cada 10 minutos. A trava interna impede consulta mais frequente ao endpoint `helix/streams`. As variáveis `TWITCH_*` e o binding `RANKINGS` permanecem os mesmos da V47.4.

## V47.4.2 — Políticas institucionais simplificadas

- simplifica `/privacidade/` para concentrar a página nas informações tratadas, finalidades, integrações, armazenamento, controle e segurança do visitante;
- simplifica `/uso-de-ia/` preservando a proibição expressa de uso dos conteúdos e assets próprios para treinamento, fine-tuning, desenvolvimento ou aprimoramento de IA;
- mantém a distinção entre assets próprios, conteúdos de terceiros e código sujeito a licença própria;
- corrige a cor do botão primário `Voltar ao início`: a regra editorial de links passa a ignorar elementos `.button`, permitindo que `button-primary` mantenha texto branco sobre o fundo da marca;
- atualiza o cache-buster de `css/pages/privacidade.css` para `?v=47.4.2` nas duas páginas.

## V47.4.1 — Conformidade, Privacidade e Uso de IA

**Twitch e conformidade:** o snapshot público de VODs passa a expirar automaticamente no KV após 24 horas (`expirationTtl: 86400`). A rota `/twitch/videos` não serve conteúdo vencido; se não houver snapshot válido, responde `503` com `Cache-Control: no-store`, preservando a aba YouTube como alternativa independente.

**Política de Privacidade:** adicionada a rota pública `/privacidade/`, acessível pelo footer global. O documento é centrado nas informações relacionadas ao usuário e explica quais dados podem ser tratados, finalidades, armazenamento no navegador, doações/ranking via Streamlabs, infraestrutura Cloudflare, Lives/Twitch/YouTube, serviços externos, retenção, segurança, escolhas e solicitações.

**Uso de IA:** adicionada a rota pública `/uso-de-ia/`, também acessível pelo footer, com proibição expressa do uso de conteúdos e assets próprios do site para treinamento, fine-tuning, desenvolvimento, avaliação ou aprimoramento de modelos de inteligência artificial, aprendizado de máquina e sistemas generativos. A política distingue assets próprios de conteúdos de terceiros e de código sujeito a licença própria, sem oferecer exceção de autorização para treinamento de IA.

**Sinalização técnica e SEO:** `robots.txt` passa a incluir diretivas complementares para crawlers de IA conhecidos, sem tratar o protocolo como barreira técnica absoluta. `sitemap.xml` inclui `/privacidade/` e `/uso-de-ia/`.

**Footer:** o conteúdo global passa a incluir `Política de Privacidade` e `Uso de IA`. `footer.js` também corrige a leitura de `creditos.codigoFonte` e recebe cache-buster `?v=47.4.1` nas páginas públicas.

## V47.4 — Twitch automática em Lives com cache de 24 horas

- mantém o design atual de Lives e adiciona o seletor acessível `Twitch | YouTube`;
- torna **Twitch** a aba primária ao abrir a Home;
- preserva a aba YouTube como lista editorial/local, sem YouTube Data API;
- adiciona `GET /twitch/videos` ao Worker para servir somente o snapshot salvo no KV;
- adiciona `/debug/twitch-sync`, protegido pelo mesmo `OAUTH_SETUP_TOKEN`, para inicializar/testar a integração;
- a consulta pública nunca chama `api.twitch.tv`; somente a sincronização agendada/admin pode atualizar o snapshot;
- `syncTwitchVideosIfDue()` impõe intervalo mínimo de 24 horas entre atualizações bem-sucedidas;
- reutiliza App Access Token da Twitch e `user_id` do canal no KV para reduzir chamadas auxiliares;
- consulta `helix/videos` com `type=archive`, `sort=time` e limite configurável de 1 a 20 itens;
- mantém o último snapshot válido em caso de falha da Twitch;
- a resposta pública usa cache HTTP até a próxima janela de atualização para reduzir novas invocações no mesmo navegador;
- adiciona diagnóstico Twitch em `/debug/status`;
- atualiza `lives.js` e `lives.css` para `?v=47.4`;
- atualiza documentação e validador para a nova exceção controlada: a Home usa `api.js` apenas na aba Twitch.

**Cloudflare:** configurar `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`,
`TWITCH_CHANNEL_LOGIN=kamyli` e, opcionalmente, `TWITCH_MAX_VIDEOS=10` antes
do deploy do Worker. O binding KV continua sendo `RANKINGS`.

## V47.3 — Auditoria consolidada: conteúdo global, Worker, CORS e privacidade do ranking

Consolida as duas auditorias preparadas após a V47.2 em uma única atualização,
sem alterar a arquitetura do site ou o contrato público do ranking.

- `data/content/interface.json` e o fallback de `js/core/content.js` ganham
  `configuracoes.fecharAriaLabel`, completando o hook editorial usado em
  `applyFooter()`;
- `js/core/content.js` passa a clonar `defaults` antes do `merge`, evitando
  mutação do objeto de fallback em tempo de execução;
- remove `README-45.2.3.txt`, guia de hotfix obsoleto cujo histórico permanece
  no Git e neste changelog;
- `/oauth/authorize`, `/debug/status` e `/debug/sync` passam a aceitar
  `Authorization: Bearer <token>` como autenticação administrativa preferida,
  mantendo `?key=` como fallback compatível para navegação direta no OAuth;
- uniformiza CORS nas rotas públicas, administrativas e callback OAuth e inclui
  `Authorization` em `Access-Control-Allow-Headers`, permitindo que clientes
  cross-origin usem Bearer após o preflight;
- corrige a detecção de segundos/milissegundos em `created_at`, com guarda para
  datas inválidas;
- move a anonimização do ranking do frontend para a fronteira pública do Worker,
  via `RANKING_PRIVATE_NAMES` e, opcionalmente, `RANKING_PRIVACY_LABEL`; o KV
  preserva os nomes originais e `handleRanking()` sanitiza todo snapshot antes de
  responder, inclusive dados gravados por versões anteriores; a comparação é sem
  diferenciação de maiúsculas/minúsculas e ignora espaços nas extremidades;
- invalida o cache local legado do ranking ao trocar `kamyli-ranking-cache-v2` por
  `kamyli-ranking-cache-v3`, impedindo que nomes crus armazenados antes da migração
  sejam reutilizados pelo frontend novo;
- `created_at` presente porém inválido deixa de ser tratado silenciosamente como
  a data atual; a doação continua entrando no total global, mas não é atribuída ao
  mês corrente sem uma data válida;
- remove o `console.info` de sucesso em `js/core/api.js`;
- documenta no `AGENTS.md` a autenticação administrativa, as variáveis de
  privacidade e a convenção de cache-busting;
- atualiza para `?v=47.3` os scripts modificados por esta atualização:
  `js/core/content.js`, `js/core/api.js` e `js/pages/doacoes/ranking.js`.
  `js/core/button-icons.js?v=47.2` permanece em V47.2 porque não foi alterado.

**Ação manual necessária no Cloudflare antes de publicar o frontend:** definir
`RANKING_PRIVATE_NAMES` com os nomes privados separados por vírgula e, se
desejado, `RANKING_PRIVACY_LABEL`. `ALLOWED_ORIGINS`, `REDIRECT_URI`, bindings
KV e credenciais existentes permanecem compatíveis.

## V46 — Blog estático condicional

- adiciona `/blog/` com listagem textual simples, busca e filtros por tag;
- mantém Navbar e Footer compartilhados sem redesenho;
- o link `Blog` na Navbar é inserido apenas quando existe post publicado;
- a Home ganha uma seção de últimas publicações, também oculta quando não há posts;
- a arquitetura do Blog atualmente consolidada usa `data/blog/config.json`, `data/blog/posts.json` e `data/blog/posts/<slug>.md` para configuração, metadados e conteúdo-fonte (a implementação histórica foi posteriormente migrada para esse contrato);
- posts continuam sendo páginas HTML estáticas em `blog/<slug>/index.html`;
- não adiciona API, Worker, imagens de capa, framework ou etapa de build;
- adiciona validação de schema, slug e existência da página de cada post publicado.

Histórico resumido do projeto. O histórico detalhado de patches anteriores
permanece disponível nos commits/tags do Git.

## V45.2.3 — hotfix de timing do loader

- `PAGE_REVEAL_DELAY_MS` agora é uma pausa real medida depois de
  `loader.remove()`;
- adiciona `PAGE_REVEAL_OVERLAP_MS` para controlar entrada antes do fim do
  loader sem usar delay negativo;
- expõe versão/delay/overlap como atributos `data-*` no `<html>` para
  diagnóstico no DevTools;
- adiciona `?v=45.2.3` ao `loader.js` na Home, Doações e 404 para impedir que
  cache antigo masque mudanças;
- mantém loader translúcido com blur e o reveal atual.

## V45.2.2 — delay entre loader e página

- impede que Navbar, conteúdo e Footer fiquem visíveis por trás do loader
  translúcido;
- adiciona 150 ms entre a remoção do loader e o início do reveal da página;
- sequência: loader fade-out (320 ms) → 150 ms → página fade-in;
- mantém loader com blur e esquema claro/escuro;
- mantém preload/decode do fundo;
- deixa de exigir warm-up dos `.glass-panel`, pois a pequena diferença de
  composição do blur foi aceita como limitação conhecida;
- atualiza a CI para validar o novo contrato visual.

## V45.2.1 — blur visual do loader restaurado

- restaura o loader translúcido com `var(--card-bg)` e
  `blur(var(--blur-card))`;
- mantém o esquema de cores claro/escuro pelos mesmos tokens globais;
- com blur desligado, o loader também desliga o `backdrop-filter`;
- preserva a página renderizável atrás do loader e as demais mudanças da
  V45.2;
- registra como limitação conhecida e aceita um pequeno intervalo de
  composição do blur após o reveal em alguns navegadores/dispositivos;
- a CI deixa de tratar `backdrop-filter` no loader como erro estrutural.

## V45.2 — correção estrutural do blur pós-loader

- mantém navbar/main/footer renderizáveis atrás de um loader opaco;
- remove `opacity: 0` do ancestral que contém os `.glass-panel`;
- remove o `backdrop-filter` fullscreen do loader;
- preserva a entrada usando transformação, sem fade `0 → 1` dos contêineres;
- antecipa condicionalmente o fundo AVIF correto no `<head>` quando blur e performance permitem;
- aguarda transferência/decodificação do fundo por tempo limitado antes do reveal;
- aquece `.glass-panel`, `.site-nav` e `.site-footer` enquanto já estão paintable;
- adiciona guardas de CI contra a regressão estrutural.

## V45.1 — correção do blur pós-loader

- corrige o priming da V45 para atingir as superfícies que realmente usam
  `backdrop-filter`, especialmente `.glass-panel`;
- mantém `will-change` ativo durante todo o reveal em vez de removê-lo após
  apenas duas frames;
- usa três frames de preparação e resolve os estilos de `backdrop-filter`
  antes da saída do loader;
- mantém `main`, Navbar e Footer praticamente invisíveis atrás do loader
  durante a preparação, evitando flash visual;
- remove as dicas de composição depois da animação para não manter custo de
  GPU permanentemente;
- continua ignorando o priming quando blur está desligado, o perfil é
  reduzido ou `prefers-reduced-motion` está ativo;
- não altera conteúdo, Helper, API, Doações, Lives, Agenda, Navbar ou Footer.

## V45 — sistema editorial global e blur priming

- adiciona JSONs editoriais para Navbar, Interface global, 404 e SEO;
- amplia o Helper para praticamente todo texto humano do site;
- mantém Open Graph/Twitter estático no HTML via exportador do Helper;
- loader aguarda a UI global antes do reveal;
- prepara backdrop-filter antes da animação para reduzir o atraso do blur;
- consolida api.kamylisumire.com como API primária com fallback workers.dev.

## V44.4 — domínio próprio da API

- ativa `https://api.kamylisumire.com` como endpoint primário do ranking;
- mantém `workers.dev` como fallback temporário;
- preserva a Home totalmente estática e independente do Worker;
- documenta Custom Domain, CORS, `REDIRECT_URI` e reautorização Streamlabs;
- não altera `workers.js`, KV, Lives, Agenda ou conteúdo editorial.

## V44.3 — textos multilinha em Doações

- `subtitulo`, `livepix.descricao`, `pixie.descricao` e `aviso.texto`
  passam a respeitar `\n` visualmente;
- mantém `textContent`, sem permitir HTML editorial;
- usa `white-space: pre-line` somente nos elementos que aceitam multilinha;
- helper privado V44.3 usa o mesmo contrato: Enter → `\n` → quebra no site.

## V44.2 — fechamento do saneamento

- remove os artefatos temporários usados para aplicar V44 e V44.1;
- remove o documento residual `V43-7-3-HOTFIX.txt`;
- remove o manifesto temporário `V44-MANIFEST.json`;
- reforça `FORBIDDEN_PATHS` para impedir o retorno desses resíduos;
- os próprios arquivos de aplicação V44.2 também são proibidos após o uso;
- não altera HTML, CSS, JavaScript funcional, JSON editorial, Worker/API,
  ranking, Agenda, Lives ou assets.

## V44 — saneamento e consolidação

- remove documentação de versões/hotfixes já superados;
- remove scripts temporários de migração e cache Python versionado;
- remove duplicatas locais de assets gráficos migrados para Cloudflare;
- consolida documentação normativa em arquivos sem conflito histórico;
- substitui o validador V43.7.2 por validação neutra de versão;
- adiciona `.gitignore` para resíduos gerados;
- consolida a V43.7.3 em `home-interactions.js/css`;
- retira o bootstrap de Home de `js/core/config.js`;
- mantém coração nos CTAs e click + arrasta nos carrosséis;
- remove chaves legadas de playlist/player de `lives.json` sem alterar
  editorialmente os vídeos.

## V43.7.3 — CTAs e carrosséis

- mesmo coração da navbar nos CTAs de apoio da Home;
- CTA “Gostou das lives?” renomeado para “Apoiar”;
- click + arrasta em Lives e Agenda.

## V43.7.2 — helpers privados

- helpers públicos removidos;
- edição auxiliar transferida para ambiente privado.

## V43.7 — assets/preview

- assets gráficos migrados para domínio Cloudflare;
- preview Cloudflare Pages mantido fora de indexação.

## V43.6.1 — Lives manuais

- removido player/iframe/API do YouTube;
- Lives passam a ser cadastradas manualmente;
- cards usam thumbnail oficial e link direto.

## V42 e anteriores — base atual

Marcos consolidados:

- loader e preferências;
- performance/blur adaptativos;
- transições acessíveis;
- SEO, preview social e canonical;
- confirmação global de links externos;
- agenda em JSON;
- separação Home/Doações;
- ranking via Worker/Streamlabs.
