/**
 * Tiny, safe Markdown renderer for chat answers.
 *
 * Security model: the whole input is HTML-escaped FIRST, so nothing in the
 * answer can ever produce a tag or attribute. Only after that do we convert a
 * small Markdown subset (bold, italics, inline code, links, lists, headings,
 * line breaks) into the handful of tags we emit ourselves. Link URLs are
 * restricted to http(s) and mailto.
 */

const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const unescapeHtml = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

/** Returns an attribute-safe href, or null if the scheme is not allowed. */
function safeHref(escapedUrl: string): string | null {
  const url = unescapeHtml(escapedUrl).trim();
  if (!/^(https?:\/\/|mailto:)/i.test(url)) return null;
  return escapeHtml(url);
}

const anchorOpen = (href: string): string =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">`;

/** Inline Markdown on an already-escaped single block of text. */
function renderInline(escaped: string): string {
  // Finished HTML fragments are parked in placeholders so later regexes
  // (bold/italics/autolinks) never touch tags or URLs we already emitted.
  const parked: string[] = [];
  const park = (html: string): string => `\u0000${parked.push(html) - 1}\u0000`;

  let s = escaped;

  // `inline code`
  s = s.replace(/`([^`\n]+)`/g, (_, code: string) => park(`<code>${code}</code>`));

  // [text](url)
  s = s.replace(
    /\[([^\]\n]+)\]\(\s*([^)\s]+)\s*\)/g,
    (match, text: string, url: string) => {
      const href = safeHref(url);
      return href ? park(anchorOpen(href)) + text + park('</a>') : match;
    }
  );

  // Bare URLs
  // (stops before escaped quotes/brackets such as &quot; so they stay outside)
  const bareUrl =
    /(?<!\u0000)\bhttps?:\/\/(?:(?!&(?:quot|#39|lt|gt);)[^\s<\u0000])*[^\s<\u0000.,:;!?)\]'"*_&]/g;
  s = s.replace(bareUrl, (url) => {
    const href = safeHref(url);
    return href ? park(`${anchorOpen(href)}${url}</a>`) : url;
  });

  // Bare e-mail addresses
  s = s.replace(
    /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi,
    (email) => park(`${anchorOpen(`mailto:${email}`)}${email}</a>`)
  );

  // **bold** / __bold__
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>');

  // *italic* / _italic_
  s = s.replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w])_(?=[^\s_])([^_\n]*?[^\s_])_(?!\w)/g, '$1<em>$2</em>');

  // Restore parked fragments.
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => parked[Number(i)] ?? '');
}

type Block =
  | { kind: 'p'; lines: string[] }
  | { kind: 'ul' | 'ol'; items: string[][] }
  | { kind: 'h'; text: string }
  | { kind: 'hr' };

export function renderMarkdown(markdown: string): string {
  const lines = escapeHtml(markdown.replace(/\r\n?/g, '\n').trim()).split('\n');
  const blocks: Block[] = [];
  let current: Block | null = null;

  const flush = () => {
    if (current) blocks.push(current);
    current = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }

    const ul = /^\s*[-*+•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d{1,3}[.)]\s+(.*)$/.exec(line);
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      blocks.push({ kind: 'hr' });
    } else if (heading) {
      flush();
      blocks.push({ kind: 'h', text: heading[1] });
    } else if (ul || ol) {
      const kind = ul ? 'ul' : 'ol';
      const text = (ul ?? ol)![1];
      if (current?.kind !== kind) {
        flush();
        current = { kind, items: [] };
      }
      current.items.push([text]);
    } else if ((current?.kind === 'ul' || current?.kind === 'ol') && /^\s+/.test(line)) {
      // Indented continuation of the previous list item.
      current.items[current.items.length - 1].push(line.trim());
    } else {
      if (current?.kind !== 'p') {
        flush();
        current = { kind: 'p', lines: [] };
      }
      current.lines.push(line.trim());
    }
  }
  flush();

  return blocks
    .map((b) => {
      switch (b.kind) {
        case 'p':
          return `<p>${b.lines.map(renderInline).join('<br>')}</p>`;
        case 'h':
          return `<p class="hm-md-heading"><strong>${renderInline(b.text)}</strong></p>`;
        case 'hr':
          return '<hr>';
        default:
          return `<${b.kind}>${b.items
            .map((item) => `<li>${item.map(renderInline).join('<br>')}</li>`)
            .join('')}</${b.kind}>`;
      }
    })
    .join('');
}
