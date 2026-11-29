import { create, type QRCode } from 'qrcode';

export const shapes = ['Square', 'Rounded', 'Dots', 'Diamond'] as const;
export type Shape = (typeof shapes)[number];
export type Dimensions = { width: number; height: number };

const quietZone = 4;
const logoPadding = 0.5;
const maxImageBytes = 10 * 1024 * 1024;
const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];

type LogoArea = { x: number; y: number; side: number };
type Artwork = { markup: string; side: number };

export function makeMatrix(content: string, hasLogo: boolean): QRCode {
  const errorCorrectionLevel = hasLogo ? 'H' : 'M';
  const code = create(content, { errorCorrectionLevel });

  // Give a center image room without spending too much of the correction budget.
  return hasLogo && code.version < 3
    ? create(content, { version: 3, errorCorrectionLevel })
    : code;
}

function findLogoArea(modules: QRCode['modules']): LogoArea {
  const target = Math.min(21, Math.round(modules.size * 0.27) | 1);

  for (let side = target; side >= 5; side -= 2) {
    const area = closestLogoArea(modules, side);
    if (area) return area;
  }

  throw new Error('This code has no room for a center image. Try shorter content.');
}

function closestLogoArea(modules: QRCode['modules'], side: number): LogoArea | undefined {
  const center = (modules.size - side) / 2;
  const reach = Math.floor(side / 2) + 3;
  let closest: LogoArea | undefined;
  let closestDistance = Infinity;

  // Stay near the center and keep the complete image clear of QR function modules.
  for (let y = center - reach; y <= center + reach; y++) {
    for (let x = center - reach; x <= center + reach; x++) {
      const distance = (x - center) ** 2 + (y - center) ** 2;
      if (distance >= closestDistance || !areaIsClear(modules, { x, y, side })) continue;
      closest = { x, y, side };
      closestDistance = distance;
    }
  }

  return closest;
}

function areaIsClear(modules: QRCode['modules'], { x, y, side }: LogoArea): boolean {
  for (let row = y; row < y + side; row++) {
    for (let col = x; col < x + side; col++) {
      if (modules.isReserved(row, col)) return false;
    }
  }
  return true;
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

export function renderCode({ modules }: QRCode, shape: Shape, logo: string | undefined): Artwork {
  const side = modules.size + quietZone * 2;
  const area = logo ? findLogoArea(modules) : undefined;
  let squarePath = '';
  let styledPath = '';

  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (!modules.get(row, col)) continue;
      if (area && row >= area.y && row < area.y + area.side && col >= area.x && col < area.x + area.side) continue;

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
    const imageSide = area.side - logoPadding * 2;
    image = `<image x="${x}" y="${y}" width="${imageSide}" height="${imageSide}" href="${logo}"/>`;
  }

  const markup = `<path fill="#11131a" shape-rendering="crispEdges" d="${squarePath}"/>${styledPath ? `<path fill="#11131a" d="${styledPath}"/>` : ''}${image}`;
  return { markup, side };
}

export function makeSvg(artwork: Artwork, { width, height }: Dimensions): string {
  const size = Math.min(width, height);
  const scale = size / artwork.side;
  const x = (width - size) / 2;
  const y = (height - size) / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#fff"/><g transform="translate(${x} ${y}) scale(${scale})">${artwork.markup}</g></svg>`;
}

export async function readLogo(file: File): Promise<string> {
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
    return canvas.toDataURL('image/png');
  } finally {
    bitmap.close();
  }
}

export async function saveCode(artwork: Artwork, dimensions: Dimensions, format: 'svg' | 'png'): Promise<void> {
  let file = new Blob([makeSvg(artwork, dimensions)], { type: 'image/svg+xml' });

  if (format === 'png') {
    const source = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('PNG rendering is unavailable.');
      context.drawImage(image, 0, 0);
      file = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((png) => png ? resolve(png) : reject(new Error('PNG encoding failed.')), 'image/png');
      });
    } finally {
      URL.revokeObjectURL(source);
    }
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
