import type { QRCode } from 'qrcode';
import { getBlocksCount, getTotalCodewordsCount } from 'qrcode/lib/core/error-correction-code.js';

export type LogoArea = { x: number; y: number; width: number; height: number };

export function createLogoFitCheck({ modules, version, errorCorrectionLevel }: QRCode): (area: LogoArea) => boolean {
  const { size } = modules;
  const codewordAt = new Int16Array(size * size).fill(-1);
  let bit = 0;
  let upward = true;

  // QR codewords are stored in two-column stripes, skipping function modules.
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let offset = 0; offset < size; offset++) {
      const row = upward ? size - 1 - offset : offset;
      for (let col = right; col >= right - 1; col--) {
        if (!modules.isReserved(row, col)) codewordAt[row * size + col] = Math.floor(bit++ / 8);
      }
    }
    upward = !upward;
  }

  const codewords = Math.floor(bit / 8);
  const blocks = getBlocksCount(version, errorCorrectionLevel);
  const correction = getTotalCodewordsCount(version, errorCorrectionLevel);
  const data = codewords - correction;
  const longerBlocks = data % blocks;
  const regularData = data - longerBlocks;
  // Each block can correct up to half its parity count. Give the logo at most half of that.
  const logoBudget = Math.floor(correction / blocks / 4);

  return ({ x, y, width, height }) => {
    const covered = new Set<number>();
    const errors = new Uint8Array(blocks);

    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) {
        const word = codewordAt[row * size + col];
        if (word === -1) return false;
        if (word >= codewords || covered.has(word)) continue;
        covered.add(word);

        // Longer blocks contribute one extra data word before parity interleaving starts.
        let block = word % blocks;
        if (word >= data) block = (word - data) % blocks;
        else if (word >= regularData) block = blocks - longerBlocks + word - regularData;
        if (++errors[block] > logoBudget) return false;
      }
    }

    return true;
  };
}
