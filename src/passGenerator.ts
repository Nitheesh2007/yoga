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
  state?: string;
  pincode?: string;
  address?: string;
  guardian: string;
  emergency?: string;
  emergency_person?: string;
  blood_group?: string;
  marathon_category?: string;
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
      : 'https://nammauzhavargal-marathon.vercel.app';
  return `${origin}/?verify=${encodeURIComponent(registrationCode)}`;
}

export async function generateQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 240,
    margin: 1,
    color: { dark: '#0a0a0d', light: '#ffffff' },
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
  const height = 740;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Athletic White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Jet-black top header band
  ctx.fillStyle = '#0d0e12';
  ctx.fillRect(24, 24, width - 48, 152);

  // Energetic orange top racing stripe
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(24, 24, width - 48, 10);

  // Outer frame in jet black + orange accent
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 18);
  ctx.stroke();

  // Logo badge
  const logoImg = await loadImage(meta.logoUrl || '/logo.jpg');
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(98, 104, 42, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logoImg, 56, 62, 84, 84);
    ctx.restore();

    ctx.strokeStyle = '#ff5a1f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(98, 104, 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Header text
  ctx.fillStyle = '#ff7a45';
  ctx.font = '700 13px sans-serif';
  ctx.fillText(meta.organiser.toUpperCase(), 160, 78);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px sans-serif';
  ctx.fillText(truncateText(ctx, meta.title, 540), 160, 114);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 14px sans-serif';
  ctx.fillText(`${meta.date}  •  ${meta.venue}`, 160, 144);

  // Registration ID badge on top-right
  drawRoundedRect(ctx, width - 294, 56, 244, 92, 12);
  ctx.fillStyle = 'rgba(255, 90, 31, 0.16)';
  ctx.fill();
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ff8a5b';
  ctx.font = '700 11px sans-serif';
  ctx.fillText('RUNNER REGISTRATION ID', width - 274, 82);

  const isConfirmed = pass.payment_status === 'confirmed' || pass.upi_paid;
  const isFailed = pass.payment_status === 'failed';
  const hasAssignedId =
    !isFailed && Boolean(pass.registration_code && pass.registration_code.trim());

  ctx.fillStyle = '#ffffff';
  ctx.font = hasAssignedId ? '800 26px sans-serif' : '700 19px sans-serif';
  ctx.fillText(
    hasAssignedId ? pass.registration_code : isFailed ? 'NOT ISSUED' : 'PENDING',
    width - 274,
    120,
  );

  // Participant name & status
  ctx.fillStyle = '#64748b';
  ctx.font = '700 12px sans-serif';
  ctx.fillText('RUNNER FULL NAME', 58, 214);

  ctx.fillStyle = '#0d0e12';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(truncateText(ctx, pass.name, 540), 58, 248);

  // Category & status pills
  const categoryText = pass.marathon_category || pass.course || '5 KM Marathon';
  drawRoundedRect(ctx, 58, 266, 210, 32, 16);
  ctx.fillStyle = '#fff1eb';
  ctx.fill();
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#c2410c';
  ctx.font = '800 12px sans-serif';
  ctx.fillText(truncateText(ctx, categoryText.toUpperCase(), 184), 74, 286);

  const statusLabel = isConfirmed
    ? 'PAYMENT CONFIRMED'
    : isFailed
      ? 'PAYMENT FAILED'
      : 'PENDING VERIFICATION';

  drawRoundedRect(ctx, 280, 266, 224, 32, 16);
  ctx.fillStyle = isConfirmed ? '#ecfdf5' : isFailed ? '#fef2f2' : '#fffbeb';
  ctx.fill();
  ctx.strokeStyle = isConfirmed ? '#15803d' : isFailed ? '#b91c1c' : '#d97706';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = isConfirmed ? '#166534' : isFailed ? '#991b1b' : '#92400e';
  ctx.font = '700 11.5px sans-serif';
  ctx.fillText(statusLabel, 296, 286);

  // Verification QR code on right side
  drawRoundedRect(ctx, width - 238, 198, 184, 216, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (hasAssignedId) {
    const verifyUrl = getVerificationUrl(pass.registration_code);
    const qrDataUrl = await generateQrDataUrl(verifyUrl);
    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, width - 222, 214, 152, 152);
    }
    ctx.fillStyle = '#0d0e12';
    ctx.font = '700 11px sans-serif';
    ctx.fillText('SCAN TO VERIFY RUNNER', width - 216, 394);
  } else {
    ctx.fillStyle = '#92400e';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('QR GENERATED', width - 196, 300);
    ctx.fillText('ONCE ACTIVE', width - 190, 322);
  }

  const ageLabel =
    pass.age && pass.age > 0 ? `${pass.age} Years` : '—';

  const fields: Array<[string, string]> = [
    ['GENDER', pass.gender || '—'],
    ['AGE', ageLabel],
    ['T-SHIRT SIZE', pass.t_shirt_size || '—'],
    ['MOBILE NUMBER', pass.phone],
    ['BLOOD GROUP', pass.blood_group || 'Not specified'],
    ['DISTRICT / STATE / PIN', [pass.district, pass.state, pass.pincode].filter(Boolean).join(', ')],
    ['EMERGENCY CONTACT', [pass.emergency_person, pass.emergency || pass.guardian].filter(Boolean).join(' • ') || '—'],
    ['INSTITUTION / ORG', pass.institution || pass.institution_type || 'Open Participant'],
    ['PAYMENT REF / UTR', pass.payment_ref || '—'],
  ];

  const colWidth = 248;
  fields.forEach(([label, value], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 58 + col * colWidth;
    const y = 324 + row * 72;

    drawRoundedRect(ctx, x, y, colWidth - 14, 60, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '700 10px sans-serif';
    ctx.fillText(label, x + 12, y + 20);

    ctx.fillStyle = '#0d0e12';
    ctx.font = '700 13.5px sans-serif';
    ctx.fillText(truncateText(ctx, value, colWidth - 38), x + 12, y + 43);
  });

  // Footer strip
  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(58, 570);
  ctx.lineTo(width - 58, 570);
  ctx.stroke();

  ctx.fillStyle = '#ff5a1f';
  ctx.font = '800 12.5px sans-serif';
  ctx.fillText(
    'INCLUDES: Official Event T-Shirt  •  Finisher Certificate  •  Refreshments / Food  •  Marathon Participation Benefits',
    58,
    598,
  );

  ctx.fillStyle = '#1e293b';
  ctx.font = '600 13.5px sans-serif';
  ctx.fillText(truncateText(ctx, `Venue: ${meta.venue}, ${meta.district}`, width - 120), 58, 630);

  ctx.fillStyle = '#475569';
  ctx.font = '600 12.5px sans-serif';
  ctx.fillText('Thank you for registering for GRAND MARATHON 2027. Run for Fitness. Run for Unity!', 58, 662);

  const link = document.createElement('a');
  link.download = `${pass.registration_code || pass.payment_ref || 'marathon-pass'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
