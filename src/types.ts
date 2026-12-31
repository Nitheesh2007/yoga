import {
  DEFAULT_EVENT_GALLERY,
  DEFAULT_MARATHON_CATEGORIES,
  DEFAULT_PRIZES,
  DEFAULT_SCHEDULE,
  type EventGalleryPhoto,
  type MarathonCategory,
  type PrizeEntry,
  type ScheduleEntry,
} from './eventContent';
import type { RegPass } from './passGenerator';

export type Theme = 'light' | 'dark';

export type SiteSettings = {
  id?: number;
  logo_url: string;
  hero_image_url: string;
  title: string;
  tagline: string;
  organiser: string;
  date: string;
  reporting_time: string;
  flagoff_time: string;
  time: string;
  venue: string;
  district: string;
  fee: string;
  target: number;
  about: string;
  inclusions: string;
  eligibility: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  instagram_url: string;
  maps_url: string;
  founder_name: string;
  founder_contact: string;
  lead_coordinator_name: string;
  lead_coordinator_contact: string;
  upi_id: string;
  qr_url: string;
  registration_open: boolean;
  tshirt_deadline: string;
  categories: MarathonCategory[];
  schedule: ScheduleEntry[];
  prizes: PrizeEntry[];
  gallery_items: EventGalleryPhoto[];
};

export type Sponsor = {
  id: string;
  name: string;
  tier?: string | null;
  category?: string | null;
  website_url?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  status?: string | null;
  notes?: string | null;
  logo_url: string | null;
  show_on_site: boolean;
  created_at?: string;
};

export type VolunteerRecord = {
  id: string;
  full_name: string;
  mobile: string;
  email?: string | null;
  district: string;
  interest: string;
  availability: string;
  status: 'pending' | 'approved' | 'assigned' | string;
  notes?: string | null;
  created_at?: string;
};

export type AdminRegistration = RegPass & {
  id: string;
  email?: string | null;
  parent_consent?: boolean;
};

export type RegistrationStats = {
  total_count: number;
  confirmed_count: number;
  reserved_count: number;
  max_capacity: number;
  available_slots: number;
  highest_registration_code: string;
  next_registration_code: string;
};

export type VerifyResult = {
  valid: boolean;
  registration_code?: string;
  name?: string;
  age?: number | null;
  gender?: string;
  marathon_category?: string;
  district?: string;
  state?: string;
  blood_group?: string;
  institution_type?: string;
  institution?: string;
  t_shirt_size?: string;
  upi_paid?: boolean;
  payment_status?: string;
  created_at?: string;
};

export const DEFAULT_SITE: SiteSettings = {
  logo_url: '/logo.jpg',
  hero_image_url: '/hero-marathon.jpg',
  title: 'GRAND MARATHON 2027',
  tagline: 'RUN FOR FITNESS. RUN FOR UNITY. RUN FOR A BETTER TOMORROW.',
  organiser: 'Namma Uzhavargal Foundation',
  date: 'Sunday, 7 February 2027',
  reporting_time: 'To be announced by Organiser',
  flagoff_time: 'To be announced by Organiser',
  time: 'To be announced by Organiser',
  venue: 'Thamarai Matric Higher Secondary School, Thamaraipalayam',
  district: 'Erode District, Tamil Nadu',
  fee: '450',
  target: 0,
  about:
    'Organized by Namma Uzhavargal Foundation, GRAND MARATHON 2027 welcomes men, women, boys, girls, school & college students, working professionals, senior citizens, beginners, and experienced runners to unite for fitness and community wellness.',
  inclusions:
    'Official Event T-Shirt • Finisher Certificate • Refreshments / Food • Marathon Participation Benefits',
  eligibility:
    'Open to EVERYONE! Men, women, boys, girls, school students, college students, working professionals, and senior citizens. Parent/guardian consent is required for participants under 18 years.',
  contact_email: 'contact@nammauzhavargalfoundation.org',
  contact_phone: '+91 93448 28072',
  whatsapp_number: '+91 93448 28072',
  instagram_url: '',
  maps_url: '',
  founder_name: 'Founder – Namma Uzhavargal Foundation',
  founder_contact: '+91 93448 28072',
  lead_coordinator_name: 'Lead Coordinator – Grand Marathon 2027',
  lead_coordinator_contact: '+91 93448 28072',
  upi_id: 'nitheeshyuvaraj0@okhdfcbank',
  qr_url: '/upi-qr.png',
  registration_open: true,
  tshirt_deadline: '2027-01-20',
  categories: DEFAULT_MARATHON_CATEGORIES,
  schedule: DEFAULT_SCHEDULE,
  prizes: DEFAULT_PRIZES,
  gallery_items: DEFAULT_EVENT_GALLERY,
};

export function normalizeStatus(row: {
  payment_status?: string | null;
  upi_paid?: boolean | null;
}): 'confirmed' | 'pending' | 'failed' {
  if (row.payment_status === 'confirmed' || row.upi_paid) return 'confirmed';
  if (row.payment_status === 'failed') return 'failed';
  return 'pending';
}

export function isSchemaError(err: { message?: string | null } | null | undefined): boolean {
  const m = (err?.message || '').toLowerCase();
  return (
    m.includes('schema cache') ||
    m.includes('could not find the function') ||
    m.includes('could not find the') ||
    m.includes('pgrst') ||
    m.includes('does not exist')
  );
}

export function computeAgeFromDob(dobStr: string): string {
  if (!dobStr) return '';
  const d = new Date(dobStr);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) {
    age -= 1;
  }
  return age >= 1 && age <= 110 ? String(age) : '';
}

export function formatParticipantAge(reg: {
  age?: number | null;
  dob?: string | null;
}): string {
  if (typeof reg.age === 'number' && Number.isFinite(reg.age) && reg.age > 0) {
    return `${reg.age} Yrs`;
  }
  const derived = reg.dob ? computeAgeFromDob(reg.dob) : '';
  return derived ? `${derived} Yrs` : '-';
}

export function computeNextRegCode(
  rows: Array<{ registration_code?: string | null; payment_status?: string | null; upi_paid?: boolean | null }>,
): string {
  let maxNum = 0;
  for (const r of rows) {
    const code = String(r.registration_code || '').trim().toUpperCase();
    const match = /^MY27-([0-9]+)$/.exec(code);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `MY27-${String(maxNum + 1).padStart(6, '0')}`;
}

export function sanitizeSiteFromDb(raw: Record<string, unknown>): SiteSettings {
  const isLegacyYoga = (s: string) =>
    s.toLowerCase().includes('yoga') ||
    s.includes('Sri Amman') ||
    s.includes('Kolathupalayam') ||
    s.includes('98427') ||
    s.includes('Only 500') ||
    s.includes('1,000');

  const pick = (key: keyof SiteSettings, fallback: string) => {
    const val = String(raw[key] ?? '').trim();
    if (!val || isLegacyYoga(val)) return fallback;
    return val;
  };

  const categories =
    Array.isArray(raw.categories) && raw.categories.length > 0
      ? (raw.categories as MarathonCategory[])
      : DEFAULT_MARATHON_CATEGORIES;
  const schedule =
    Array.isArray(raw.schedule) && raw.schedule.length > 0
      ? (raw.schedule as ScheduleEntry[])
      : DEFAULT_SCHEDULE;
  const prizes =
    Array.isArray(raw.prizes) && raw.prizes.length > 0
      ? (raw.prizes as PrizeEntry[])
      : DEFAULT_PRIZES;
  const gallery_items =
    Array.isArray(raw.gallery_items) && raw.gallery_items.length > 0
      ? (raw.gallery_items as EventGalleryPhoto[])
      : DEFAULT_EVENT_GALLERY;

  return {
    ...DEFAULT_SITE,
    logo_url: pick('logo_url', DEFAULT_SITE.logo_url),
    hero_image_url: pick('hero_image_url', DEFAULT_SITE.hero_image_url),
    title: pick('title', DEFAULT_SITE.title),
    tagline: pick('tagline', DEFAULT_SITE.tagline),
    organiser: pick('organiser', DEFAULT_SITE.organiser),
    date: pick('date', DEFAULT_SITE.date),
    reporting_time: pick('reporting_time', DEFAULT_SITE.reporting_time),
    flagoff_time: pick('flagoff_time', DEFAULT_SITE.flagoff_time),
    time: pick('time', DEFAULT_SITE.time),
    venue: pick('venue', DEFAULT_SITE.venue),
    district: pick('district', DEFAULT_SITE.district),
    fee: String(raw.fee ?? DEFAULT_SITE.fee).trim() || DEFAULT_SITE.fee,
    target: Number(raw.target ?? 0) || 0,
    about: pick('about', DEFAULT_SITE.about),
    inclusions: pick('inclusions', DEFAULT_SITE.inclusions),
    eligibility: pick('eligibility', DEFAULT_SITE.eligibility),
    contact_email: pick('contact_email', DEFAULT_SITE.contact_email),
    contact_phone: pick('contact_phone', DEFAULT_SITE.contact_phone),
    whatsapp_number: String(raw.whatsapp_number ?? DEFAULT_SITE.whatsapp_number).trim(),
    instagram_url: String(raw.instagram_url ?? '').trim(),
    maps_url: String(raw.maps_url ?? '').trim(),
    founder_name: pick('founder_name', DEFAULT_SITE.founder_name),
    founder_contact: pick('founder_contact', DEFAULT_SITE.founder_contact),
    lead_coordinator_name: pick('lead_coordinator_name', DEFAULT_SITE.lead_coordinator_name),
    lead_coordinator_contact: pick(
      'lead_coordinator_contact',
      DEFAULT_SITE.lead_coordinator_contact,
    ),
    upi_id: String(raw.upi_id ?? DEFAULT_SITE.upi_id).trim() || DEFAULT_SITE.upi_id,
    qr_url: String(raw.qr_url ?? DEFAULT_SITE.qr_url).trim() || DEFAULT_SITE.qr_url,
    registration_open: String(raw.registration_open ?? 'true') !== 'false',
    tshirt_deadline:
      String(raw.tshirt_deadline ?? DEFAULT_SITE.tshirt_deadline).trim() ||
      DEFAULT_SITE.tshirt_deadline,
    categories,
    schedule,
    prizes,
    gallery_items,
  };
}

export function compressImageToDataUrl(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
