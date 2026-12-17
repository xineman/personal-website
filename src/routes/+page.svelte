<script lang="ts">
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<svelte:head>
  <title>Trip stories</title>
  <meta name="description" content="Trip and adventure stories, with photos and route maps.">
</svelte:head>

<main>
  <h1>Trip stories</h1>
  {#if data.stories.length}
    <ul>
      {#each data.stories as story (story.id)}
        <li>
          <a href="/s/{story.slug}">{story.title}</a>
          <p>{story.description}</p>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="empty">No stories have been published yet.</p>
  {/if}
</main>

<style>
  main {
    max-width: 46rem;
    margin: 0 auto;
    padding: clamp(2.5rem, 8vw, 6rem) clamp(1.25rem, 5vw, 2rem);
  }
  h1 {
    font: 800 clamp(2.6rem, 6vw, 4rem)/0.95 var(--font-display);
    letter-spacing: -.022em;
    margin-bottom: 2rem;
  }
  ul { display: grid; gap: 1.5rem; padding: 0; margin: 0; list-style: none; }
  li { border-top: 1px solid var(--color-rule); padding-top: .9rem; }
  a { font: 800 1.75rem/1.1 var(--font-display); color: var(--color-ink); }
  a:hover { color: var(--color-route-ink); }
  p { margin-top: .35rem; color: var(--color-copy); }
  .empty { color: var(--color-copy); }
</style>
