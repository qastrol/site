/* test_donation.js
   Client-side tester to parse a donation line (max 150 characters) and show
   which alerts, TTS voices, and sound effects would play.
*/

(function () {
    const MAX_CHARACTERS = 150;

    function findAlert(code) {
        if (typeof alertsTable === 'undefined') return null;
        return alertsTable.find(a => (a.code || '').toLowerCase() === code.toLowerCase()) || null;
    }

    function findTts(code) {
        if (typeof ttsTable === 'undefined') return null;
        const normalized = code.toLowerCase();
        return ttsTable.find(t => (t.code || '').toLowerCase() === normalized) || null;
    }

    function findSfx(code) {
        if (typeof soundeffectsTable === 'undefined') return null;
        return soundeffectsTable.find(s => (s.code || '').toLowerCase() === code.toLowerCase()) || null;
    }

    function parseEnhancedSfx(code) {
        if (!code || !code.startsWith('(') || !code.endsWith(')')) {
            return { base: code, effects: [] };
        }

        const content = code.slice(1, -1);
        const effectChars = new Set(['^', '_', '>', '<', '%', '#']);

        const effectCounts = {
            pitch_up: 0,
            pitch_down: 0,
            faster: 0,
            slower: 0,
            echo: 0,
            robot: 0
        };

        const effectLabels = {
            pitch_up: 'Pitch omhoog',
            pitch_down: 'Pitch omlaag',
            faster: 'Sneller afspelen',
            slower: 'langzamer afspelen',
            echo: 'Echo',
            robot: 'Roboteffect'
        };

        let base = '';

        for (const char of content) {
            if (effectChars.has(char)) {
                if (char === '^') effectCounts.pitch_up++;
                else if (char === '_') effectCounts.pitch_down++;
                else if (char === '>') effectCounts.faster++;
                else if (char === '<') {
                    if (effectCounts.slower === 0) effectCounts.slower++;
                } else if (char === '%') effectCounts.echo++;
                else if (char === '#') effectCounts.robot++;
            } else {
                base += char;
            }
        }

        const effects = [];
        for (const [effectKey, count] of Object.entries(effectCounts)) {
            if (count > 0) {
                const label = effectLabels[effectKey];
                if (effectKey === 'slower') {
                    effects.push(`1x ${label}`);
                } else if (count === 1) {
                    effects.push(label);
                } else {
                    effects.push(`${count}x ${label}`);
                }
            }
        }

        return { base, effects };
    }

    function parseDonation(text) {
        const rx = /(<[^>]+>)|([a-z0-9-_]+:)|(\([^\)]+\))/gi;
        const matches = Array.from(text.matchAll(rx));
        const tokens = [];
        const appendedSegments = [];
        let sawAlert = false;
        let lastTtsVoice = null;

        for (let i = 0; i < matches.length; i++) {
            const m = matches[i];
            const token = m[0];
            const start = m.index;
            const end = start + token.length;

            if (token.startsWith('<')) {
                const code = token.trim();
                const found = findAlert(code);
                if (!sawAlert) {
                    tokens.push({
                        type: 'alert',
                        start,
                        end,
                        requested: code,
                        resolved: found ? found.code : '<noobpower>',
                        name: found ? found.name : 'Noob-Power!'
                    });
                    sawAlert = true;
                } else {
                    const nextStart = (i + 1 < matches.length) ? matches[i + 1].index : text.length;
                    const spoken = text.slice(end, nextStart).trim();
                    const extra = (token + (spoken ? ' ' + spoken : '')).trim();
                    appendedSegments.push({ text: extra, start, end: nextStart });
                }
            } else if (token.startsWith('(')) {
                const code = token.trim();
                const parsed = parseEnhancedSfx(code);
                const baseCode = `(${parsed.base})`;
                const found = findSfx(baseCode);

                if (found) {
                    tokens.push({
                        type: 'sfx',
                        start,
                        end,
                        requested: code,
                        resolved: found.code,
                        name: found.name,
                        effects: parsed.effects
                    });
                } else {
                    tokens.push({ type: 'ignored-sfx', start, end });
                }
            } else if (token.endsWith(':')) {
                const code = token.trim();
                const found = findTts(code);
                if (found) {
                    const t = {
                        type: 'tts',
                        start,
                        end,
                        requested: code,
                        resolved: found.code,
                        name: found.name,
                        textPieces: [],
                        supportsAudioTags: !!found.supportsAudioTags
                    };
                    tokens.push(t);
                    lastTtsVoice = {
                        requested: code,
                        resolved: found.code,
                        name: found.name,
                        supportsAudioTags: !!found.supportsAudioTags
                    };
                } else {
                    tokens.push({ type: 'literal', start, end, text: token });
                }
            }
        }

        const occupied = [];
        for (const t of tokens) occupied.push([t.start, t.end]);
        for (const a of appendedSegments) occupied.push([a.start, a.end]);
        occupied.sort((a, b) => a[0] - b[0]);

        const mergedOcc = [];
        for (const r of occupied) {
            if (!mergedOcc.length || r[0] > mergedOcc[mergedOcc.length - 1][1]) {
                mergedOcc.push([r[0], r[1]]);
            } else {
                mergedOcc[mergedOcc.length - 1][1] = Math.max(mergedOcc[mergedOcc.length - 1][1], r[1]);
            }
        }

        const gaps = [];
        let cur = 0;
        for (const r of mergedOcc) {
            if (cur < r[0]) gaps.push({ start: cur, end: r[0], text: text.slice(cur, r[0]) });
            cur = r[1];
        }
        if (cur < text.length) gaps.push({ start: cur, end: text.length, text: text.slice(cur) });

        for (const a of appendedSegments) {
            gaps.push({ start: a.start, end: a.end, text: a.text });
        }

        gaps.sort((a, b) => a.start - b.start);

        function findLeftTokenIndex(pos) {
            for (let i = tokens.length - 1; i >= 0; i--) if (tokens[i].end <= pos) return i;
            return -1;
        }

        function findNextTokenIndex(pos) {
            for (let i = 0; i < tokens.length; i++) if (tokens[i].start >= pos) return i;
            return -1;
        }

        for (const t of tokens) if (t.type === 'tts') t.textPieces = t.textPieces || [];

        const orphanFree = [];

        for (const g of gaps) {
            const leftIdx = findLeftTokenIndex(g.start);
            if (leftIdx !== -1) {
                const left = tokens[leftIdx];
                if (left.type === 'tts') {
                    left.textPieces.push(g.text.trim());
                    continue;
                }

                const nextIdx = findNextTokenIndex(g.end);
                if (nextIdx !== -1 && tokens[nextIdx].type === 'tts') {
                    tokens[nextIdx].textPieces.push(g.text.trim());
                    continue;
                }

                if (lastTtsVoice) {
                    const newTts = {
                        type: 'tts',
                        start: g.start,
                        end: g.end,
                        requested: '<inferred>',
                        resolved: lastTtsVoice.resolved,
                        name: lastTtsVoice.name,
                        textPieces: [g.text.trim()],
                        supportsAudioTags: !!lastTtsVoice.supportsAudioTags
                    };
                    tokens.splice(leftIdx + 1, 0, newTts);
                    continue;
                }

                orphanFree.push(g.text.trim());
            } else {
                const nextIdx = findNextTokenIndex(g.end);
                if (nextIdx !== -1 && tokens[nextIdx].type === 'tts') {
                    tokens[nextIdx].textPieces.push(g.text.trim());
                    continue;
                }
                if (lastTtsVoice) {
                    const newTts = {
                        type: 'tts',
                        start: g.start,
                        end: g.end,
                        requested: '<inferred>',
                        resolved: lastTtsVoice.resolved,
                        name: lastTtsVoice.name,
                        textPieces: [g.text.trim()],
                        supportsAudioTags: !!lastTtsVoice.supportsAudioTags
                    };
                    tokens.splice(0, 0, newTts);
                    continue;
                }
                orphanFree.push(g.text.trim());
            }
        }

        const resultsOut = [];
        for (const t of tokens) {
            if (t.type === 'alert') {
                resultsOut.push({ type: 'alert', requested: t.requested, resolved: t.resolved, name: t.name });
            } else if (t.type === 'tts') {
                const combined = (t.textPieces || []).filter(Boolean).join(' ').trim();
                resultsOut.push({
                    type: 'tts',
                    requested: t.requested,
                    resolved: t.resolved,
                    name: t.name,
                    text: combined,
                    supportsAudioTags: !!t.supportsAudioTags
                });
            } else if (t.type === 'sfx') {
                resultsOut.push({
                    type: 'sfx',
                    requested: t.requested,
                    resolved: t.resolved,
                    name: t.name,
                    effects: t.effects || []
                });
            }
        }

        if (orphanFree.length && resultsOut.every(r => r.type !== 'tts') && lastTtsVoice) {
            resultsOut.push({
                type: 'tts',
                requested: '<inferred>',
                resolved: lastTtsVoice.resolved,
                name: lastTtsVoice.name,
                text: orphanFree.join(' ').trim()
            });
        }

        const freeText = orphanFree.join(' ').trim();
        return { results: resultsOut, freeText };
    }

    function ensureDefaults(parsed, remainingText) {
        const hasAlert = parsed.some(p => p.type === 'alert');
        const hasTts = parsed.some(p => p.type === 'tts');

        if (!hasAlert) {
            const found = findAlert('<noobpower>');
            parsed.unshift({
                type: 'alert',
                requested: '<noobpower>',
                resolved: found ? found.code : '<noobpower>',
                name: found ? found.name : 'Noob-Power!',
                isDefault: true
            });
        }

        const trailing = (remainingText && remainingText.trim()) ? remainingText.trim() : '';
        if (!hasTts && trailing) {
            const defaultItem = {
                type: 'tts',
                requested: '<random>',
                resolved: 'random:',
                name: 'Willekeurige stem',
                text: trailing,
                isDefault: true,
                defaultTextProvided: true,
                supportsAudioTags: false
            };

            let insertAt = -1;
            for (let i = parsed.length - 1; i >= 0; i--) {
                if (parsed[i].type === 'alert') {
                    insertAt = i + 1;
                    break;
                }
            }
            if (insertAt === -1) parsed.push(defaultItem);
            else parsed.splice(insertAt, 0, defaultItem);
        }

        return parsed;
    }

    function createBadge(text, className) {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = text;
        return span;
    }

    function renderResults(container, parsed) {
        container.innerHTML = '';

        const freeText = parsed._freeText || '';
        const seq = Array.isArray(parsed) ? parsed.slice() : (parsed.results ? parsed.results.slice() : []);

        const firstAlertIndex = seq.findIndex(p => p.type === 'alert');
        const ordered = [];
        if (firstAlertIndex !== -1) {
            ordered.push(seq.splice(firstAlertIndex, 1)[0]);
        }

        if (freeText) {
            const firstTtsIndex = seq.findIndex(p => p.type === 'tts');
            if (firstTtsIndex !== -1) {
                const t = seq[firstTtsIndex];
                if (!(t.isDefault && t.defaultTextProvided)) {
                    t.text = (t.text ? (t.text + ' ' + freeText) : freeText).trim();
                }
            }
        }

        ordered.push(...seq);

        if (!ordered.length) {
            const empty = document.createElement('p');
            empty.className = 'tester-result__empty';
            empty.textContent = 'Geen items herkend in dit bericht.';
            container.appendChild(empty);
            return;
        }

        const heading = document.createElement('div');
        heading.className = 'tester-result__title';
        heading.textContent = 'Afspeelvolgorde';
        container.appendChild(heading);

        const list = document.createElement('ol');
        list.className = 'tester-result__list';

        ordered.forEach((it, index) => {
            const li = document.createElement('li');
            li.className = `tester-step tester-step--${it.type}`;

            const stepNum = document.createElement('span');
            stepNum.className = 'tester-step__num';
            stepNum.textContent = String(index + 1);

            const body = document.createElement('div');
            body.className = 'tester-step__body';

            if (it.type === 'alert') {
                const main = document.createElement('div');
                main.className = 'tester-step__main';
                main.append(`${it.name} `);
                main.appendChild(createBadge(it.resolved, 'tester-code-pill'));
                if (it.isDefault) {
                    main.appendChild(createBadge('Standaardalert', 'tester-tag tester-tag--default'));
                } else {
                    main.appendChild(createBadge('Alert', 'tester-tag tester-tag--alert'));
                }
                body.appendChild(main);
            } else if (it.type === 'tts') {
                const spokenRaw = it.text || '(geen tekst)';
                let spoken = spokenRaw;
                let tags = [];

                if (it.supportsAudioTags) {
                    const tagRx = /\[([^\]]+)\]/g;
                    spoken = spokenRaw.replace(tagRx, (_, g1) => {
                        tags.push(g1.trim());
                        return ' ';
                    }).replace(/\s+/g, ' ').trim();
                    if (!spoken) spoken = '(geen tekst)';
                }

                const main = document.createElement('div');
                main.className = 'tester-step__main';
                main.append(`${it.name} `);
                main.appendChild(createBadge(it.resolved || 'random:', 'tester-code-pill'));
                main.appendChild(
                    createBadge(it.isDefault ? 'Standaard TTS' : 'TTS-stem', 'tester-tag tester-tag--tts')
                );

                const quote = document.createElement('div');
                quote.className = 'tester-step__quote';
                quote.textContent = `“${spoken}”`;

                body.appendChild(main);
                body.appendChild(quote);

                if (tags.length) {
                    const tagLine = document.createElement('div');
                    tagLine.className = 'tester-step__meta';
                    tagLine.textContent = `Audio tag${tags.length > 1 ? 's' : ''}: ${tags.map(t => `[${t}]`).join(', ')}`;
                    body.appendChild(tagLine);
                }
            } else if (it.type === 'sfx') {
                const main = document.createElement('div');
                main.className = 'tester-step__main';
                main.append(`${it.name} `);
                main.appendChild(createBadge(it.resolved, 'tester-code-pill'));
                main.appendChild(createBadge('Sound effect', 'tester-tag tester-tag--sfx'));
                body.appendChild(main);

                if (it.effects && it.effects.length > 0) {
                    const meta = document.createElement('div');
                    meta.className = 'tester-step__meta';
                    meta.textContent = `Effecten: ${it.effects.join(', ')}`;
                    body.appendChild(meta);
                }
            }

            li.appendChild(stepNum);
            li.appendChild(body);
            list.appendChild(li);
        });

        container.appendChild(list);
    }

    function trimToMaxCharacters(text, notices) {
        const raw = text || '';
        if (raw.length <= MAX_CHARACTERS) return raw;
        const trimmed = raw.slice(0, MAX_CHARACTERS).trimEnd();
        notices.push(`Bericht ingekort van ${raw.length} naar ${trimmed.length} tekens (maximaal ${MAX_CHARACTERS}).`);
        return trimmed;
    }

    function init() {
        const btn = document.getElementById('donationTestBtn');
        const clear = document.getElementById('donationTestClear');
        const input = document.getElementById('donationTestInput');
        const out = document.getElementById('donationTestResult');
        const status = document.getElementById('donationTestStatus');
        const charCountEl = document.getElementById('donationCharCount');

        if (!btn || !input || !out) return;

        function updateCharCount() {
            const len = (input.value || '').length;
            if (charCountEl) {
                charCountEl.textContent = `${len} / ${MAX_CHARACTERS} tekens`;
                charCountEl.classList.toggle('is-near-limit', len >= 135 && len < MAX_CHARACTERS);
                charCountEl.classList.toggle('is-at-limit', len >= MAX_CHARACTERS);
            }
        }

        updateCharCount();
        input.addEventListener('input', updateCharCount);

        btn.addEventListener('click', () => {
            const notices = [];
            const donationMessage = trimToMaxCharacters(input.value || '', notices);
            if (input.value !== donationMessage) {
                input.value = donationMessage;
                updateCharCount();
            }

            const parsedObj = parseDonation(donationMessage);
            const parsed = ensureDefaults(parsedObj.results, parsedObj.freeText || '');
            parsed._freeText = parsedObj.freeText || '';

            renderResults(out, parsed);

            if (status) {
                const summary = `Onderdelen herkend: ${parsed.length}`;
                status.textContent = notices.length ? `${summary} · ${notices.join(' ')}` : summary;
            }
        });

        if (clear) {
            clear.addEventListener('click', () => {
                input.value = '';
                out.innerHTML = '';
                if (status) status.textContent = '';
                updateCharCount();
                input.focus();
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();