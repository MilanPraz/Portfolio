// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import icon from 'astro-icon';

// Production origin used for canonical URLs, the sitemap, RSS and social tags.
// Override with the SITE_URL environment variable (e.g. for preview deployments).
const SITE_URL = process.env.SITE_URL || 'https://www.milanprajapati.com.np';

/**
 * The page layout renders each post's title as the page's only <h1>, so `#`
 * headings inside Markdown content are demoted to <h2>. The `md-h1` class
 * keeps their original look (see .prose .md-h1 in global.css).
 */
function rehypeDemoteH1() {
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'h1') {
      node.tagName = 'h2';
      const cls = node.properties?.className;
      node.properties = {
        ...node.properties,
        className: [...(Array.isArray(cls) ? cls : cls ? [cls] : []), 'md-h1'],
      };
    }
    node.children?.forEach(walk);
  };
  return walk;
}

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  // One URL per page: internal links, canonicals and the sitemap all omit the
  // trailing slash (Vercel redirects "/path/" -> "/path", see vercel.json).
  trailingSlash: 'never',
  integrations: [mdx(), sitemap(), icon()],
  markdown: {
    rehypePlugins: [rehypeDemoteH1],
  },

  vite: {
    plugins: [tailwindcss()],
  },
});
