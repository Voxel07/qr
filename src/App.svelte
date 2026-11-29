<script lang="ts">
  import Icon from './Icon.svelte';
  import brandIcon from './brand.svg?inline';
  import { makeMatrix, makeSvg, readLogo, renderCode, saveCode, shapes, type ExportFormat, type Logo, type Shape } from './qr';

  const maxSize = 4096;
  const previewSize = { width: 288, height: 288 };

  let content = $state('https://example.com');
  let shape = $state<Shape>('Square');
  let logo = $state<Logo & { name: string }>();
  let imageError = $state('');
  let exportError = $state('');
  let loadingImage = $state(false);
  let dragging = $state(false);
  let saving = $state<ExportFormat>();
  let width = $state<number | undefined>(1024);
  let height = $state<number | undefined>(1024);
  let imageRequest = 0;

  function validSize(size: number | undefined): size is number {
    return size !== undefined && Number.isInteger(size) && size >= 1 && size <= maxSize;
  }

  const dimensions = $derived(validSize(width) && validSize(height) ? { width, height } : undefined);

  const matrix = $derived.by(() => {
    if (!content) return undefined;
    try {
      return makeMatrix(content, Boolean(logo));
    } catch {
      return null;
    }
  });

  const artwork = $derived.by(() => {
    if (!matrix) return undefined;
    try {
      return renderCode(matrix, shape, logo);
    } catch {
      return null;
    }
  });

  const preview = $derived(artwork ? `data:image/svg+xml,${encodeURIComponent(makeSvg(artwork, previewSize))}` : '');
  const minRasterSize = $derived(artwork ? artwork.side * 2 : 0);
  const rasterTooSmall = $derived(dimensions && Math.min(dimensions.width, dimensions.height) < minRasterSize);

  async function selectImage(file: File | undefined) {
    if (!file) return;
    const request = ++imageRequest;
    imageError = '';
    loadingImage = true;
    try {
      const image = await readLogo(file);
      if (request === imageRequest) logo = { name: file.name, ...image };
    } catch (error) {
      if (request === imageRequest) {
        imageError = error instanceof Error ? error.message : 'This image could not be opened.';
      }
    } finally {
      if (request === imageRequest) loadingImage = false;
    }
  }

  function removeImage() {
    imageRequest++;
    logo = undefined;
    loadingImage = false;
    imageError = '';
  }

  function onFileChange(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    void selectImage(input.files?.[0]);
    input.value = '';
  }

  function onDragOver(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    dragging = true;
  }

  function onDragLeave(event: DragEvent) {
    if (!event.relatedTarget) dragging = false;
  }

  function onDrop(event: DragEvent) {
    dragging = false;
    const files = event.dataTransfer?.files;
    if (!files?.length) return;
    event.preventDefault();
    void selectImage(Array.from(files).find((file) => file.type.startsWith('image/')) ?? files[0]);
  }

  function onPaste(event: ClipboardEvent) {
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const file = Array.from(clipboard.files).find((file) => file.type.startsWith('image/'))
      ?? Array.from(clipboard.items).find((item) => item.kind === 'file' && item.type.startsWith('image/'))?.getAsFile();
    if (!file) return;
    event.preventDefault();
    void selectImage(file);
  }

  async function download(format: ExportFormat) {
    if (!artwork || !dimensions || saving || (format !== 'svg' && rasterTooSmall)) return;
    exportError = '';
    saving = format;
    try {
      await saveCode(artwork, dimensions, format);
    } catch {
      exportError = `The ${format.toUpperCase()} could not be saved. Try again.`;
    } finally {
      saving = undefined;
    }
  }
</script>

<svelte:window ondragover={onDragOver} ondragleave={onDragLeave} ondrop={onDrop} onpaste={onPaste} />

<header class="topbar">
  <div class="shell topbar-inner">
    <div class="wordmark"><img class="brand-icon" src={brandIcon} width="33" height="33" alt="" /> QR Studio</div>
    <div class="privacy"><Icon name="lock" size={16} /> Runs in your browser</div>
  </div>
</header>

<main class="shell">
  <div class="intro">
    <h1>QR code generator</h1>
    <p>Customize a QR code for any link or text.</p>
  </div>

  <div class="workspace">
    <section class="panel settings" aria-label="QR code settings">
      <div class="field">
        <label class="field-title" for="content">Content</label>
        <textarea id="content" rows="3" bind:value={content} placeholder="Paste a link or enter text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-invalid={matrix === null} aria-describedby={matrix === null ? 'content-error' : undefined}></textarea>
        {#if matrix === null}
          <p class="error" id="content-error" role="alert">This content is too long for one QR code. Try shortening it{logo ? ' or removing the image' : ''}.</p>
        {/if}
      </div>

      <fieldset class="field">
        <legend class="field-title">Module shape</legend>
        <div class="shape-options">
          {#each shapes as option}
            <label class="shape-option" class:selected={shape === option}>
              <input class="visually-hidden" type="radio" name="shape" value={option} bind:group={shape} />
              <Icon name={option} size={23} />
              <span>{option}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <div class="field">
        <div class="image-title"><label class="field-title" for="logo-file">Center image</label><span>Optional</span></div>
        <div class="image-control">
          <label class="upload" class:dragging>
            <input class="visually-hidden" id="logo-file" type="file" accept="image/png,image/jpeg,image/webp" onchange={onFileChange} aria-label={logo ? 'Replace center image' : 'Choose center image'} aria-describedby={imageError ? 'image-error' : 'image-help'} />
            <span class="upload-icon">
              {#if logo}
                <img src={logo.data} alt="" />
              {:else}
                <Icon name="upload" size={19} />
              {/if}
            </span>
            <span class="upload-copy">
              <span class="upload-action">{loadingImage ? 'Opening image…' : logo ? logo.name : 'Choose an image'}</span>
              <span class="upload-help" id="image-help">{logo ? 'Choose, drop, or paste to replace' : 'Drop or paste · PNG, JPEG, or WebP · up to 10 MB'}</span>
            </span>
          </label>
          {#if logo}
            <button type="button" class="remove" aria-label="Remove center image" onclick={removeImage}><Icon name="close" size={17} /></button>
          {/if}
        </div>
        {#if imageError}<p class="error" id="image-error" role="alert">{imageError}</p>{/if}
      </div>
    </section>

    <section class="panel result" aria-labelledby="preview-title">
      <div class="result-heading"><h2 id="preview-title">Preview</h2></div>
      <div class="preview">
        {#if preview}
          <img class="qr" src={preview} alt="Generated QR code" width="288" height="288" />
        {:else}
          <div class="empty-preview">
            <img src={brandIcon} width="40" height="40" alt="" />
            <p>{artwork === null ? 'Try shorter content to make room for the image.' : matrix === null ? 'Shorten the content to make a QR code.' : 'Enter content to make a QR code.'}</p>
          </div>
        {/if}
      </div>
      <fieldset class="field">
        <legend class="field-title">Download size</legend>
        <div class="dimensions">
          <label>
            <span>Width (px)</span>
            <input type="number" min="1" max={maxSize} step="1" required bind:value={width} aria-invalid={!validSize(width)} aria-describedby={!dimensions ? 'size-error' : undefined} />
          </label>
          <label>
            <span>Height (px)</span>
            <input type="number" min="1" max={maxSize} step="1" required bind:value={height} aria-invalid={!validSize(height)} aria-describedby={!dimensions ? 'size-error' : undefined} />
          </label>
        </div>
        {#if !dimensions}
          <p class="error" id="size-error" role="alert">Enter a whole number from 1 to {maxSize.toLocaleString()} for each side.</p>
        {:else if rasterTooSmall}
          <p class="error" role="status">For PNG and PDF, set both sides to at least {minRasterSize} px for this code.</p>
        {/if}
      </fieldset>
      <div class="download-bar">
        <button type="button" class="download primary" disabled={!artwork || !dimensions || rasterTooSmall || !!saving} onclick={() => download('png')}>
          <Icon name="download" size={18} /> {saving === 'png' ? 'Saving PNG…' : 'Download PNG'}
        </button>
        <button type="button" class="download secondary" disabled={!artwork || !dimensions || !!saving} onclick={() => download('svg')}>
          <Icon name="code" size={18} /> Download SVG
        </button>
        <button type="button" class="download secondary" disabled={!artwork || !dimensions || rasterTooSmall || !!saving} onclick={() => download('pdf')}>
          <Icon name="document" size={18} /> {saving === 'pdf' ? 'Saving PDF…' : 'Download PDF'}
        </button>
      </div>
      {#if exportError}<p class="error" role="alert">{exportError}</p>{/if}
    </section>
  </div>
</main>
