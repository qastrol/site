document.addEventListener("DOMContentLoaded", function () {
    const navContainer = document.getElementById("navbar");

    // Quick switch for navigation variants.
    // Change `NAV_VARIANT` to 'kerst' to enable the KerstKnallers variant.
    // One quick edit: set NAV_VARIANT = 'kerst' (default is 'default').
    const NAV_VARIANT = 'kerst'; // 'default' | 'kerst'

    const homeHref = NAV_VARIANT === 'kerst' ? 'kerstknallers.html' : 'index.html';
    const secondLinkHref = NAV_VARIANT === 'kerst' ? 'alerts.html' : 'noobpoints.html';
    const secondLinkLabel = NAV_VARIANT === 'kerst' ? 'Alerts' : 'Noob-Points!';

    // Navigatie HTML direct insluiten (brand links, navigatie rechts)
    const navHTML = `
            <header class="site-header">
                <div class="nav-container">
                    <div class="site-branding">
                        <a href="${homeHref}" class="site-title"><img src="images/QastrolLogo.png" alt="Logo's" class="nav-logo"></a>
                    </div>
                    <nav class="site-nav" aria-label="Hoofd navigatie">
                        <ul id="nav-menu">
                            <li><a href="${homeHref}">Home</a></li>
                            <li><a href="${secondLinkHref}">${secondLinkLabel}</a></li>
                            <li><a href="tts.html">TTS-stemmen</a></li>
                            <li><a href="soundeffects.html">Sound Effects</a></li>
                            <li>
                                <button id="mode-toggle" title="Zet dark mode aan/uit">
                                    <i id="mode-icon" class="fas fa-sun"></i>
                                </button>
                            </li>
                        </ul>
                    </nav>
                    <button class="hamburger" id="hamburger" aria-label="Menu" aria-expanded="false">
                        <span></span>
                        <span></span>
                        <span></span>
                    </button>
                </div>
            </header>
        `;

    // Voeg de navigatie HTML toe aan de container
    navContainer.innerHTML = navHTML;

    // Footer HTML: knop bovenaan, links hieronder
    const footerHTML = `
        <footer id="site-footer">
            <div class="footer-inner">
                <div class="footer-top">
                    <button id="back-to-top" title="Terug naar boven">Terug naar boven</button>
                </div>
                <div class="footer-links">
                    <a href="kerstknallers.html">Home</a>
                    <a href="alerts.html">Alerts</a>
                    <a href="tts.html">TTS</a>
                    <a href="soundeffects.html">Sound Effects</a>
                </div>
            </div>
        </footer>
    `;

    // Append footer to the end of the body so it appears on every page
    document.body.insertAdjacentHTML('beforeend', footerHTML);

    // After injecting the header into the page, adjust page spacing so the header
    // doesn't overlap content (especially on mobile). Then initialize behavior.
    function adjustContentForHeader() {
        const header = document.querySelector('.site-header');
        const content = document.querySelector('.content');
        const navMenu = document.getElementById('nav-menu');
        const footer = document.getElementById('site-footer');
        if (header && content) {
            // set top padding equal to header height so content is never hidden
            const h = header.offsetHeight;
            content.style.paddingTop = (h + 8) + 'px';
            // if the nav menu is absolutely positioned on mobile, place it below header
            if (navMenu) {
                navMenu.style.top = h + 'px';
            }
                // footer is static (not fixed), so it sits after the content
                // and does not require extra bottom padding here.
        }
    }

    // Run initial scripts and wire events
    executeNavScripts();
    // Adjust on load and on resize in case header height changes (responsive)
    adjustContentForHeader();
    window.addEventListener('resize', adjustContentForHeader);

    function executeNavScripts() {
        const modeToggle = document.getElementById("mode-toggle");
        const modeIcon = document.getElementById("mode-icon");
        const html = document.documentElement;

        // Dark mode logica
        const isDarkMode = localStorage.getItem("dark-mode") === "true";
        if (isDarkMode) {
            html.setAttribute("data-theme", "dark");
            modeIcon.classList.replace("fa-sun", "fa-moon");
        } else {
            html.setAttribute("data-theme", "light");
            modeIcon.classList.replace("fa-moon", "fa-sun");
        }

        modeToggle.addEventListener("click", () => {
            const currentTheme = html.getAttribute("data-theme");
            const newTheme = currentTheme === "dark" ? "light" : "dark";
            html.setAttribute("data-theme", newTheme);

            if (newTheme === "dark") {
                modeIcon.classList.replace("fa-sun", "fa-moon");
            } else {
                modeIcon.classList.replace("fa-moon", "fa-sun");
            }

            localStorage.setItem("dark-mode", newTheme === "dark");
        });

        // Hamburger-menu logica
        const hamburger = document.getElementById("hamburger");
        const navMenu = document.getElementById("nav-menu");

        // Toggle menu and ensure aria-expanded is updated for accessibility
        hamburger.addEventListener("click", (ev) => {
            const isOpen = navMenu.classList.toggle("show"); // add/remove 'show'
            hamburger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            // position the menu under the header (recompute in case of dynamic header)
            const header = document.querySelector('.site-header');
            if (header && navMenu) navMenu.style.top = header.offsetHeight + 'px';
            ev.stopPropagation();
        });

        // Sluit het menu wanneer ergens anders op de pagina wordt geklikt
        document.addEventListener('click', (event) => {
            if (!hamburger.contains(event.target) && !navMenu.contains(event.target)) {
                navMenu.classList.remove('show');
                hamburger.setAttribute('aria-expanded', 'false');
            }
        });

        // Back-to-top knop gedrag
        const backToTop = document.getElementById('back-to-top');
        if (backToTop) {
            backToTop.addEventListener('click', (ev) => {
                ev.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const list = document.querySelector('.item-listing');
    const header = document.querySelector('.item-listing__header');
    const buttons = document.querySelectorAll('.view-toggle .view-btn');
    if (!list || !buttons.length) return;

    const defaultMode = document.body.classList.contains('alerts-page') ? 'list' : 'compact';
    const STORAGE_KEY = `listingViewMode:${list.id}`;
    const observedWidths = new WeakMap();
    let codeFitScheduled = false;
    let codeResizeObserver;
    const supportsResizeObserver = typeof ResizeObserver !== 'undefined';

    function setView(mode) {
        const isCompact = mode === 'compact';
        list.classList.toggle('compact-view', isCompact);
        if (header) header.classList.toggle('is-hidden', isCompact);

        buttons.forEach(btn => {
            const active = btn.dataset.view === mode;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        scheduleCodeFit();
        try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) { }
    }

    function fitCompactCodes() {
        const isCompact = list.classList.contains('compact-view');
        list.querySelectorAll('.item-meta .item-code').forEach(code => {
            code.style.fontSize = '';
            code.classList.remove('code-fit-nowrap');
            if (!isCompact || getComputedStyle(code).display === 'none') return;

            code.classList.add('code-fit-nowrap');
            let fontSize = parseFloat(getComputedStyle(code).fontSize);
            const minFontSize = 8;
            const range = document.createRange();
            range.selectNodeContents(code);
            const style = getComputedStyle(code);
            const availableTextWidth = code.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            while (range.getBoundingClientRect().width > availableTextWidth && fontSize > minFontSize) {
                fontSize = Math.max(minFontSize, fontSize - 0.25);
                code.style.fontSize = `${fontSize}px`;
            }

            code.classList.remove('code-fit-nowrap');
        });
    }

    function scheduleCodeFit() {
        if (codeFitScheduled) return;
        codeFitScheduled = true;
        const fit = () => {
            codeFitScheduled = false;
            fitCompactCodes();
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fit);
        else setTimeout(fit, 0);
    }

    function observeCodeWidths() {
        if (supportsResizeObserver) {
            if (!codeResizeObserver) {
                codeResizeObserver = new ResizeObserver(entries => {
                    let widthChanged = false;
                    entries.forEach(entry => {
                        const width = entry.contentRect.width;
                        const previousWidth = observedWidths.get(entry.target);
                        observedWidths.set(entry.target, width);
                        if (previousWidth === undefined || Math.abs(previousWidth - width) > 0.5) widthChanged = true;
                    });
                    if (widthChanged) scheduleCodeFit();
                });
            }

            codeResizeObserver.disconnect();
            list.querySelectorAll('.item-meta').forEach(meta => codeResizeObserver.observe(meta));
        }
        scheduleCodeFit();
    }

    const listObserver = new MutationObserver(observeCodeWidths);
    listObserver.observe(list, { childList: true, attributes: true, attributeFilter: ['class'] });
    if (!supportsResizeObserver) window.addEventListener('resize', scheduleCodeFit);

    buttons.forEach(btn => {
        btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    let savedMode = defaultMode;
    try { savedMode = localStorage.getItem(STORAGE_KEY) || defaultMode; } catch (e) { }
    setView(savedMode === 'list' ? 'list' : 'compact');
    observeCodeWidths();
});