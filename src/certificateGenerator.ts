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

/**
 * Generates a high-resolution Landscape A4 PDF (297mm x 210mm) certificate
 * using a premium Black, White & Gold design.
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
  const signatoryTitle = (overrides?.signatoryName || 'Authorised Signatory').trim();
  const organiserName = (meta.organiser || 'Namma Uzhavargal Foundation').trim();
  const eventTitle = (meta.title || 'GRAND MARATHON 2027').trim();
  const regCode = String(pass.registration_code || '').trim().toUpperCase() || 'PENDING';
  const certNumber = getCertificateNumber(regCode);
  const raceCategory = String(pass.marathon_category || pass.course || '5 KM Marathon').trim();

  // Crisp White & Subtle Ivory Paper Background
  ctx.fillStyle = '#fcfbf7';
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width / 2, height / 2, 180, width / 2, height / 2, 1260);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  glow.addColorStop(1, 'rgba(212, 175, 55, 0.08)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Obsidian Black Outer Architectural Border
  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 26;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Metallic Gold Inner Frame Gradient
  const goldGrad = ctx.createLinearGradient(80, 80, width - 80, height - 80);
  goldGrad.addColorStop(0, '#9c6e0c');
  goldGrad.addColorStop(0.28, '#f3d97d');
  goldGrad.addColorStop(0.5, '#d4af37');
  goldGrad.addColorStop(0.76, '#f6e27a');
  goldGrad.addColorStop(1, '#8a5d07');

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 7;
  drawRoundedRect(ctx, 84, 84, width - 168, height - 168, 12);
  ctx.stroke();

  // Thin Black Hairline Interior Rule
  ctx.strokeStyle = 'rgba(11, 12, 16, 0.35)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 104, 104, width - 208, height - 208, 8);
  ctx.stroke();

  // Obsidian & Gold Ornamental Corner Accents
  const corners: Array<[number, number, number, number]> = [
    [48, 48, 1, 1],
    [width - 48, 48, -1, 1],
    [48, height - 48, 1, -1],
    [width - 48, height - 48, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.save();
    ctx.fillStyle = '#0b0c10';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * 156, cy);
    ctx.lineTo(cx, cy + dy * 156);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + dx * 18, cy + dy * 126);
    ctx.lineTo(cx + dx * 126, cy + dy * 18);
    ctx.stroke();
    ctx.restore();
  }

  // Top Header Dark Crest Band
  drawRoundedRect(ctx, 210, 134, width - 420, 218, 18);
  ctx.fillStyle = '#0b0c10';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Circular Foundation Logo Framed in Gold
  const logoImg = await loadImage(meta.logoUrl || '/logo.jpg');
  if (logoImg) {
    const lx = 338;
    const ly = 243;
    const lr = 74;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, lx - lr, ly - lr, lr * 2, lr * 2);
    ctx.restore();

    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Header Typography inside Dark Crest
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3d97d';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText(organiserName.toUpperCase(), width / 2 + 42, 206);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 62px Georgia, serif';
  ctx.fillText(truncateText(ctx, eventTitle.toUpperCase(), 1440), width / 2 + 42, 278);

  ctx.fillStyle = '#d4af37';
  ctx.font = '600 24px sans-serif';
  ctx.fillText('RUN FOR FITNESS  •  RUN FOR UNITY  •  RUN FOR A BETTER TOMORROW', width / 2 + 42, 322);

  // Ornamental Gold Horizontal Rule
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 420, 404);
  ctx.lineTo(width / 2 + 420, 404);
  ctx.stroke();

  // Primary Certificate Heading
  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 72px Georgia, serif';
  ctx.fillText('CERTIFICATE OF PARTICIPATION', width / 2, 488);

  ctx.fillStyle = '#9c6e0c';
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText('This certificate is proudly presented to', width / 2, 570);

  // Participant's Actual Full Name (auto-scaled)
  let nameSize = 96;
  const displayName = String(pass.name || 'Participant Name').trim();
  ctx.font = `800 ${nameSize}px Georgia, serif`;
  while (nameSize > 48 && ctx.measureText(displayName).width > 1860) {
    nameSize -= 4;
    ctx.font = `800 ${nameSize}px Georgia, serif`;
  }
  ctx.fillStyle = '#0b0c10';
  ctx.fillText(displayName, width / 2, 682);

  // Metallic Gold Name Underline
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 580, 718);
  ctx.lineTo(width / 2 + 580, 718);
  ctx.stroke();

  // Race Category Pill Badge (Black & Gold)
  drawRoundedRect(ctx, width / 2 - 390, 756, 780, 68, 34);
  ctx.fillStyle = '#0b0c10';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f3d97d';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(
    truncateText(ctx, `RACE CATEGORY: ${raceCategory.toUpperCase()}`, 720),
    width / 2,
    801,
  );

  // Recognition Body with Event Date & Venue
  ctx.fillStyle = '#1e293b';
  ctx.font = '500 33px Georgia, serif';
  ctx.fillText(
    `for participating in ${eventTitle} held on ${eventDate}`,
    width / 2,
    892,
  );
  ctx.fillStyle = '#334155';
  ctx.font = '600 29px Georgia, serif';
  ctx.fillText(truncateText(ctx, `Venue: ${eventVenue}`, 1940), width / 2, 944);

  // Registration ID & Certificate Number Badge Strip
  drawRoundedRect(ctx, width / 2 - 530, 992, 1060, 74, 14);
  ctx.fillStyle = '#f8f5ec';
  ctx.fill();
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 26px sans-serif';
  ctx.fillText(
    `REGISTRATION ID: ${regCode}     |     CERTIFICATE NO: ${certNumber}`,
    width / 2,
    1039,
  );

  // Bottom Seal & Signature Zone
  const sealY = 1422;

  // Left: Issued Info
  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(270, 1468);
  ctx.lineTo(790, 1468);
  ctx.stroke();

  ctx.fillStyle = '#0b0c10';
  ctx.font = '700 28px sans-serif';
  ctx.fillText(eventDate, 530, 1446);
  ctx.fillStyle = '#475569';
  ctx.font = '700 23px sans-serif';
  ctx.fillText('Event Date & Verified Attendance Record', 530, 1510);

  // Center: Gold & Black Official Seal Emblem
  ctx.beginPath();
  ctx.arc(width / 2, sealY, 106, 0, Math.PI * 2);
  ctx.fillStyle = '#0b0c10';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width / 2, sealY, 86, 0, Math.PI * 2);
  ctx.strokeStyle = '#f3d97d';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#f3d97d';
  ctx.font = '800 20px sans-serif';
  ctx.fillText('OFFICIAL', width / 2, sealY - 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px Georgia, serif';
  ctx.fillText('MARATHON', width / 2, sealY + 12);
  ctx.fillStyle = '#f3d97d';
  ctx.font = '800 22px sans-serif';
  ctx.fillText('2027', width / 2, sealY + 46);

  // Right: Organiser's Authorised Signature Flourish & Block
  ctx.save();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(width - 700, 1428);
  ctx.bezierCurveTo(width - 660, 1345, width - 605, 1362, width - 595, 1425);
  ctx.bezierCurveTo(width - 570, 1378, width - 515, 1375, width - 485, 1422);
  ctx.bezierCurveTo(width - 455, 1388, width - 405, 1394, width - 355, 1418);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(width - 790, 1468);
  ctx.lineTo(width - 270, 1468);
  ctx.stroke();

  ctx.fillStyle = '#0b0c10';
  ctx.font = '800 27px sans-serif';
  ctx.fillText(signatoryTitle, width - 530, 1510);
  ctx.fillStyle = '#9c6e0c';
  ctx.font = '700 22px sans-serif';
  ctx.fillText(truncateText(ctx, `Organiser — ${organiserName}`, 520), width - 530, 1546);

  // Convert High-DPI Canvas into True Landscape A4 PDF (297mm x 210mm)
  const imgData = canvas.toDataURL('image/jpeg', 0.94);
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

  pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210, undefined, 'FAST');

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

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { zipBlob, includedCount };
}
