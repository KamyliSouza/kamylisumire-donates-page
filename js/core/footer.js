(() => {
    const mount =
        document.getElementById("site-footer");

    if (!mount) return;

    const content = window.KamyliContent;
    const year = new Date().getFullYear();

    const fallback = {
        creditos: {
            fundo: {
                prefixo: "Arte do fundo por",
                nome: "@h0wl_oficial",
                url: "https://www.instagram.com/h0wl_oficial/"
            },
            avatar: {
                prefixo: "Avatar por",
                nome: "@maililac",
                url: "https://bsky.app/profile/maililac.bsky.social"
            }
        },
        copyright: {
            nome: "Kamyli Sumire",
            texto: "Todos os direitos reservados."
        },
        codigoFonte: {
            texto: "Ver código fonte",
            url: "https://github.com/KamyliSouza/kamylisumire-donates-page"
        },
        privacidade: {
            texto: "Política de Privacidade",
            url: "/privacidade/"
        },
        usoIA: {
            texto: "Uso de IA",
            url: "/uso-de-ia/"
        },
        contato: {
            texto: "Contato",
            email: "contato@kamylisumire.com"
        }
    };

    const escapeHtml = window.KamyliSanitize?.escapeHtml;
    const safeHttpUrl = window.KamyliSanitize?.safeHttpUrl;

if (typeof escapeHtml !== "function" || typeof safeHttpUrl !== "function") {
    throw new Error("KamyliSanitize não foi carregado por completo.");
}

    function safeUrl(value, fallbackValue) {
        return safeHttpUrl(value) || safeHttpUrl(fallbackValue) || "#";
    }

    /*
     * O link de contato é um mailto: montado só a partir de um endereço de
     * e-mail simples e validado (nunca de uma URL livre do JSON), por isso não
     * passa por safeHttpUrl. Qualquer valor fora do formato cai no fallback.
     */
    const EMAIL_PATTERN =
        /^[A-Za-z0-9][A-Za-z0-9._%+-]{0,63}@(?:[A-Za-z0-9-]{1,63}\.)+[A-Za-z]{2,}$/;

    function safeEmail(value, fallbackValue) {
        const candidate =
            typeof value === "string" ? value.trim() : "";

        if (candidate.length <= 254 && EMAIL_PATTERN.test(candidate)) {
            return candidate;
        }

        return fallbackValue;
    }

    function render(data) {
        const fundo = {
            ...fallback.creditos.fundo,
            ...(data?.creditos?.fundo || {})
        };

        const avatar = {
            ...fallback.creditos.avatar,
            ...(data?.creditos?.avatar || {})
        };

        const copyright = {
            ...fallback.copyright,
            ...(data?.copyright || {})
        };

        const codigoFonte = {
            ...fallback.codigoFonte,
            ...(data?.creditos?.codigoFonte || data?.codigoFonte || {})
        };

        const privacidade = {
            ...fallback.privacidade,
            ...(data?.privacidade || {})
        };

        const usoIA = {
            ...fallback.usoIA,
            ...(data?.usoIA || {})
        };

        const contato = {
            ...fallback.contato,
            ...(data?.contato || {})
        };

        const contactEmail = safeEmail(
            contato.email,
            fallback.contato.email
        );

        const contactText =
            typeof contato.texto === "string" && contato.texto.trim()
                ? contato.texto
                : fallback.contato.texto;

        const fundoUrl = safeUrl(
            fundo.url,
            fallback.creditos.fundo.url
        );

        const avatarUrl = safeUrl(
            avatar.url,
            fallback.creditos.avatar.url
        );

        const sourceUrl = safeUrl(
            codigoFonte.url,
            fallback.codigoFonte.url
        );

        const privacyUrl = safeUrl(
            privacidade.url,
            fallback.privacidade.url
        );

        const aiUseUrl = safeUrl(
            usoIA.url,
            fallback.usoIA.url
        );

        mount.innerHTML = `
            <div class="site-footer-content">
                <p class="site-footer-meta">
                    <span>
                        © ${year}
                        ${escapeHtml(copyright.nome)}.
                        ${escapeHtml(copyright.texto)}
                    </span>

                    <span
                        class="site-footer-separator"
                        aria-hidden="true"
                    >
                        ·
                    </span>

                    <a
                        href="${escapeHtml(sourceUrl)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        ${escapeHtml(codigoFonte.texto)}
                    </a>

                    <span
                        class="site-footer-separator"
                        aria-hidden="true"
                    >
                        ·
                    </span>

                    <a href="${escapeHtml(privacyUrl)}">
                        ${escapeHtml(privacidade.texto)}
                    </a>

                    <span
                        class="site-footer-separator"
                        aria-hidden="true"
                    >
                        ·
                    </span>

                    <a href="${escapeHtml(aiUseUrl)}">
                        ${escapeHtml(usoIA.texto)}
                    </a>

                    <span
                        class="site-footer-separator"
                        aria-hidden="true"
                    >
                        ·
                    </span>

                    <a
                        href="mailto:${escapeHtml(contactEmail)}"
                        title="${escapeHtml(contactEmail)}"
                    >
                        ${escapeHtml(contactText)}
                    </a>
                </p>

                <p class="site-footer-credits">
                    <span>
                        ${escapeHtml(fundo.prefixo)}
                        <a
                            href="${escapeHtml(fundoUrl)}"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            ${escapeHtml(fundo.nome)}
                        </a>
                    </span>

                    <span
                        class="site-footer-separator"
                        aria-hidden="true"
                    >
                        ·
                    </span>

                    <span>
                        ${escapeHtml(avatar.prefixo)}
                        <a
                            href="${escapeHtml(avatarUrl)}"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            ${escapeHtml(avatar.nome)}
                        </a>
                    </span>
                </p>
            </div>
        `;
    }

    render(fallback);

    function signalFooterReady() {
        window.KAMYLI_FOOTER_READY = true;

        window.dispatchEvent(
            new CustomEvent(
                "kamyli:loader-ready",
                {
                    detail: {
                        key: "footer"
                    }
                }
            )
        );
    }

    if (!content) {
        signalFooterReady();
        return;
    }

    content
        .getJSON("/data/content/footer.json")
        .then(render)
        .catch(error => {
            console.error(
                "Erro ao carregar footer.json:",
                error
            );
        })
        .finally(signalFooterReady);
})();
