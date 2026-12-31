import QRCode from 'qrcode';

export type RegPass = {
  registration_code: string;
  name: string;
  dob: string | null;
  age?: number | null;
  gender: string;
  phone: string;
  institution_type?: string;
  institution?: string;
  course?: string;
  district: string;
  guardian: string;
  t_shirt_size: string;
  payment_ref: string;
  upi_paid: boolean;
  payment_status?: 'pending' | 'confirmed' | 'failed' | string;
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

export function getVerificationUrl(registrationCode: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mass-yoga-event.vercel.app';
  return `${origin}/?verify=${encodeURIComponent(registrationCode)}`;
}

export async function generateQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 240,
    margin: 1,
    color: { dark: '#144a24', light: '#ffffff' },
  });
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

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const clean = String(text || '—');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

export async function downloadPassPng(pass: RegPass, meta: PassEventMeta) {
  const width = 1080;
  const height = 700;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Cream/Ivory & Deep Forest Green official pass palette
  ctx.fillStyle = '#fcfaf3';
  ctx.fillRect(0, 0, width, height);

  // Header band in Deep Forest Green
  ctx.fillStyle = '#144a24';
  ctx.fillRect(24, 24, width - 48, 146);

  // Outer gold border
  ctx.strokeStyle = '#b8892b';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 18);
  ctx.stroke();

  // Logo circle
  const logoImg = await loadImage(meta.logoUrl || '/logo.jpg');
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(98, 97, 42, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, 56, 55, 84, 84);
    ctx.restore();

    ctx.strokeStyle = '#d8b973';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(98, 97, 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Header text
  ctx.fillStyle = '#e5ca87';
  ctx.font = '700 13px sans-serif';
  ctx.fillText(meta.organiser.toUpperCase(), 160, 74);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px sans-serif';
  ctx.fillText(truncateText(ctx, meta.title, 560), 160, 108);

  ctx.fillStyle = '#dce8de';
  ctx.font = '500 14px sans-serif';
  ctx.fillText(`${meta.date}  •  ${meta.time}`, 160, 136);

  // Registration ID badge on top-right
  drawRoundedRect(ctx, width - 294, 54, 244, 86, 12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = '#e5ca87';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#e5ca87';
  ctx.font = '700 11px sans-serif';
  ctx.fillText('OFFICIAL PASS ID', width - 274, 80);

  const isConfirmed = pass.payment_status === 'confirmed' || pass.upi_paid;
  const isFailed = pass.payment_status === 'failed';
  const hasAssignedId =
    !isFailed && Boolean(pass.registration_code && pass.registration_code.trim());

  ctx.fillStyle = '#ffffff';
  ctx.font = hasAssignedId ? '800 26px sans-serif' : '700 19px sans-serif';
  ctx.fillText(
    hasAssignedId ? pass.registration_code : isFailed ? 'NOT ISSUED' : 'ID PENDING',
    width - 274,
    118,
  );

  // Participant name & status
  ctx.fillStyle = '#5c665d';
  ctx.font = '700 12px sans-serif';
  ctx.fillText('PARTICIPANT FULL NAME', 58, 212);

  ctx.fillStyle = '#142016';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(truncateText(ctx, pass.name, 540), 58, 248);

  const statusLabel = isConfirmed
    ? 'PAYMENT CONFIRMED'
    : isFailed
      ? 'PAYMENT FAILED'
      : 'PENDING VERIFICATION';

  drawRoundedRect(ctx, 58, 266, 232, 32, 16);
  ctx.fillStyle = isConfirmed ? '#e3f4e8' : isFailed ? '#fdecec' : '#f9f1dc';
  ctx.fill();
  ctx.strokeStyle = isConfirmed ? '#1b662e' : isFailed ? '#b92b2b' : '#b8892b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = isConfirmed ? '#145826' : isFailed ? '#9b1c1c' : '#805b10';
  ctx.font = '700 11.5px sans-serif';
  ctx.fillText(statusLabel, 76, 286);

  // Verification QR code on right side (shown whenever Registration ID is assigned)
  drawRoundedRect(ctx, width - 238, 198, 184, 216, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#d7d1c1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (hasAssignedId) {
    const verifyUrl = getVerificationUrl(pass.registration_code);
    const qrDataUrl = await generateQrDataUrl(verifyUrl);
    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, width - 222, 214, 152, 152);
    }
    ctx.fillStyle = '#144a24';
    ctx.font = '700 11px sans-serif';
    ctx.fillText('SCAN TO VERIFY PASS', width - 208, 394);
  } else {
    ctx.fillStyle = '#805b10';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('ID & QR GENERATED', width - 210, 290);
    ctx.fillText('AFTER PAYMENT', width - 198, 310);
    ctx.fillText('VERIFICATION', width - 192, 330);
  }

  // Details grid (left 3 columns beside QR)
  const ageLabel =
    pass.age && pass.age > 0
      ? `${pass.age} Years`
      : pass.course && !pass.course.toLowerCase().includes('general')
        ? pass.course
        : '—';

  const fields: Array<[string, string]> = [
    ['AGE', ageLabel],
    ['GENDER', pass.gender || '—'],
    ['T-SHIRT SIZE', pass.t_shirt_size || '—'],
    ['MOBILE NUMBER', pass.phone],
    ['DATE OF BIRTH', pass.dob || '—'],
    ['DISTRICT', pass.district || '—'],
    ['GUARDIAN / CONTACT', pass.guardian || '—'],
    ['PAYMENT REF / UTR', pass.payment_ref || '—'],
  ];

  const colWidth = 248;
  fields.forEach(([label, value], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 58 + col * colWidth;
    const y = 324 + row * 74;

    drawRoundedRect(ctx, x, y, colWidth - 14, 62, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e3decb';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#677067';
    ctx.font = '700 10px sans-serif';
    ctx.fillText(label, x + 12, y + 21);

    ctx.fillStyle = '#142016';
    ctx.font = '700 14px sans-serif';
    ctx.fillText(truncateText(ctx, value, colWidth - 38), x + 12, y + 45);
  });

  // Inclusions strip & venue
  ctx.strokeStyle = '#ded8c6';
  ctx.beginPath();
  ctx.moveTo(58, 562);
  ctx.lineTo(width - 58, 562);
  ctx.stroke();

  ctx.fillStyle = '#144a24';
  ctx.font = '700 12px sans-serif';
  ctx.fillText('INCLUDES: Official Event T-Shirt  •  Yoga Mat  •  Participation Certificate  •  Food Provided', 58, 590);

  ctx.fillStyle = '#394239';
  ctx.font = '600 13.5px sans-serif';
  ctx.fillText(truncateText(ctx, `Venue: ${meta.venue}, ${meta.district}`, width - 120), 58, 618);

  ctx.fillStyle = '#805b10';
  ctx.font = '600 12.5px sans-serif';
  ctx.fillText('Thank you for registering for the Grand Mass Yoga Event 2027. We look forward to welcoming you!', 58, 646);

  const link = document.createElement('a');
  link.download = `${pass.registration_code || pass.payment_ref || 'pending-registration'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
