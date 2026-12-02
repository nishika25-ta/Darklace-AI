/**
 * Minimal, safe markdown for assistant replies.
 * Everything is HTML-escaped first; only a fixed set of tags is produced.
 * Supports: fenced code, inline code, bold, italic, http(s) links, headings, lists, paragraphs.
 */
(function () {
    const escapeHTML = (s) => s
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    function inline(text) {
        // protect inline code first so its contents are not formatted
        const codes = [];
        let out = text.replace(/`([^`\n]+)`/g, (_, code) => {
            codes.push(code);
            return `\u0000${codes.length - 1}\u0000`;
        });
        out = escapeHTML(out)
            .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
            .replace(/(^|[^*\w])\*([^*\n]+)\*(?=[^*\w]|$)/g, '$1<em>$2</em>')
            .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer noopener">$1</a>');
        return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHTML(codes[Number(i)])}</code>`);
    }

    function codeBlock(lang, body) {
        const label = escapeHTML(lang || 'code');
        return `<div class="code"><div class="code__bar"><span>${label}</span>` +
            `<button type="button" class="act" data-copy-code>Copy</button></div>` +
            `<pre><code>${escapeHTML(body.replace(/\n$/, ''))}</code></pre></div>`;
    }

    function blocks(text) {
        const lines = text.split('\n');
        const html = [];
        let para = [];
        let list = null; // { type: 'ul' | 'ol', items: [] }

        const flushPara = () => {
            if (para.length) html.push(`<p>${inline(para.join(' '))}</p>`);
            para = [];
        };
        const flushList = () => {
            if (list) html.push(`<${list.type}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.type}>`);
            list = null;
        };

        for (const line of lines) {
            const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
            const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
            const heading = line.match(/^(#{1,4})\s+(.*)$/);
            if (bullet || numbered) {
                flushPara();
                const type = bullet ? 'ul' : 'ol';
                if (!list || list.type !== type) { flushList(); list = { type, items: [] }; }
                list.items.push((bullet || numbered)[1]);
            } else if (heading) {
                flushPara(); flushList();
                html.push(`<h4>${inline(heading[2])}</h4>`);
            } else if (!line.trim()) {
                flushPara(); flushList();
            } else {
                flushList();
                para.push(line.trim());
            }
        }
        flushPara(); flushList();
        return html.join('');
    }

    function render(source) {
        // split on fenced code; an unclosed fence (mid-stream) renders as code so far
        const parts = [];
        const fence = /```([\w+-]*)\n?([\s\S]*?)(```|$)/g;
        let last = 0;
        let match;
        while ((match = fence.exec(source)) !== null) {
            if (match.index > last) parts.push(blocks(source.slice(last, match.index)));
            parts.push(codeBlock(match[1], match[2]));
            last = fence.lastIndex;
            if (match[0].length === 0) break;
        }
        if (last < source.length) parts.push(blocks(source.slice(last)));
        return parts.join('');
    }

    window.DarklaceMarkdown = { render, escapeHTML };
})();
