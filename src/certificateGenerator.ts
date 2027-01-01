import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { supabase } from './supabase';
import type { PassEventMeta, RegPass } from './passGenerator';
import type { AdminRegistration, MarathonCertificateRecord } from './types';

export const CERTIFICATES_BUCKET = 'marathon-certificates';

export type CertificateTemplateOverrides = {
  eventDate?: string;
  venue?: string;
  signatoryName?: string;
};

export type GeneratedCertificatePayload = {
  blob: Blob;
  certificateNumber: string;
  fileName: string;
  storagePath: string;
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const clean = String(text || '');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function sanitizeFileSegment(raw: string): string {
  return String(raw || 'participant')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'participant';
}

export function getCertificateNumber(registrationCode: string): string {
  const clean = String(registrationCode || '').trim().toUpperCase();
  return clean ? `CERT-${clean}` : 'CERT-PENDING';
}

export function getCategoryDistanceSlug(category: string): string {
  const clean = String(category || '').toLowerCase();
  if (/\b10\s*km\b/.test(clean)) return '10km';
  if (/\b5\s*km\b/.test(clean)) return '5km';
  if (/\b3\s*km\b/.test(clean)) return '3km';
  if (/\b1\.5\s*km\b/.test(clean)) return '1-5km';
  return 'other';
}

export function matchesDistanceFilter(category: string, target: 'ALL' | '10' | '5' | '3' | '1.5'): boolean {
  if (target === 'ALL') return true;
  const clean = String(category || '').toLowerCase();
  if (target === '1.5') return /\b1\.5\s*km\b/.test(clean);
  if (target === '10') return /\b10\s*km\b/.test(clean);
  if (target === '5') return /\b5\s*km\b/.test(clean);
  if (target === '3') return /\b3\s*km\b/.test(clean);
  return true;
}

export function getCertificateStoragePath(pass: RegPass): string {
  const code = String(pass.registration_code || '').trim().toUpperCase();
  const certNo = getCertificateNumber(code);
  const catSlug = getCategoryDistanceSlug(pass.marathon_category || pass.course || '');
  return `certificates/${catSlug}/${certNo}.pdf`;
}

function drawDiamondRule(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  halfSpan: number,
  stroke: string | CanvasGradient,
) {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.fillStyle = stroke;
  ctx.lineWidth = 2.5;

  // Left & right wings stopping just before center diamond
  ctx.beginPath();
  ctx.moveTo(centerX - halfSpan, y);
  ctx.lineTo(centerX - 18, y);
  ctx.moveTo(centerX + 18, y);
  ctx.lineTo(centerX + halfSpan, y);
  ctx.stroke();

  // Center diamond ornament
  ctx.beginPath();
  ctx.moveTo(centerX, y - 9);
  ctx.lineTo(centerX + 9, y);
  ctx.lineTo(centerX, y + 9);
  ctx.lineTo(centerX - 9, y);
  ctx.closePath();
  ctx.fill();

  // End dots
  ctx.beginPath();
  ctx.arc(centerX - halfSpan, y, 4, 0, Math.PI * 2);
  ctx.arc(centerX + halfSpan, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return startY;
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, startY + idx * lineHeight);
  });
  return startY + (lines.length - 1) * lineHeight;
}

/**
 * Generates a high-resolution Landscape A4 PDF (297mm x 210mm) certificate
 * using an executive Obsidian Black, Ivory White & Champagne Gold design.
 */
export async function generateCertificatePdfBlob(
  pass: RegPass,
  meta: PassEventMeta,
  overrides?: CertificateTemplateOverrides,
): Promise<GeneratedCertificatePayload> {
  // Exact A4 Landscape aspect ratio (297 : 210 = 1.4142857)
  const width = 2480;
  const height = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize certificate rendering context.');
  }

  const eventDate = (overrides?.eventDate || meta.date || '7 February 2027').trim();
  const eventVenue = (
    overrides?.venue ||
    meta.venue ||
    'Thamarai Matric Higher Secondary School, Thamaraipalayam'
  ).trim();
  const signatoryTitle = (overrides?.signatoryName || 'Nitheesh').trim();
  const organiserName = (meta.organiser || 'Namma Uzhavargal Foundation').trim();
  const eventTitle = (meta.title || 'GRAND MARATHON 2027').trim();
  const regCode = String(pass.registration_code || '').trim().toUpperCase() || 'PENDING';
  const certNumber = getCertificateNumber(regCode);
  const raceCategory = String(pass.marathon_category || pass.course || '5 KM Marathon').trim();

  // Metallic Champagne Gold Gradient
  const goldGrad = ctx.createLinearGradient(120, 120, width - 120, height - 120);
  goldGrad.addColorStop(0, '#8a5d07');
  goldGrad.addColorStop(0.24, '#f5df86');
  goldGrad.addColorStop(0.48, '#c99e2c');
  goldGrad.addColorStop(0.74, '#fae89c');
  goldGrad.addColorStop(1, '#7a5305');

  const darkGoldText = '#8e6208';

  // 1. Crisp Ivory-White Fine Paper Canvas + Warm Studio Radial Lighting
  ctx.fillStyle = '#fdfcf8';
  ctx.fillRect(0, 0, width, height);

  const paperGlow = ctx.createRadialGradient(
    width / 2,
    height / 2,
    200,
    width / 2,
    height / 2,
    1320,
  );
  paperGlow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  paperGlow.addColorStop(0.72, 'rgba(252, 249, 240, 0.94)');
  paperGlow.addColorStop(1, 'rgba(212, 175, 55, 0.11)');
  ctx.fillStyle = paperGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle Guilloché Rosette Watermark centered behind recipient area
  ctx.save();
  ctx.translate(width / 2, 920);
  ctx.strokeStyle = 'rgba(184, 134, 11, 0.055)';
  ctx.lineWidth = 1.6;
  for (let r = 140; r <= 440; r += 38) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let a = 0; a < 24; a++) {
    const angle = (a * Math.PI) / 12;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 140, Math.sin(angle) * 140);
    ctx.lineTo(Math.cos(angle) * 440, Math.sin(angle) * 440);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Architectural Obsidian Matte Border + Dual Metallic Gold Keylines
  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 34;
  ctx.strokeRect(44, 44, width - 88, height - 88);

  // Exterior fine gold edge on outer black frame
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3;
  ctx.strokeRect(61, 61, width - 122, height - 122);

  // Interior double champagne-gold mat border
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 6.5;
  drawRoundedRect(ctx, 88, 88, width - 176, height - 176, 10);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(11, 12, 16, 0.24)';
  ctx.lineWidth = 1.75;
  drawRoundedRect(ctx, 106, 106, width - 212, height - 212, 6);
  ctx.stroke();

  // Architectural Diagonal Corner Ribbons & L-Brackets
  const corners: Array<[number, number, number, number]> = [
    [61, 61, 1, 1],
    [width - 61, 61, -1, 1],
    [61, height - 61, 1, -1],
    [width - 61, height - 61, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.save();
    ctx.fillStyle = '#0b0c10';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * 150, cy);
    ctx.lineTo(cx, cy + dy * 150);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(cx + dx * 20, cy + dy * 124);
    ctx.lineTo(cx + dx * 124, cy + dy * 20);
    ctx.stroke();

    // Inner delicate gold corner L-flourish
    ctx.strokeStyle = '#c99e2c';
    ctx.lineWidth = 2.5;
    const bx = cx + dx * 45;
    const by = cy + dy * 45;
    ctx.beginPath();
    ctx.moveTo(bx + dx * 56, by);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, by + dy * 56);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Symmetrical Executive Obsidian Header Crest Band
  drawRoundedRect(ctx, 184, 134, width - 368, 224, 16);
  ctx.fillStyle = '#0b0c10';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Inner dark subtle hairline inside crest
  drawRoundedRect(ctx, 196, 146, width - 392, 200, 11);
  ctx.strokeStyle = 'rgba(243, 217, 125, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Left Medallion: Official Foundation Logo framed in double Champagne Gold bezel
  const logoImg = await loadImage(meta.logoUrl || '/logo.jpg');
  const leftMedalX = 312;
  const medalY = 246;
  const medalR = 72;
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(leftMedalX, medalY, medalR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, leftMedalX - medalR, medalY - medalR, medalR * 2, medalR * 2);
    ctx.restore();

    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(leftMedalX, medalY, medalR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(leftMedalX, medalY, medalR + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Right Symmetrical Medallion: Minimalist 2027 Commemorative Crest
  const rightMedalX = width - 312;
  ctx.save();
  ctx.beginPath();
  ctx.arc(rightMedalX, medalY, medalR, 0, Math.PI * 2);
  ctx.fillStyle = '#14161e';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rightMedalX, medalY, medalR - 11, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(243, 217, 125, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3d97d';
  ctx.font = '800 18px sans-serif';
  ctx.fillText('OFFICIAL', rightMedalX, medalY - 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText('2027', rightMedalX, medalY + 18);
  ctx.fillStyle = '#d4af37';
  ctx.font = '700 16px sans-serif';
  ctx.fillText('EDITION', rightMedalX, medalY + 44);
  ctx.restore();

  // Centered Header Typography (dead-center symmetry between medallions)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5df86';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText(organiserName.toUpperCase(), width / 2, 200);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 62px Georgia, serif';
  ctx.fillText(truncateText(ctx, eventTitle.toUpperCase(), 1320), width / 2, 274);

  ctx.fillStyle = '#d4af37';
  ctx.font = '700 22px sans-serif';
  ctx.fillText('RUN FOR FITNESS   •   RUN FOR UNITY   •   RUN FOR A BETTER TOMORROW', width / 2, 322);

  // 4. Primary Certificate Title & Presentation Section
  drawDiamondRule(ctx, width / 2, 404, 460, goldGrad);

  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 76px Georgia, serif';
  ctx.fillText('CERTIFICATE OF PARTICIPATION', width / 2, 488);

  ctx.fillStyle = darkGoldText;
  ctx.font = '700 21px sans-serif';
  ctx.fillText('IN RECOGNITION OF ATHLETIC SPIRIT, DEDICATION & PARTICIPATION', width / 2, 532);

  ctx.fillStyle = '#5c4610';
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText('This certificate is proudly presented to', width / 2, 598);

  // Participant's Actual Full Name (auto-scaled, obsidian ink)
  let nameSize = 102;
  const displayName = String(pass.name || 'Participant Name').trim();
  ctx.font = `800 ${nameSize}px Georgia, serif`;
  while (nameSize > 48 && ctx.measureText(displayName).width > 1800) {
    nameSize -= 4;
    ctx.font = `800 ${nameSize}px Georgia, serif`;
  }
  ctx.fillStyle = '#0b0c10';
  ctx.fillText(displayName, width / 2, 704);

  drawDiamondRule(ctx, width / 2, 742, 620, goldGrad);

  // 5. Race Category Architectural Pill (Black & Champagne Gold)
  drawRoundedRect(ctx, width / 2 - 410, 778, 820, 68, 34);
  ctx.fillStyle = '#0b0c10';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f5df86';
  ctx.font = '800 29px sans-serif';
  ctx.fillText(
    truncateText(ctx, `RACE CATEGORY  •  ${raceCategory.toUpperCase()}`, 760),
    width / 2,
    822,
  );

  // 6. Citation Text with Clean Multi-Line Venue Support (never truncated with "...")
  ctx.fillStyle = '#1e293b';
  ctx.font = '500 32px Georgia, serif';
  ctx.fillText(`For actively participating in ${eventTitle} held on ${eventDate}`, width / 2, 906);

  ctx.fillStyle = '#334155';
  ctx.font = '600 27px Georgia, serif';
  const venueEndY = drawWrappedCenteredText(
    ctx,
    `Venue: ${eventVenue}`,
    width / 2,
    954,
    1820,
    38,
  );

  // 7. Executive Dual-Cell Registration ID & Certificate Number Plaque
  const plaqueY = Math.max(1010, venueEndY + 46);
  const plaqueW = 1140;
  const plaqueH = 88;
  drawRoundedRect(ctx, width / 2 - plaqueW / 2, plaqueY, plaqueW, plaqueH, 14);
  ctx.fillStyle = '#f9f6ed';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Center vertical divider inside plaque
  ctx.strokeStyle = 'rgba(138, 93, 7, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2, plaqueY + 14);
  ctx.lineTo(width / 2, plaqueY + plaqueH - 14);
  ctx.stroke();

  // Left Cell: Registration ID
  ctx.fillStyle = darkGoldText;
  ctx.font = '800 17px sans-serif';
  ctx.fillText('REGISTRATION ID', width / 2 - plaqueW / 4, plaqueY + 32);
  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(regCode, width / 2 - plaqueW / 4, plaqueY + 68);

  // Right Cell: Certificate Number
  ctx.fillStyle = darkGoldText;
  ctx.font = '800 17px sans-serif';
  ctx.fillText('CERTIFICATE NUMBER', width / 2 + plaqueW / 4, plaqueY + 32);
  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(certNumber, width / 2 + plaqueW / 4, plaqueY + 68);

  // 8. Footer Triad: Left Committee Block, Center Serrated Gold Seal + Ribbon, Right Signature
  const lineY = 1484;
  const sealY = 1420;

  // Left Signature Block: Event Date & Organising Committee
  ctx.fillStyle = '#0b0c10';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText(eventDate, 510, lineY - 28);

  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(250, lineY);
  ctx.lineTo(770, lineY);
  ctx.stroke();

  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 24px sans-serif';
  ctx.fillText('Organising Committee', 510, lineY + 38);
  ctx.fillStyle = darkGoldText;
  ctx.font = '700 20px sans-serif';
  ctx.fillText('Verified Attendance Record', 510, lineY + 70);

  // Center Ribbon Tails below Seal
  ctx.save();
  ctx.fillStyle = '#0b0c10';
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.5;
  // Left ribbon tail
  ctx.beginPath();
  ctx.moveTo(width / 2 - 48, sealY + 74);
  ctx.lineTo(width / 2 - 84, sealY + 188);
  ctx.lineTo(width / 2 - 42, sealY + 162);
  ctx.lineTo(width / 2 - 6, sealY + 188);
  ctx.lineTo(width / 2 - 4, sealY + 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right ribbon tail
  ctx.beginPath();
  ctx.moveTo(width / 2 + 48, sealY + 74);
  ctx.lineTo(width / 2 + 84, sealY + 188);
  ctx.lineTo(width / 2 + 42, sealY + 162);
  ctx.lineTo(width / 2 + 6, sealY + 188);
  ctx.lineTo(width / 2 + 4, sealY + 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Serrated Gold Seal Starburst Edge
  const spikes = 32;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? 116 : 104;
    const ang = (i * Math.PI) / spikes;
    const sx = width / 2 + Math.cos(ang) * rad;
    const sy = sealY + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fillStyle = goldGrad;
  ctx.fill();

  // Inner Black Seal Face
  ctx.beginPath();
  ctx.arc(width / 2, sealY, 94, 0, Math.PI * 2);
  ctx.fillStyle = '#0b0c10';
  ctx.fill();
  ctx.strokeStyle = '#f5df86';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width / 2, sealY, 80, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(245, 223, 134, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#f5df86';
  ctx.font = '800 18px sans-serif';
  ctx.fillText('OFFICIAL', width / 2, sealY - 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px Georgia, serif';
  ctx.fillText('MARATHON', width / 2, sealY + 10);
  ctx.fillStyle = '#f5df86';
  ctx.font = '800 22px sans-serif';
  ctx.fillText('2027', width / 2, sealY + 44);
  ctx.restore();

  // Right Block: Founder's Signature ("N" Monogram) + Nitheesh (Founder — Namma Uzhavargal Foundation)
  ctx.save();
  const sigBoxW = 240;
  const sigBoxH = 165;
  const sx0 = width - 510 - sigBoxW / 2;
  const sy0 = lineY - 178;
  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  // Long ascending diagonal slash
  ctx.moveTo(sx0 + sigBoxW * 0.14, sy0 + sigBoxH * 0.88);
  ctx.lineTo(sx0 + sigBoxW * 0.94, sy0 + sigBoxH * 0.06);
  // Sweeping clockwise N-monogram dome & inward loop
  ctx.moveTo(sx0 + sigBoxW * 0.14, sy0 + sigBoxH * 0.88);
  ctx.bezierCurveTo(
    sx0 + sigBoxW * 0.22,
    sy0 + sigBoxH * 0.44,
    sx0 + sigBoxW * 0.44,
    sy0 + sigBoxH * 0.22,
    sx0 + sigBoxW * 0.66,
    sy0 + sigBoxH * 0.26,
  );
  ctx.bezierCurveTo(
    sx0 + sigBoxW * 0.84,
    sy0 + sigBoxH * 0.3,
    sx0 + sigBoxW * 0.89,
    sy0 + sigBoxH * 0.56,
    sx0 + sigBoxW * 0.78,
    sy0 + sigBoxH * 0.7,
  );
  ctx.bezierCurveTo(
    sx0 + sigBoxW * 0.68,
    sy0 + sigBoxH * 0.82,
    sx0 + sigBoxW * 0.44,
    sy0 + sigBoxH * 0.7,
    sx0 + sigBoxW * 0.34,
    sy0 + sigBoxH * 0.54,
  );
  // Downward crossing stem leg
  ctx.moveTo(sx0 + sigBoxW * 0.35, sy0 + sigBoxH * 0.53);
  ctx.lineTo(sx0 + sigBoxW * 0.5, sy0 + sigBoxH * 0.9);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(width - 770, lineY);
  ctx.lineTo(width - 250, lineY);
  ctx.stroke();

  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 26px Georgia, serif';
  ctx.fillText(signatoryTitle, width - 510, lineY + 38);
  ctx.fillStyle = darkGoldText;
  ctx.font = '700 20px sans-serif';
  ctx.fillText(truncateText(ctx, `Founder — ${organiserName}`, 520), width - 510, lineY + 70);

  // Convert High-DPI Canvas into Crisp Lossless Landscape A4 PDF (297mm x 210mm)
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pdf.setProperties({
    title: `${certNumber} - ${displayName}`,
    subject: `${eventTitle} — Certificate of Participation`,
    author: organiserName,
    creator: 'Namma Uzhavargal Foundation Admin Certificate System',
  });

  pdf.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST');

  const blob = pdf.output('blob');
  const fileName = `${regCode}-${sanitizeFileSegment(displayName)}.pdf`;
  const storagePath = getCertificateStoragePath(pass);

  return { blob, certificateNumber: certNumber, fileName, storagePath };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates an A4 Landscape PDF certificate, uploads it to the PRIVATE
 * "marathon-certificates" Supabase Storage bucket (enforced server-side via Admin RLS),
 * and records metadata + eligibility verification on Postgres via server RPC.
 */
export async function generateAndStoreCertificate(
  reg: AdminRegistration,
  meta: PassEventMeta,
  overrides?: CertificateTemplateOverrides,
): Promise<{
  record: MarathonCertificateRecord;
  blob: Blob;
  fileName: string;
  storagePath: string;
}> {
  const { data: userRes, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userRes?.user) {
    throw new Error('Administrator sign-in is required on the server.');
  }

  const generated = await generateCertificatePdfBlob(reg, meta, overrides);

  const { error: uploadErr } = await supabase.storage
    .from(CERTIFICATES_BUCKET)
    .upload(generated.storagePath, generated.blob, {
      contentType: 'application/pdf',
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Private Storage upload failed: ${uploadErr.message}`);
  }

  const { data: rpcData, error: rpcErr } = await supabase.rpc(
    'admin_record_certificate_generation',
    {
      p_registration_id: reg.id,
      p_storage_path: generated.storagePath,
    },
  );

  if (rpcErr) {
    throw new Error(rpcErr.message);
  }

  const record = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as MarathonCertificateRecord;
  return {
    record,
    blob: generated.blob,
    fileName: generated.fileName,
    storagePath: generated.storagePath,
  };
}

export async function downloadStoredCertificateBlob(storagePath: string): Promise<Blob> {
  const { data, error } = await supabase.storage
    .from(CERTIFICATES_BUCKET)
    .download(storagePath);

  if (error || !data) {
    throw new Error(error?.message || 'Unable to download PDF from private storage.');
  }
  return data;
}

export async function createCertificateSignedPreviewUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(CERTIFICATES_BUCKET)
    .createSignedUrl(storagePath, 120);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to authorize private certificate preview.');
  }
  return data.signedUrl;
}

export async function buildCertificatesZipBlob(
  entries: Array<{ reg: AdminRegistration; cert: MarathonCertificateRecord }>,
  onProgress?: (done: number, total: number, currentCode: string) => void,
): Promise<{ zipBlob: Blob; includedCount: number }> {
  const zip = new JSZip();
  let includedCount = 0;

  for (let i = 0; i < entries.length; i++) {
    const { reg, cert } = entries[i];
    if (onProgress) {
      onProgress(i + 1, entries.length, reg.registration_code || cert.certificate_number);
    }
    if (!cert.storage_path) continue;
    const pdfBlob = await downloadStoredCertificateBlob(cert.storage_path);
    const cleanName = `${reg.registration_code || cert.registration_code}-${sanitizeFileSegment(reg.name)}.pdf`;
    zip.file(cleanName, pdfBlob);
    includedCount += 1;
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return { zipBlob, includedCount };
}

/**
 * Generates or reuses A4 Landscape certificate PDFs for any list of confirmed/registered
 * participants directly in browser memory and packages them into a single ZIP file,
 * without requiring attendance verification or prior Storage uploads.
 */
export async function buildDirectCertificatesZipBlob(
  entries: Array<{ reg: AdminRegistration; cert?: MarathonCertificateRecord }>,
  meta: PassEventMeta,
  overrides?: CertificateTemplateOverrides,
  onProgress?: (done: number, total: number, currentCode: string) => void,
): Promise<{ zipBlob: Blob; includedCount: number }> {
  const zip = new JSZip();
  let includedCount = 0;

  for (let i = 0; i < entries.length; i++) {
    const { reg, cert } = entries[i];
    const regCode = (reg.registration_code || cert?.registration_code || `REG-${i + 1}`).trim();
    if (onProgress) {
      onProgress(i + 1, entries.length, regCode);
    }

    let pdfBlob: Blob | null = null;
    if (cert?.storage_path) {
      try {
        pdfBlob = await downloadStoredCertificateBlob(cert.storage_path);
      } catch {
        pdfBlob = null;
      }
    }
    if (!pdfBlob) {
      const generated = await generateCertificatePdfBlob(reg, meta, overrides);
      pdfBlob = generated.blob;
    }

    const cleanName = `${regCode}-${sanitizeFileSegment(reg.name)}.pdf`;
    zip.file(cleanName, pdfBlob);
    includedCount += 1;
  }

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { zipBlob, includedCount };
}
