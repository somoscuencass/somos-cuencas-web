import type { SelectedWatershedState } from '../types/watershed';
import { formatAreaKm2, formatCoords, formatDistance, getDisplayAhName, normalizeText } from './geo';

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

interface RasterizedSvg {
  image: HTMLImageElement;
  aspectRatio: number;
}

/**
 * Loads an SVG from public/ and rasterizes it at high resolution onto an HTMLImageElement,
 * preserving its exact viewBox aspect ratio across Safari, Chrome and Firefox.
 */
async function loadSvgAsset(
  urls: string[],
  defaultWidth: number,
  defaultHeight: number,
): Promise<RasterizedSvg | null> {
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      let svgText = await res.text();
      if (!svgText.includes('<svg')) continue;

      let aspectRatio = defaultWidth / defaultHeight;
      const viewBoxMatch = svgText.match(/\bviewBox\s*=\s*["']\s*([\d.+-]+)[\s,]+([\d.+-]+)[\s,]+([\d.+-]+)[\s,]+([\d.+-]+)\s*["']/i);
      if (viewBoxMatch) {
        const vbW = Number(viewBoxMatch[3]);
        const vbH = Number(viewBoxMatch[4]);
        if (Number.isFinite(vbW) && Number.isFinite(vbH) && vbW > 0 && vbH > 0) {
          aspectRatio = vbW / vbH;
        }
      }

      const renderHeight = defaultHeight * 2;
      const renderWidth = Math.round(renderHeight * aspectRatio);

      // Inject explicit pixel dimensions on root <svg> so all browsers rasterize crisply
      svgText = svgText.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
        const cleanedAttrs = attrs
          .replace(/\s+width\s*=\s*["'][^"']*["']/gi, '')
          .replace(/\s+height\s*=\s*["'][^"']*["']/gi, '');
        return `<svg${cleanedAttrs} width="${renderWidth}" height="${renderHeight}">`;
      });

      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const objectUrl = URL.createObjectURL(blob);

      const image = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        };
        img.src = objectUrl;
      });

      if (image) {
        return { image, aspectRatio };
      }
    } catch {
      // Try next fallback URL
    }
  }
  return null;
}

function drawOrganicContourFallback(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(100, 119, 89, 0.16)';
  ctx.lineWidth = 1.75;

  for (let i = 0; i < 8; i++) {
    const offset = i * 38;
    ctx.beginPath();
    ctx.moveTo(width - 420 - offset * 0.6, 40);
    ctx.bezierCurveTo(
      width - 340 - offset * 0.5,
      150 + offset * 0.4,
      width - 210 - offset * 0.3,
      210 + offset * 0.55,
      width - 40,
      270 + offset * 0.7,
    );
    ctx.stroke();
  }

  for (let i = 0; i < 6; i++) {
    const offset = i * 36;
    ctx.beginPath();
    ctx.moveTo(40, height - 290 - offset * 0.65);
    ctx.bezierCurveTo(
      190 + offset * 0.4,
      height - 240 - offset * 0.5,
      310 + offset * 0.5,
      height - 150 - offset * 0.35,
      410 + offset * 0.65,
      height - 40,
    );
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Generates an archival Swiss-editorial PNG card (1080x1350, 4:5 portrait)
 * incorporating the official Somos Cuencas horizontal logo and topographic curves.
 */
export async function downloadWatershedCard(
  selection: SelectedWatershedState,
  customDescription?: string,
): Promise<void> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Load official SVG brand assets in parallel
  const [logoAsset, curvesAsset] = await Promise.all([
    loadSvgAsset(
      [
        '/logo-somos-cuencas-horizontal-color.svg',
        '/assets/aistudio/logo-somos-cuencas-horizontal-color_8541c270.svg',
      ],
      340,
      88,
    ),
    loadSvgAsset(
      ['/curvas-nivel.svg', '/assets/aistudio/curvas-nivel_9d77c81f.svg'],
      940,
      680,
    ),
  ]);

  // 1. Archival warm paper background
  ctx.fillStyle = '#F8F9F6';
  ctx.fillRect(0, 0, width, height);

  // 2. Official topographic contour lines (clipped inside outer frame)
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, 40, width - 80, height - 80);
  ctx.clip();

  if (curvesAsset) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.drawImage(curvesAsset.image, width - 660, 10, 680, 490);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.36;
    ctx.translate(620, height - 10);
    ctx.rotate(Math.PI);
    ctx.drawImage(curvesAsset.image, 0, 0, 640, 460);
    ctx.restore();
  } else {
    drawOrganicContourFallback(ctx, width, height);
  }
  ctx.restore();

  // 3. Outer archival frame
  const pad = 76;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, width - 80, height - 80);

  // 4. Header brand lockup with official horizontal logo
  const headerTop = 86;
  const maxLogoW = 360;
  let logoH = 58;
  if (logoAsset) {
    let logoW = Math.round(logoH * logoAsset.aspectRatio);
    if (logoW > maxLogoW) {
      logoW = maxLogoW;
      logoH = Math.round(logoW / logoAsset.aspectRatio);
    }
    const logoY = headerTop + Math.round((58 - logoH) / 2);
    ctx.drawImage(logoAsset.image, pad, logoY, logoW, logoH);
  } else {
    ctx.fillStyle = '#647759';
    ctx.font = '700 28px Outfit, system-ui, sans-serif';
    ctx.fillText('SOMOS CUENCAS', pad, 126);
  }

  const subtitleBrand = 'Comunidad, agua y territorio';
  ctx.fillStyle = '#5B625E';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitleBrand, width - pad - ctx.measureText(subtitleBrand).width, 124);

  const dividerY = 166;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, dividerY);
  ctx.lineTo(width - pad, dividerY);
  ctx.stroke();

  // 5. Kicker & Main Watershed Title
  ctx.fillStyle = '#9E6630';
  ctx.font = '600 23px Outfit, system-ui, sans-serif';
  ctx.fillText('MI TERRITORIO HÍDRICO', pad, 230);

  ctx.fillStyle = '#1C1E1D';
  ctx.font = '700 64px Outfit, system-ui, sans-serif';
  const titleLines = wrapCanvasText(ctx, selection.nomSzh, width - pad * 2);
  let cursorY = 306;
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, pad, cursorY);
    cursorY += 74;
  }

  // 6. Silhouette of the selected watershed polygon
  const mapBoxY = cursorY + 14;
  const mapBoxH = 296;
  ctx.fillStyle = '#F0F2EC';
  ctx.fillRect(pad, mapBoxY, width - pad * 2, mapBoxH);
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, mapBoxY, width - pad * 2, mapBoxH);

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

  const innerPad = 38;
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

  const [ux, uy] = project(selection.point[0], selection.point[1]);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ux, uy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B5872';
  ctx.beginPath();
  ctx.arc(ux, uy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#545B57';
  ctx.font = '400 18px "IBM Plex Mono", monospace';
  ctx.fillText(formatCoords(selection.point), pad + 20, mapBoxY + mapBoxH - 18);

  // 7. Nearest stream + Hydrographic hierarchy + Automatic narrative
  let infoY = mapBoxY + mapBoxH + 52;
  const nearest = selection.analysis.caucesOrdenados[0];
  const ahDisplay = getDisplayAhName(selection.nomAh);

  if (nearest) {
    ctx.fillStyle = '#1B5872';
    ctx.font = '600 20px Outfit, system-ui, sans-serif';
    ctx.fillText('CAUCE MÁS CERCANO', pad, infoY);
    infoY += 38;
    ctx.fillStyle = '#1C1E1D';
    ctx.font = '700 34px Outfit, system-ui, sans-serif';
    const streamLine = `${nearest.nombre} · ${formatDistance(nearest.distanciaMetros)}`;
    ctx.fillText(streamLine, pad, infoY);
    infoY += 52;
  }

  ctx.fillStyle = '#4F6648';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  const hierarchyText = `Macrocuenca ${ahDisplay} · Zona ${selection.nomZh} · Subzona ${selection.nomSzh}`;
  const hierLines = wrapCanvasText(ctx, hierarchyText, width - pad * 2);
  for (const line of hierLines.slice(0, 2)) {
    ctx.fillText(line, pad, infoY);
    infoY += 30;
  }
  infoY += 14;

  const totalNamed = selection.analysis.totalNombradosSubzona;
  const countPhrase =
    totalNamed > 1
      ? `donde convergen ${totalNamed} quebradas y ríos nombrados`
      : 'que recoge las aguas de lluvia y nacimientos de estas laderas';
  const sameZhAh = normalizeText(selection.nomZh) === normalizeText(selection.nomAh);
  const autoNarrative =
    customDescription ??
    (selection.nomZh !== 'Sin dato' && selection.nomAh !== 'Sin dato' && !sameZhAh
      ? `Territorio hídrico ${countPhrase} y desciende hacia el sistema de ${selection.nomZh} y la macrocuenca ${ahDisplay}, conectando comunidades aguas arriba y aguas abajo.`
      : `Territorio hídrico ${countPhrase} y alimenta la macrocuenca ${ahDisplay}, uniendo territorios aguas arriba y aguas abajo.`);

  ctx.fillStyle = '#3A3F3D';
  ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
  const narrativeLines = wrapCanvasText(ctx, autoNarrative, width - pad * 2);
  for (const line of narrativeLines.slice(0, 3)) {
    ctx.fillText(line, pad, infoY);
    infoY += 31;
  }

  // 8. Metrics row
  const metricsY = height - 205;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, metricsY - 36);
  ctx.lineTo(width - pad, metricsY - 36);
  ctx.stroke();

  const metrics: Array<[string, string]> = [
    ['ÁREA DE LA CUENCA', formatAreaKm2(selection.areaKm2)],
    [
      'ALTITUD DEL PUNTO',
      selection.elevationMeters !== null
        ? `${selection.elevationMeters.toLocaleString('es-CO')} m s. n. m.`
        : '—',
    ],
    ['MACROCUENCA', `${ahDisplay} (Cód. ${selection.codAh})`],
  ];

  const colW = (width - pad * 2) / 3;
  metrics.forEach(([label, value], i) => {
    const x = pad + i * colW;
    ctx.fillStyle = '#6A716C';
    ctx.font = '500 16px "IBM Plex Mono", monospace';
    ctx.fillText(label, x, metricsY);
    ctx.fillStyle = '#1C1E1D';
    ctx.font = '700 26px Outfit, system-ui, sans-serif';
    ctx.fillText(value, x, metricsY + 36);
  });

  // 9. Footer motto
  ctx.fillStyle = '#4F6648';
  ctx.font = '600 22px Outfit, system-ui, sans-serif';
  ctx.fillText('Entrega a los de abajo el agua que quieres recibir de los de arriba.', pad, height - 88);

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
