import type { PassEventMeta, RegPass } from './passGenerator';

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
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function downloadCertificatePng(pass: RegPass, meta: PassEventMeta) {
  const width = 1600;
  const height = 1130;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Crisp White paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle corner athletic wash
  const glow = ctx.createRadialGradient(width / 2, height / 2, 140, width / 2, height / 2, 820);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  glow.addColorStop(1, 'rgba(255, 90, 31, 0.08)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer Jet-Black border
  ctx.strokeStyle = '#0d0e12';
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, 42, 42, width - 84, height - 84, 18);
  ctx.stroke();

  // Inner Energetic Orange frame
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 66, 66, width - 132, height - 132, 12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(13, 14, 18, 0.25)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 80, 80, width - 160, height - 160, 8);
  ctx.stroke();

  // Emblem at top center
  const logoImg = await loadImage(meta.logoUrl || '/logo.jpg');
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(width / 2, 175, 58, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, width / 2 - 58, 117, 116, 116);
    ctx.restore();

    ctx.strokeStyle = '#ff5a1f';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(width / 2, 175, 58, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.textAlign = 'center';

  // Foundation & Event Header
  ctx.fillStyle = '#0d0e12';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(meta.organiser.toUpperCase(), width / 2, 276);

  ctx.fillStyle = '#ff5a1f';
  ctx.font = '800 34px sans-serif';
  ctx.fillText(meta.title.toUpperCase(), width / 2, 324);

  ctx.fillStyle = '#334155';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(`${meta.date}  •  ${meta.venue}`, width / 2, 360);

  // Ornamental orange divider
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 260, 388);
  ctx.lineTo(width / 2 + 260, 388);
  ctx.stroke();

  // Certificate Title
  ctx.fillStyle = '#0d0e12';
  ctx.font = '800 56px Georgia, serif';
  ctx.fillText('FINISHER CERTIFICATE', width / 2, 468);

  ctx.fillStyle = '#475569';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('This certificate is proudly presented to', width / 2, 534);

  // Dynamic Participant Name
  ctx.fillStyle = '#0d0e12';
  ctx.font = '800 56px Georgia, serif';
  ctx.fillText(pass.name || 'Participant Name', width / 2, 622);

  // Name underline
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 360, 646);
  ctx.lineTo(width / 2 + 360, 646);
  ctx.stroke();

  // Category & Details line
  const categoryName = pass.marathon_category || pass.course || '5 KM Marathon';
  const metaParts = [
    categoryName,
    pass.gender || '',
    pass.district || '',
  ].filter(Boolean);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(metaParts.join('  •  '), width / 2, 696);

  // Recognition paragraph
  ctx.fillStyle = '#334155';
  ctx.font = '500 22px Georgia, serif';
  ctx.fillText(
    `for successfully participating in ${meta.title} on ${meta.date}`,
    width / 2,
    748,
  );
  ctx.fillText(
    'celebrating fitness, community unity, and a healthier tomorrow.',
    width / 2,
    782,
  );

  // Certificate Number & Registration ID Pill
  const certNumber = pass.registration_code ? `CERT-${pass.registration_code}` : 'CERT-PENDING';
  drawRoundedRect(ctx, width / 2 - 230, 818, 460, 50, 25);
  ctx.fillStyle = 'rgba(255, 90, 31, 0.1)';
  ctx.fill();
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0d0e12';
  ctx.font = '800 19px sans-serif';
  ctx.fillText(`Certificate No: ${certNumber}`, width / 2, 850);

  // Official Stamp in bottom center
  ctx.beginPath();
  ctx.arc(width / 2, 976, 52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 90, 31, 0.12)';
  ctx.fill();
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width / 2, 976, 42, 0, Math.PI * 2);
  ctx.strokeStyle = '#0d0e12';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#0d0e12';
  ctx.font = '800 12px sans-serif';
  ctx.fillText('OFFICIAL', width / 2, 971);
  ctx.fillText('FINISHER 2027', width / 2, 990);

  // Signature placeholders
  ctx.strokeStyle = '#0d0e12';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(220, 976);
  ctx.lineTo(540, 976);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(width - 540, 976);
  ctx.lineTo(width - 220, 976);
  ctx.stroke();

  ctx.fillStyle = '#0d0e12';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('Organising Committee', 380, 1006);
  ctx.fillText('Event Coordinator', width - 380, 1006);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 14px sans-serif';
  ctx.fillText(meta.organiser, 380, 1030);
  ctx.fillText(meta.title, width - 380, 1030);

  const link = document.createElement('a');
  link.download = `${pass.registration_code || 'participant'}-finisher-certificate.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
