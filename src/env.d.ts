/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Base URL of the "Ask about Milan" RAG chat API (no trailing slash needed). */
  readonly PUBLIC_HIREME_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
