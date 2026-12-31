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

  // Cream / Ivory certificate paper background
  ctx.fillStyle = '#fbf8ef';
  ctx.fillRect(0, 0, width, height);

  // Subtle corner radial accents
  const glow = ctx.createRadialGradient(width / 2, height / 2, 120, width / 2, height / 2, 760);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
  glow.addColorStop(1, 'rgba(236, 228, 204, 0.45)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer Deep Forest Green border
  ctx.strokeStyle = '#144a24';
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, 42, 42, width - 84, height - 84, 18);
  ctx.stroke();

  // Inner Elegant Gold double frame
  ctx.strokeStyle = '#b8892b';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 64, 64, width - 128, height - 128, 12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(20, 74, 36, 0.35)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 78, 78, width - 156, height - 156, 8);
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

    ctx.strokeStyle = '#b8892b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(width / 2, 175, 58, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.textAlign = 'center';

  // Foundation & Event Header
  ctx.fillStyle = '#144a24';
  ctx.font = '800 32px Georgia, serif';
  ctx.fillText(meta.organiser.toUpperCase(), width / 2, 276);

  ctx.fillStyle = '#b8892b';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText(meta.title.toUpperCase(), width / 2, 322);

  ctx.fillStyle = '#334034';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(`${meta.date}  •  ${meta.venue}, ${meta.district}`, width / 2, 358);

  // Ornamental divider
  ctx.strokeStyle = '#b8892b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 260, 386);
  ctx.lineTo(width / 2 + 260, 386);
  ctx.stroke();

  // Certificate Title
  ctx.fillStyle = '#144a24';
  ctx.font = '800 54px Georgia, serif';
  ctx.fillText('PARTICIPATION CERTIFICATE', width / 2, 466);

  ctx.fillStyle = '#4e594f';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('This certificate is proudly presented to', width / 2, 534);

  // Dynamic Participant Name
  ctx.fillStyle = '#101812';
  ctx.font = '800 54px Georgia, serif';
  ctx.fillText(pass.name || 'Participant Name', width / 2, 622);

  // Name underline
  ctx.strokeStyle = '#144a24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 360, 646);
  ctx.lineTo(width / 2 + 360, 646);
  ctx.stroke();

  // Institution & Course line
  ctx.fillStyle = '#2d372e';
  ctx.font = '600 23px sans-serif';
  const ageText = pass.age && pass.age > 0 ? `Age: ${pass.age} Years` : '';
  const instLine = [ageText, pass.district].filter(Boolean).join('  •  ');
  ctx.fillText(instLine, width / 2, 694);

  // Recognition paragraph
  ctx.fillStyle = '#3f4a40';
  ctx.font = '500 22px Georgia, serif';
  ctx.fillText(
    `for enthusiastic participation in the ${meta.title} (${meta.time})`,
    width / 2,
    746
  );
  ctx.fillText(
    'promoting mindfulness, physical discipline, and community wellbeing.',
    width / 2,
    780
  );

  // Certificate Number & Registration ID Pill
  const certNumber = pass.registration_code ? `CERT-${pass.registration_code}` : 'CERT-PENDING';
  drawRoundedRect(ctx, width / 2 - 210, 818, 420, 48, 24);
  ctx.fillStyle = 'rgba(184, 137, 43, 0.12)';
  ctx.fill();
  ctx.strokeStyle = '#b8892b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#144a24';
  ctx.font = '700 18px sans-serif';
  ctx.fillText(`Certificate No: ${certNumber}`, width / 2, 849);

  // Official Gold Seal in bottom center
  ctx.beginPath();
  ctx.arc(width / 2, 976, 50, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(184, 137, 43, 0.14)';
  ctx.fill();
  ctx.strokeStyle = '#b8892b';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width / 2, 976, 40, 0, Math.PI * 2);
  ctx.strokeStyle = '#144a24';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#144a24';
  ctx.font = '800 12px sans-serif';
  ctx.fillText('OFFICIAL', width / 2, 971);
  ctx.fillText('EVENT 2027', width / 2, 990);

  // Blank Signature Placeholders (no fake handwritten signatures)
  ctx.strokeStyle = '#144a24';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(220, 976);
  ctx.lineTo(540, 976);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(width - 540, 976);
  ctx.lineTo(width - 220, 976);
  ctx.stroke();

  ctx.fillStyle = '#1c2a1e';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('Organising Committee', 380, 1012);
  ctx.fillText('Event Coordinator', width - 380, 1012);

  ctx.fillStyle = '#6c756c';
  ctx.font = '500 14px sans-serif';
  ctx.fillText(meta.organiser, 380, 1038);
  ctx.fillText(meta.organiser, width - 380, 1038);

  const link = document.createElement('a');
  link.download = `${pass.registration_code || 'participant'}-certificate.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
