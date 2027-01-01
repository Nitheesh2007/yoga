import { generateQrDataUrl, type PassEventMeta } from './passGenerator';
import type { VolunteerRecord } from './types';

export type VolunteerCardMeta = PassEventMeta & {
  organizerName?: string;
  organizerContact?: string;
};

export function getVolunteerCode(v: Pick<VolunteerRecord, 'id' | 'volunteer_code'>): string {
  const code = String(v.volunteer_code || '').trim().toUpperCase();
  if (code) return code;
  const cleanId = String(v.id || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  return cleanId ? `VOL27-${cleanId}` : 'VOL27-CREW';
}

export function isVolunteerApproved(v: Pick<VolunteerRecord, 'status'>): boolean {
  const st = String(v.status || '').toLowerCase();
  return st === 'approved' || st === 'assigned';
}

export function getVolunteerVerifyUrl(volunteerCode: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://nammauzhavargal-marathon.vercel.app';
  return `${origin}/?vol=${encodeURIComponent(volunteerCode)}`;
}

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
  const clean = String(text || '—');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

export async function downloadVolunteerIdCardPng(
  volunteer: VolunteerRecord,
  meta: VolunteerCardMeta,
) {
  if (!isVolunteerApproved(volunteer)) {
    throw new Error('Volunteer ID Card can be downloaded only after Admin approval.');
  }

  const width = 920;
  const height = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const volCode = getVolunteerCode(volunteer);
  const organizerName = (meta.organizerName || 'Vidhyakar S').trim();
  const statusLabel =
    String(volunteer.status).toLowerCase() === 'assigned'
      ? 'ASSIGNED VOLUNTEER'
      : 'APPROVED VOLUNTEER';

  // Crisp White Card Canvas
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer Frame
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 20, 20, width - 40, height - 40, 26);
  ctx.stroke();

  // Top Jet Black Header Band
  ctx.save();
  drawRoundedRect(ctx, 22, 22, width - 44, 290, 24);
  ctx.clip();
  ctx.fillStyle = '#0a0b10';
  ctx.fillRect(22, 22, width - 44, 290);

  // Orange Racing Top Bar
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(22, 22, width - 44, 14);
  ctx.restore();

  // Lanyard Punch Slot Indicator
  drawRoundedRect(ctx, width / 2 - 58, 48, 116, 16, 8);
  ctx.fillStyle = '#1f2937';
  ctx.fill();
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Foundation Logo Centered
  const logoImg = await loadImage(meta.logoUrl || '/logo.jpg');
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(124, 174, 52, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, 72, 122, 104, 104);
    ctx.restore();

    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(124, 174, 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Event & Foundation Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff946b';
  ctx.font = '800 17px sans-serif';
  ctx.fillText((meta.organiser || 'NAMMA UZHAVARGAL FOUNDATION').toUpperCase(), 200, 140);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px sans-serif';
  ctx.fillText(truncateText(ctx, (meta.title || 'GRAND MARATHON 2027').toUpperCase(), 660), 200, 184);

  // Orange Pill Subtitle: OFFICIAL VOLUNTEER ID CARD
  drawRoundedRect(ctx, 200, 206, 360, 40, 20);
  ctx.fillStyle = '#ff5a1f';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px sans-serif';
  ctx.fillText('OFFICIAL VOLUNTEER ID CARD', 224, 232);

  // Green Approved Badge on Right of Header
  drawRoundedRect(ctx, width - 292, 206, 236, 40, 20);
  ctx.fillStyle = '#ecfdf5';
  ctx.fill();
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#15803d';
  ctx.font = '800 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(statusLabel, width - 174, 232);

  // Volunteer Name + ID Row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '800 13px sans-serif';
  ctx.fillText('VOLUNTEER FULL NAME', 54, 360);

  ctx.fillStyle = '#0a0b10';
  ctx.font = '900 40px sans-serif';
  ctx.fillText(truncateText(ctx, volunteer.full_name, 560), 54, 408);

  // Volunteer ID Pill
  drawRoundedRect(ctx, width - 292, 344, 236, 76, 14);
  ctx.fillStyle = '#fff5f0';
  ctx.fill();
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#c2410c';
  ctx.font = '800 12px sans-serif';
  ctx.fillText('VOLUNTEER ID', width - 272, 370);
  ctx.fillStyle = '#0a0b10';
  ctx.font = '900 26px sans-serif';
  ctx.fillText(volCode, width - 272, 404);

  // Full Volunteer Details Grid (2 columns)
  const fields: Array<[string, string]> = [
    ['AREA OF DUTY / INTEREST', volunteer.interest || 'Route & Runner Support'],
    ['AVAILABILITY WINDOW', volunteer.availability || 'Race Day Morning'],
    ['MOBILE NUMBER', volunteer.mobile || '—'],
    ['EMAIL ADDRESS', volunteer.email || 'Not provided'],
    ['DISTRICT', volunteer.district || 'Erode'],
    ['APPROVAL STATUS', statusLabel],
    ['EVENT DATE', meta.date || 'Monday, 7 June 2027'],
    ['EVENT VENUE', meta.venue || 'Sri Amman Kalaiarangam, Erode'],
  ];

  const colW = 398;
  fields.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 54 + col * (colW + 16);
    const y = 452 + row * 102;

    drawRoundedRect(ctx, x, y, colW, 86, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '800 12px sans-serif';
    ctx.fillText(label, x + 16, y + 28);

    ctx.fillStyle = '#0a0b10';
    ctx.font = '700 18px sans-serif';
    ctx.fillText(truncateText(ctx, val, colW - 32), x + 16, y + 60);
  });

  // Divider above QR & Event Organizer Signature Zone
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, 894);
  ctx.lineTo(width - 54, 894);
  ctx.stroke();

  // Left: Scannable Verification QR Box
  drawRoundedRect(ctx, 54, 924, 286, 286, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#0a0b10';
  ctx.lineWidth = 2;
  ctx.stroke();

  const qrUrl = await generateQrDataUrl(getVolunteerVerifyUrl(volCode));
  const qrImg = await loadImage(qrUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, 84, 944, 226, 226);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0a0b10';
  ctx.font = '800 13px sans-serif';
  ctx.fillText('SCAN QR TO VERIFY CREW', 197, 1194);

  // Right: Event Organizer Authorised Signature Card
  drawRoundedRect(ctx, 372, 924, width - 426, 286, 16);
  ctx.fillStyle = '#fcfbf7';
  ctx.fill();
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 2;
  ctx.stroke();

  const sigCenterX = 372 + (width - 426) / 2;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9c6e0c';
  ctx.font = '800 13px sans-serif';
  ctx.fillText('AUTHORISED BY EVENT ORGANIZER', sigCenterX, 958);

  // Clean calligraphic signature flourish for Event Organizer (Vidhyakar S)
  ctx.save();
  ctx.strokeStyle = '#0a0b10';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 110, 1020);
  ctx.bezierCurveTo(sigCenterX - 88, 978, sigCenterX - 66, 1072, sigCenterX - 44, 1054);
  ctx.bezierCurveTo(sigCenterX - 24, 1036, sigCenterX - 22, 984, sigCenterX - 8, 986);
  ctx.bezierCurveTo(sigCenterX + 8, 1032, sigCenterX + 36, 1018, sigCenterX + 64, 1022);
  ctx.bezierCurveTo(sigCenterX + 88, 1026, sigCenterX + 104, 1012, sigCenterX + 116, 1016);
  ctx.moveTo(sigCenterX - 96, 1072);
  ctx.quadraticCurveTo(sigCenterX, 1062, sigCenterX + 106, 1068);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#0a0b10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 160, 1106);
  ctx.lineTo(sigCenterX + 160, 1106);
  ctx.stroke();

  ctx.fillStyle = '#0a0b10';
  ctx.font = '800 22px Georgia, serif';
  ctx.fillText(organizerName, sigCenterX, 1140);

  ctx.fillStyle = '#c2410c';
  ctx.font = '800 14px sans-serif';
  ctx.fillText('Event Organizer — Namma Uzhavargal Foundation', sigCenterX, 1168);

  if (meta.organizerContact) {
    ctx.fillStyle = '#475569';
    ctx.font = '700 13px sans-serif';
    ctx.fillText(`Contact: ${meta.organizerContact}`, sigCenterX, 1192);
  }

  // Bottom Footer Band
  ctx.fillStyle = '#0a0b10';
  ctx.fillRect(22, height - 80, width - 44, 58);
  ctx.fillStyle = '#ff946b';
  ctx.font = '800 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'GRAND MARATHON 2027 • OFFICIAL VOLUNTEER CREDENTIAL • CARRY ON RACE DAY',
    width / 2,
    height - 45,
  );

  const link = document.createElement('a');
  link.download = `${volCode}-${volunteer.full_name.replace(/[^a-zA-Z0-9_-]+/g, '-')}-id-card.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
