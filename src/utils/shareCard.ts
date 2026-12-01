import type { SelectedWatershedState } from '../types/watershed';
import { formatAreaKm2, formatCoords, formatDistance, getDisplayAhName } from './geo';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an archival Swiss-editorial PNG card (1080x1350, 4:5 portrait)
 * ready to share on WhatsApp or Instagram Stories.
 */
export function downloadWatershedCard(selection: SelectedWatershedState): void {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Archival warm paper background
  ctx.fillStyle = '#F8F9F6';
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle generative topographic contour lines in top-right & bottom-left
  ctx.save();
  ctx.strokeStyle = 'rgba(100, 119, 89, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const r = 130 + i * 48;
    ctx.beginPath();
    ctx.ellipse(width - 90, 140, r * 1.15, r * 0.78, -0.32, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const r = 110 + i * 52;
    ctx.beginPath();
    ctx.ellipse(120, height - 110, r * 1.25, r * 0.72, 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Outer archival frame
  const pad = 76;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, width - 80, height - 80);

  // 4. Header brand lockup
  ctx.fillStyle = '#647759';
  ctx.font = '700 26px Outfit, system-ui, sans-serif';
  ctx.fillText('SOMOS CUENCAS', pad, 128);

  ctx.fillStyle = '#5B625E';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText(`SZH ${selection.codSzh}`, width - pad - ctx.measureText(`SZH ${selection.codSzh}`).width, 128);

  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, 158);
  ctx.lineTo(width - pad, 158);
  ctx.stroke();

  // 5. Kicker & Main Watershed Title
  ctx.fillStyle = '#9E6630';
  ctx.font = '600 24px Outfit, system-ui, sans-serif';
  ctx.fillText('MI TERRITORIO HÍDRICO', pad, 236);

  ctx.fillStyle = '#1C1E1D';
  ctx.font = '700 72px Outfit, system-ui, sans-serif';
  const titleLines = wrapCanvasText(ctx, selection.nomSzh, width - pad * 2);
  let cursorY = 324;
  for (const line of titleLines.slice(0, 3)) {
    ctx.fillText(line, pad, cursorY);
    cursorY += 84;
  }

  // 6. Silhouette of the selected watershed polygon drawn as a clean cartographic plate!
  const mapBoxY = cursorY + 20;
  const mapBoxH = 340;
  ctx.fillStyle = '#F0F2EC';
  ctx.fillRect(pad, mapBoxY, width - pad * 2, mapBoxH);
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, mapBoxY, width - pad * 2, mapBoxH);

  // Project polygon into mapBox
  const geom = selection.subzone.geometry;
  const rings: Array<Array<[number, number]>> = [];
  if (geom.type === 'Polygon') {
    if (geom.coordinates[0]) rings.push(geom.coordinates[0]);
  } else if (geom.type === 'MultiPolygon') {
    for (const p of geom.coordinates) {
      if (p[0]) rings.push(p[0]);
    }
  }

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  const innerPad = 42;
  const drawW = width - pad * 2 - innerPad * 2;
  const drawH = mapBoxH - innerPad * 2;
  const spanX = Math.max(0.0001, maxX - minX);
  const spanY = Math.max(0.0001, maxY - minY);
  const scale = Math.min(drawW / spanX, drawH / spanY);
  const offsetX = pad + innerPad + (drawW - spanX * scale) / 2;
  const offsetY = mapBoxY + innerPad + (drawH - spanY * scale) / 2;

  const project = (lng: number, lat: number): [number, number] => [
    offsetX + (lng - minX) * scale,
    offsetY + (maxY - lat) * scale,
  ];

  ctx.save();
  ctx.fillStyle = 'rgba(100, 119, 89, 0.18)';
  ctx.strokeStyle = '#9E6630';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';

  for (const ring of rings) {
    ctx.beginPath();
    ring.forEach(([lng, lat], i) => {
      const [px, py] = project(lng, lat);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Draw queried point inside silhouette
  const [ux, uy] = project(selection.point[0], selection.point[1]);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ux, uy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1F6A87';
  ctx.beginPath();
  ctx.arc(ux, uy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Coordinates caption inside plate
  ctx.fillStyle = '#545B57';
  ctx.font = '400 18px "IBM Plex Mono", monospace';
  ctx.fillText(formatCoords(selection.point), pad + 20, mapBoxY + mapBoxH - 18);

  // 7. Hydrological flow chain & nearest stream
  let infoY = mapBoxY + mapBoxH + 64;
  const nearest = selection.analysis.caucesOrdenados[0];
  if (nearest) {
    ctx.fillStyle = '#1F6A87';
    ctx.font = '600 22px Outfit, system-ui, sans-serif';
    ctx.fillText('CAUCE MÁS CERCANO', pad, infoY);
    infoY += 42;
    ctx.fillStyle = '#1C1E1D';
    ctx.font = '700 38px Outfit, system-ui, sans-serif';
    ctx.fillText(`${nearest.nombre} · ${formatDistance(nearest.distanciaMetros)}`, pad, infoY);
    infoY += 68;
  }

  // Water journey line
  ctx.fillStyle = '#545B57';
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  const chainText = `El agua de este punto desciende por ${selection.nomSzh} hacia ${selection.nomZh} y la gran vertiente ${getDisplayAhName(selection.nomAh)}.`;
  const chainLines = wrapCanvasText(ctx, chainText, width - pad * 2);
  for (const line of chainLines.slice(0, 3)) {
    ctx.fillText(line, pad, infoY);
    infoY += 34;
  }

  // 8. Metrics row
  const metricsY = height - 220;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, metricsY - 40);
  ctx.lineTo(width - pad, metricsY - 40);
  ctx.stroke();

  const metrics: Array<[string, string]> = [
    ['ÁREA DE LA CUENCA', formatAreaKm2(selection.areaKm2)],
    [
      'ALTITUD DEL PUNTO',
      selection.elevationMeters !== null ? `${selection.elevationMeters.toLocaleString('es-CO')} m s.n.m.` : '—',
    ],
    ['VERTIENTE', getDisplayAhName(selection.nomAh)],
  ];

  const colW = (width - pad * 2) / 3;
  metrics.forEach(([label, value], i) => {
    const x = pad + i * colW;
    ctx.fillStyle = '#6A716C';
    ctx.font = '500 17px "IBM Plex Mono", monospace';
    ctx.fillText(label, x, metricsY);
    ctx.fillStyle = '#1C1E1D';
    ctx.font = '700 28px Outfit, system-ui, sans-serif';
    ctx.fillText(value, x, metricsY + 38);
  });

  // 9. Footer motto
  ctx.fillStyle = '#4F6648';
  ctx.font = '600 22px Outfit, system-ui, sans-serif';
  ctx.fillText('Entrega a los de abajo el agua que quieres recibir de los de arriba.', pad, height - 92);

  const link = document.createElement('a');
  const slug = selection.nomSzh
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  link.download = `somos-cuencas-${slug || selection.codSzh}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
