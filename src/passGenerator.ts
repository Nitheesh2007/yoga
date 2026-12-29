export type RegPass = {
  registration_code: string;
  name: string;
  dob: string | null;
  gender: string;
  phone: string;
  institution: string;
  course: string;
  district: string;
  guardian: string;
  t_shirt_size: string;
  payment_ref: string;
  upi_paid: boolean;
  t_shirt_distributed?: boolean;
  certificate_issued?: boolean;
  created_at?: string;
};

export type PassEventMeta = {
  organiser: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  district: string;
  logoUrl: string;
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

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = String(text || '—');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

export async function downloadPassPng(pass: RegPass, meta: PassEventMeta) {
  const width = 1040;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Card background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#0c0f0c');
  bgGrad.addColorStop(1, '#141812');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle top glow
  const glow = ctx.createRadialGradient(width * 0.5, 0, 20, width * 0.5, 0, 540);
  glow.addColorStop(0, 'rgba(216, 185, 115, 0.22)');
  glow.addColorStop(1, 'rgba(216, 185, 115, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer gold border
  ctx.strokeStyle = '#d8b973';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 20, 20, width - 40, height - 40, 22);
  ctx.stroke();

  // Inner subtle border
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 16);
  ctx.stroke();

  // Logo circle
  const logoImg = await loadImage(meta.logoUrl || '/logo.jpg');
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(96, 98, 40, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, 56, 58, 80, 80);
    ctx.restore();

    ctx.strokeStyle = '#d8b973';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(96, 98, 40, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Header text
  ctx.fillStyle = '#d8b973';
  ctx.font = '700 13px sans-serif';
  ctx.fillText(meta.organiser.toUpperCase(), 156, 76);

  ctx.fillStyle = '#f5f3ec';
  ctx.font = '800 28px sans-serif';
  ctx.fillText(truncateText(ctx, meta.title, 520), 156, 110);

  ctx.fillStyle = '#a8a499';
  ctx.font = '500 14px sans-serif';
  ctx.fillText(`${meta.date}  •  ${meta.time} (Reporting 6:15 AM)`, 156, 134);

  // Registration ID pill on top-right
  drawRoundedRect(ctx, width - 290, 58, 234, 78, 14);
  ctx.fillStyle = 'rgba(216, 185, 115, 0.14)';
  ctx.fill();
  ctx.strokeStyle = '#d8b973';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#d8b973';
  ctx.font = '700 11px sans-serif';
  ctx.fillText('REGISTRATION PASS ID', width - 268, 84);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px sans-serif';
  ctx.fillText(pass.registration_code || 'MY27-PENDING', width - 268, 118);

  // Divider line
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(56, 168);
  ctx.lineTo(width - 56, 168);
  ctx.stroke();
  ctx.setLineDash([]);

  // Participant name & payment badge
  ctx.fillStyle = '#a8a499';
  ctx.font = '700 12px sans-serif';
  ctx.fillText('PARTICIPANT NAME', 58, 206);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 32px sans-serif';
  ctx.fillText(truncateText(ctx, pass.name, 620), 58, 244);

  // Payment status badge
  const statusLabel = pass.upi_paid ? 'PAYMENT VERIFIED' : 'PAYMENT PENDING VERIFICATION';
  drawRoundedRect(ctx, width - 310, 202, 254, 38, 19);
  ctx.fillStyle = pass.upi_paid ? 'rgba(87, 184, 116, 0.2)' : 'rgba(216, 185, 115, 0.18)';
  ctx.fill();
  ctx.strokeStyle = pass.upi_paid ? '#57b874' : '#d8b973';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = pass.upi_paid ? '#94e5ae' : '#ebd08c';
  ctx.font = '700 12px sans-serif';
  ctx.fillText(statusLabel, width - 292, 226);

  // Details grid
  const fields: Array<[string, string]> = [
    ['SCHOOL / COLLEGE', pass.institution],
    ['CLASS / DEPARTMENT', pass.course],
    ['T-SHIRT SIZE', pass.t_shirt_size || '—'],
    ['MOBILE NUMBER', pass.phone],
    ['DATE OF BIRTH', pass.dob || '—'],
    ['DISTRICT', pass.district || '—'],
    ['PARENT / GUARDIAN', pass.guardian || '—'],
    ['UPI REF / UTR', pass.payment_ref || '—'],
  ];

  const colWidth = 225;
  fields.forEach(([label, value], idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const x = 58 + col * colWidth;
    const y = 294 + row * 84;

    drawRoundedRect(ctx, x, y, colWidth - 14, 68, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#9b988e';
    ctx.font = '700 10.5px sans-serif';
    ctx.fillText(label, x + 14, y + 23);

    ctx.fillStyle = '#f5f3ec';
    ctx.font = '700 15px sans-serif';
    ctx.fillText(truncateText(ctx, value, colWidth - 40), x + 14, y + 49);
  });

  // Footer venue & note
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(56, 486);
  ctx.lineTo(width - 56, 486);
  ctx.stroke();

  ctx.fillStyle = '#d8b973';
  ctx.font = '700 12px sans-serif';
  ctx.fillText('VENUE', 58, 518);

  ctx.fillStyle = '#f5f3ec';
  ctx.font = '600 15px sans-serif';
  ctx.fillText(truncateText(ctx, `${meta.venue}, ${meta.district}`, width - 120), 58, 544);

  ctx.fillStyle = '#9b988e';
  ctx.font = '500 12.5px sans-serif';
  ctx.fillText(
    'Present this pass (printed or digital) at check-in for T-shirt & Participation Certificate.',
    58,
    580
  );

  const link = document.createElement('a');
  link.download = `${pass.registration_code || 'mass-yoga-pass'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
