(() => {
    "use strict";

    const api = window.KamyliAPI;
    const safeHttpUrl = window.KamyliSanitize?.safeHttpUrl;

    const hero = document.getElementById("inicio");
    const tabs = document.getElementById("heroViewTabs");
    const aboutTab = document.getElementById("heroTabAbout");
    const liveTab = document.getElementById("heroTabLive");
    const aboutPanel = document.getElementById("heroAboutPanel");
    const livePanel = document.getElementById("heroLivePanel");
    const avatarFrame = document.getElementById("heroAvatarFrame");
    const livePreview = document.getElementById("heroLivePreview");
    const liveThumbnail = document.getElementById("heroLiveThumbnail");
    const liveTitle = document.getElementById("heroLiveTitle");
    const liveGame = document.getElementById("heroLiveGame");
    const liveViewers = document.getElementById("heroLiveViewers");
    const liveWatchButton = document.getElementById("heroLiveWatchButton");
    const liveWatchAltButton = document.getElementById("heroLiveWatchAltButton");
    const liveEyebrow = document.getElementById("heroLiveEyebrow");
    const heroLiveAnchor = document.getElementById("heroLiveAnchor");

    if (
        !api?.getJSON ||
        !hero ||
        !tabs ||
        !aboutTab ||
        !liveTab ||
        !aboutPanel ||
        !livePanel ||
        !avatarFrame
    ) {
        return;
    }

    /* V48.8.0 — Um só pedido traz Twitch e YouTube; `/twitch/live` fica de reserva (Worker ainda sem a rota). */
    const LIVE_STATUS_ENDPOINT = "/live/status";
    const TWITCH_LIVE_ENDPOINT = "/twitch/live";
    const PLATFORMS = {
        twitch: { name: "Twitch", at: "na Twitch", hosts: ["www.twitch.tv", "twitch.tv"] },
        youtube: { name: "YouTube", at: "no YouTube", hosts: ["www.youtube.com", "youtube.com", "m.youtube.com", "youtu.be"] }
    };
    /* V48.5.4 — O canal padrão vem de `lives.json` (`twitchCanalUrl`); o endereço abaixo é só o último recurso. */
    let defaultTwitchUrl = "https://www.twitch.tv/kamyli";
    let defaultYoutubeUrl = "https://www.youtube.com/channel/UCkhjq3nJqlv5GrBgNRwIBFw";
    const defaultHeroLiveUrl = heroLiveAnchor?.href || "";

    api.getJSON("/data/content/lives.json").then(data => {
        const url = typeof safeHttpUrl === "function"
            ? safeHttpUrl(data?.twitchCanalUrl, {
                httpsOnly: true,
                allowedHosts: ["www.twitch.tv", "twitch.tv"]
            })
            : "";
        const youtubeUrl = typeof safeHttpUrl === "function"
            ? safeHttpUrl(data?.canalUrl, { httpsOnly: true, allowedHosts: PLATFORMS.youtube.hosts })
            : "";
        if (youtubeUrl) defaultYoutubeUrl = youtubeUrl;
        if (!url) return;
        defaultTwitchUrl = url;
        if (hero.classList.contains("is-twitch-live")) return;
        if (livePreview) livePreview.href = url;
        if (liveWatchButton) liveWatchButton.href = url;
    }).catch(() => {});

    function withCacheRevision(url, revision) {
        const source = String(url || "").trim();
        const cacheRevision = String(revision || "").trim();

        if (!source || !cacheRevision) {
            return source;
        }

        const separator = source.includes("?") ? "&" : "?";
        return `${source}${separator}v=${encodeURIComponent(cacheRevision)}`;
    }

    function formatViewerCount(value) {
        const count = Math.max(0, Number(value) || 0);

        return `${new Intl.NumberFormat("pt-BR").format(count)} ${
            count === 1 ? "espectador" : "espectadores"
        }`;
    }

    function setSelectedView(view, options = {}) {
        const showLive = view === "live";

        aboutTab.setAttribute("aria-selected", String(!showLive));
        aboutTab.tabIndex = showLive ? -1 : 0;

        liveTab.setAttribute("aria-selected", String(showLive));
        liveTab.tabIndex = showLive ? 0 : -1;

        aboutPanel.hidden = showLive;
        livePanel.hidden = !showLive;

        if (options.focus) {
            (showLive ? liveTab : aboutTab).focus();
        }
    }

    function setOfflineState() {
        hero.classList.remove("is-twitch-live");
        avatarFrame.classList.remove("is-live");
        avatarFrame.removeAttribute("aria-label");
        if (liveWatchAltButton) liveWatchAltButton.hidden = true;

        tabs.hidden = true;
        setSelectedView("about");

        if (heroLiveAnchor) {
            delete heroLiveAnchor.dataset.liveOverride;
            const fallbackUrl = heroLiveAnchor.dataset.buttonUrl || defaultHeroLiveUrl;
            if (fallbackUrl) heroLiveAnchor.href = fallbackUrl;
        }
    }

    function platformUrl(data, platform) {
        const fallback = platform === "youtube" ? defaultYoutubeUrl : defaultTwitchUrl;
        return typeof safeHttpUrl === "function"
            ? safeHttpUrl(data?.url || fallback, { httpsOnly: true, allowedHosts: PLATFORMS[platform].hosts }) || fallback
            : fallback;
    }

    /* `lives` traz as plataformas ao vivo; a primeira (Twitch, depois YouTube) é a destacada e a outra vira o segundo botão. */
    function setLiveState(lives) {
        const [data, other] = lives;
        const platform = data.platform === "youtube" ? "youtube" : "twitch";
        const info = PLATFORMS[platform];
        const url = platformUrl(data, platform);
        const checkedAt = String(data?.checkedAt || "").trim();
        const rawThumbnail = typeof safeHttpUrl === "function"
            ? safeHttpUrl(data?.thumbnail, { httpsOnly: true })
            : "";
        const thumbnail = withCacheRevision(rawThumbnail, checkedAt);
        const title = String(data?.title || "Kamyli está ao vivo!").trim();
        const gameName = String(data?.gameName || "").trim();
        const both = lives.length > 1;
        const where = both ? "na Twitch e no YouTube" : info.at;

        hero.classList.add("is-twitch-live");
        avatarFrame.classList.add("is-live");
        avatarFrame.setAttribute("aria-label", `Kamyli está ao vivo ${where}`);

        tabs.hidden = false;

        if (liveEyebrow) {
            liveEyebrow.textContent = `Ao vivo ${where}`;
        }

        if (livePreview) {
            livePreview.href = url;
            livePreview.setAttribute("aria-label", `Assistir ${title} ao vivo ${info.at}`);
        }

        if (liveWatchButton) {
            liveWatchButton.href = url;
            liveWatchButton.textContent = `Assistir ${info.at}`;
        }

        if (liveWatchAltButton) {
            if (other) {
                const otherPlatform = other.platform === "youtube" ? "youtube" : "twitch";
                liveWatchAltButton.href = platformUrl(other, otherPlatform);
                liveWatchAltButton.textContent = `Assistir ${PLATFORMS[otherPlatform].at}`;
                liveWatchAltButton.hidden = false;
            } else {
                liveWatchAltButton.hidden = true;
            }
        }

        if (heroLiveAnchor) {
            heroLiveAnchor.dataset.liveOverride = "true";
            heroLiveAnchor.href = url;
        }

        if (liveThumbnail && thumbnail) {
            liveThumbnail.src = thumbnail;
            liveThumbnail.alt = `Preview da transmissão ao vivo ${info.at}`;
        }

        if (liveTitle) {
            liveTitle.textContent = title;
        }

        if (liveGame) {
            liveGame.textContent = gameName;
            liveGame.hidden = !gameName;
        }

        if (liveViewers) {
            liveViewers.textContent = formatViewerCount(data?.viewerCount);
        }

        setSelectedView("live");
    }

    function bindTabs() {
        aboutTab.addEventListener("click", () => {
            setSelectedView("about");
        });

        liveTab.addEventListener("click", () => {
            setSelectedView("live");
        });

        [aboutTab, liveTab].forEach((tab, index, tabList) => {
            tab.addEventListener("keydown", event => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
                    return;
                }

                event.preventDefault();
                const direction = event.key === "ArrowRight" ? 1 : -1;
                const nextIndex = (index + direction + tabList.length) % tabList.length;
                const nextTab = tabList[nextIndex];

                setSelectedView(nextTab === liveTab ? "live" : "about", {
                    focus: true
                });
            });
        });
    }

    function liveList(platforms) {
        return ["twitch", "youtube"]
            .map(key => ({ ...platforms?.[key], platform: key }))
            .filter(item => item.available === true && item.live === true);
    }

    async function loadLiveStatus() {
        let answered = false;

        try {
            const data = await api.getJSON(LIVE_STATUS_ENDPOINT, { timeoutMs: 5000 });

            if (data?.available === true && data?.platforms) {
                answered = true;
                const lives = liveList(data.platforms);

                if (lives.length) {
                    setLiveState(lives);
                    return;
                }
            }
        } catch (error) {
            console.warn("Status ao vivo indisponível, tentando a Twitch:", error);
        }

        if (!answered) {
            try {
                const data = await api.getJSON(TWITCH_LIVE_ENDPOINT, { timeoutMs: 5000 });

                if (data?.available === true && data?.live === true) {
                    setLiveState([{ ...data, platform: "twitch" }]);
                    return;
                }
            } catch (error) {
                console.warn("Status ao vivo da Twitch indisponível:", error);
            }
        }

        setOfflineState();
    }

    bindTabs();
    setOfflineState();
    loadLiveStatus();
})();
