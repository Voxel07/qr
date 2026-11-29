export async function makePdf(context: CanvasRenderingContext2D): Promise<Blob> {
  const { width, height } = context.canvas;
  const rgba = context.getImageData(0, 0, width, height).data;
  const rgb = new Uint8Array(width * height * 3);
  for (let source = 0, target = 0; source < rgba.length; source += 4, target += 3) {
    rgb[target] = rgba[source];
    rgb[target + 1] = rgba[source + 1];
    rgb[target + 2] = rgba[source + 2];
  }

  const compressed = new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
  const image = await new Response(compressed).blob();
  // CSS pixels are 1/96 inch and PDF points are 1/72 inch.
  const pageWidth = width * 0.75;
  const pageHeight = height * 0.75;
  const drawing = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/QR Do\nQ\n`;
  const header = new Blob(['%PDF-1.4\n', Uint8Array.of(37, 226, 227, 207, 211, 10)]);
  const parts: BlobPart[] = [header];
  const offsets = ['0000000000 65535 f \n'];
  let position = header.size;

  function addObject(...body: BlobPart[]) {
    const object = new Blob([`${offsets.length} 0 obj\n`, ...body, '\nendobj\n']);
    offsets.push(`${String(position).padStart(10, '0')} 00000 n \n`);
    parts.push(object);
    position += object.size;
  }

  addObject('<< /Type /Catalog /Pages 2 0 R >>');
  addObject('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  addObject(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}]
    /Resources << /XObject << /QR 5 0 R >> >> /Contents 4 0 R >>`);
  addObject(`<< /Length ${drawing.length} >>\nstream\n${drawing}endstream`);
  addObject(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height}
    /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${image.size} >>\nstream\n`,
    image, '\nendstream');

  parts.push(`xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>
startxref\n${position}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
