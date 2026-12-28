/*
 * Seletor padrão do site (V48.7.2) — troca o <select> nativo pelo mesmo menu usado em "Buscar em" (Artes e Blog).
 *
 * Melhoria progressiva: o <select> continua no HTML como fonte da verdade (valor, opções, disabled) e fica oculto
 * quando o script roda; escolher uma opção grava `select.value` e dispara `change`. Depois de mudar opções ou valor
 * por código, chame `handle.refresh()`.
 *
 * Uso: const handle = KamyliDropdown.enhance(select, { labelId: "idDoRotulo" });
 * Estilos: .dropdown* em css/core/controls.css.
 */
(() => {
    "use strict";

    const MARGIN = 12;
    let uid = 0;
    const instances = new Set();

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function enhance(select, { labelId = "" } = {}) {
        if (!select || select.dataset.dropdownReady) return null;
        select.dataset.dropdownReady = "1";
        const id = `dropdown${++uid}`;

        const root = el("div", "dropdown");
        const toggle = el("button", "dropdown-toggle");
        toggle.type = "button";
        toggle.id = `${id}Toggle`;
        toggle.setAttribute("aria-haspopup", "listbox");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-controls", `${id}Menu`);
        const value = el("span", "dropdown-value");
        value.id = `${id}Value`;
        toggle.setAttribute("aria-labelledby", `${labelId ? `${labelId} ` : ""}${value.id}`.trim());
        toggle.append(value, el("span", "dropdown-chevron"));
        toggle.lastChild.setAttribute("aria-hidden", "true");

        const menu = el("div", "dropdown-menu");
        menu.id = `${id}Menu`;
        menu.setAttribute("role", "listbox");
        if (labelId) menu.setAttribute("aria-labelledby", labelId);
        menu.hidden = true;

        root.append(toggle);
        select.insertAdjacentElement("beforebegin", root);
        select.hidden = true;
        select.tabIndex = -1;
        root.append(select);

        let options = [];
        let typed = "";
        let typedTimer = 0;

        const isOpen = () => !menu.hidden;

        function position() {
            if (!isOpen()) return;
            const rect = (root.closest(".dropdown-field") || toggle).getBoundingClientRect();
            const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
            const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
            const width = Math.min(Math.max(rect.width, 260), Math.max(160, viewportWidth - MARGIN * 2));
            const left = Math.max(MARGIN, Math.min(rect.left, viewportWidth - width - MARGIN));
            const below = viewportHeight - rect.bottom - MARGIN - 8;
            const above = rect.top - MARGIN - 8;
            const openUp = below < 200 && above > below;
            menu.style.maxHeight = `${Math.max(160, Math.min(360, openUp ? above : below))}px`;
            const height = menu.offsetHeight;
            const top = openUp ? rect.top - height - 8 : rect.bottom + 8;
            menu.style.left = `${Math.round(left)}px`;
            menu.style.top = `${Math.round(Math.max(MARGIN, top))}px`;
            menu.style.width = `${Math.round(width)}px`;
        }

        function close({ restoreFocus = false } = {}) {
            if (!isOpen()) return;
            menu.hidden = true;
            toggle.setAttribute("aria-expanded", "false");
            root.classList.remove("is-open");
            menu.classList.remove("is-portaled");
            for (const prop of ["left", "top", "width", "maxHeight"]) menu.style[prop] = "";
            if (menu.parentElement !== root) root.append(menu);
            instances.delete(handle);
            if (restoreFocus) toggle.focus();
        }

        function focusOption(index) {
            if (!options.length) return;
            const target = options[(index + options.length) % options.length];
            target.focus({ preventScroll: true });
            target.scrollIntoView({ block: "nearest" });
        }

        function open(focusIndex = null) {
            if (select.disabled || !options.length) return;
            for (const other of [...instances]) if (other !== handle) other.close();
            document.body.append(menu);
            menu.classList.add("is-portaled");
            menu.hidden = false;
            toggle.setAttribute("aria-expanded", "true");
            root.classList.add("is-open");
            instances.add(handle);
            position();
            const selected = options.findIndex(option => option.dataset.value === select.value);
            const target = focusIndex ?? (selected >= 0 ? selected : 0);
            requestAnimationFrame(() => {
                position();
                focusOption(target);
            });
        }

        function choose(option) {
            const changed = select.value !== option.dataset.value;
            select.value = option.dataset.value;
            refresh();
            close({ restoreFocus: true });
            if (changed) select.dispatchEvent(new Event("change", { bubbles: true }));
        }

        function typeahead(key) {
            window.clearTimeout(typedTimer);
            typed = (typed + key).toLowerCase();
            typedTimer = window.setTimeout(() => { typed = ""; }, 700);
            const norm = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
            const start = Math.max(0, options.indexOf(document.activeElement));
            for (let step = 1; step <= options.length; step += 1) {
                const index = (start + (typed.length > 1 ? step - 1 : step)) % options.length;
                if (norm(options[index].textContent).startsWith(norm(typed))) {
                    focusOption(index);
                    return;
                }
            }
        }

        function refresh() {
            const selectedOption = select.selectedOptions[0] || select.options[0];
            value.textContent = selectedOption ? selectedOption.textContent : "";
            toggle.disabled = select.disabled;
            menu.textContent = "";
            options = [...select.options].map(source => {
                const option = el("button", "dropdown-option", source.textContent);
                option.type = "button";
                option.tabIndex = -1;
                option.setAttribute("role", "option");
                option.setAttribute("aria-selected", String(source.value === select.value));
                option.dataset.value = source.value;
                return option;
            });
            menu.append(...options);
        }

        menu.addEventListener("click", event => {
            const option = event.target.closest(".dropdown-option");
            if (option) choose(option);
        });
        menu.addEventListener("keydown", event => {
            const index = options.indexOf(document.activeElement);
            if (event.key === "ArrowDown") { event.preventDefault(); focusOption(index + 1); }
            else if (event.key === "ArrowUp") { event.preventDefault(); focusOption(index - 1); }
            else if (event.key === "Home") { event.preventDefault(); focusOption(0); }
            else if (event.key === "End") { event.preventDefault(); focusOption(options.length - 1); }
            else if (event.key === "Escape") { event.preventDefault(); close({ restoreFocus: true }); }
            else if (event.key === "Tab") close();
            else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key !== " ") typeahead(event.key);
        });
        toggle.addEventListener("click", () => (isOpen() ? close() : open()));
        toggle.addEventListener("keydown", event => {
            if (event.key === "ArrowDown") { event.preventDefault(); open(); }
            else if (event.key === "ArrowUp") { event.preventDefault(); open(options.length - 1); }
            else if (event.key === "Escape") close();
        });

        const handle = { refresh, close, open, position, menuId: menu.id };
        refresh();
        return handle;
    }

    document.addEventListener("pointerdown", event => {
        if (event.target.closest?.(".dropdown, .dropdown-menu")) {
            /* Clique dentro de outro seletor fecha os demais; dentro do próprio, não. */
            const own = event.target.closest(".dropdown, .dropdown-menu");
            for (const instance of [...instances]) {
                const menu = document.getElementById(instance.menuId);
                const mine = own === menu || (own.classList.contains("dropdown") && own.contains(menu)) || own.querySelector?.(`#${instance.menuId}`);
                if (!mine) instance.close();
            }
            return;
        }
        for (const instance of [...instances]) instance.close();
    });
    const reposition = () => { for (const instance of instances) instance.position?.(); };
    window.addEventListener("resize", reposition, { passive: true });
    window.addEventListener("scroll", event => {
        if (event.target instanceof Element && event.target.closest?.(".dropdown-menu")) return;
        reposition();
    }, { passive: true, capture: true });

    window.KamyliDropdown = Object.freeze({ enhance });
})();
