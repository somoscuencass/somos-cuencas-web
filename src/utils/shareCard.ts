import type { RiverProfile, SelectedWatershedState } from '../types/watershed';
import {
  formatAreaKm2,
  formatCoords,
  formatDistance,
  getAltitudinalFloor,
  getDisplayAhName,
  normalizeText,
} from './geo';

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

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return `${trimmed}…`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function evalCubic(t: number, p0: number, p1: number, p2: number, p3: number): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

interface RasterizedSvg {
  image: HTMLImageElement;
  aspectRatio: number;
}

/**
 * Loads an SVG from public/ via data URI (preventing Safari/iOS canvas tainting with blob URLs)
 * and rasterizes it at 2x resolution preserving its exact viewBox aspect ratio.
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
      const viewBoxMatch = svgText.match(
        /\bviewBox\s*=\s*["']\s*([\d.+-]+)[\s,]+([\d.+-]+)[\s,]+([\d.+-]+)[\s,]+([\d.+-]+)\s*["']/i,
      );
      if (viewBoxMatch) {
        const vbW = Number(viewBoxMatch[3]);
        const vbH = Number(viewBoxMatch[4]);
        if (Number.isFinite(vbW) && Number.isFinite(vbH) && vbW > 0 && vbH > 0) {
          aspectRatio = vbW / vbH;
        }
      }

      const renderHeight = defaultHeight * 2;
      const renderWidth = Math.round(renderHeight * aspectRatio);

      svgText = svgText.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
        const cleanedAttrs = attrs
          .replace(/\s+width\s*=\s*["'][^"']*["']/gi, '')
          .replace(/\s+height\s*=\s*["'][^"']*["']/gi, '');
        return `<svg${cleanedAttrs} width="${renderWidth}" height="${renderHeight}">`;
      });

      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;

      const image = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = dataUrl;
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

/**
 * Draws closed organic elevation contour rings (summits, ridges & saddles)
 * modeled on the 5 Somos Cuencas square topographic vector patterns.
 */
function drawClosedContourLoop(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotationRad: number,
  wobble: number,
): void {
  const steps = 64;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const harmonic =
      1 +
      wobble * Math.sin(a * 2 + 0.6) +
      wobble * 0.55 * Math.cos(a * 3 - 0.4) +
      wobble * 0.25 * Math.sin(a * 5 + 1.1);
    const lx = Math.cos(a) * rx * harmonic;
    const ly = Math.sin(a) * ry * harmonic;
    const px = cx + lx * Math.cos(rotationRad) - ly * Math.sin(rotationRad);
    const py = cy + lx * Math.sin(rotationRad) + ly * Math.cos(rotationRad);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
}

/**
 * Renders 5 distinct topographic elevation motifs tailored to Colombia's 5 Macrocuencas
 * (Magdalena-Cauca, Caribe, Orinoco, Amazonas, Pacífico) in archival linework.
 */
function drawMacroBasinContours(
  ctx: CanvasRenderingContext2D,
  nomAh: string,
  width: number,
  height: number,
): void {
  const norm = normalizeText(nomAh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, 40, width - 80, height - 80);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (norm === 'caribe') {
    // 1. Caribe: Sierra Nevada coastal concentric massif loops + Caribbean delta wave contours
    for (let i = 0; i < 7; i++) {
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(43, 122, 155, 0.20)' : 'rgba(100, 119, 89, 0.12)';
      ctx.lineWidth = i % 3 === 0 ? 1.85 : 1.15;
      drawClosedContourLoop(
        ctx,
        width - 145,
        135,
        52 + i * 32,
        42 + i * 26,
        -0.35,
        0.13,
      );
    }
    for (let i = 0; i < 6; i++) {
      const yBase = height - 180 + i * 26;
      ctx.strokeStyle =
        i % 2 === 0 ? 'rgba(43, 122, 155, 0.17)' : 'rgba(100, 119, 89, 0.11)';
      ctx.lineWidth = i % 2 === 0 ? 1.65 : 1.1;
      ctx.beginPath();
      ctx.moveTo(40, yBase);
      ctx.bezierCurveTo(280, yBase - 36, 540, yBase + 32, 820, yBase - 14);
      ctx.stroke();
    }
  } else if (norm === 'orinoco') {
    // 2. Orinoco: Steep Eastern Cordillera piedmont closed ridge rings + wide horizontal llanura terraces
    for (let i = 0; i < 7; i++) {
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(166, 117, 66, 0.21)' : 'rgba(100, 119, 89, 0.12)';
      ctx.lineWidth = i % 3 === 0 ? 1.85 : 1.15;
      drawClosedContourLoop(
        ctx,
        width - 170,
        155,
        48 + i * 28,
        74 + i * 34,
        0.22,
        0.11,
      );
    }
    for (let i = 0; i < 6; i++) {
      const yBase = height - 190 + i * 28;
      ctx.strokeStyle =
        i % 2 === 0 ? 'rgba(166, 117, 66, 0.17)' : 'rgba(100, 119, 89, 0.11)';
      ctx.lineWidth = i % 2 === 0 ? 1.65 : 1.1;
      ctx.beginPath();
      ctx.moveTo(40, yBase);
      ctx.quadraticCurveTo(360, yBase - 18, 760, yBase + 6);
      ctx.stroke();
    }
  } else if (norm === 'amazonas') {
    // 3. Amazonas: Broad meandering lowland river curves & gentle concentric forest domes
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle =
        i % 2 === 0 ? 'rgba(75, 123, 91, 0.19)' : 'rgba(100, 119, 89, 0.12)';
      ctx.lineWidth = i % 2 === 0 ? 1.8 : 1.15;
      drawClosedContourLoop(
        ctx,
        width - 180,
        140,
        68 + i * 34,
        46 + i * 25,
        -0.18,
        0.16,
      );
    }
    for (let i = 0; i < 6; i++) {
      const offset = i * 30;
      ctx.strokeStyle =
        i % 2 === 0 ? 'rgba(75, 123, 91, 0.18)' : 'rgba(100, 119, 89, 0.11)';
      ctx.lineWidth = i % 2 === 0 ? 1.7 : 1.1;
      ctx.beginPath();
      ctx.moveTo(40, height - 210 + offset * 0.45);
      ctx.bezierCurveTo(
        220,
        height - 270 + offset * 0.5,
        390,
        height - 130 + offset * 0.4,
        620,
        height - 185 + offset * 0.45,
      );
      ctx.stroke();
    }
  } else if (norm === 'pacifico') {
    // 4. Pacífico: Tight high-gradient Western Cordillera escarpment loops + coastal estuary rings
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(61, 107, 130, 0.21)' : 'rgba(100, 119, 89, 0.12)';
      ctx.lineWidth = i % 3 === 0 ? 1.85 : 1.15;
      drawClosedContourLoop(
        ctx,
        width - 150,
        150,
        42 + i * 24,
        66 + i * 30,
        -0.28,
        0.14,
      );
    }
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle =
        i % 2 === 0 ? 'rgba(61, 107, 130, 0.17)' : 'rgba(100, 119, 89, 0.11)';
      ctx.lineWidth = i % 2 === 0 ? 1.65 : 1.1;
      drawClosedContourLoop(ctx, 110, height - 95, 55 + i * 32, 42 + i * 24, 0.15, 0.12);
    }
  } else {
    // 5. Magdalena-Cauca (default): Inter-Andean cordillera summit rings & valley saddle
    for (let i = 0; i < 7; i++) {
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(100, 119, 89, 0.21)' : 'rgba(100, 119, 89, 0.12)';
      ctx.lineWidth = i % 3 === 0 ? 1.85 : 1.15;
      drawClosedContourLoop(
        ctx,
        width - 165,
        145,
        56 + i * 30,
        44 + i * 24,
        0.3,
        0.14,
      );
    }
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(100, 119, 89, 0.19)' : 'rgba(100, 119, 89, 0.11)';
      ctx.lineWidth = i % 3 === 0 ? 1.75 : 1.1;
      drawClosedContourLoop(ctx, 130, height - 115, 62 + i * 32, 46 + i * 24, -0.25, 0.15);
    }
  }

  ctx.restore();
}

/**
 * Renders the new curved mountain-to-mouth river altitudinal gradient profile
 * matching ResultsDossierCard.tsx.
 */
function drawAltitudinalProfileCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  riverProfile: RiverProfile | null | undefined,
  elevationMeters: number | null,
  placeLabel?: string,
): void {
  // Card container
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#DCE0D8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerPad = 24;
  const headerY = y + 32;

  // Header left: Title + optional length badge
  ctx.fillStyle = '#1C1E1D';
  ctx.font = '700 20px Outfit, system-ui, sans-serif';
  const titleText = riverProfile
    ? `Perfil altitudinal · ${riverProfile.rioPrincipal}`
    : 'Perfil altitudinal del territorio';
  const maxTitleW = elevationMeters !== null ? w - 340 : w - innerPad * 2;
  const safeTitle = truncateCanvasText(ctx, titleText, maxTitleW);
  ctx.fillText(safeTitle, x + innerPad, headerY);

  if (riverProfile?.longitudKm && riverProfile.longitudKm > 0) {
    const titleW = ctx.measureText(safeTitle).width;
    const badgeText = `~${riverProfile.longitudKm.toLocaleString('es-CO')} km`;
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    const bw = ctx.measureText(badgeText).width + 20;
    const bx = x + innerPad + titleW + 12;
    if (bx + bw < x + w - 230) {
      drawRoundedRect(ctx, bx, headerY - 19, bw, 26, 13);
      ctx.fillStyle = '#EDF2EA';
      ctx.fill();
      ctx.fillStyle = '#3F5339';
      ctx.fillText(badgeText, bx + 10, headerY - 1);
    }
  }

  // Header right: User elevation
  if (elevationMeters !== null) {
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#C84B31';
    const elevLabel = `Tu punto: ${elevationMeters.toLocaleString('es-CO')} m s. n. m.`;
    const ew = ctx.measureText(elevLabel).width;
    ctx.fillText(elevLabel, x + w - innerPad - ew, headerY);
  }

  // Plot area
  const plotX = x + innerPad;
  const plotY = y + 50;
  const plotW = w - innerPad * 2;
  const plotH = riverProfile ? 132 : 150;

  drawRoundedRect(ctx, plotX, plotY, plotW, plotH, 10);
  ctx.fillStyle = '#F8F9F6';
  ctx.fill();

  // Horizontal dashed reference lines
  ctx.strokeStyle = '#E5E8E0';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 5]);
  for (const frac of [0.28, 0.56, 0.84]) {
    const gy = plotY + plotH * frac;
    ctx.beginPath();
    ctx.moveTo(plotX + 14, gy);
    ctx.lineTo(plotX + plotW - 14, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Cubic Bezier river slope coordinates inside plot area
  const x0 = plotX + 68;
  const y0 = plotY + 34;
  const x1 = plotX + plotW * 0.31;
  const y1 = plotY + 44;
  const x2 = plotX + plotW * 0.55;
  const y2 = plotY + plotH - 30;
  const x3 = plotX + plotW - 68;
  const y3 = plotY + plotH - 24;

  // Slope fill under curve
  const slopeGrad = ctx.createLinearGradient(plotX, plotY, plotX + plotW, plotY);
  slopeGrad.addColorStop(0, 'rgba(100, 119, 89, 0.24)');
  slopeGrad.addColorStop(0.52, 'rgba(177, 127, 77, 0.16)');
  slopeGrad.addColorStop(1, 'rgba(107, 164, 172, 0.22)');

  ctx.beginPath();
  ctx.moveTo(plotX, plotY + plotH);
  ctx.lineTo(plotX, y0 + 8);
  ctx.quadraticCurveTo(plotX + 32, y0 - 6, x0, y0);
  ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
  ctx.lineTo(plotX + plotW, y3 + 2);
  ctx.lineTo(plotX + plotW, plotY + plotH);
  ctx.closePath();
  ctx.fillStyle = slopeGrad;
  ctx.fill();

  // Descending river stroke
  const lineGrad = ctx.createLinearGradient(x0, y0, x3, y3);
  lineGrad.addColorStop(0, '#4F6648');
  lineGrad.addColorStop(0.55, '#5596A0');
  lineGrad.addColorStop(1, '#1B5872');

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Origin marker (Nacimiento)
  ctx.fillStyle = '#4F6648';
  ctx.beginPath();
  ctx.arc(x0, y0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#3F5339';
  ctx.font = '700 14px Outfit, system-ui, sans-serif';
  ctx.fillText('Nacimiento', x0 - 34, y0 - 14);
  ctx.fillStyle = '#5E6560';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  const origAltText = riverProfile
    ? `${riverProfile.altitudNacimientoM.toLocaleString('es-CO')} m`
    : 'Alta montaña';
  ctx.fillText(origAltText, x0 - 34, y0 + 22);

  // Mouth marker (Desembocadura)
  ctx.fillStyle = '#1B5872';
  ctx.beginPath();
  ctx.arc(x3, y3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#1B5872';
  ctx.font = '700 14px Outfit, system-ui, sans-serif';
  const mouthLabel = 'Desembocadura';
  const mlW = ctx.measureText(mouthLabel).width;
  ctx.fillText(mouthLabel, x3 + 34 - mlW, y3 - 26);

  ctx.fillStyle = '#5E6560';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  const mouthAltText = riverProfile
    ? `${riverProfile.altitudDesembocaduraM.toLocaleString('es-CO')} m`
    : '0 m';
  const maW = ctx.measureText(mouthAltText).width;
  ctx.fillText(mouthAltText, x3 + 34 - maW, y3 - 10);

  // User elevation pin along the cubic Bezier curve
  if (elevationMeters !== null) {
    const highM = riverProfile
      ? Math.max(riverProfile.altitudNacimientoM, riverProfile.altitudDesembocaduraM + 50)
      : 4000;
    const lowM = riverProfile ? Math.min(riverProfile.altitudDesembocaduraM, highM - 50) : 0;
    const raw = (highM - elevationMeters) / (highM - lowM);
    const t = Math.max(0.16, Math.min(0.84, raw));

    const ux = evalCubic(t, x0, x1, x2, x3);
    const uy = evalCubic(t, y0, y1, y2, y3);

    // Vertical dashed stem
    ctx.strokeStyle = '#C84B31';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.lineTo(ux, plotY + plotH - 4);
    ctx.stroke();
    ctx.setLineDash([]);

    // Halo + terracotta dot
    ctx.fillStyle = 'rgba(200, 75, 49, 0.22)';
    ctx.beginPath();
    ctx.arc(ux, uy, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#C84B31';
    ctx.beginPath();
    ctx.arc(ux, uy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Pin label above curve
    const pinTitle =
      placeLabel && placeLabel.length <= 20 ? placeLabel : 'Tu punto';
    ctx.font = '700 14px Outfit, system-ui, sans-serif';
    const ptw = ctx.measureText(pinTitle).width;
    const labelX = Math.max(plotX + 95, Math.min(plotX + plotW - 95 - ptw, ux - ptw / 2));
    const labelY = Math.max(plotY + 20, uy - 16);
    ctx.fillStyle = '#A83820';
    ctx.fillText(pinTitle, labelX, labelY);
  }

  // Bottom geographic captions (Nacimiento & Desembocadura)
  if (riverProfile) {
    const capY = plotY + plotH + 26;
    const halfW = (w - innerPad * 2 - 20) / 2;

    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#3F5339';
    const origCap = truncateCanvasText(ctx, `Nacimiento: ${riverProfile.nacimiento}`, halfW);
    ctx.fillText(origCap, plotX, capY);

    ctx.fillStyle = '#1B5872';
    const mouthCap = truncateCanvasText(
      ctx,
      `Desembocadura: ${riverProfile.desembocadura}`,
      halfW,
    );
    const mcw = ctx.measureText(mouthCap).width;
    ctx.fillText(mouthCap, plotX + plotW - mcw, capY);
  }

  ctx.restore();
}

function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string): void {
  const triggerUrl = (href: string, revokeAfter: boolean) => {
    const link = document.createElement('a');
    link.download = filename;
    link.href = href;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (revokeAfter) {
      window.setTimeout(() => URL.revokeObjectURL(href), 2500);
    }
  };

  if (typeof canvas.toBlob === 'function') {
    canvas.toBlob((blob) => {
      if (blob) {
        const blobUrl = URL.createObjectURL(blob);
        triggerUrl(blobUrl, true);
      } else {
        triggerUrl(canvas.toDataURL('image/png'), false);
      }
    }, 'image/png');
  } else {
    triggerUrl(canvas.toDataURL('image/png'), false);
  }
}

/**
 * Generates an archival Swiss-editorial PNG card (1080x1350, 4:5 portrait)
 * with macrobasin-specific topographic contours, citizen water hierarchy (no IDEAM/POMCA codes),
 * and the curved altitudinal profile graphic.
 */
export async function downloadWatershedCard(
  selection: SelectedWatershedState,
  customDescription?: string,
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font readiness settles with warning
    }
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const logoAsset = await loadSvgAsset(
    [
      '/logo-somos-cuencas-horizontal-color.svg',
      '/assets/aistudio/logo-somos-cuencas-horizontal-color_8541c270.svg',
    ],
    340,
    88,
  );

  // 1. Archival warm paper background
  ctx.fillStyle = '#F8F9F6';
  ctx.fillRect(0, 0, width, height);

  // 2. Macrobasin-specific topographic elevation contours (5 distinct patterns)
  drawMacroBasinContours(ctx, selection.nomAh, width, height);

  // 3. Outer archival frame
  const pad = 76;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, width - 80, height - 80);

  // 4. Header brand lockup with official horizontal logo
  const headerTop = 82;
  const maxLogoW = 350;
  let logoH = 56;
  if (logoAsset) {
    let logoW = Math.round(logoH * logoAsset.aspectRatio);
    if (logoW > maxLogoW) {
      logoW = maxLogoW;
      logoH = Math.round(logoW / logoAsset.aspectRatio);
    }
    const logoY = headerTop + Math.round((56 - logoH) / 2);
    ctx.drawImage(logoAsset.image, pad, logoY, logoW, logoH);
  } else {
    ctx.fillStyle = '#647759';
    ctx.font = '700 28px Outfit, system-ui, sans-serif';
    ctx.fillText('SOMOS CUENCAS', pad, 120);
  }

  const dividerY = 158;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, dividerY);
  ctx.lineTo(width - pad, dividerY);
  ctx.stroke();

  // 5. Kicker, Main Watershed Title & Citizen Subtitle (no IDEAM codes)
  const ahDisplay = getDisplayAhName(selection.nomAh);
  const altFloor = getAltitudinalFloor(selection.elevationMeters);

  ctx.fillStyle = '#9E6630';
  ctx.font = '600 21px Outfit, system-ui, sans-serif';
  ctx.fillText('MI TERRITORIO HÍDRICO', pad, 212);

  ctx.fillStyle = '#1C1E1D';
  ctx.font = '700 58px Outfit, system-ui, sans-serif';
  const titleLines = wrapCanvasText(ctx, selection.nomSzh, width - pad * 2);
  let cursorY = 282;
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, pad, cursorY);
    cursorY += 66;
  }

  // Citizen subtitle: Macrocuenca + Elevation & Thermal floor
  const subtitleParts = [`Macrocuenca ${ahDisplay}`];
  if (selection.elevationMeters !== null) {
    subtitleParts.push(
      `${selection.elevationMeters.toLocaleString('es-CO')} m s. n. m.${
        altFloor ? ` · ${altFloor}` : ''
      }`,
    );
  }
  ctx.fillStyle = '#4F6045';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitleParts.join('   ·   '), pad, cursorY + 4);
  cursorY += 26;

  // 6. Silhouette of the selected watershed polygon
  const mapBoxY = cursorY + 12;
  const mapBoxH = 236;
  drawRoundedRect(ctx, pad, mapBoxY, width - pad * 2, mapBoxH, 14);
  ctx.fillStyle = '#F0F2EC';
  ctx.fill();
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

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

  const innerPad = 32;
  const drawW = width - pad * 2 - innerPad * 2;
  const drawH = mapBoxH - innerPad * 2 - 14;
  const spanX = Math.max(0.0001, maxX - minX);
  const spanY = Math.max(0.0001, maxY - minY);
  const scale = Math.min(drawW / spanX, drawH / spanY);
  const offsetX = pad + innerPad + (drawW - spanX * scale) / 2;
  const offsetY = mapBoxY + innerPad - 4 + (drawH - spanY * scale) / 2;

  const project = (lng: number, lat: number): [number, number] => [
    offsetX + (lng - minX) * scale,
    offsetY + (maxY - lat) * scale,
  ];

  ctx.save();
  ctx.fillStyle = 'rgba(100, 119, 89, 0.18)';
  ctx.strokeStyle = '#9E6630';
  ctx.lineWidth = 3.5;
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

  // User point marker in terracotta (#C84B31) matching the map
  const [ux, uy] = project(selection.point[0], selection.point[1]);
  ctx.fillStyle = 'rgba(200, 75, 49, 0.22)';
  ctx.beginPath();
  ctx.arc(ux, uy, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ux, uy, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#C84B31';
  ctx.beginPath();
  ctx.arc(ux, uy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Coordinates & Drainage area inside bottom corners of polygon box
  ctx.fillStyle = '#545B57';
  ctx.font = '400 16px "IBM Plex Mono", monospace';
  ctx.fillText(formatCoords(selection.point), pad + 20, mapBoxY + mapBoxH - 16);

  const areaLabel = `Área de drenaje · ${formatAreaKm2(selection.areaKm2)}`;
  const areaW = ctx.measureText(areaLabel).width;
  ctx.fillText(areaLabel, width - pad - 20 - areaW, mapBoxY + mapBoxH - 16);

  // 7. Nearest stream + Citizen nested water hierarchy (no IDEAM/POMCA)
  let infoY = mapBoxY + mapBoxH + 40;
  const nearest = selection.analysis.caucesOrdenados[0];

  if (nearest) {
    ctx.fillStyle = '#C84B31';
    ctx.font = '700 17px Outfit, system-ui, sans-serif';
    ctx.fillText('CAUCE MÁS CERCANO', pad, infoY);
    infoY += 34;

    ctx.fillStyle = '#1C1E1D';
    ctx.font = '700 30px Outfit, system-ui, sans-serif';
    const streamLine = truncateCanvasText(
      ctx,
      `${nearest.nombre} · ${formatDistance(nearest.distanciaMetros)}`,
      width - pad * 2,
    );
    ctx.fillText(streamLine, pad, infoY);
    infoY += 42;
  }

  // Citizen Hydrographic Hierarchy (Macrocuenca -> Zona -> Tu cuenca)
  ctx.fillStyle = '#4F6045';
  ctx.font = '700 16px Outfit, system-ui, sans-serif';
  ctx.fillText('TU LUGAR DENTRO DE LA GRAN CUENCA', pad, infoY);
  infoY += 28;

  const hierarchyNodes: string[] = [`Macrocuenca ${ahDisplay}`];
  if (
    selection.nomZh !== 'Sin dato' &&
    normalizeText(selection.nomZh) !== normalizeText(selection.nomAh)
  ) {
    hierarchyNodes.push(`Zona ${selection.nomZh}`);
  }
  if (normalizeText(selection.nomSzh) !== normalizeText(selection.nomZh)) {
    hierarchyNodes.push(`Cuenca ${selection.nomSzh}`);
  }

  ctx.fillStyle = '#1C1E1D';
  ctx.font = '600 19px "Plus Jakarta Sans", system-ui, sans-serif';
  const hierarchyText = hierarchyNodes.join('  →  ');
  const hierLines = wrapCanvasText(ctx, hierarchyText, width - pad * 2);
  for (const line of hierLines.slice(0, 2)) {
    ctx.fillText(line, pad, infoY);
    infoY += 27;
  }

  infoY += 8;

  // Citizen narrative (2 concise lines)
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
  ctx.font = '400 18.5px "Plus Jakarta Sans", system-ui, sans-serif';
  const narrativeLines = wrapCanvasText(ctx, autoNarrative, width - pad * 2);
  for (const line of narrativeLines.slice(0, 2)) {
    ctx.fillText(line, pad, infoY);
    infoY += 26;
  }

  // 8. Curved Mountain-to-Mouth Altitudinal Profile Card
  const profileBoxY = Math.max(infoY + 12, height - 392);
  const profileBoxH = height - 134 - profileBoxY;
  drawAltitudinalProfileCard(
    ctx,
    pad,
    profileBoxY,
    width - pad * 2,
    profileBoxH,
    selection.riverProfile,
    selection.elevationMeters,
    selection.placeLabel,
  );

  // 9. Footer motto & domain
  const footerLineY = height - 114;
  ctx.strokeStyle = '#D4D7D0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, footerLineY);
  ctx.lineTo(width - pad, footerLineY);
  ctx.stroke();

  ctx.fillStyle = '#4F6045';
  ctx.font = '600 20px Outfit, system-ui, sans-serif';
  ctx.fillText(
    'Entrega a los de abajo el agua que quieres recibir de los de arriba.',
    pad,
    height - 76,
  );

  ctx.fillStyle = '#5E6560';
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  const domainLabel = 'somoscuencas.com';
  const dw = ctx.measureText(domainLabel).width;
  ctx.fillText(domainLabel, width - pad - dw, height - 76);

  const slug = selection.nomSzh
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  triggerCanvasDownload(canvas, `somos-cuencas-${slug || 'cuenca'}.png`);
}
