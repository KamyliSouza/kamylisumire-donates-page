(() => {
    "use strict";

    const memoryCache = new Map();

    function resolvePath(path) {
        if (window.KAMYLI_SITE_PATH) return window.KAMYLI_SITE_PATH(path);
        return path;
    }

    async function getJSON(path, options = {}) {
        const {
            useMemoryCache = true,
            fetchCache = "no-cache"
        } = options;
        const key = String(path);

        if (useMemoryCache && memoryCache.has(key)) {
            return memoryCache.get(key);
        }

        const request = fetch(resolvePath(path), {
            cache: fetchCache,
            headers: { "Accept": "application/json" }
        }).then(async response => {
            if (!response.ok) {
                throw new Error(
                    `Não foi possível carregar ${path} (HTTP ${response.status}).`
                );
            }
            return response.json();
        });

        if (useMemoryCache) memoryCache.set(key, request);

        try {
            return await request;
        } catch (error) {
            memoryCache.delete(key);
            throw error;
        }
    }

    function setText(elementOrId, value) {
        const element =
            typeof elementOrId === "string"
                ? document.getElementById(elementOrId)
                : elementOrId;

        if (!element || value === undefined || value === null) return false;
        element.textContent = String(value);
        return true;
    }

    function setAttribute(element, name, value) {
        if (!element || value === undefined || value === null) return false;
        element.setAttribute(name, String(value));
        return true;
    }

    function merge(base, extra) {
        if (!extra || typeof extra !== "object" || Array.isArray(extra)) {
            return base;
        }

        const result = {
            ...(base && typeof base === "object" && !Array.isArray(base)
                ? base
                : {})
        };

        Object.entries(extra).forEach(([key, value]) => {
            result[key] =
                value &&
                typeof value === "object" &&
                !Array.isArray(value)
                    ? merge(result[key], value)
                    : value;
        });

        return result;
    }

    const defaults = {
        navbar: {"version":2,"ariaLabel":"Navegação principal","brandAriaLabel":"Ir para a página inicial","apoioFixoNoFim":true,"ordem":["inicio","lives","agenda","jogos","artes","blog","regras","creditos","apoio"],"links":{"inicio":{"texto":"Início","icone":"none","url":"/"},"lives":{"texto":"Lives","icone":"none","url":"/#lives"},"agenda":{"texto":"Agenda","icone":"none","url":"/agenda/"},"artes":{"texto":"Artes","icone":"none","url":"/artes/"},"blog":{"texto":"Blog","icone":"none","url":"/blog/"},"jogos":{"texto":"Jogos","icone":"none","url":"/jogos/"},"regras":{"texto":"Regras","icone":"none","url":"/#regras"},"creditos":{"texto":"Créditos","icone":"none","url":"/#creditos"},"apoio":{"texto":"Apoie!","icone":"heart","url":"/doacoes/"}}},
        blogConfig: {"page":{"eyebrow":"Blog","titulo":"Publicações","descricao":"Textos, pensamentos, bastidores e novidades em uma lista simples, sem imagens de capa.","buscaPlaceholder":"Buscar publicações...","vazio":"Nenhuma publicação disponível no momento.","minutosLeitura":"{minutos} min de leitura"},"home":{"eyebrow":"Blog","titulo":"Últimas publicações","descricao":"Textos recentes publicados por aqui.","maxItems":3},"article":{"eyebrow":"Blog"}},
        blogPosts: {"version": 1, "posts": []},
        interface: {"loader": {"ariaLabel": "Carregando o site"}, "footer": {"ariaLabel": "Créditos e informações do site"}, "linksExternos": {"titulo": "Abrir link externo?", "antesHost": "Você está saindo deste site e será direcionado para ", "hostFallback": "outro site", "depoisHost": "."}, "configuracoes": {"titulo": "Configurações", "fecharAriaLabel": "Fechar configurações", "aparencia": "Aparência", "temaAutomatico": "Automático", "temaClaro": "Claro", "temaEscuro": "Escuro", "blur": "Blur", "blurAutomatico": "Automático", "blurLigado": "Ligado", "blurDesligado": "Desligado", "preferenciasIndisponiveis": "Preferências indisponíveis", "temaStatusAutomatico": "Automático • sistema em modo {tema}.", "temaStatusEscuro": "Modo escuro selecionado.", "temaStatusClaro": "Modo claro selecionado.", "leitura": "Leitura", "leituraNormal": "Normal", "leituraAtivo": "Modo leitura", "leituraStatusDesligado": "Modo leitura desligado.", "leituraStatusLigado": "Modo leitura ligado: sem blur nem fundo decorativo, com texto e contraste reforçados.", "leituraTamanho": "Tamanho do texto", "leituraTamanhoNormal": "Padrão", "leituraTamanhoGrande": "Grande", "leituraTamanhoMaior": "Maior", "leituraTamanhoStatus": "Tamanho do texto: {tamanho}.", "leituraTamanhoStatusDesligado": "O tamanho do texto vale quando o modo leitura está ligado.", "blurStatusIndisponivel": "Blur indisponível neste navegador; o efeito permanece desligado.", "blurStatusAutomatico": "Automático • atualmente {estado} ({motivo}).", "blurStatusLigado": "Blur ligado manualmente.", "blurStatusDesligado": "Blur desligado manualmente.", "blurStatusLeitura": "Blur desligado pelo modo leitura.", "motivosBlur": {"unsupported": "não suportado pelo navegador", "reduced-transparency": "redução de transparência", "save-data": "economia de dados", "low-memory": "memória limitada", "low-cpu": "processamento limitado", "supported": "condições adequadas", "manual": "escolha manual", "reading": "modo leitura", "fallback": "condições do dispositivo"}}, "homeFallback": {"livesAnteriorAria": "Mostrar live anterior", "livesProximaAria": "Mostrar próxima live", "livesTrackAria": "Lives recentes no YouTube", "livesCarregando": "Carregando últimas lives...", "agendaEyebrow": "Programação", "agendaTitulo": "Agenda da semana", "agendaAnteriorAria": "Mostrar dia anterior", "agendaProximoAria": "Mostrar próximo dia", "agendaTrackAria": "Dias da semana", "agendaCarregando": "Carregando agenda...", "regrasListaAria": "Regras da comunidade", "regrasCarregando": "Carregando regras...", "creditosListaAria": "Créditos de artistas e assets", "creditosCarregando": "Carregando créditos..."}},
        notFound: {"eyebrow": "Página não encontrada", "codigo": "404", "titulo": "Essa página não existe.", "descricao": "Talvez o link tenha mudado ou você tenha chegado aqui por engano.", "documentTitle": "Página não encontrada · Kamyli Sumire", "metaDescription": "A página solicitada não foi encontrada."},
        seo: {"compartilhado": {"siteName": "Kamyli Sumire", "imagem": "https://assets.kamylisumire.com/preview.png"}, "home": {"documentTitle": "Kamyli Sumire | Lives, agenda e comunidade", "description": "Oiê! Eu sou a Kamyli Sumire, uma VTuber apaixonada por jogos e boas conversas. Por aqui, você vai encontrar um pouquinho de tudo!", "ogTitle": "Oiê! Eu sou a Kamyli ✨", "ogDescription": "Oiê! Eu sou a Kamyli Sumire, uma VTuber apaixonada por jogos e boas conversas. Por aqui, você vai encontrar um pouquinho de tudo: jogos indies, aventuras de ação, terror, RPGs e vários outros gêneros.", "imageAlt": "Kamyli Sumire"}, "doacoes": {"documentTitle": "Doações | Kamyli Sumire — LivePix e Pixie", "description": "Apoie as lives da Kamyli Sumire pelo LivePix ou Pixie e acompanhe o ranking de apoiadores.", "ogTitle": "Apoie a Kamyli Sumire ✨", "ogDescription": "Escolha entre LivePix ou Pixie para apoiar as lives!", "imageAlt": "Apoie a Kamyli Sumire"}, "blog": {"documentTitle": "Blog | Kamyli Sumire", "description": "Textos, pensamentos, bastidores e novidades publicados por Kamyli Sumire.", "ogTitle": "Blog da Kamyli Sumire", "ogDescription": "Textos, pensamentos, bastidores e novidades publicados por Kamyli Sumire.", "imageAlt": "Blog da Kamyli Sumire"}, "artes": {"documentTitle": "Galeria de Artes | Kamyli Sumire", "description": "Veja fanarts, ilustrações e artes da comunidade da Kamyli Sumire, com créditos para cada artista.", "ogTitle": "Galeria de Artes da Kamyli Sumire ✨", "ogDescription": "Um espaço para reunir fanarts, ilustrações e artes da comunidade da Kamyli Sumire.", "imageAlt": "Galeria de Artes da Kamyli Sumire"}}
    };

    let globalData = JSON.parse(JSON.stringify(defaults));
    let observer = null;
    let scheduled = false;

    const BLOG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    const BLOG_MONTHS = [
        "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
        "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"
    ];

    function getPublishedBlogPosts(data = globalData.blogPosts) {
        const posts = Array.isArray(data?.posts)
            ? data.posts
            : [];

        return posts
            .filter(post => (
                post &&
                post.published === true &&
                typeof post.slug === "string" &&
                BLOG_SLUG_PATTERN.test(post.slug) &&
                typeof post.title === "string" &&
                post.title.trim() &&
                typeof post.summary === "string" &&
                post.summary.trim() &&
                /^\d{4}-\d{2}-\d{2}$/.test(String(post.date || ""))
            ))
            .map(post => ({
                slug: post.slug,
                title: post.title.trim(),
                summary: post.summary.trim(),
                date: post.date,
                readMinutes: Math.max(1, Number(post.readMinutes) || 1),
                tags: Array.isArray(post.tags)
                    ? post.tags
                        .filter(tag => typeof tag === "string" && tag.trim())
                        .map(tag => tag.trim())
                    : []
            }))
            .sort((a, b) => (
                b.date.localeCompare(a.date) ||
                a.title.localeCompare(b.title, "pt-BR")
            ));
    }

    function getBlogPostUrl(post) {
        return resolvePath(`/blog/${post.slug}/`);
    }

    function formatBlogDate(value) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
        if (!match) return String(value || "");

        const [, year, month, day] = match;
        const monthLabel = BLOG_MONTHS[Number(month) - 1] || month;
        return `${day} ${monthLabel} ${year}`;
    }

    function getBlogPostMeta(post) {
        const template =
            globalData.blogConfig?.page?.minutosLeitura ||
            "{minutos} min de leitura";

        const reading = template.replace(
            "{minutos}",
            String(post.readMinutes)
        );

        return `${formatBlogDate(post.date)} · ${reading}`;
    }

    function safeNavbarHref(value, fallback) {
        const raw = String(value || "").trim();
        if (!raw) return fallback;

        if (raw.startsWith("/") && !raw.startsWith("//")) {
            return resolvePath(raw);
        }

        try {
            const parsed = new URL(raw);
            if (parsed.protocol === "http:" || parsed.protocol === "https:") {
                return parsed.href;
            }
        } catch {}

        return fallback;
    }

    function applyNavbarIcon(link, iconName) {
        const slot = link?.querySelector("[data-nav-icon]");
        if (!slot) return;

        const icons = window.KamyliButtonIcons;
        if (!icons) return;

        const name = icons.allowed.includes(iconName) ? iconName : "none";
        const svg = icons.create(name, "site-nav-item-icon-svg");
        slot.replaceChildren();
        slot.hidden = !svg;
        /* Sem ícone de verdade: libera o espaço que o CSS reserva enquanto o slot está hidden. */
        slot.toggleAttribute("data-icon-none", !svg);
        if (svg) slot.appendChild(svg);
    }

    function configureNavbarLink(link, key, entry) {
        if (!link || !entry || typeof entry !== "object") return;

        const label = link.querySelector("[data-nav-label]");
        setText(label || link, entry.texto);

        const href = safeNavbarHref(entry.url, link.href);
        link.href = href;
        applyNavbarIcon(link, entry.icone);

        let target;
        try {
            target = new URL(href, window.location.href);
        } catch {
            target = null;
        }

        if (target && target.origin !== window.location.origin) {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
        } else {
            link.removeAttribute("target");
            link.removeAttribute("rel");
        }

        const home = new URL(resolvePath("/"), window.location.href);
        if (
            target &&
            target.origin === home.origin &&
            target.pathname === home.pathname
        ) {
            const sectionId = target.hash.replace(/^#/, "") ||
                (key === "inicio" ? "inicio" : "");
            if (sectionId) link.dataset.navSection = sectionId;
            else delete link.dataset.navSection;
        } else {
            delete link.dataset.navSection;
        }
    }


    const NAVBAR_LINK_KEYS = [
        "inicio", "lives", "agenda", "artes", "blog",
        "jogos", "regras", "creditos", "apoio"
    ];

    function normalizeNavbarOrder(data) {
        const requested = Array.isArray(data?.ordem) ? data.ordem : [];
        const seen = new Set();
        const ordered = [];

        for (const key of requested) {
            if (!NAVBAR_LINK_KEYS.includes(key) || seen.has(key)) continue;
            seen.add(key);
            ordered.push(key);
        }
        for (const key of NAVBAR_LINK_KEYS) {
            if (!seen.has(key)) ordered.push(key);
        }
        return ordered;
    }

    function navKeysIn(container) {
        if (!container) return [];
        return [...container.children]
            .map(node => node?.dataset?.navKey || "")
            .filter(Boolean);
    }

    function sameOrder(current, expected) {
        return (
            current.length === expected.length &&
            current.every((key, index) => key === expected[index])
        );
    }

    function applyNavbarOrder(navRoot, data) {
        const container = navRoot?.querySelector(".site-nav-links");
        if (!container) return;

        const support = navRoot.querySelector('[data-nav-key="apoio"]');
        const supportWrap = navRoot.querySelector(".site-nav-support-wrap");
        const supportDivider = navRoot.querySelector(".site-nav-support-divider");
        const order = normalizeNavbarOrder(data);
        const pinSupport = data?.apoioFixoNoFim !== false;
        const expectedCentralOrder = pinSupport
            ? order.filter(key => key !== "apoio")
            : order;

        /*
         * V48.3.6 — importante para performance e para o observer editorial:
         * appendChild() em um nó já montado também gera mutação. Só movemos
         * os links quando a ordem/slot realmente mudou.
         */
        if (!sameOrder(navKeysIn(container), expectedCentralOrder)) {
            for (const key of expectedCentralOrder) {
                const link = navRoot.querySelector(`[data-nav-key="${key}"]`);
                if (link) container.appendChild(link);
            }
        }

        if (pinSupport) {
            if (support && supportWrap && support.parentElement !== supportWrap) {
                supportWrap.appendChild(support);
            }
            supportWrap?.removeAttribute("hidden");
            supportDivider?.removeAttribute("hidden");
            return;
        }

        supportWrap?.setAttribute("hidden", "");
        supportDivider?.setAttribute("hidden", "");

        if (support && support.parentElement !== container) {
            /*
             * A ordem completa já foi aplicada acima quando necessário.
             * Se Apoiar ainda estava no slot fixo, reaplicamos uma única vez
             * para inseri-lo na posição editorial correta.
             */
            for (const key of expectedCentralOrder) {
                const link = navRoot.querySelector(`[data-nav-key="${key}"]`);
                if (link) container.appendChild(link);
            }
        }
    }

    function setRadioLabel(name, value, text) {
        const input = document.querySelector(
            `input[name="${name}"][value="${value}"]`
        );
        const span = input?.closest("label")?.querySelector("span");
        setText(span, text);
    }

    function applyNavbar(data) {
        const navRoot = document.getElementById("site-navbar");
        const nav = navRoot?.querySelector(".site-nav");
        if (!navRoot || !nav) return false;

        setAttribute(nav, "aria-label", data.ariaLabel);
        setAttribute(
            navRoot.querySelector(".site-brand"),
            "aria-label",
            data.brandAriaLabel
        );

        const links = data.links && typeof data.links === "object"
            ? data.links
            : {};

        for (const key of NAVBAR_LINK_KEYS) {
            configureNavbarLink(
                navRoot.querySelector(`[data-nav-key="${key}"]`),
                key,
                links[key]
            );
        }

        applyNavbarOrder(navRoot, data);

        if (!document.getElementById("inicio")) {
            navRoot.querySelectorAll(".site-nav-link").forEach(link => {
                let target;
                try {
                    target = new URL(link.href, window.location.href);
                } catch {
                    target = null;
                }

                const current = Boolean(
                    target &&
                    target.origin === window.location.origin &&
                    target.pathname === window.location.pathname &&
                    !target.hash
                );

                link.classList.toggle("is-active", current);
                if (current) link.setAttribute("aria-current", "page");
                else if (link.getAttribute("aria-current") === "page") {
                    link.removeAttribute("aria-current");
                }
            });
        }

        return true;
    }

    function applyExternalDialog(copy) {
        const dialog = document.querySelector(".site-external-dialog");
        if (!dialog) return false;

        setText(dialog.querySelector("#externalDialogTitle"), copy.titulo);

        const paragraph = dialog.querySelector("#externalDialogText");
        const host = dialog.querySelector("#externalDialogHost");

        if (paragraph && host) {
            const textNodes = [...paragraph.childNodes].filter(
                node => node.nodeType === Node.TEXT_NODE
            );

            if (textNodes[0]) {
                textNodes[0].nodeValue = copy.antesHost;
            } else {
                paragraph.insertBefore(
                    document.createTextNode(copy.antesHost),
                    host
                );
            }

            setText(host, copy.hostFallback);

            if (host.nextSibling?.nodeType === Node.TEXT_NODE) {
                host.nextSibling.nodeValue = copy.depoisHost;
            } else {
                host.after(document.createTextNode(copy.depoisHost));
            }
        }

        return true;
    }

    function format(template, values) {
        return String(template || "").replace(
            /\{([a-zA-Z0-9_-]+)\}/g,
            (_, key) => values[key] ?? `{${key}}`
        );
    }

    function applyPreferenceStatus(copy) {
        const prefs = window.KAMYLI_UI_PREFS;
        if (!prefs?.getState) return;

        const state = prefs.getState();
        const themeStatus = document.getElementById("siteThemeStatus");
        const blurStatus = document.getElementById("siteBlurStatus");

        if (themeStatus) {
            if (state.themePreference === "auto") {
                themeStatus.textContent = format(
                    copy.temaStatusAutomatico,
                    {
                        tema:
                            state.theme === "dark"
                                ? String(copy.temaEscuro).toLowerCase()
                                : String(copy.temaClaro).toLowerCase()
                    }
                );
            } else {
                themeStatus.textContent =
                    state.theme === "dark"
                        ? copy.temaStatusEscuro
                        : copy.temaStatusClaro;
            }
        }

        const readingStatus = document.getElementById("siteReadingStatus");
        const readingSizeStatus = document.getElementById("siteReadingSizeStatus");
        const reading = state.reading === "on";

        if (readingStatus) {
            readingStatus.textContent = reading
                ? copy.leituraStatusLigado
                : copy.leituraStatusDesligado;
        }

        if (readingSizeStatus) {
            const sizeNames = {
                normal: copy.leituraTamanhoNormal,
                large: copy.leituraTamanhoGrande,
                xlarge: copy.leituraTamanhoMaior
            };

            readingSizeStatus.textContent = reading
                ? format(
                    copy.leituraTamanhoStatus,
                    {
                        tamanho: String(
                            sizeNames[state.readingSize] || sizeNames.normal
                        ).toLowerCase()
                    }
                )
                : copy.leituraTamanhoStatusDesligado;
        }

        if (blurStatus) {
            if (reading) {
                blurStatus.textContent = copy.blurStatusLeitura;
            } else if (!state.blurSupported) {
                blurStatus.textContent = copy.blurStatusIndisponivel;
            } else if (state.blurPreference === "auto") {
                const reasons = copy.motivosBlur || {};
                blurStatus.textContent = format(
                    copy.blurStatusAutomatico,
                    {
                        estado:
                            state.blur === "on"
                                ? String(copy.blurLigado).toLowerCase()
                                : String(copy.blurDesligado).toLowerCase(),
                        motivo:
                            reasons[state.blurReason] ||
                            reasons.fallback ||
                            "condições do dispositivo"
                    }
                );
            } else {
                blurStatus.textContent =
                    state.blur === "on"
                        ? copy.blurStatusLigado
                        : copy.blurStatusDesligado;
            }
        }
    }

    function applyFooter() {
        const footer = document.getElementById("site-footer");
        if (!footer) return false;

        setAttribute(
            footer,
            "aria-label",
            globalData.interface.footer?.ariaLabel
        );

        return Boolean(footer.querySelector(".site-footer-content"));
    }

    /*
     * V48.3.66: o botão e o painel de configurações saíram do rodapé.
     * settings.js os monta na barra superior (botão) e em <body> (painel).
     */
    function applySettings(copy) {
        const toggle = document.getElementById("siteSettingsToggle");
        const popover = document.getElementById("siteSettingsPopover");
        if (!toggle || !popover) return false;

        if (!toggle.disabled) {
            setAttribute(toggle, "title", copy.titulo);
        } else if (copy.preferenciasIndisponiveis) {
            toggle.title = copy.preferenciasIndisponiveis;
        }

        setText(popover.querySelector("#siteSettingsTitle"), copy.titulo);
        setAttribute(
            popover.querySelector("#siteSettingsClose"),
            "aria-label",
            copy.fecharAriaLabel
        );

        const legends = popover.querySelectorAll(".site-settings-group legend");
        setText(legends[0], copy.aparencia);
        setText(legends[1], copy.leitura);
        setText(legends[2], copy.blur);
        setText(popover.querySelector("#siteReadingSizeLabel"), copy.leituraTamanho);

        setRadioLabel("site-theme-preference", "auto", copy.temaAutomatico);
        setRadioLabel("site-theme-preference", "light", copy.temaClaro);
        setRadioLabel("site-theme-preference", "dark", copy.temaEscuro);
        setRadioLabel("site-reading-preference", "off", copy.leituraNormal);
        setRadioLabel("site-reading-preference", "on", copy.leituraAtivo);
        setRadioLabel("site-reading-size", "normal", copy.leituraTamanhoNormal);
        setRadioLabel("site-reading-size", "large", copy.leituraTamanhoGrande);
        setRadioLabel("site-reading-size", "xlarge", copy.leituraTamanhoMaior);
        setRadioLabel("site-blur-preference", "auto", copy.blurAutomatico);
        setRadioLabel("site-blur-preference", "on", copy.blurLigado);
        setRadioLabel("site-blur-preference", "off", copy.blurDesligado);

        requestAnimationFrame(() => applyPreferenceStatus(copy));

        return true;
    }

    function applyHomeFallback(copy) {
        if (!document.getElementById("inicio")) return;

        setAttribute(
            document.getElementById("livesPrev"),
            "aria-label",
            copy.livesAnteriorAria
        );
        setAttribute(
            document.getElementById("livesNext"),
            "aria-label",
            copy.livesProximaAria
        );
        setAttribute(
            document.getElementById("livesTrack"),
            "aria-label",
            copy.livesTrackAria
        );

        const livesMessage = document.getElementById("livesMessage");
        if (livesMessage && /carregando/i.test(livesMessage.textContent || "")) {
            setText(livesMessage, copy.livesCarregando);
        }

        const agenda = document.getElementById("agenda");
        if (agenda) {
            setText(
                agenda.querySelector(".section-heading .eyebrow"),
                copy.agendaEyebrow
            );
            setText(
                agenda.querySelector(".section-heading h2"),
                copy.agendaTitulo
            );
        }

        setAttribute(
            document.getElementById("agendaPrev"),
            "aria-label",
            copy.agendaAnteriorAria
        );
        setAttribute(
            document.getElementById("agendaNext"),
            "aria-label",
            copy.agendaProximoAria
        );
        setAttribute(
            document.getElementById("agendaGrid"),
            "aria-label",
            copy.agendaTrackAria
        );

        const agendaLoading =
            document.querySelector("#agendaGrid .loading-message");
        if (agendaLoading) setText(agendaLoading, copy.agendaCarregando);

        const regrasLista = document.getElementById("regrasLista");
        setAttribute(regrasLista, "aria-label", copy.regrasListaAria);
        const regrasLoading = regrasLista?.querySelector(".editable-loading");
        if (regrasLoading) setText(regrasLoading, copy.regrasCarregando);

        const creditosLista = document.getElementById("creditosLista");
        setAttribute(creditosLista, "aria-label", copy.creditosListaAria);

        const creditosDescription =
            document.getElementById("creditosDescricao");
        if (
            creditosDescription &&
            /carregando/i.test(creditosDescription.textContent || "")
        ) {
            setText(creditosDescription, copy.creditosCarregando);
        }
    }

    function applyNotFound(data) {
        const card = document.querySelector(".not-found-card");
        if (!card) return;

        setText(card.querySelector(".eyebrow"), data.eyebrow);
        setText(card.querySelector("h1"), data.codigo);
        setText(card.querySelector("h2"), data.titulo);
        setText(card.querySelector("p"), data.descricao);

        if (data.documentTitle) document.title = data.documentTitle;

        const metaDescription =
            document.querySelector('meta[name="description"]');
        if (metaDescription && data.metaDescription) {
            metaDescription.content = data.metaDescription;
        }
    }

    function applyRuntimeSeo(data) {
        if (
            document.querySelector(".not-found-card") ||
            document.querySelector("[data-blog-post]")
        ) {
            return;
        }

        const path = window.location.pathname;
        const page =
            path.includes("/doacoes")
                ? data.doacoes
                : path.includes("/artes")
                    ? data.artes
                    : path.includes("/blog")
                        ? data.blog
                        : document.querySelector('[data-home-card-id="hero"]')
                            ? data.home
                            : null;

        if (!page) return;

        if (page.documentTitle) document.title = page.documentTitle;

        const description =
            document.querySelector('meta[name="description"]');
        if (description && page.description) {
            description.content = page.description;
        }
    }

    function applyGlobalContent() {
        applyNavbar(globalData.navbar);
        applyFooter();
        applySettings(globalData.interface.configuracoes);
        applyExternalDialog(globalData.interface.linksExternos);

        setAttribute(
            document.getElementById("site-loader"),
            "aria-label",
            globalData.interface.loader?.ariaLabel
        );

        applyHomeFallback(globalData.interface.homeFallback || {});
        applyNotFound(globalData.notFound);
        applyRuntimeSeo(globalData.seo);
    }

    function scheduleApply() {
        if (scheduled) return;
        scheduled = true;

        requestAnimationFrame(() => {
            scheduled = false;
            applyGlobalContent();
        });
    }

    function mutationNeedsGlobalApply(mutations) {
        const mountedSelectors = [
            ".site-nav",
            ".site-footer-content",
            ".site-settings-toggle",
            ".site-external-dialog"
        ];

        return mutations.some(mutation => {
            const target = mutation.target;
            if (
                target instanceof Element &&
                (target.id === "site-navbar" || target.id === "site-footer")
            ) {
                return true;
            }

            return [...mutation.addedNodes].some(node => {
                if (!(node instanceof Element)) return false;
                return mountedSelectors.some(selector => (
                    node.matches(selector) || Boolean(node.querySelector(selector))
                ));
            });
        });
    }

    function essentialUiMounted() {
        const navbar = document.getElementById("site-navbar");
        const footer = document.getElementById("site-footer");
        const externalDialog = document.querySelector(".site-external-dialog");

        return (
            (!navbar || Boolean(navbar.querySelector(".site-nav"))) &&
            (!footer || Boolean(footer.querySelector(".site-footer-content"))) &&
            Boolean(externalDialog)
        );
    }

    async function waitUntilMounted(timeoutMs = 1600) {
        const started = performance.now();

        while (
            !essentialUiMounted() &&
            performance.now() - started < timeoutMs
        ) {
            /*
             * O MutationObserver aplica o conteúdo exatamente quando os
             * mounts relevantes aparecem. Aqui apenas aguardamos a montagem;
             * não reescrevemos o DOM a cada frame.
             */
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
    }

    async function loadGlobalEditorial() {
        window.KAMYLI_GLOBAL_UI_READY = false;

        const files = {
            navbar: "/data/content/navbar.json",
            blogConfig: "/data/blog/config.json",
            blogPosts: "/data/blog/posts.json",
            interface: "/data/content/interface.json",
            notFound: "/data/content/404.json",
            seo: "/data/content/seo.json"
        };

        const results = await Promise.all(
            Object.entries(files).map(async ([key, path]) => {
                try {
                    return [key, await getJSON(path)];
                } catch (error) {
                    console.warn(
                        `Conteúdo global: usando fallback para ${path}.`,
                        error
                    );
                    return [key, null];
                }
            })
        );

        results.forEach(([key, value]) => {
            if (value) globalData[key] = merge(globalData[key], value);
        });

        window.KAMYLI_GLOBAL_CONTENT = Object.freeze(globalData);

        applyGlobalContent();

        observer = new MutationObserver(mutations => {
            if (mutationNeedsGlobalApply(mutations)) scheduleApply();
        });
        observer.observe(document.body || document.documentElement, {
            childList: true,
            subtree: true
        });

        await waitUntilMounted();
        applyGlobalContent();

        window.KAMYLI_GLOBAL_UI_READY = true;

        window.dispatchEvent(
            new CustomEvent("kamyli:global-ui-ready", {
                detail: globalData
            })
        );
        window.dispatchEvent(new CustomEvent("kamyli:loader-ready"));

        setTimeout(() => {
            observer?.disconnect();
            observer = null;
        }, 3500);

        return globalData;
    }

    window.addEventListener(
        "kamyli:ui-preference-change",
        () => requestAnimationFrame(
            () => applySettings(globalData.interface.configuracoes)
        )
    );

    window.KamyliContent = Object.freeze({
        getJSON,
        setText,
        getPublishedBlogPosts,
        getBlogPostUrl,
        getBlogPostMeta
    });

    window.KAMYLI_GLOBAL_UI_PROMISE = loadGlobalEditorial();
})();
