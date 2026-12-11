/**
 * "Ask about Milan" chat logic. Loaded lazily the first time the widget is
 * opened (or the launcher is hovered/focused), so it costs nothing on page load.
 *
 * The API is stateless: only the current question is ever sent. The visible
 * conversation is kept in sessionStorage purely for display across pages.
 */
import { renderMarkdown } from './markdown';

const API_URL = (
  import.meta.env.PUBLIC_HIREME_API_URL || 'https://hireme.milanprajapati.com.np'
).replace(/\/+$/, '');

const MIN_LEN = 2;
const MAX_LEN = 500;
const COUNTER_FROM = 400;
const TIMEOUT_MS = 45_000;
const STORAGE_KEY = 'hireme-chat:messages';
const MAX_STORED = 60;

const EMAIL = '[milanprazz@gmail.com](mailto:milanprazz@gmail.com)';
const MSG = {
  validation: 'Please write a question between 2 and 500 characters.',
  rateLimit: "You're asking a lot of questions! Please wait a minute and try again.",
  unavailable: `The assistant is unavailable right now. You can email Milan at ${EMAIL}.`,
  network: `Couldn't reach the assistant. Check your connection or email Milan at ${EMAIL}.`,
} as const;

type Role = 'user' | 'assistant' | 'error';
interface Message {
  role: Role;
  text: string;
}

function loadMessages(): Message[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is Message =>
        !!m &&
        typeof m.text === 'string' &&
        (m.role === 'user' || m.role === 'assistant' || m.role === 'error')
    );
  } catch {
    return [];
  }
}

function saveMessages(messages: Message[]): void {
  try {
    if (messages.length) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_STORED)));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    /* storage full or disabled: the chat still works, it just won't persist */
  }
}

async function askApi(question: string): Promise<{ ok: boolean; text: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
      signal: controller.signal,
    });
    if (res.ok) {
      const data: unknown = await res.json().catch(() => null);
      const answer = (data as { answer?: unknown } | null)?.answer;
      return typeof answer === 'string' && answer.trim()
        ? { ok: true, text: answer }
        : { ok: false, text: MSG.unavailable };
    }
    if (res.status === 422) return { ok: false, text: MSG.validation };
    if (res.status === 429) return { ok: false, text: MSG.rateLimit };
    return { ok: false, text: MSG.unavailable };
  } catch {
    // Network failure, CORS failure or our 45 s timeout.
    return { ok: false, text: MSG.network };
  } finally {
    window.clearTimeout(timer);
  }
}

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initChat(root: HTMLElement): void {
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const scroller = $<HTMLDivElement>('[data-hm-scroller]');
  const list = $<HTMLDivElement>('[data-hm-list]');
  const welcome = $<HTMLDivElement>('[data-hm-welcome]');
  const live = $<HTMLDivElement>('[data-hm-live]');
  const form = $<HTMLFormElement>('[data-hm-form]');
  const input = $<HTMLTextAreaElement>('[data-hm-input]');
  const send = $<HTMLButtonElement>('[data-hm-send]');
  const counter = $<HTMLSpanElement>('[data-hm-counter]');
  const hint = $<HTMLParagraphElement>('[data-hm-hint]');
  const clear = $<HTMLButtonElement>('[data-hm-clear]');

  let messages = loadMessages();
  let pending = false;
  // Bumped on "Clear chat" so a late answer to a cleared question is dropped.
  let generation = 0;

  /* ---------- rendering ---------- */

  function createBubble(msg: Message): HTMLElement {
    const row = document.createElement('div');
    row.className = `hm-msg hm-msg--${msg.role}`;
    const bubble = document.createElement('div');
    bubble.className = 'hm-bubble';
    if (msg.role === 'user') {
      bubble.textContent = msg.text;
    } else {
      bubble.classList.add('hm-md');
      // Safe: renderMarkdown escapes all HTML before adding its own tags.
      bubble.innerHTML = renderMarkdown(msg.text);
    }
    row.append(bubble);
    return row;
  }

  function scrollToMessage(el: HTMLElement): void {
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
    // Long answers: show their beginning, not their end.
    const top =
      el.offsetHeight > scroller.clientHeight - 24
        ? el.offsetTop - 12
        : scroller.scrollHeight;
    scroller.scrollTo({ top, behavior });
  }

  function announce(text: string): void {
    live.textContent = '';
    window.setTimeout(() => (live.textContent = text), 50);
  }

  function syncChrome(): void {
    const empty = messages.length === 0;
    welcome.hidden = !empty;
    clear.hidden = empty;
    const len = input.value.length;
    counter.hidden = len < COUNTER_FROM;
    counter.textContent = `${len}/${MAX_LEN}`;
    counter.classList.toggle('hm-counter--max', len >= MAX_LEN);
    send.disabled = pending || input.value.trim().length === 0;
  }

  function addMessage(msg: Message, opts: { announce?: boolean } = {}): void {
    messages.push(msg);
    saveMessages(messages);
    const el = createBubble(msg);
    list.append(el);
    syncChrome();
    scrollToMessage(el);
    if (opts.announce) announce(`Assistant: ${el.textContent ?? ''}`);
  }

  function showTyping(): HTMLElement {
    const row = document.createElement('div');
    row.className = 'hm-msg hm-msg--assistant';
    row.innerHTML =
      '<div class="hm-bubble hm-typing"><span></span><span></span><span></span>' +
      '<span class="sr-only">Assistant is typing…</span></div>';
    list.append(row);
    scroller.setAttribute('aria-busy', 'true');
    scrollToMessage(row);
    return row;
  }

  function autoGrow(): void {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 144)}px`;
  }

  /* ---------- sending ---------- */

  async function ask(raw: string): Promise<void> {
    if (pending) return;
    const question = raw.trim();
    if (question.length < MIN_LEN || question.length > MAX_LEN) {
      hint.textContent = MSG.validation;
      hint.hidden = false;
      return;
    }
    hint.hidden = true;

    const gen = generation;
    pending = true;
    input.value = '';
    autoGrow();
    addMessage({ role: 'user', text: question });
    const typing = showTyping();
    syncChrome();

    const result = await askApi(question);

    typing.remove();
    // Chat was cleared while waiting: drop this answer, leave newer state alone.
    if (gen !== generation) return;
    scroller.removeAttribute('aria-busy');
    pending = false;
    addMessage({ role: result.ok ? 'assistant' : 'error', text: result.text }, { announce: true });
  }

  /* ---------- events ---------- */

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void ask(input.value);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!pending) form.requestSubmit();
    }
  });

  input.addEventListener('input', () => {
    if (input.value.length > MAX_LEN) input.value = input.value.slice(0, MAX_LEN);
    hint.hidden = true;
    autoGrow();
    syncChrome();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-hm-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      void ask(chip.textContent ?? '');
      input.focus();
    });
  });

  clear.addEventListener('click', () => {
    generation++;
    messages = [];
    saveMessages(messages);
    list.replaceChildren();
    scroller.removeAttribute('aria-busy');
    pending = false;
    hint.hidden = true;
    syncChrome();
    announce('Chat cleared');
    input.focus();
  });

  /* ---------- restore ---------- */

  list.replaceChildren(...messages.map(createBubble));
  syncChrome();
}
