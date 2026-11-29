declare module 'qrcode/lib/core/error-correction-code.js' {
  import type { QRCode } from 'qrcode';

  export function getBlocksCount(version: number, level: QRCode['errorCorrectionLevel']): number;
  export function getTotalCodewordsCount(version: number, level: QRCode['errorCorrectionLevel']): number;
}
