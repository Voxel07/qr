<script lang="ts">
  type Name = 'brand' | 'lock' | 'upload' | 'close' | 'download' | 'image' | 'code' | 'Square' | 'Rounded' | 'Dots' | 'Diamond';

  let { name, size = 20 }: { name: Name; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
  {#if name === 'brand'}
    <path fill="currentColor" fill-rule="evenodd" d="M3 3h7v7H3V3Zm2 2v3h3V5H5Zm9-2h7v7h-7V3Zm2 2v3h3V5h-3ZM3 14h7v7H3v-7Zm2 2v3h3v-3H5Zm9-2h3v3h4v4h-3v-2h-2v2h-2v-7Zm5 0h2v2h-2v-2Z" clip-rule="evenodd" />
  {:else if name === 'Square' || name === 'Rounded'}
    <g fill="currentColor">
      <rect x="3" y="3" width="7" height="7" rx={name === 'Rounded' ? 2.3 : 0} />
      <rect x="14" y="3" width="7" height="7" rx={name === 'Rounded' ? 2.3 : 0} />
      <rect x="3" y="14" width="7" height="7" rx={name === 'Rounded' ? 2.3 : 0} />
      <rect x="14" y="14" width="7" height="7" rx={name === 'Rounded' ? 2.3 : 0} />
    </g>
  {:else if name === 'Dots'}
    <path fill="currentColor" d="M6.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm11 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-11 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm11 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
  {:else if name === 'Diamond'}
    <path fill="currentColor" d="m6.5 2 4.5 4.5L6.5 11 2 6.5 6.5 2Zm11 0L22 6.5 17.5 11 13 6.5 17.5 2Zm-11 11 4.5 4.5L6.5 22 2 17.5 6.5 13Zm11 0 4.5 4.5-4.5 4.5-4.5-4.5 4.5-4.5Z" />
  {:else}
    <g stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      {#if name === 'lock'}
        <rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" />
      {:else if name === 'upload'}
        <path d="M12 15V3m-4 4 4-4 4 4M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />
      {:else if name === 'close'}
        <path d="m6 6 12 12M6 18 18 6" />
      {:else if name === 'download'}
        <path d="M12 3v12m-4-4 4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      {:else if name === 'image'}
        <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" />
      {:else if name === 'code'}
        <path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16" />
      {/if}
    </g>
  {/if}
</svg>
