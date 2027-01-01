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
  event_organizer_name: string;
  event_organizer_contact: string;
  upi_id: string;
  qr_url: string;
  registration_open: boolean;
  payment_enabled: boolean;
  tshirt_deadline: string;
  community_links: Record<string, string>;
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
  volunteer_code?: string | null;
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

export type DonationRecord = {
  id: string;
  donation_code?: string | null;
  donor_name: string;
  email?: string | null;
  mobile: string;
  pan_number?: string | null;
  city_address?: string | null;
  amount: number;
  frequency: string;
  payment_mode: string;
  project_allocation: string;
  campaign?: string | null;
  payment_ref: string;
  status: 'pending' | 'confirmed' | 'failed' | string;
  created_at?: string;
};

export type AdminRegistration = RegPass & {
  id: string;
  email?: string | null;
  parent_consent?: boolean;
  attendance_verified?: boolean;
  attendance_verified_at?: string | null;
};

export type MarathonCertificateRecord = {
  id: string;
  registration_id: string;
  registration_code: string;
  participant_name: string;
  race_category: string;
  certificate_number: string;
  attendance_verified: boolean;
  attendance_verified_at?: string | null;
  generated_at?: string | null;
  storage_path: string;
  created_at?: string;
  updated_at?: string;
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
  date: 'Monday, 7 June 2027',
  reporting_time: 'To be announced by Organiser',
  flagoff_time: 'To be announced by Organiser',
  time: 'To be announced by Organiser',
  venue: 'Sri Amman Kalaiarangam, Near Kombanai Pudur Bus Stop, Kolathupalayam, Erode – 638152, Tamil Nadu',
  district: 'Erode District, Tamil Nadu',
  fee: '499',
  target: 1000,
  about:
    'Organized by Namma Uzhavargal Foundation in celebration of World Environment Day 2027 (6 June 2027), GRAND MARATHON 2027 on 7 June 2027 welcomes men, women, boys, girls, school & college students, working professionals, senior citizens, beginners, and experienced runners to run for fitness, environmental awareness, and community unity — with Top 3 Cash Prizes across all categories!',
  inclusions:
    'Official Event T-Shirt • Finisher Certificate • Refreshments / Food • Marathon Participation Benefits',
  eligibility:
    'Open to EVERYONE! Men, women, boys, girls, school students, college students, working professionals, and senior citizens. Parent/guardian consent is required for participants under 18 years.',
  contact_email: 'contact@nammauzhavargalfoundation.org',
  contact_phone: '+91 93448 28072',
  whatsapp_number: '+91 93448 28072',
  instagram_url: '',
  maps_url: 'https://www.google.com/search?kgmid=%2Fg%2F1q62gzt3j',
  founder_name: 'Founder – Namma Uzhavargal Foundation',
  founder_contact: '+91 93448 28072',
  lead_coordinator_name: 'Lead Coordinator – Grand Marathon 2027',
  lead_coordinator_contact: '+91 93448 28072',
  event_organizer_name: 'Vidhyakar S',
  event_organizer_contact: '+91 88078 07243',
  upi_id: 'nitheeshyuvaraj0@okhdfcbank',
  qr_url: '/upi-qr.png',
  registration_open: true,
  payment_enabled: true,
  tshirt_deadline: '2027-05-01',
  community_links: {},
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
    s.includes('GRK Mahal') ||
    s.includes('Ganpathipalayam') ||
    s.includes('Thamarai') ||
    s.includes('Thamaraipalayam') ||
    s.includes('February 2027') ||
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

  // Ensure 1.5 KM Fun Run / Walk appears even if DB had only the initial 3 categories saved
  const has15k = categories.some(
    (c) => c.distance?.includes('1.5') || c.name?.toLowerCase().includes('1.5'),
  );
  const mergedCategories = has15k
    ? categories
    : [DEFAULT_MARATHON_CATEGORIES[0], ...categories];

  const community_links =
    raw.community_links && typeof raw.community_links === 'object'
      ? (raw.community_links as Record<string, string>)
      : {};
  const isUnannouncedTime = (t: string | undefined) => {
    const clean = String(t ?? '').trim();
    return !clean || /to be announced/i.test(clean) || clean.includes('அறிவிக்கப்படும்');
  };

  const schedule: ScheduleEntry[] =
    Array.isArray(raw.schedule) && raw.schedule.length > 0
      ? (raw.schedule as ScheduleEntry[]).map((entry) => {
          const def =
            DEFAULT_SCHEDULE.find((d) => d.id === entry.id) ||
            DEFAULT_SCHEDULE.find(
              (d) => d.title.toLowerCase() === String(entry.title || '').trim().toLowerCase(),
            );
          const resolvedTime = isUnannouncedTime(entry.time)
            ? def?.time || '5:00 AM – 9:30 AM'
            : String(entry.time).trim();
          const resolvedTimeTa = isUnannouncedTime(entry.timeTa)
            ? def?.timeTa || resolvedTime
            : String(entry.timeTa).trim();
          let resolvedSubTimings =
            Array.isArray(entry.subTimings) && entry.subTimings.length > 0
              ? entry.subTimings
              : def?.subTimings;

          if (resolvedSubTimings && def?.id === 'sch-5') {
            const hasWalk = resolvedSubTimings.some(
              (s) => s.label?.toLowerCase().includes('1.5') || s.label?.toLowerCase().includes('awareness walk'),
            );
            const walkDef = def.subTimings?.find((s) => s.label.includes('1.5'));
            if (!hasWalk && walkDef) {
              resolvedSubTimings = [...resolvedSubTimings, walkDef];
            }
          }

          const finalTime =
            def?.id === 'sch-5' && resolvedTime === '6:40 AM – 7:00 AM'
              ? def.time
              : resolvedTime;
          const finalTimeTa =
            def?.id === 'sch-5' && resolvedTimeTa === '6:40 AM – 7:00 AM'
              ? def.timeTa
              : resolvedTimeTa;

          return {
            ...entry,
            time: finalTime,
            timeTa: finalTimeTa,
            ...(resolvedSubTimings ? { subTimings: resolvedSubTimings } : {}),
          };
        })
      : DEFAULT_SCHEDULE;
  const rawPrizes = Array.isArray(raw.prizes) ? (raw.prizes as PrizeEntry[]) : [];
  const isLegacyPrizes =
    rawPrizes.length === 0 ||
    rawPrizes.some(
      (p) =>
        p.id === 'prz-1' ||
        p.tier?.includes('Special Awards') ||
        p.tier?.includes('Age Category Awards') ||
        !p.firstPrize ||
        (p.id === 'prz-10k' && (!Array.isArray(p.extraPrizes) || p.firstPrize === '₹3,000' || p.firstPrize === '₹5,000')) ||
        (p.id === 'prz-5k' && (!Array.isArray(p.extraPrizes) || p.firstPrize === '₹3,000' || p.firstPrize === '₹4,000')) ||
        (p.id === 'prz-3k' && p.firstPrize === '₹3,000'),
    );
  const prizes = (isLegacyPrizes ? DEFAULT_PRIZES : rawPrizes).map((p) => {
    const def = DEFAULT_PRIZES.find((d) => d.id === p.id);
    return {
      ...p,
      image: p.image || def?.image || '/prizes/prize-10k.jpg',
    };
  });
  const gallery_items =
    Array.isArray(raw.gallery_items) && raw.gallery_items.length > 0
      ? (raw.gallery_items as EventGalleryPhoto[])
      : DEFAULT_EVENT_GALLERY;

  const rawDeadline = String(raw.tshirt_deadline ?? '').trim();
  const resolvedDeadline =
    !rawDeadline || rawDeadline === '2027-01-20' || rawDeadline === '2027-06-05'
      ? DEFAULT_SITE.tshirt_deadline
      : rawDeadline;

  const isLegacyDefaultCategories = categories.every(
    (c) =>
      c.prizeNote === 'To be announced by Organiser' ||
      c.name === '1.5 KM Fun Run / Walk' ||
      c.name === '3 KM Fun Run' ||
      c.name === '5 KM Marathon' ||
      c.name === '5 KM Chip Timed Run' ||
      c.name === '10 KM Marathon',
  );
  const upgradedCategories = (
    isLegacyDefaultCategories ? DEFAULT_MARATHON_CATEGORIES : mergedCategories
  ).map((c) => {
    const isWalk =
      c.id === 'cat-1-5k' ||
      c.distance?.includes('1.5') ||
      c.name?.toLowerCase().includes('awareness walk');
    if (isWalk) {
      return {
        ...c,
        prizeNote: '',
        prizeNoteTa: '',
        prize1: '',
        prize2: '',
        prize3: '',
      };
    }
    const usesGenericPrizeLabels =
      !c.prize1 ||
      c.prize1 === '1st Cash Prize' ||
      c.prize2 === '2nd Cash Prize' ||
      c.prize3 === '3rd Cash Prize' ||
      ((c.id === 'cat-3k' || c.distance?.includes('3')) && c.prize1 === '₹3,000') ||
      ((c.id === 'cat-5k' || c.distance?.includes('5')) &&
        (c.prize1 === '₹3,000' || c.prize1 === '₹4,000')) ||
      ((c.id === 'cat-10k' || c.distance?.includes('10')) &&
        (c.prize1 === '₹3,000' || c.prize1 === '₹5,000'));
    if (usesGenericPrizeLabels) {
      const defCat = DEFAULT_MARATHON_CATEGORIES.find(
        (d) => d.id === c.id || d.distance === c.distance,
      );
      return {
        ...c,
        prizeNote: defCat?.prizeNote || 'Top 3 Cash Prizes (Men & Women Separately)',
        prizeNoteTa:
          defCat?.prizeNoteTa || 'முதல் 3 ரொக்கப் பரிசுகள் (ஆண்கள் & பெண்கள் தனித்தனியே)',
        prize1: defCat?.prize1 || '₹3,000',
        prize2: defCat?.prize2 || '₹2,000',
        prize3: defCat?.prize3 || '₹1,000',
        ...(defCat?.extraPrizes ? { extraPrizes: defCat.extraPrizes } : {}),
        ...(defCat?.prizeSummaryTag ? { prizeSummaryTag: defCat.prizeSummaryTag } : {}),
        ...(defCat?.prizeSummaryTagTa ? { prizeSummaryTagTa: defCat.prizeSummaryTagTa } : {}),
      };
    }
    return c;
  });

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
    target: Number(raw.target ?? 0) > 0 ? Number(raw.target) : 1000,
    about: pick('about', DEFAULT_SITE.about),
    inclusions: pick('inclusions', DEFAULT_SITE.inclusions),
    eligibility: pick('eligibility', DEFAULT_SITE.eligibility),
    contact_email: pick('contact_email', DEFAULT_SITE.contact_email),
    contact_phone: pick('contact_phone', DEFAULT_SITE.contact_phone),
    whatsapp_number: String(raw.whatsapp_number ?? DEFAULT_SITE.whatsapp_number).trim(),
    instagram_url: String(raw.instagram_url ?? '').trim(),
    maps_url: String(raw.maps_url ?? '').trim() || DEFAULT_SITE.maps_url,
    founder_name: pick('founder_name', DEFAULT_SITE.founder_name),
    founder_contact: pick('founder_contact', DEFAULT_SITE.founder_contact),
    lead_coordinator_name: pick('lead_coordinator_name', DEFAULT_SITE.lead_coordinator_name),
    lead_coordinator_contact: pick(
      'lead_coordinator_contact',
      DEFAULT_SITE.lead_coordinator_contact,
    ),
    event_organizer_name: pick('event_organizer_name', DEFAULT_SITE.event_organizer_name),
    event_organizer_contact: pick(
      'event_organizer_contact',
      DEFAULT_SITE.event_organizer_contact,
    ),
    upi_id: String(raw.upi_id ?? DEFAULT_SITE.upi_id).trim() || DEFAULT_SITE.upi_id,
    qr_url: String(raw.qr_url ?? DEFAULT_SITE.qr_url).trim() || DEFAULT_SITE.qr_url,
    registration_open: String(raw.registration_open ?? 'true') !== 'false',
    payment_enabled: String(raw.payment_enabled ?? 'true') !== 'false',
    tshirt_deadline: resolvedDeadline,
    community_links,
    categories: upgradedCategories,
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
