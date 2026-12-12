<script lang="ts">
  import type { RouteChapter } from './route-data.js';

  interface Props {
    chapter: RouteChapter;
    onClose: () => void;
    onReadChapter: (id: string) => void;
    onInspectRoute: () => void;
  }

  let { chapter, onClose, onReadChapter, onInspectRoute }: Props = $props();
  const titleId = $props.id();
  const day = (value: number) => String(value).padStart(2, '0');
</script>

<section class="stop-card" aria-labelledby={titleId}>
  <header class="stop-card__head">
    <div class="stop-card__title">
      <h2 id={titleId}>{chapter.title}</h2>
      <p class="stop-card__meta">Days {day(chapter.days[0])}–{day(chapter.days[1])} · {chapter.location}</p>
    </div>
    <button type="button" class="stop-card__close" aria-label="Close stop summary" onclick={onClose}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  </header>
  {#if chapter.blurb}
    <p class="stop-card__blurb">{chapter.blurb}</p>
  {/if}
  <div class="stop-card__actions">
    <button type="button" class="stop-card__primary" onclick={() => onReadChapter(chapter.id)}>
      Read full chapter
    </button>
    <button type="button" class="stop-card__secondary" onclick={onInspectRoute}>
      Inspect elevation
    </button>
  </div>
</section>

<style>
  .stop-card {
    position: absolute;
    z-index: 3;
    top: 1.35rem;
    right: 4.25rem;
    width: min(22.5rem, calc(100% - 5.75rem));
    padding: .9rem 1rem 1rem;
    border: 1px solid var(--color-ink);
    background: var(--color-paper);
    color: var(--color-ink);
    pointer-events: auto;
  }
  .stop-card__head {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: .5rem;
  }
  .stop-card__title { min-width: 0; }
  .stop-card__title h2 {
    font: 800 clamp(1.55rem, 2.2vw, 2rem)/.96 var(--font-display);
    letter-spacing: -.02em;
    text-wrap: balance;
  }
  .stop-card__meta {
    margin-top: .32rem;
    color: var(--color-copy);
    font: 650 .78rem/1.35 var(--font-ui);
  }
  .stop-card__close {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -.35rem -.4rem 0 0;
    padding: 0;
    border: 1px solid transparent;
    background: transparent;
    color: var(--color-ink);
    cursor: pointer;
  }
  .stop-card__close:hover { border-color: var(--color-ink); background: var(--color-route); }
  .stop-card__close:focus-visible { outline-offset: -4px; }
  .stop-card__blurb {
    margin-top: .7rem;
    color: var(--color-copy);
    font: .98rem/1.55 var(--font-prose);
    overflow-wrap: break-word;
  }
  .stop-card__actions {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
    margin-top: .85rem;
  }
  .stop-card__actions button {
    min-height: 2.75rem;
    padding: .45rem .8rem;
    border: 1px solid var(--color-ink);
    font-size: .81rem;
    cursor: pointer;
  }
  .stop-card__actions button:focus-visible { outline-offset: -4px; }
  .stop-card__primary {
    background: var(--color-route);
    color: var(--color-ink);
    font-weight: 760;
  }
  .stop-card__primary:hover {
    background: var(--color-ink);
    color: var(--color-paper);
  }
  .stop-card__secondary {
    background: var(--color-paper);
    color: var(--color-ink);
    font-weight: 680;
  }
  .stop-card__secondary:hover { background: var(--color-route); }

  @media (max-width: 1060px) {
    .stop-card {
      z-index: 4;
      inset: auto .55rem .55rem;
      width: auto;
    }
  }
</style>
