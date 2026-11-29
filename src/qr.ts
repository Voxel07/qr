import { create, type QRCode } from 'qrcode';
import { makePdf } from './pdf';
import { createLogoFitCheck, type LogoArea } from './qr-correction';

export const shapes = ['Square', 'Rounded', 'Dots', 'Diamond'] as const;
export type Shape = (typeof shapes)[number];
export type Dimensions = { width: number; height: number };
export type ExportFormat = 'svg' | 'png' | 'pdf';
export type Logo = Dimensions & { data: string };

const quietZone = 2;
const logoPadding = 0.25;
const maxImageBytes = 10 * 1024 * 1024;
const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];

type Artwork = { markup: string; side: number };

export function makeMatrix(content: string, hasLogo: boolean): QRCode {
  const errorCorrectionLevel = hasLogo ? 'H' : 'M';
  const code = create(content, { errorCorrectionLevel });
  if (!hasLogo) return code;

  // Version 6-H gives short content room for a centered image and extra correction capacity.
  let version = Math.max(6, code.version);
  const center = Math.floor(code.modules.size / 2);
  if (code.modules.isReserved(center, center)) {
    // These versions start ranges with enough space between the central alignment patterns.
    if (version >= 7 && version <= 13) version = 14;
    if (version >= 21 && version <= 27) version = 28;
  }
  return version === code.version ? code : create(content, { version, errorCorrectionLevel });
}

function closestLogoArea(
  size: number, width: number, height: number, fits: (area: LogoArea) => boolean,
): LogoArea | undefined {
  const centerX = (size - width) / 2;
  const centerY = (size - height) / 2;
  const reach = Math.floor(Math.max(width, height) / 2) + 3;
  const minX = Math.max(0, Math.ceil(centerX - reach));
  const minY = Math.max(0, Math.ceil(centerY - reach));
  const maxX = Math.min(size - width, centerX + reach);
  const maxY = Math.min(size - height, centerY + reach);
  let closest: LogoArea | undefined;
  let closestDistance = Infinity;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const distance = (x - centerX) ** 2 + (y - centerY) ** 2;
      const area = { x, y, width, height };
      if (distance >= closestDistance || !fits(area)) continue;
      closest = area;
      closestDistance = distance;
    }
  }

  return closest;
}

function findLogoArea(code: QRCode, logo: Logo): LogoArea {
  const size = code.modules.size;
  const fits = createLogoFitCheck(code);
  const longestSide = Math.max(logo.width, logo.height);
  const target = Math.min(25, Math.round(size / 3));
  const padding = 2 * logoPadding;

  // Odd cutout dimensions line up with the module grid and the center of the symbol.
  for (let span = target | 1; span >= 9; span -= 2) {
    const width = Math.ceil((span - padding) * (logo.width / longestSide) + padding) | 1;
    const height = Math.ceil((span - padding) * (logo.height / longestSide) + padding) | 1;
    const centered = { x: (size - width) / 2, y: (size - height) / 2, width, height };
    if (fits(centered)) return centered;
  }

  for (let span = target; span >= 3; span--) {
    const width = Math.ceil((span - padding) * (logo.width / longestSide) + padding);
    const height = Math.ceil((span - padding) * (logo.height / longestSide) + padding);
    const area = closestLogoArea(size, width, height, fits);
    if (area) return area;
  }

  throw new Error('This code has no room for a center image. Try shorter content.');
}

function modulePath(shape: Shape, x: number, y: number): string {
  switch (shape) {
    case 'Rounded':
      return `M${x}.24 ${y}h.52q.24 0 .24 .24v.52q0 .24-.24 .24h-.52q-.24 0-.24-.24v-.52q0-.24 .24-.24z`;
    case 'Dots':
      return `M${x}.03 ${y}.5a.47 .47 0 1 0 .94 0a.47 .47 0 1 0-.94 0z`;
    case 'Diamond':
      return `M${x} ${y}.5l.5-.5.5.5-.5.5z`;
    default:
      return `M${x} ${y}h1v1h-1z`;
  }
}

export function renderCode(code: QRCode, shape: Shape, logo: Logo | undefined): Artwork {
  const { modules } = code;
  const side = modules.size + quietZone * 2;
  const area = logo ? findLogoArea(code, logo) : undefined;
  let squarePath = '';
  let styledPath = '';

  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (!modules.get(row, col)) continue;
      if (area && row >= area.y && row < area.y + area.height && col >= area.x && col < area.x + area.width) continue;

      const x = col + quietZone;
      const y = row + quietZone;
      if (shape === 'Square' || modules.isReserved(row, col)) {
        squarePath += modulePath('Square', x, y);
      } else {
        styledPath += modulePath(shape, x, y);
      }
    }
  }

  let image = '';
  if (area && logo) {
    const x = area.x + quietZone + logoPadding;
    const y = area.y + quietZone + logoPadding;
    const width = area.width - logoPadding * 2;
    const height = area.height - logoPadding * 2;
    image = `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${logo.data}"/>`;
  }

  const markup = `<path fill="#000" shape-rendering="crispEdges" d="${squarePath}"/>${styledPath ? `<path fill="#000" d="${styledPath}"/>` : ''}${image}`;
  return { markup, side };
}

export function makeSvg(artwork: Artwork, { width, height }: Dimensions): string {
  const size = Math.min(width, height);
  const scale = size / artwork.side;
  const x = (width - size) / 2;
  const y = (height - size) / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#fff"/><g transform="translate(${x} ${y}) scale(${scale})">${artwork.markup}</g></svg>`;
}

export async function readLogo(file: File): Promise<Logo> {
  if (!imageTypes.includes(file.type)) throw new Error('Choose a PNG, JPEG, or WebP image.');
  if (file.size > maxImageBytes) throw new Error('Choose an image smaller than 10 MB.');

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This image could not be opened. Try a different file.');
  });

  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not process the image.');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    trimTransparentPadding(context);
    return { data: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
  }
}

function trimTransparentPadding(context: CanvasRenderingContext2D) {
  const canvas = context.canvas;
  const { width, height } = canvas;
  const image = context.getImageData(0, 0, width, height);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (image.data[(y * width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }

  if (right === -1) throw new Error('This image is fully transparent. Choose a visible logo.');
  const trimmedWidth = right - left + 1;
  const trimmedHeight = bottom - top + 1;
  if (trimmedWidth === width && trimmedHeight === height) return;

  canvas.width = trimmedWidth;
  canvas.height = trimmedHeight;
  context.putImageData(image, -left, -top);
}

async function rasterize(svg: Blob, { width, height }: Dimensions): Promise<CanvasRenderingContext2D> {
  const source = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.drawImage(image, 0, 0);
    return context;
  } finally {
    URL.revokeObjectURL(source);
  }
}

export async function saveCode(artwork: Artwork, dimensions: Dimensions, format: ExportFormat): Promise<void> {
  let file = new Blob([makeSvg(artwork, dimensions)], { type: 'image/svg+xml' });

  if (format !== 'svg') {
    const context = await rasterize(file, dimensions);
    file = format === 'pdf'
      ? await makePdf(context)
      : await new Promise<Blob>((resolve, reject) => {
        context.canvas.toBlob((png) => png ? resolve(png) : reject(new Error('PNG encoding failed.')), 'image/png');
      });
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `qr-code.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
