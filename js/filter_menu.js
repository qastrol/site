document.addEventListener('DOMContentLoaded', function () {
    const MOBILE_BREAKPOINT = 900;

    // --- 1. URL-FILTERS LADEN EN DEELLINKS MAKEN ---
    function getFiltersFromUrl() {
        const params = new URLSearchParams(window.location.search);
        const state = {};
        for (const [key, value] of params.entries()) {
            if (!state[key]) state[key] = [];
            state[key].push(value);
        }
        return state;
    }

    function buildShareUrlFromFilters() {
        const params = new URLSearchParams();
        const panel = document.getElementById('filterPanel');
        if (!panel) return window.location.href;

        // Verzamel alle aangevinkte checkboxes en actieve inputs
        const inputs = panel.querySelectorAll('input[type="checkbox"]:checked, input[type="text"], input[type="number"]');
        inputs.forEach(input => {
            if (input.type === 'checkbox') {
                const type = input.getAttribute('data-type') || input.id;
                params.append(type, input.value || 'true');
            } else if (input.value.trim() !== '') {
                params.set(input.id || input.name, input.value.trim());
            }
        });

        const url = new URL(window.location.href);
        url.search = params.toString();
        return url.toString();
    }

    function applyUrlToFilters() {
        const urlParams = getFiltersFromUrl();
        const panel = document.getElementById('filterPanel');
        if (!panel) return;

        let applied = false;
        Object.keys(urlParams).forEach(key => {
            const values = urlParams[key];
            values.forEach(val => {
                // Gecorrigeerde selector om de juiste checkbox te vinden
                const target = panel.querySelector(`input[data-type="${key}"][value="${CSS.escape(val)}"]`) ||
                               panel.querySelector(`#${CSS.escape(key)}`) ||
                               panel.querySelector(`input[value="${CSS.escape(val)}"]`);
                if (target) {
                    if (target.type === 'checkbox') {
                        if (!target.checked) {
                            target.checked = true;
                            target.dispatchEvent(new Event('change', { bubbles: true })); // Werk tabel en laatstgebruikte filters bij
                        }
                        applied = true;
                    } else if (target.type === 'text' || target.type === 'number') {
                        target.value = val;
                        target.dispatchEvent(new Event('input', { bubbles: true }));
                        applied = true;
                    }
                }
            });
        });

        if (applied) {
            if (typeof window.searchTable === 'function') window.searchTable();
            if (typeof window.refreshTable === 'function') window.refreshTable();
            if (typeof window.computeFilterCounts === 'function') window.computeFilterCounts();
        }
    }

    // Shared filter URLs apply on navigation; a reload should use the saved-filter prompt instead.
    const navigationEntries = window.performance && typeof window.performance.getEntriesByType === 'function'
        ? window.performance.getEntriesByType('navigation')
        : [];
    const isReload = navigationEntries.length > 0 && navigationEntries[0].type === 'reload';
    if (!isReload) setTimeout(applyUrlToFilters, 250);

    // --- 2. DEELKNOP VOOR HUIDIGE FILTERS ---
    function addShareButton() {
        const filterPanel = document.querySelector('.sidebar.filter-panel');
        if (!filterPanel || document.getElementById('shareFiltersBtn')) return;
        const isCompactMenuPage = document.body.classList.contains('alerts-page') ||
            document.body.classList.contains('tts-page') ||
            document.body.classList.contains('soundeffects-page');
        const controlsRow = document.querySelector('.controls-row');
        if (!isCompactMenuPage && !controlsRow) return;

        const shareBtn = document.createElement('button');
        shareBtn.id = 'shareFiltersBtn';
        shareBtn.type = 'button';
        shareBtn.className = isCompactMenuPage ? 'btn-muted filter-share-btn' : 'btn-muted';
        if (isCompactMenuPage) {
            shareBtn.title = 'Deel filters';
            shareBtn.setAttribute('aria-label', 'Deel filters');
            shareBtn.innerHTML = '<i class="fas fa-share-alt" aria-hidden="true"></i>';
        } else {
            shareBtn.style.marginLeft = 'auto';
            shareBtn.innerHTML = '🔗 <span class="btn-label">Deel filters</span>';
        }
        
        shareBtn.addEventListener('click', () => {
            const currentUrl = buildShareUrlFromFilters();
            navigator.clipboard.writeText(currentUrl).then(() => {
                if (typeof showCopyToast === 'function') {
                    showCopyToast('Filterlink gekopieerd!');
                } else {
                    alert('Filterlink gekopieerd naar klembord!');
                }
            });
        });

        if (isCompactMenuPage) {
            const header = filterPanel.querySelector('.filter-panel-header');
            const toggle = header && header.querySelector('.filter-toggle');
            if (header) header.insertBefore(shareBtn, toggle);
            else filterPanel.insertBefore(shareBtn, filterPanel.firstChild);
        } else {
            controlsRow.appendChild(shareBtn);
        }
    }
    addShareButton();

    // --- 3. BESTAANDE PANEL SETUP ---
    function setupPanel(panelObj) {
        const toggle = document.querySelector('.filter-toggle');
        const desktopCollapsible = document.body.classList.contains('alerts-page') ||
            document.body.classList.contains('tts-page') ||
            document.body.classList.contains('soundeffects-page');
        let desktopCollapsed = false;

        function updateToggle() {
            if (!toggle || !desktopCollapsible) return;
            const collapsed = window.innerWidth <= MOBILE_BREAKPOINT
                ? panelObj.classList.contains('collapsed')
                : desktopCollapsed;
            toggle.setAttribute('aria-expanded', String(!collapsed));
            toggle.setAttribute('aria-label', collapsed ? 'Filters tonen' : 'Filters inklappen');
            toggle.title = collapsed ? 'Filters tonen' : 'Filters inklappen';
            const icon = toggle.querySelector('i');
            if (icon) icon.className = collapsed ? 'fas fa-chevron-right' : 'fas fa-chevron-left';
        }

        function applyInitial() {
            const overlay = document.getElementById('mobileFilterOverlay');
            if (overlay && overlay.classList.contains('open')) return;
            
            if (window.innerWidth <= MOBILE_BREAKPOINT) {
                panelObj.classList.add('collapsed');
                if (toggle) toggle.setAttribute('aria-expanded', 'false');
            } else if (desktopCollapsible) {
                panelObj.classList.toggle('collapsed', desktopCollapsed);
                if (toggle) toggle.setAttribute('aria-expanded', String(!desktopCollapsed));
            } else {
                panelObj.classList.remove('collapsed');
                if (toggle) toggle.setAttribute('aria-expanded', 'true');
            }
            updateToggle();
        }

        if (toggle) {
            toggle.addEventListener('click', function () {
                const expanded = toggle.getAttribute('aria-expanded') === 'true';
                if (expanded) {
                    panelObj.classList.add('collapsed');
                    toggle.setAttribute('aria-expanded', 'false');
                } else {
                    panelObj.classList.remove('collapsed');
                    toggle.setAttribute('aria-expanded', 'true');
                }
                if (desktopCollapsible && window.innerWidth > MOBILE_BREAKPOINT) {
                    desktopCollapsed = panelObj.classList.contains('collapsed');
                }
                updateToggle();
            });
        }

        window.addEventListener('resize', applyInitial);
        applyInitial();
    }

    document.querySelectorAll('.sidebar.filter-panel').forEach(setupPanel);

    // --- 4. MOBIELE OVERLAY LOGICA ---
    function createOverlayIfNeeded() {
        if (document.getElementById('mobileFilterOverlay')) return;
        const overlay = document.createElement('div');
        overlay.id = 'mobileFilterOverlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');

        const panelWrap = document.createElement('div');
        panelWrap.className = 'overlay-panel';

        const header = document.createElement('div');
        header.className = 'overlay-header';

        const title = document.createElement('div');
        title.textContent = 'Filters';
        title.style.fontWeight = '700';

        const closeBtn = document.createElement('button');
        closeBtn.className = 'overlay-close';
        closeBtn.setAttribute('aria-label', 'Sluit filters');
        closeBtn.innerHTML = '&times;';

        header.appendChild(title);
        header.appendChild(closeBtn);
        panelWrap.appendChild(header);

        const contentHolder = document.createElement('div');
        contentHolder.className = 'overlay-content';
        panelWrap.appendChild(contentHolder);

        const footer = document.createElement('div');
        footer.className = 'overlay-footer';
        const applyBtn = document.createElement('button');
        applyBtn.className = 'overlay-apply';
        applyBtn.type = 'button';
        applyBtn.textContent = 'Filters toepassen';
        footer.appendChild(applyBtn);
        panelWrap.appendChild(footer);

        overlay.appendChild(panelWrap);
        document.body.appendChild(overlay);

        closeBtn.addEventListener('click', () => closeOverlay());
        applyBtn.addEventListener('click', () => closeOverlay());

        function getVisibleCountFallback() {
            const selectors = ['#alertList li', '#soundEffectsList li', '#ttsList li', '#redeemList li', '#alertTable tr', '#soundEffectsTable tr', '#ttsTable tr', '#redeemTable tr'];
            for (const sel of selectors) {
                const nodes = document.querySelectorAll(sel);
                if (nodes && nodes.length > 0) {
                    const visible = Array.from(nodes).filter(n => n.style.display !== 'none');
                    return visible.length;
                }
            }
            return 0;
        }

        function getCurrentCount() {
            const rc = document.getElementById('rowCount');
            if (rc && rc.textContent !== undefined && rc.textContent !== null) {
                const v = parseInt(rc.textContent, 10);
                if (!isNaN(v)) return v;
            }
            return getVisibleCountFallback();
        }

        function updateApplyText() {
            const count = getCurrentCount();
            applyBtn.textContent = `Toon ${count} resultaat${count === 1 ? '' : 'en'}`;
        }

        const rowCountEl = document.getElementById('rowCount');
        if (rowCountEl) {
            const rowObserver = new MutationObserver(updateApplyText);
            rowObserver.observe(rowCountEl, { childList: true, characterData: true, subtree: true });
        }

        contentHolder.addEventListener('input', updateApplyText);
        contentHolder.addEventListener('change', updateApplyText);
        updateApplyText();

        overlay.addEventListener('click', (ev) => {
            if (ev.target === overlay) closeOverlay();
        });
    }

    let movedPanelState = null;

    function openOverlay(panelTarget) {
        if (window.innerWidth > MOBILE_BREAKPOINT) return;
        createOverlayIfNeeded();
        const overlay = document.getElementById('mobileFilterOverlay');
        const contentHolder = overlay.querySelector('.overlay-content');

        movedPanelState = {
            panel: panelTarget,
            parent: panelTarget.parentNode,
            nextSibling: panelTarget.nextSibling
        };

        contentHolder.appendChild(panelTarget);
        overlay.classList.add('open');
        panelTarget.classList.remove('collapsed');
    }

    function closeOverlay() {
        const overlay = document.getElementById('mobileFilterOverlay');
        if (!overlay || !movedPanelState) return;

        const { panel: pTarget, parent, nextSibling } = movedPanelState;
        if (nextSibling) parent.insertBefore(pTarget, nextSibling);
        else parent.appendChild(pTarget);

        if (window.innerWidth <= MOBILE_BREAKPOINT) {
            pTarget.classList.add('collapsed');
            const toggle = document.querySelector('.filter-toggle');
            if (toggle) toggle.setAttribute('aria-expanded', 'false');
        }

        overlay.classList.remove('open');
        movedPanelState = null;
    }

    document.querySelectorAll('.mobile-filter-open').forEach(btn => {
        btn.addEventListener('click', () => {
            if (window.innerWidth > MOBILE_BREAKPOINT) return;
            const panelTarget = document.querySelector('.sidebar.filter-panel');
            if (!panelTarget) return;
            openOverlay(panelTarget);
        });
    });
});