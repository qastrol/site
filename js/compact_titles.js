(() => {
    const lists = document.querySelectorAll('#alertList, #ttsList, #soundEffectsList');
    const lastWidths = new WeakMap();

    function fitName(name) {
        const text = name.querySelector('.item-name-text');
        const list = name.closest('.item-listing');
        if (!text || !list) return;

        if (!list.classList.contains('compact-view')) {
            text.style.fontSize = '';
            text.style.whiteSpace = '';
            lastWidths.delete(name);
            return;
        }

        const width = name.clientWidth;
        if (lastWidths.get(name) === width) return;
        lastWidths.set(name, width);

        text.style.fontSize = '';
        text.style.whiteSpace = 'nowrap';
        const baseSize = parseFloat(getComputedStyle(text).fontSize);
        const minSize = Math.max(0, baseSize - 1);
        let size = baseSize;

        while (text.scrollWidth > text.clientWidth && size > minSize) {
            size = Math.max(minSize, size - 1);
            text.style.fontSize = `${size}px`;
        }

        if (text.scrollWidth > text.clientWidth) {
            text.style.whiteSpace = 'normal';
        }
    }

    function observeNames(list) {
        list.querySelectorAll('.item-name').forEach(name => {
            fitName(name);
            if (resizeObserver) resizeObserver.observe(name);
        });
    }

    const resizeObserver = typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(entries => entries.forEach(entry => fitName(entry.target)));

    lists.forEach(list => {
        observeNames(list);
        new MutationObserver(() => observeNames(list)).observe(list, {
            attributes: true,
            attributeFilter: ['class'],
            childList: true,
            subtree: true
        });
    });

    if (!resizeObserver) {
        window.addEventListener('resize', () => lists.forEach(observeNames));
    }
})();
