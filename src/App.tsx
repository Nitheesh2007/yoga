import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Info,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Phone,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { configured, supabase } from './supabase';
import {
  CLASS_OPTIONS,
  COLLEGE_DEPARTMENTS,
  DISTRICT_OPTIONS,
  GALLERY_MEDIA,
  PUBLIC_CATEGORIES,
  TSHIRT_SIZES,
} from './eventContent';
import {
  CLASS_LABELS_TA,
  COPY,
  DEFAULT_SITE_TA,
  DEPARTMENT_LABELS_TA,
  DISTRICT_LABELS_TA,
  GENDER_LABELS,
  PUBLIC_CATEGORY_LABELS_TA,
  type Lang,
} from './translations';
import {
  downloadPassPng,
  generateQrDataUrl,
  getVerificationUrl,
  type RegPass,
} from './passGenerator';
import { downloadCertificatePng } from './certificateGenerator';

type Theme = 'light' | 'dark';

type SiteSettings = {
  id?: number;
  logo_url: string;
  title: string;
  tagline: string;
  organiser: string;
  date: string;
  time: string;
  venue: string;
  district: string;
  fee: number;
  target: number;
  inclusions: string;
  about: string;
  eligibility: string;
  contact_email: string;
  contact_phone: string;
  founder_name: string;
  founder_contact: string;
  lead_coordinator_name: string;
  lead_coordinator_contact: string;
  upi_id: string;
  qr_url: string;
  registration_open: boolean;
};

type Sponsor = {
  id: string;
  name: string;
  category?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  status?: string | null;
  notes?: string | null;
  logo_url: string | null;
  show_on_site: boolean;
  created_at?: string;
};

type AdminRegistration = RegPass & {
  id: string;
  email?: string | null;
  emergency?: string | null;
  parent_consent?: boolean;
};

type RegistrationStats = {
  confirmed_count: number;
  reserved_count: number;
  max_capacity: number;
  available_slots: number;
  next_registration_code: string;
};

function computeNextRegCode(rows: Array<{ registration_code?: string | null }>): string {
  const used = new Set<number>();
  for (const r of rows) {
    const code = String(r.registration_code || '').trim().toUpperCase();
    const match = /^MY27-([0-9]+)$/.exec(code);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 1000) used.add(n);
    }
  }
  for (let n = 1; n <= 1000; n++) {
    if (!used.has(n)) {
      return `MY27-${String(n).padStart(6, '0')}`;
    }
  }
  return 'FULL';
}

type VerifyResult = {
  valid: boolean;
  registration_code?: string;
  name?: string;
  institution_type?: string;
  institution?: string;
  course?: string;
  district?: string;
  t_shirt_size?: string;
  upi_paid?: boolean;
  payment_status?: string;
  created_at?: string;
};

type RegFormState = {
  name: string;
  dob: string;
  gender: string;
  phone: string;
  email: string;
  institution_type: 'School' | 'College' | 'Public';
  institution: string;
  course: string;
  district: string;
  t_shirt_size: string;
  emergency_contact: string;
  guardian: string;
  payment_ref: string;
  parent_consent: boolean;
};

const DEFAULT_SITE: SiteSettings = {
  logo_url: '/logo.jpg',
  title: 'GRAND MASS YOGA EVENT – ERODE',
  tagline: 'Together for a healthier, happier and stronger tomorrow.',
  organiser: 'Namma Uzhavargal Foundation',
  date: 'Sunday, 7 February 2027',
  time: '7:00 AM – 9:30 AM',
  venue: 'Sri Amman Kalaiarangam, Near Kombanai Pudur Bus Stop, Kolathupalayam, Erode District, Tamil Nadu – 638152',
  district: 'Erode District, Tamil Nadu',
  fee: 450,
  target: 1000,
  inclusions:
    'Official Event T-Shirt • Yoga Mat • Participation Certificate • Food Provided',
  about:
    'Join 1,000 participants from across the community—students, families, youth, and general public—for a collective morning of yoga, wellness, and disciplined living hosted by Namma Uzhavargal Foundation.',
  eligibility:
    'Open for all! School & College Students, Families, Youth, Working Professionals, and General Public. Parent/guardian consent is required for minors.',
  contact_email: 'contact@nammauzhavargalfoundation.org',
  contact_phone: '+91 93448 28072',
  founder_name: 'Founder – Namma Uzhavargal Foundation',
  founder_contact: '+91 93448 28072',
  lead_coordinator_name: 'Lead Coordinator – Grand Mass Yoga Event 2027',
  lead_coordinator_contact: '+91 93448 28072',
  upi_id: 'nitheeshyuvaraj0@okhdfcbank',
  qr_url: '/upi-qr.png',
  registration_open: true,
};

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('yoga_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('yoga_lang');
    if (saved === 'en' || saved === 'ta') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function normalizeStatus(row: {
  payment_status?: string | null;
  upi_paid?: boolean | null;
}): 'confirmed' | 'pending' | 'failed' {
  if (row.payment_status === 'confirmed' || row.upi_paid) return 'confirmed';
  if (row.payment_status === 'failed') return 'failed';
  return 'pending';
}

function isSchemaError(err: { message?: string | null } | null | undefined): boolean {
  const m = (err?.message || '').toLowerCase();
  return (
    m.includes('schema cache') ||
    m.includes('could not find the function') ||
    m.includes('could not find the') ||
    m.includes('pgrst')
  );
}

function createPaymentSessionRef(): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ts = Date.now().toString().slice(-4);
  return `MYREF-${ts}${rand}`;
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [view, setView] = useState<'public' | 'admin'>('public');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [site, setSite] = useState<SiteSettings>(DEFAULT_SITE);
  const [stats, setStats] = useState<RegistrationStats>({
    confirmed_count: 0,
    reserved_count: 0,
    max_capacity: 1000,
    available_slots: 1000,
    next_registration_code: 'MY27-000001',
  });
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [lightbox, setLightbox] = useState<{
    src: string;
    title: string;
    caption: string;
  } | null>(null);
  const [toast, setToast] = useState<string>('');

  // Registration Form State
  const [clientPayRef] = useState<string>(createPaymentSessionRef);
  const [regForm, setRegForm] = useState<RegFormState>({
    name: '',
    dob: '',
    gender: 'Male',
    phone: '',
    email: '',
    institution_type: 'School',
    institution: '',
    course: CLASS_OPTIONS[0],
    district: DISTRICT_OPTIONS[0],
    t_shirt_size: 'M',
    emergency_contact: '',
    guardian: '',
    payment_ref: '',
    parent_consent: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [regError, setRegError] = useState('');
  const [submittedPass, setSubmittedPass] = useState<RegPass | null>(null);
  const [submittedQr, setSubmittedQr] = useState<string>('');

  // Pass Lookup State
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupDob, setLookupDob] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupPasses, setLookupPasses] = useState<RegPass[]>([]);
  const [lookupQrs, setLookupQrs] = useState<Record<string, string>>({});

  // Verification Lookup State
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [verifyChecked, setVerifyChecked] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [schemaSyncPending, setSchemaSyncPending] = useState(false);

  // Admin State
  const [session, setSession] = useState<Session | null>(null);
  const [isAdminUser, setIsAdminUser] = useState<boolean>(true);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [adminTab, setAdminTab] = useState<'registrations' | 'sponsors' | 'content'>(
    'registrations',
  );
  const [adminRegs, setAdminRegs] = useState<AdminRegistration[]>([]);
  const [adminSponsors, setAdminSponsors] = useState<Sponsor[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [instFilter, setInstFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'confirmed' | 'pending' | 'failed'>(
    'ALL',
  );
  const [adminVerifyInput, setAdminVerifyInput] = useState('');
  const [adminVerifyResult, setAdminVerifyResult] = useState<VerifyResult | null>(null);
  const [detailModalReg, setDetailModalReg] = useState<AdminRegistration | null>(null);
  const [editModalReg, setEditModalReg] = useState<AdminRegistration | null>(null);
  const [sponsorForm, setSponsorForm] = useState({ name: '', category: '', logo_url: '' });
  const [siteDraft, setSiteDraft] = useState<SiteSettings>(DEFAULT_SITE);

  const t = COPY[lang];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('yoga_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === 'ta' ? 'ta' : 'en';
    try {
      localStorage.setItem('yoga_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Effective localized site content
  const effectiveSite = useMemo<SiteSettings>(() => {
    if (lang === 'ta') {
      return {
        ...site,
        title: DEFAULT_SITE_TA.title,
        tagline: DEFAULT_SITE_TA.tagline,
        organiser: DEFAULT_SITE_TA.organiser,
        date: DEFAULT_SITE_TA.date,
        time: DEFAULT_SITE_TA.time,
        venue: DEFAULT_SITE_TA.venue,
        district: DEFAULT_SITE_TA.district,
        inclusions: DEFAULT_SITE_TA.inclusions,
        about: DEFAULT_SITE_TA.about,
        eligibility: DEFAULT_SITE_TA.eligibility,
      };
    }
    return site;
  }, [lang, site]);

  const passMeta = useMemo(
    () => ({
      title: effectiveSite.title,
      organiser: effectiveSite.organiser,
      date: effectiveSite.date,
      time: effectiveSite.time,
      venue: effectiveSite.venue,
      district: effectiveSite.district,
      logoUrl: site.logo_url || '/logo.jpg',
    }),
    [effectiveSite, site.logo_url],
  );

  const loadStats = async () => {
    if (!configured) return;
    const { data, error } = await supabase.rpc('get_registration_stats');
    if (error) {
      if (isSchemaError(error)) setSchemaSyncPending(true);
      return;
    }
    setSchemaSyncPending(false);
    if (data) {
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        setStats({
          confirmed_count: Number(row.confirmed_count ?? 0),
          reserved_count: Number(row.reserved_count ?? 0),
          max_capacity: Number(row.max_capacity ?? 1000),
          available_slots: Number(row.available_slots ?? 1000),
          next_registration_code:
            String(row.next_registration_code || '').trim() || 'MY27-000001',
        });
      }
    }
  };

  const loadPublicData = async () => {
    if (!configured) return;
    const [{ data: siteRow }, { data: sponsorRows }] = await Promise.all([
      supabase.from('site_settings').select('data').eq('id', 1).maybeSingle(),
      supabase
        .from('sponsors')
        .select('id,name,logo_url,show_on_site,created_at')
        .eq('show_on_site', true)
        .order('created_at', { ascending: false }),
    ]);

    const raw = (siteRow?.data || {}) as Record<string, unknown>;
    const pickText = (key: keyof SiteSettings, fallback: string) => {
      const val = String(raw[key] ?? '').trim();
      if (
        !val ||
        val.includes('98427') ||
        val.includes('Thamarai') ||
        val.includes('Thamaraipalayam') ||
        val.includes('Open to School (Classes 4') ||
        val.includes('1,000 school and college students')
      ) {
        return fallback;
      }
      return val;
    };

    const rawTitle = String(raw.title ?? '').trim();
    const rawTagline = String(raw.tagline ?? '').trim();
    const merged: SiteSettings = {
      ...DEFAULT_SITE,
      logo_url: pickText('logo_url', DEFAULT_SITE.logo_url),
      title:
        rawTitle && !rawTitle.includes('MASS YOGA EVENT 2027')
          ? rawTitle
          : DEFAULT_SITE.title,
      tagline: rawTagline.length > 10 ? rawTagline : DEFAULT_SITE.tagline,
      organiser: pickText('organiser', DEFAULT_SITE.organiser),
      date: pickText('date', DEFAULT_SITE.date),
      time: pickText('time', DEFAULT_SITE.time),
      venue: pickText('venue', DEFAULT_SITE.venue),
      district: pickText('district', DEFAULT_SITE.district),
      fee: 450,
      target: 1000,
      inclusions: pickText('inclusions', DEFAULT_SITE.inclusions),
      about: pickText('about', DEFAULT_SITE.about),
      eligibility: pickText('eligibility', DEFAULT_SITE.eligibility),
      contact_email: pickText('contact_email', DEFAULT_SITE.contact_email),
      contact_phone: pickText('contact_phone', DEFAULT_SITE.contact_phone),
      founder_name: pickText('founder_name', DEFAULT_SITE.founder_name),
      founder_contact: pickText('founder_contact', DEFAULT_SITE.founder_contact),
      lead_coordinator_name: pickText(
        'lead_coordinator_name',
        DEFAULT_SITE.lead_coordinator_name,
      ),
      lead_coordinator_contact: pickText(
        'lead_coordinator_contact',
        DEFAULT_SITE.lead_coordinator_contact,
      ),
      upi_id: pickText('upi_id', DEFAULT_SITE.upi_id),
      qr_url: pickText('qr_url', DEFAULT_SITE.qr_url),
      registration_open:
        raw.registration_open === undefined
          ? true
          : String(raw.registration_open) !== 'false',
    };
    setSite(merged);
    setSiteDraft(merged);

    if (sponsorRows) {
      setSponsors(sponsorRows as Sponsor[]);
    }

    await loadStats();
  };

  const loadAdminData = async (currentSession?: Session | null) => {
    if (!configured) return;
    const uid = currentSession?.user?.id || session?.user?.id;
    if (uid) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', uid)
        .maybeSingle();
      if (prof && prof.role !== 'admin') {
        setIsAdminUser(false);
        return;
      }
      setIsAdminUser(true);
    }

    const [{ data: regs }, { data: spList }] = await Promise.all([
      supabase
        .from('registrations')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('sponsors').select('*').order('created_at', { ascending: false }),
    ]);
    if (regs) {
      const typed = regs as AdminRegistration[];
      setAdminRegs(typed);
      const confirmed = typed.filter((r) => normalizeStatus(r) === 'confirmed').length;
      const pending = typed.filter((r) => normalizeStatus(r) === 'pending').length;
      setStats({
        confirmed_count: confirmed,
        reserved_count: pending,
        max_capacity: 1000,
        available_slots: Math.max(0, 1000 - confirmed - pending),
        next_registration_code: computeNextRegCode(typed),
      });
    }
    if (spList) setAdminSponsors(spList as Sponsor[]);
    await loadStats();
  };

  const runVerificationLookup = async (codeRaw: string) => {
    const clean = codeRaw.trim().toUpperCase();
    if (!clean) return;
    setVerifyLoading(true);
    setVerifyChecked(true);
    setVerifyError('');
    if (!configured) {
      setVerifyResult({ valid: false });
      setVerifyLoading(false);
      return;
    }
    const { data, error } = await supabase.rpc('verify_registration_code', {
      p_code: clean,
    });
    if (error && isSchemaError(error)) {
      setSchemaSyncPending(true);
      const { data: sessData } = await supabase.auth.getSession();
      if (sessData.session) {
        const { data: row } = await supabase
          .from('registrations')
          .select('*')
          .ilike('registration_code', clean)
          .maybeSingle();
        if (row) {
          const r = row as AdminRegistration;
          setVerifyResult({
            valid: true,
            registration_code: r.registration_code,
            name: r.name,
            institution_type: r.institution_type,
            institution: r.institution,
            course: r.course,
            district: r.district,
            t_shirt_size: r.t_shirt_size,
            upi_paid: r.upi_paid,
            payment_status: normalizeStatus(r),
            created_at: r.created_at,
          });
        } else {
          setVerifyResult({ valid: false, registration_code: clean });
        }
      } else {
        setVerifyResult(null);
        setVerifyError(
          'Public verification is waiting for database migration. Organiser: run supabase/schema.sql in Supabase SQL Editor.',
        );
      }
      setVerifyLoading(false);
      return;
    }
    if (error || !data) {
      setVerifyResult({ valid: false });
    } else {
      setVerifyResult(data as VerifyResult);
    }
    setVerifyLoading(false);
  };

  const refreshAllData = async (activeSession?: Session | null) => {
    const sess = activeSession !== undefined ? activeSession : session;
    await Promise.all([
      loadPublicData(),
      sess ? loadAdminData(sess) : Promise.resolve(),
    ]);
    if (verifyChecked && verifyCodeInput.trim()) {
      runVerificationLookup(verifyCodeInput);
    }
    const cleanLookupPhone = lookupPhone.replace(/\D/g, '');
    if (lookupPasses.length > 0 && (cleanLookupPhone.length >= 10 || lookupDob)) {
      const { data, error } = await supabase.rpc('lookup_registration_passes', {
        p_phone: cleanLookupPhone || '',
        p_dob: lookupDob || null,
      });
      if (!error && Array.isArray(data)) {
        setLookupPasses(data as RegPass[]);
      }
    }
  };

  useEffect(() => {
    loadPublicData();

    const params = new URLSearchParams(window.location.search);
    const vCode = params.get('verify');
    if (vCode) {
      setVerifyCodeInput(vCode.toUpperCase());
      runVerificationLookup(vCode);
      window.setTimeout(() => {
        document.getElementById('verify')?.scrollIntoView({ behavior: 'smooth' });
      }, 250);
    }

    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) loadAdminData(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) loadAdminData(nextSession);
      loadPublicData();
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // Automatic background refresh on focus, tab visibility, interval, and Supabase Realtime
  useEffect(() => {
    if (!configured) return;

    const refreshAll = () => {
      refreshAllData(session);
    };

    const onFocus = () => refreshAll();
    const onVisibility = () => {
      if (!document.hidden) refreshAll();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(refreshAll, 15000);

    const channel = supabase
      .channel('yoga-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'registrations' },
        () => refreshAll(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sponsors' },
        () => refreshAll(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'site_settings' },
        () => refreshAll(),
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
      supabase.removeChannel(channel);
    };
  }, [session, verifyChecked, verifyCodeInput, lookupPasses.length, lookupPhone, lookupDob]);

  useEffect(() => {
    if (
      !submittedPass ||
      !submittedPass.registration_code ||
      normalizeStatus(submittedPass) === 'failed'
    ) {
      setSubmittedQr('');
      return;
    }
    generateQrDataUrl(getVerificationUrl(submittedPass.registration_code)).then(setSubmittedQr);
  }, [submittedPass]);

  useEffect(() => {
    const activePasses = lookupPasses.filter(
      (p) => p.registration_code && normalizeStatus(p) !== 'failed',
    );
    if (activePasses.length === 0) {
      setLookupQrs({});
      return;
    }
    Promise.all(
      activePasses.map(async (p) => [
        p.registration_code,
        await generateQrDataUrl(getVerificationUrl(p.registration_code)),
      ]),
    ).then((entries) => {
      setLookupQrs(Object.fromEntries(entries));
    });
  }, [lookupPasses]);

  const isCapacityFull =
    stats.available_slots <= 0 ||
    stats.confirmed_count + stats.reserved_count >= 1000 ||
    !site.registration_open;
  const fillPercent = Math.min(
    100,
    Math.round(
      ((stats.confirmed_count + stats.reserved_count) / Math.max(1, stats.max_capacity)) *
        100,
    ),
  );

  const courseOptions: readonly string[] =
    regForm.institution_type === 'School'
      ? CLASS_OPTIONS
      : regForm.institution_type === 'College'
        ? COLLEGE_DEPARTMENTS
        : PUBLIC_CATEGORIES;

  const handleInstitutionTypeChange = (nextType: 'School' | 'College' | 'Public') => {
    setRegForm((prev) => ({
      ...prev,
      institution_type: nextType,
      course:
        nextType === 'School'
          ? CLASS_OPTIONS[0]
          : nextType === 'College'
            ? COLLEGE_DEPARTMENTS[0]
            : PUBLIC_CATEGORIES[0],
    }));
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (isCapacityFull) {
      setRegError(t.register.closedBanner);
      return;
    }
    if (!configured) {
      setRegError(t.register.notConfiguredErr);
      return;
    }

    const phoneDigits = regForm.phone.replace(/\D/g, '');
    const emergencyDigits = regForm.emergency_contact.replace(/\D/g, '');
    const guardianVal = regForm.guardian.trim();
    const utrClean = regForm.payment_ref.trim().toUpperCase();

    if (regForm.name.trim().length < 2) {
      setRegError('Please enter participant full name.');
      return;
    }
    if (!regForm.dob) {
      setRegError('Please enter date of birth.');
      return;
    }
    if (phoneDigits.length !== 10) {
      setRegError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (regForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regForm.email.trim())) {
      setRegError('Please enter a valid email address.');
      return;
    }
    if (
      (regForm.institution_type === 'School' || regForm.institution_type === 'College') &&
      regForm.institution.trim().length < 2
    ) {
      setRegError('Please enter school or college name.');
      return;
    }
    if (emergencyDigits.length < 10) {
      setRegError('Please enter a valid 10-digit emergency contact number.');
      return;
    }
    if (regForm.institution_type === 'School' && guardianVal.length < 2) {
      setRegError('Parent / Guardian name is required for school students.');
      return;
    }
    if (!regForm.parent_consent) {
      setRegError('Please confirm the consent and declaration checkbox.');
      return;
    }
    if (!/^[A-Z0-9]{8,40}$/.test(utrClean)) {
      setRegError('Please enter a valid 8–40 character UPI Transaction ID / UTR reference.');
      return;
    }

    const resolvedInstitution = regForm.institution.trim() || 'General Public';

    setSubmitting(true);
    const baseRpcPayload = {
      p_name: regForm.name.trim(),
      p_dob: regForm.dob,
      p_gender: regForm.gender,
      p_phone: phoneDigits,
      p_email: regForm.email.trim() || null,
      p_institution: resolvedInstitution,
      p_course: regForm.course,
      p_district: regForm.district,
      p_guardian: guardianVal || emergencyDigits,
      p_emergency: emergencyDigits,
      p_payment_ref: utrClean,
      p_t_shirt_size: regForm.t_shirt_size,
      p_parent_consent: regForm.parent_consent,
    };

    let { data, error } = await supabase.rpc('submit_registration', {
      ...baseRpcPayload,
      p_institution_type: regForm.institution_type,
    });

    if (error && isSchemaError(error)) {
      const legacyAttempt = await supabase.rpc('submit_registration', baseRpcPayload);
      data = legacyAttempt.data;
      error = legacyAttempt.error;
    }
    setSubmitting(false);

    if (error) {
      setRegError(
        isSchemaError(error)
          ? 'Registration service is temporarily unavailable. Please try again shortly or contact +91 93448 28072.'
          : error.message,
      );
      return;
    }

    const rawCode = data ? String(data).trim() : '';
    const regCode = rawCode.startsWith('MY27-') ? rawCode : '';
    const newPass: RegPass = {
      registration_code: regCode,
      name: regForm.name.trim(),
      dob: regForm.dob,
      gender: regForm.gender,
      phone: phoneDigits,
      institution_type: regForm.institution_type,
      institution: resolvedInstitution,
      course: regForm.course,
      district: regForm.district,
      guardian: guardianVal || emergencyDigits,
      t_shirt_size: regForm.t_shirt_size,
      payment_ref: utrClean,
      upi_paid: false,
      payment_status: 'pending',
      created_at: new Date().toISOString(),
    };
    setSubmittedPass(newPass);
    setRegForm({
      name: '',
      dob: '',
      gender: 'Male',
      phone: '',
      email: '',
      institution_type: 'School',
      institution: '',
      course: CLASS_OPTIONS[0],
      district: DISTRICT_OPTIONS[0],
      t_shirt_size: 'M',
      emergency_contact: '',
      guardian: '',
      payment_ref: '',
      parent_consent: false,
    });
    await refreshAllData();
    showToast(
      regCode
        ? `${t.register.successTitle}: ${regCode}`
        : `Registration submitted (UTR: ${utrClean}). ID assigned after UPI verification.`,
    );
  };

  const handleLookupPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupPasses([]);
    if (!configured) {
      setLookupError(t.register.notConfiguredErr);
      return;
    }
    const cleanPhone = lookupPhone.replace(/\D/g, '');
    if (cleanPhone && cleanPhone.length < 10) {
      setLookupError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!cleanPhone && !lookupDob) {
      setLookupError(t.register.pass.needInput);
      return;
    }
    setLookupLoading(true);
    const { data, error } = await supabase.rpc('lookup_registration_passes', {
      p_phone: cleanPhone || '',
      p_dob: lookupDob || null,
    });
    if (error && isSchemaError(error)) {
      setSchemaSyncPending(true);
      const { data: sessData } = await supabase.auth.getSession();
      if (sessData.session) {
        const { data: allRows } = await supabase
          .from('registrations')
          .select('*')
          .order('created_at', { ascending: false });
        const tail = cleanPhone.slice(-10);
        const matched = ((allRows ?? []) as RegPass[]).filter((r) => {
          const rTail = String(r.phone || '').replace(/\D/g, '').slice(-10);
          const phoneOk = !tail || rTail === tail;
          const dobOk = !lookupDob || r.dob === lookupDob;
          return phoneOk && dobOk;
        });
        setLookupLoading(false);
        if (matched.length === 0) {
          setLookupError(t.register.pass.noMatches);
        } else {
          setLookupPasses(matched);
        }
        return;
      }
    }
    setLookupLoading(false);
    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('10-digit')) {
        setLookupError(error.message);
      } else if (msg.includes('mobile number or date of birth')) {
        setLookupError(t.register.pass.needInput);
      } else {
        setLookupError(t.register.pass.noMatches);
      }
      return;
    }
    const rows = (data ?? []) as RegPass[];
    if (rows.length === 0) {
      setLookupError(t.register.pass.noMatches);
      return;
    }
    setLookupPasses(rows);
  };

  const handleShareWhatsapp = () => {
    const shareUrl = window.location.origin;
    const text = `Join ${DEFAULT_SITE.title} (${DEFAULT_SITE.date}, ${DEFAULT_SITE.time}) at ${DEFAULT_SITE.venue}. Limited to 1,000 participants. Fee ₹450 includes T-Shirt, Yoga Mat, Certificate & Food. Register now: ${shareUrl}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      showToast(t.hero.linkCopied);
    } catch {
      showToast(window.location.origin);
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(site.upi_id);
      showToast(t.register.copiedUpi);
    } catch {
      showToast(site.upi_id);
    }
  };

  // Admin handlers
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: authEmail.trim(),
      password: authPassword,
    });
    if (error) {
      setAuthError(error.message);
      return;
    }
    setAuthPassword('');
    await refreshAllData(data.session);
    showToast(t.admin.notices.signedIn);
  };

  const handleSetPaymentStatus = async (
    reg: AdminRegistration,
    status: 'confirmed' | 'pending' | 'failed',
  ) => {
    let { error } = await supabase
      .from('registrations')
      .update({
        payment_status: status,
        upi_paid: status === 'confirmed',
      })
      .eq('id', reg.id);

    if (error && isSchemaError(error)) {
      const retry = await supabase
        .from('registrations')
        .update({ upi_paid: status === 'confirmed' })
        .eq('id', reg.id);
      error = retry.error;
    }

    if (error) {
      showToast(error.message);
      return;
    }
    const { data: freshRow } = await supabase
      .from('registrations')
      .select('*')
      .eq('id', reg.id)
      .maybeSingle();
    await refreshAllData();
    const updatedReg = (freshRow as AdminRegistration | null) ?? {
      ...reg,
      payment_status: status,
      upi_paid: status === 'confirmed',
    };
    if (detailModalReg?.id === reg.id) {
      setDetailModalReg(updatedReg);
    }
    showToast(
      `${updatedReg.registration_code || updatedReg.payment_ref} ${t.admin.notices.regUpdated}`,
    );
  };

  const handleToggleTshirt = async (reg: AdminRegistration) => {
    const nextVal = !reg.t_shirt_distributed;
    const { error } = await supabase
      .from('registrations')
      .update({ t_shirt_distributed: nextVal })
      .eq('id', reg.id);
    if (error) {
      showToast(error.message);
      return;
    }
    if (detailModalReg?.id === reg.id) {
      setDetailModalReg({ ...reg, t_shirt_distributed: nextVal });
    }
    await refreshAllData();
    showToast(`${reg.registration_code || reg.payment_ref} ${t.admin.notices.flagUpdated}`);
  };

  const handleIssueCertificate = async (reg: AdminRegistration) => {
    await downloadCertificatePng(reg, passMeta);
    await supabase
      .from('registrations')
      .update({ certificate_issued: true })
      .eq('id', reg.id);
    await refreshAllData();
    showToast(`${t.admin.notices.certGenerated} ${reg.name}`);
  };

  const handleDeleteReg = async (reg: AdminRegistration) => {
    const label = reg.registration_code || reg.payment_ref || reg.phone;
    if (!window.confirm(`Delete registration ${label} (${reg.name})? This cannot be undone.`)) {
      return;
    }
    const { error } = await supabase.from('registrations').delete().eq('id', reg.id);
    if (error) {
      showToast(error.message);
      return;
    }
    const nextRegs = adminRegs.filter((item) => item.id !== reg.id);
    setAdminRegs(nextRegs);
    const confirmed = nextRegs.filter((r) => normalizeStatus(r) === 'confirmed').length;
    const pending = nextRegs.filter((r) => normalizeStatus(r) === 'pending').length;
    setStats({
      confirmed_count: confirmed,
      reserved_count: pending,
      max_capacity: 1000,
      available_slots: Math.max(0, 1000 - confirmed - pending),
      next_registration_code: computeNextRegCode(nextRegs),
    });
    if (detailModalReg?.id === reg.id) setDetailModalReg(null);
    if (submittedPass && submittedPass.payment_ref === reg.payment_ref) setSubmittedPass(null);
    if (
      adminVerifyResult &&
      reg.registration_code &&
      adminVerifyResult.registration_code === reg.registration_code
    ) {
      setAdminVerifyResult(null);
    }
    setLookupPasses((prev) =>
      prev.filter((item) => item.payment_ref !== reg.payment_ref),
    );
    await refreshAllData();
    showToast(`${label} ${t.admin.notices.regDeleted}`);
  };

  const handleSaveEditReg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalReg) return;
    const status = normalizeStatus(editModalReg);
    const corePayload = {
      name: editModalReg.name,
      dob: editModalReg.dob,
      gender: editModalReg.gender,
      phone: editModalReg.phone,
      email: editModalReg.email || null,
      institution: editModalReg.institution,
      course: editModalReg.course,
      district: editModalReg.district,
      t_shirt_size: editModalReg.t_shirt_size,
      guardian: editModalReg.guardian,
      emergency: editModalReg.emergency || editModalReg.guardian,
      payment_ref: editModalReg.payment_ref,
      upi_paid: status === 'confirmed',
    };

    let { error } = await supabase
      .from('registrations')
      .update({
        ...corePayload,
        institution_type: editModalReg.institution_type || 'School',
        payment_status: status,
      })
      .eq('id', editModalReg.id);

    if (error && isSchemaError(error)) {
      const retry = await supabase
        .from('registrations')
        .update(corePayload)
        .eq('id', editModalReg.id);
      error = retry.error;
    }

    if (error) {
      showToast(error.message);
      return;
    }
    const code = editModalReg.registration_code || editModalReg.payment_ref;
    const editedId = editModalReg.id;
    setEditModalReg(null);
    await refreshAllData();
    if (detailModalReg?.id === editedId) {
      const { data: freshRow } = await supabase
        .from('registrations')
        .select('*')
        .eq('id', editedId)
        .maybeSingle();
      if (freshRow) setDetailModalReg(freshRow as AdminRegistration);
    }
    showToast(`${code} ${t.admin.notices.regUpdated}`);
  };

  const institutionsList = useMemo(() => {
    const unique = new Set<string>();
    adminRegs.forEach((r) => {
      if (r.institution) unique.add(r.institution);
    });
    return Array.from(unique).sort();
  }, [adminRegs]);

  const filteredAdminRegs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return adminRegs.filter((r) => {
      const st = normalizeStatus(r);
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (instFilter !== 'ALL' && r.institution !== instFilter) return false;
      if (!q) return true;
      return [
        r.registration_code,
        r.name,
        r.phone,
        r.institution,
        r.course,
        r.district,
        r.payment_ref,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [adminRegs, searchQuery, instFilter, statusFilter]);

  const adminCounts = useMemo(() => {
    let confirmed = 0;
    let pending = 0;
    let failed = 0;
    adminRegs.forEach((r) => {
      const st = normalizeStatus(r);
      if (st === 'confirmed') confirmed++;
      else if (st === 'failed') failed++;
      else pending++;
    });
    return {
      total: adminRegs.length,
      confirmed,
      pending,
      failed,
      available: Math.max(0, 1000 - confirmed - pending),
    };
  }, [adminRegs]);

  const handleExportCsv = () => {
    const headers = [
      'Registration ID',
      'Name',
      'DOB',
      'Gender',
      'Phone',
      'Email',
      'Type',
      'Institution',
      'Class/Dept',
      'District',
      'T-Shirt',
      'Guardian',
      'Emergency',
      'Payment Ref',
      'Status',
      'T-Shirt Issued',
      'Certificate Issued',
      'Registered At',
    ];
    const rows = filteredAdminRegs.map((r) => [
      r.registration_code,
      r.name,
      r.dob || '',
      r.gender,
      r.phone,
      r.email || '',
      r.institution_type || '',
      r.institution,
      r.course,
      r.district,
      r.t_shirt_size,
      r.guardian,
      r.emergency || '',
      r.payment_ref,
      normalizeStatus(r),
      r.t_shirt_distributed ? 'Yes' : 'No',
      r.certificate_issued ? 'Yes' : 'No',
      r.created_at || '',
    ]);
    const csv = [headers, ...rows]
      .map((line) =>
        line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mass-yoga-2027-participants.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const esc = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const cols = [
      'Registration ID',
      'Name',
      'DOB',
      'Gender',
      'Mobile',
      'Type',
      'Institution',
      'Class/Dept',
      'District',
      'T-Shirt',
      'Payment Ref',
      'Status',
    ];
    const tableRows = filteredAdminRegs
      .map(
        (r) =>
          `<tr><td>${esc(r.registration_code)}</td><td>${esc(r.name)}</td><td>${esc(
            r.dob || '',
          )}</td><td>${esc(r.gender)}</td><td>${esc(r.phone)}</td><td>${esc(
            r.institution_type || '',
          )}</td><td>${esc(r.institution)}</td><td>${esc(r.course)}</td><td>${esc(
            r.district,
          )}</td><td>${esc(r.t_shirt_size)}</td><td>${esc(r.payment_ref)}</td><td>${esc(
            normalizeStatus(r),
          )}</td></tr>`,
      )
      .join('');
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr>${cols
      .map((c) => `<th>${c}</th>`)
      .join('')}</tr></thead><tbody>${tableRows}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mass-yoga-2027-participants.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportReport = () => {
    const sizeBreakdown: Record<string, number> = {};
    filteredAdminRegs.forEach((r) => {
      sizeBreakdown[r.t_shirt_size] = (sizeBreakdown[r.t_shirt_size] || 0) + 1;
    });
    const report = [
      `${DEFAULT_SITE.organiser} — ${DEFAULT_SITE.title}`,
      `Event Date: ${DEFAULT_SITE.date} (${DEFAULT_SITE.time})`,
      `Venue: ${DEFAULT_SITE.venue}`,
      `Generated: ${new Date().toLocaleString()}`,
      `---------------------------------------------------`,
      `Total Records (All): ${adminCounts.total}`,
      `Confirmed Registrations: ${adminCounts.confirmed}`,
      `Pending Verification: ${adminCounts.pending}`,
      `Failed Payments: ${adminCounts.failed}`,
      `Available Slots (of 1,000): ${adminCounts.available}`,
      `---------------------------------------------------`,
      `Filtered Rows in Report: ${filteredAdminRegs.length}`,
      `T-Shirt Size Breakdown (Filtered): ${Object.entries(sizeBreakdown)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ')}`,
    ].join('\n');
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mass-yoga-2027-summary-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sponsorForm.name.trim()) return;
    const { error } = await supabase.from('sponsors').insert({
      name: sponsorForm.name.trim(),
      category: sponsorForm.category.trim() || 'Partner',
      logo_url: sponsorForm.logo_url.trim() || null,
      show_on_site: true,
    });
    if (error) {
      showToast(error.message);
      return;
    }
    setSponsorForm({ name: '', category: '', logo_url: '' });
    await refreshAllData();
    showToast(t.admin.notices.sponsorSaved);
  };

  const handleSponsorLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSponsorForm((prev) => ({ ...prev, logo_url: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from('site_settings').upsert({
      id: 1,
      data: {
        ...siteDraft,
        fee: '450',
        target: '1000',
        registration_open: String(siteDraft.registration_open),
      },
      updated_at: new Date().toISOString(),
    });
    if (error) {
      showToast(error.message);
      return;
    }
    await refreshAllData();
    showToast(t.admin.notices.siteUpdated);
  };

  const renderStatusPill = (status: 'confirmed' | 'pending' | 'failed') => {
    const label =
      status === 'confirmed'
        ? t.admin.btn.confirmed
        : status === 'failed'
        ? t.admin.btn.failed
        : t.admin.btn.pending;
    return <span className={`statusPill statusPill--${status}`}>{label}</span>;
  };

  const renderPassCard = (pass: RegPass, qrDataUrl: string) => {
    const st = normalizeStatus(pass);
    const hasId = Boolean(pass.registration_code && pass.registration_code.trim());
    const showAssignedId = st !== 'failed' && hasId;
    return (
      <div className="passCard" key={pass.registration_code || pass.payment_ref || pass.phone}>
        <div className="passHeader">
          <div>
            <span className="eyebrow">{effectiveSite.organiser}</span>
            <h3 style={{ fontSize: '1.55rem' }}>{effectiveSite.title}</h3>
            <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>
              {effectiveSite.date} • {effectiveSite.time}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent)' }}>
              {showAssignedId
                ? pass.registration_code
                : st === 'failed'
                  ? 'NOT ISSUED'
                  : 'ID PENDING'}
            </div>
            {renderStatusPill(st)}
          </div>
        </div>

        <div className="passBodyGrid">
          <div className="passFieldsGrid">
            <div className="passField">
              <small>{t.register.pass.labels.name}</small>
              <strong>{pass.name}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.phone}</small>
              <strong>{pass.phone}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.institution}</small>
              <strong>{pass.institution}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.course}</small>
              <strong>{pass.course}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.tshirt}</small>
              <strong>{pass.t_shirt_size}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.utr}</small>
              <strong>{pass.payment_ref}</strong>
            </div>
            <div className="passField" style={{ gridColumn: '1 / -1' }}>
              <small>{t.details.labels.venue}</small>
              <strong>{effectiveSite.venue}</strong>
            </div>
            <div className="passField" style={{ gridColumn: '1 / -1' }}>
              <small>{t.gallery.subtitle}</small>
              <strong>{effectiveSite.inclusions}</strong>
            </div>
          </div>

          {showAssignedId && qrDataUrl && (
            <div className="passQrWrap">
              <img src={qrDataUrl} alt={`QR ${pass.registration_code}`} className="passQrImg" />
              <small>{t.nav.verify}</small>
            </div>
          )}
        </div>

        <div className="passThankYou">
          {showAssignedId
            ? t.register.thankYou
            : st === 'failed'
              ? 'Payment verification failed. No Registration ID was issued.'
              : 'Registration submitted. Your first Registration ID (MY27-000001) will be issued once confirmed by Admin.'}
        </div>

        <div className="heroActions noPrint" style={{ marginTop: 16, marginBottom: 0 }}>
          {showAssignedId && (
            <>
              <button
                type="button"
                className="btn btnPrimary btnSm"
                onClick={() => downloadPassPng(pass, passMeta)}
              >
                <Download size={16} />
                {t.register.pass.downloadOne}
              </button>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => window.print()}
              >
                <Printer size={16} />
                {t.register.pass.printOne}
              </button>
              {st === 'confirmed' && (
                <button
                  type="button"
                  className="btn btnGold btnSm"
                  onClick={() => downloadCertificatePng(pass, passMeta)}
                >
                  <Award size={16} />
                  {t.admin.btn.genCert}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Top Navigation */}
      <header className="topbar">
        <div className="wrap topbarInner">
          <a href="#top" className="brand" onClick={() => setView('public')}>
            <div className="brandLogoWrap">
              <img
                src={site.logo_url || '/logo.jpg'}
                alt="Namma Uzhavargal Foundation Logo"
                className="brandLogo"
              />
            </div>
            <div className="brandText">
              <strong>{effectiveSite.organiser}</strong>
              <span>{effectiveSite.title}</span>
            </div>
          </a>

          {view === 'public' && (
            <nav className="navLinks" aria-label="Primary Navigation">
              <a href="#gallery">{t.nav.gallery}</a>
              <a href="#about">{t.nav.about}</a>
              <a href="#schedule">{t.nav.schedule}</a>
              <a href="#details">{t.nav.details}</a>
              <a href="#verify">{t.nav.verify}</a>
              <a href="#faq">{t.nav.faq}</a>
            </nav>
          )}

          <div className="navRight">
            <div className="langToggle" role="group" aria-label="Language Selector">
              <button
                type="button"
                className={`langBtn ${lang === 'en' ? 'active' : ''}`}
                onClick={() => setLang('en')}
              >
                EN
              </button>
              <button
                type="button"
                className={`langBtn ${lang === 'ta' ? 'active' : ''}`}
                onClick={() => setLang('ta')}
              >
                தமிழ்
              </button>
            </div>

            <button
              type="button"
              className="iconBtn"
              aria-label="Toggle Theme"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>

            <button
              type="button"
              className="btn btnSecondary btnSm"
              onClick={() => {
                const next = view === 'public' ? 'admin' : 'public';
                setView(next);
                refreshAllData();
              }}
            >
              <Lock size={15} />
              {view === 'public' ? t.nav.admin : t.admin.backToSite}
            </button>

            {view === 'public' && (
              <a href="#register" className="btn btnPrimary btnSm topbarRegBtn">
                {t.nav.register}
              </a>
            )}

            {view === 'public' && (
              <button
                type="button"
                className="iconBtn mobileMenuBtn"
                aria-label="Menu"
                onClick={() => setMobileMenuOpen((o) => !o)}
              >
                {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            )}
          </div>
        </div>

        {view === 'public' && (
          <div className={`mobileNav ${mobileMenuOpen ? 'open' : ''}`}>
            <a href="#gallery" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.gallery}
            </a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.about}
            </a>
            <a href="#schedule" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.schedule}
            </a>
            <a href="#details" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.details}
            </a>
            <a href="#verify" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.verify}
            </a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.faq}
            </a>
            <a href="#pass" onClick={() => setMobileMenuOpen(false)}>
              {t.register.pass.title}
            </a>
            <a
              href="#register"
              className="mobileNavCta"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t.nav.register}
            </a>
          </div>
        )}
      </header>

      {view === 'public' ? (
        <main id="top">
          {/* 1. HERO SECTION */}
          <section className="hero">
            <div className="wrap">
              <div
                className={`limitBanner ${isCapacityFull ? 'limitBanner--closed' : ''}`}
                role="status"
                aria-label={isCapacityFull ? t.hero.fullBanner : t.hero.limitBanner}
              >
                {isCapacityFull ? (
                  <div className="limitClosedInner">
                    <Sparkles size={16} />
                    <span>{t.hero.fullBanner}</span>
                  </div>
                ) : (
                  <div className="limitMarqueeTrack">
                    {[0, 1].map((loopIdx) => (
                      <div
                        className="limitMarqueeGroup"
                        key={loopIdx}
                        aria-hidden={loopIdx === 1}
                      >
                        {[0, 1, 2, 3].map((itemIdx) => (
                          <span className="limitMarqueeItem" key={itemIdx}>
                            <Sparkles size={15} className="limitSparkle" />
                            <span>{t.hero.limitBanner}</span>
                            <span className={`limitDot limitDot--${itemIdx % 4}`} />
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div
                className="deadlineBanner"
                role="status"
                aria-label={t.hero.deadlineHighlight}
              >
                <div className="deadlineMarqueeTrack">
                  {[0, 1].map((loopIdx) => (
                    <div
                      className="limitMarqueeGroup"
                      key={loopIdx}
                      aria-hidden={loopIdx === 1}
                    >
                      {[0, 1, 2, 3].map((itemIdx) => (
                        <span className="limitMarqueeItem" key={itemIdx}>
                          <Clock size={15} className="limitSparkle" />
                          <span>{t.hero.deadlineHighlight}</span>
                          <span className={`limitDot limitDot--${(itemIdx + 2) % 4}`} />
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <div className="heroGrid">
                <div>
                  <div className="heroOrg">
                    {effectiveSite.organiser} • {t.hero.presents}
                  </div>
                  <h1 className="heroTitle">{effectiveSite.title}</h1>
                  <div className="heroDateLine">
                    <Calendar size={18} />
                    <span>{t.hero.dateLabel}</span>
                  </div>
                  <p className="heroTagline">"{effectiveSite.tagline}"</p>
                  <p className="heroLead">{effectiveSite.about}</p>

                  <div className="heroActions">
                    <a
                      href="#register"
                      className={`btn ${isCapacityFull ? 'btnSecondary' : 'btnPrimary'}`}
                    >
                      {isCapacityFull ? t.register.submitClosed : t.hero.ctaRegister}
                    </a>
                    <a href="#gallery" className="btn btnSecondary">
                      {t.hero.ctaGallery}
                    </a>
                    <a href="#verify" className="btn btnSecondary">
                      <QrCode size={17} />
                      {t.hero.ctaVerify}
                    </a>
                  </div>

                  <div className="shareRow">
                    <button
                      type="button"
                      className="btn btnSecondary btnSm"
                      onClick={handleShareWhatsapp}
                    >
                      <Share2 size={15} />
                      {t.hero.shareWhatsapp}
                    </button>
                    <button
                      type="button"
                      className="btn btnSecondary btnSm"
                      onClick={handleCopyLink}
                    >
                      <Copy size={15} />
                      {t.hero.copyLink}
                    </button>
                  </div>

                  {/* Live 1,000-Participant Counter */}
                  <div className="capacityBanner">
                    <div className="capacityTop">
                      <div className="capacityMetric">
                        <span>{t.hero.liveCounter.confirmed}</span>
                        <strong>{stats.confirmed_count}</strong>
                      </div>
                      <div className="capacityMetric">
                        <span>{t.hero.liveCounter.available}</span>
                        <strong>{stats.available_slots}</strong>
                      </div>
                      <div className="capacityMetric">
                        <span>{t.hero.liveCounter.capacity}</span>
                        <strong>1,000</strong>
                      </div>
                      <div className="capacityMetric">
                        <span>{t.hero.liveCounter.fee}</span>
                        <strong>₹{effectiveSite.fee}</strong>
                      </div>
                    </div>
                    <div className="capacityTrack" aria-label="Registration Capacity Progress">
                      <div className="capacityFill" style={{ width: `${fillPercent}%` }} />
                    </div>
                  </div>
                </div>

                {/* Official Event Summary Card */}
                <aside className="heroCard">
                  <div className="heroCardEmblem">
                    <img
                      src={site.logo_url || '/logo.jpg'}
                      alt="Namma Uzhavargal Foundation"
                    />
                    <div>
                      <span className="eyebrow">{t.details.labels.eventName}</span>
                      <h2 style={{ fontSize: '1.45rem', lineHeight: 1.15 }}>
                        {effectiveSite.title}
                      </h2>
                    </div>
                  </div>

                  <div className="heroCardMetaList">
                    <div className="heroCardMetaItem">
                      <div className="heroCardIcon">
                        <Calendar size={18} />
                      </div>
                      <div>
                        <small>{t.details.labels.date}</small>
                        <strong>{effectiveSite.date}</strong>
                      </div>
                    </div>

                    <div className="heroCardMetaItem">
                      <div className="heroCardIcon">
                        <Clock size={18} />
                      </div>
                      <div>
                        <small>{t.details.labels.time}</small>
                        <strong>{effectiveSite.time}</strong>
                      </div>
                    </div>

                    <div className="heroCardMetaItem">
                      <div className="heroCardIcon">
                        <MapPin size={18} />
                      </div>
                      <div>
                        <small>{t.details.labels.venue}</small>
                        <strong>{effectiveSite.venue}</strong>
                      </div>
                    </div>

                    <div className="heroCardMetaItem">
                      <div className="heroCardIcon">
                        <Users size={18} />
                      </div>
                      <div>
                        <small>{t.details.labels.expected}</small>
                        <strong>{t.details.labels.expectedVal}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="inclusionsChips">
                    {t.details.kitItems.map((inc) => (
                      <div className="inclusionChip" key={inc}>
                        <CheckCircle2 size={16} />
                        <span>{inc}</span>
                      </div>
                    ))}
                  </div>
                </aside>
              </div>
            </div>
          </section>

          {/* 2. VISUAL GALLERY (2x2) */}
          <section id="gallery" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.gallery.eyebrow}</span>
                <h2>{t.gallery.title}</h2>
                <p>{t.gallery.subtitle}</p>
              </div>

              <div className="galleryGrid">
                {GALLERY_MEDIA.map((item) => {
                  const copy = t.gallery.items[item.id];
                  return (
                    <article className="galleryCard" key={item.id}>
                      <div
                        className="galleryImgWrap"
                        onClick={() =>
                          setLightbox({
                            src: item.image,
                            title: copy.title,
                            caption: copy.caption,
                          })
                        }
                      >
                        <img
                          src={item.image}
                          alt={copy.title}
                          className="galleryImg"
                          loading="lazy"
                        />
                        {item.sampleLabel && (
                          <span className="sampleBadge">{t.gallery.sampleBadge}</span>
                        )}
                      </div>
                      <div className="galleryBody">
                        <div className="galleryTitleRow">
                          <h3 className="galleryTitle">{copy.title}</h3>
                          <button
                            type="button"
                            className="galleryZoomBtn"
                            aria-label={`Enlarge ${copy.title}`}
                            onClick={() =>
                              setLightbox({
                                src: item.image,
                                title: copy.title,
                                caption: copy.caption,
                              })
                            }
                          >
                            <ZoomIn size={16} />
                          </button>
                        </div>
                        <p className="galleryCaption">{copy.caption}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. ABOUT EVENT & FOUNDATION */}
          <section id="about" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.about.eyebrow}</span>
                <h2>{t.about.heading}</h2>
                <p>{effectiveSite.about}</p>
              </div>

              <div className="grid3">
                {t.about.cards.map((card) => (
                  <div className="card" key={card.title}>
                    <div className="cardIcon">
                      <ShieldCheck size={20} />
                    </div>
                    <h3>{card.title}</h3>
                    <p>{card.body}</p>
                  </div>
                ))}
              </div>

              <div className="foundationCard">
                <img
                  src={site.logo_url || '/logo.jpg'}
                  alt="Namma Uzhavargal Foundation Emblem"
                />
                <div>
                  <span className="eyebrow">{effectiveSite.organiser}</span>
                  <h3>{t.about.foundationTitle}</h3>
                  <p style={{ color: 'var(--muted)' }}>{t.about.foundationBody}</p>
                </div>
              </div>
            </div>
          </section>

          {/* 4. EVENT SCHEDULE (7:00 AM - 9:30 AM) */}
          <section id="schedule" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.schedule.eyebrow}</span>
                <h2>{t.schedule.heading}</h2>
                <p>{t.schedule.lead}</p>
              </div>

              <div className="scheduleCard">
                {t.schedule.items.map((row) => (
                  <div className="scheduleRow" key={row.time + row.title}>
                    <div className="scheduleTime">{row.time}</div>
                    <div className="scheduleInfo">
                      <h4>{row.title}</h4>
                      <p>{row.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 5. EVENT DETAILS & INSTRUCTIONS */}
          <section id="details" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.details.eyebrow}</span>
                <h2>{t.details.heading}</h2>
                <p>{t.details.lead}</p>
              </div>

              <div className="grid2">
                <div className="card">
                  <span className="eyebrow">{t.details.feeEyebrow}</span>
                  <h3>
                    ₹{effectiveSite.fee}
                    {t.details.labels.feeValSuffix}
                  </h3>
                  <p>{effectiveSite.eligibility}</p>
                  <ul className="listCheck">
                    {t.details.kitItems.map((inc) => (
                      <li key={inc}>
                        <CheckCircle2 size={18} />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                  <div style={{ marginTop: 20 }}>
                    <a href="#register" className="btn btnPrimary btnSm">
                      {t.details.feeCta}
                    </a>
                  </div>
                </div>

                <div className="card">
                  <span className="eyebrow">{t.guidelines.eyebrow}</span>
                  <h3>{t.guidelines.bringTitle}</h3>
                  <div className="stepList">
                    {t.guidelines.bringItems.map((item, idx) => (
                      <div className="stepItem" key={item}>
                        <span className="stepNum">{idx + 1}</span>
                        <span style={{ fontSize: '0.94rem' }}>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 6. PARTICIPANT REGISTRATION & UPI PAYMENT */}
          <section id="register" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.register.eyebrow}</span>
                <h2>{t.register.heading}</h2>
                <p>
                  {t.register.introPrefix} <strong>₹{effectiveSite.fee}</strong> —{' '}
                  {t.register.introInclusions}
                </p>
                <div style={{ marginTop: 14 }}>
                  <div className="deadlineAlert" style={{ marginBottom: 0 }}>
                    <span className="deadlinePulseDot" aria-hidden="true" />
                    <Clock size={16} style={{ flexShrink: 0 }} />
                    <span>{t.hero.deadlineHighlight}</span>
                  </div>
                </div>
              </div>

              {isCapacityFull && (
                <div className="alertBox alertError" style={{ textAlign: 'center' }}>
                  {t.register.closedBanner}
                </div>
              )}

              {!isCapacityFull && (
                <div className="nextIdBanner">
                  <strong style={{ color: 'var(--text-strong)' }}>
                    {t.register.nextIdLabel}
                  </strong>
                  <span className="nextIdBadge">{stats.next_registration_code}</span>
                </div>
              )}

              {submittedPass ? (
                <div>
                  <div className="alertBox alertSuccess">
                    {submittedPass.registration_code ? (
                      <>
                        {t.register.thankYou} —{' '}
                        <strong>{submittedPass.registration_code}</strong>
                      </>
                    ) : (
                      <>
                        Registration submitted for verification — UTR:{' '}
                        <strong>{submittedPass.payment_ref}</strong>
                      </>
                    )}
                  </div>
                  {renderPassCard(submittedPass, submittedQr)}
                  <div style={{ marginTop: 18 }}>
                    <button
                      type="button"
                      className="btn btnSecondary"
                      onClick={() => setSubmittedPass(null)}
                    >
                      {t.nav.register}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="regGrid">
                  <form className="card" onSubmit={handleRegisterSubmit}>
                    <div
                      className="inclusionsChips"
                      style={{
                        marginTop: 0,
                        marginBottom: 22,
                        paddingTop: 0,
                        borderTop: 'none',
                      }}
                    >
                      {t.details.kitItems.map((inc) => (
                        <div className="inclusionChip" key={inc}>
                          <CheckCircle2 size={15} />
                          <span>{inc}</span>
                        </div>
                      ))}
                    </div>

                    {regError && <div className="alertBox alertError">{regError}</div>}

                    <div className="formGrid">
                      <div className="field fieldFull">
                        <label>{t.register.fields.name}</label>
                        <input
                          required
                          value={regForm.name}
                          onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                          placeholder={t.register.fields.namePh}
                        />
                      </div>

                      <div className="field">
                        <label>{t.register.fields.dob}</label>
                        <input
                          type="date"
                          required
                          value={regForm.dob}
                          onChange={(e) => setRegForm({ ...regForm, dob: e.target.value })}
                        />
                      </div>

                      <div className="field">
                        <label>{t.register.fields.gender}</label>
                        <select
                          value={regForm.gender}
                          onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}
                        >
                          {GENDER_LABELS[lang].map((g) => (
                            <option key={g.value} value={g.value}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label>{t.register.fields.phone}</label>
                        <input
                          type="tel"
                          required
                          maxLength={15}
                          value={regForm.phone}
                          onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                          placeholder={t.register.fields.phonePh}
                        />
                      </div>

                      <div className="field">
                        <label>{t.register.fields.email}</label>
                        <input
                          type="email"
                          value={regForm.email}
                          onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                          placeholder={t.register.fields.emailPh}
                        />
                      </div>

                      <div className="field">
                        <label>{t.register.fields.instType}</label>
                        <select
                          value={regForm.institution_type}
                          onChange={(e) =>
                            handleInstitutionTypeChange(
                              e.target.value as 'School' | 'College' | 'Public',
                            )
                          }
                        >
                          <option value="School">{t.register.fields.instSchoolOpt}</option>
                          <option value="College">{t.register.fields.instCollegeOpt}</option>
                          <option value="Public">{t.register.fields.instPublicOpt}</option>
                        </select>
                      </div>

                      <div className="field">
                        <label>
                          {regForm.institution_type === 'School'
                            ? t.register.fields.schoolName
                            : regForm.institution_type === 'College'
                              ? t.register.fields.collegeName
                              : t.register.fields.publicOrgName}
                        </label>
                        <input
                          required={regForm.institution_type !== 'Public'}
                          value={regForm.institution}
                          onChange={(e) =>
                            setRegForm({ ...regForm, institution: e.target.value })
                          }
                          placeholder={
                            regForm.institution_type === 'School'
                              ? t.register.fields.schoolPh
                              : regForm.institution_type === 'College'
                                ? t.register.fields.collegePh
                                : t.register.fields.publicOrgPh
                          }
                        />
                      </div>

                      <div className="field">
                        <label>
                          {regForm.institution_type === 'School'
                            ? t.register.fields.classLabel
                            : regForm.institution_type === 'College'
                              ? t.register.fields.dept
                              : t.register.fields.publicRoleLabel}
                        </label>
                        <select
                          value={regForm.course}
                          onChange={(e) => setRegForm({ ...regForm, course: e.target.value })}
                        >
                          {courseOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {lang === 'ta'
                                ? regForm.institution_type === 'School'
                                  ? CLASS_LABELS_TA[opt] || opt
                                  : regForm.institution_type === 'College'
                                    ? DEPARTMENT_LABELS_TA[opt] || opt
                                    : PUBLIC_CATEGORY_LABELS_TA[opt] || opt
                                : opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label>{t.register.fields.district}</label>
                        <select
                          value={regForm.district}
                          onChange={(e) => setRegForm({ ...regForm, district: e.target.value })}
                        >
                          {DISTRICT_OPTIONS.map((dist) => (
                            <option key={dist} value={dist}>
                              {lang === 'ta' ? DISTRICT_LABELS_TA[dist] || dist : dist}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label>{t.register.fields.tshirt}</label>
                        <select
                          value={regForm.t_shirt_size}
                          onChange={(e) =>
                            setRegForm({ ...regForm, t_shirt_size: e.target.value })
                          }
                        >
                          {TSHIRT_SIZES.map((sz) => (
                            <option key={sz} value={sz}>
                              {sz}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label>{t.register.fields.emergency}</label>
                        <input
                          type="tel"
                          required
                          maxLength={15}
                          value={regForm.emergency_contact}
                          onChange={(e) =>
                            setRegForm({ ...regForm, emergency_contact: e.target.value })
                          }
                          placeholder={t.register.fields.emergencyPh}
                        />
                      </div>

                      <div className="field fieldFull">
                        <label>{t.register.fields.guardian}</label>
                        <input
                          value={regForm.guardian}
                          required={regForm.institution_type === 'School'}
                          onChange={(e) => setRegForm({ ...regForm, guardian: e.target.value })}
                          placeholder={t.register.fields.guardianPh}
                        />
                      </div>

                      <div className="field fieldFull">
                        <label>{t.register.fields.utr}</label>
                        <input
                          required
                          value={regForm.payment_ref}
                          onChange={(e) =>
                            setRegForm({
                              ...regForm,
                              payment_ref: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder={t.register.fields.utrPh}
                        />
                      </div>

                      <div className="field fieldFull">
                        <label className="consentBox">
                          <input
                            type="checkbox"
                            checked={regForm.parent_consent}
                            onChange={(e) =>
                              setRegForm({ ...regForm, parent_consent: e.target.checked })
                            }
                          />
                          <span>{t.register.consent}</span>
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="btn btnPrimary"
                      disabled={submitting || isCapacityFull}
                      style={{ width: '100%', marginTop: 18 }}
                    >
                      {submitting
                        ? '...'
                        : isCapacityFull
                        ? t.register.submitClosed
                        : `${t.register.submitOpen} (₹${effectiveSite.fee})`}
                    </button>
                  </form>

                  {/* UPI Payment Panel */}
                  <aside className="upiBox">
                    <span className="eyebrow">{t.register.upiTitle}</span>
                    <h3 style={{ fontSize: '1.4rem', marginBottom: 6 }}>
                      ₹{effectiveSite.fee}.00 — {t.register.upiAmountLabel}
                    </h3>
                    <p style={{ fontSize: '0.88rem', color: 'var(--muted)' }}>
                      {t.register.upiNote}
                    </p>

                    <div className="upiQrFrame">
                      <img src={site.qr_url || '/upi-qr.png'} alt="Official UPI Payment QR Code" />
                    </div>

                    <div className="upiMetaRow">
                      <span>{t.register.upiIdLabel}</span>
                      <strong>{effectiveSite.upi_id}</strong>
                      <button
                        type="button"
                        className="btn btnSecondary btnSm"
                        onClick={handleCopyUpi}
                      >
                        <Copy size={13} />
                      </button>
                    </div>

                    <div className="upiMetaRow">
                      <span>{t.register.nextIdLabel}</span>
                      <strong>{stats.next_registration_code}</strong>
                    </div>

                    <div className="upiMetaRow">
                      <span>{t.register.upiRefLabel}</span>
                      <strong>{clientPayRef}</strong>
                    </div>

                    <p
                      style={{
                        marginTop: 12,
                        fontSize: '0.82rem',
                        color: 'var(--muted)',
                        lineHeight: 1.5,
                      }}
                    >
                      <Info
                        size={14}
                        style={{ display: 'inline', verticalAlign: 'middle', marginRight: 5 }}
                      />
                      {t.register.privacyNote}
                    </p>
                  </aside>
                </div>
              )}
            </div>
          </section>

          {/* 7. VERIFICATION & PASS DOWNLOAD SECTION */}
          <section id="verify" className="section sectionMuted">
            <div className="wrap">
              <div className="grid2">
                {/* Official Registration Verification */}
                <div className="verifyCard" style={{ width: '100%', margin: 0 }}>
                  <span className="eyebrow">{t.verify.eyebrow}</span>
                  <h2 style={{ fontSize: '1.9rem', marginBottom: 8 }}>{t.verify.heading}</h2>
                  <p style={{ color: 'var(--muted)', marginBottom: 18 }}>{t.verify.sub}</p>

                  <form
                    className="verifyForm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      runVerificationLookup(verifyCodeInput);
                    }}
                  >
                    <input
                      value={verifyCodeInput}
                      onChange={(e) => setVerifyCodeInput(e.target.value.toUpperCase())}
                      placeholder={t.verify.placeholder}
                      style={{
                        flex: 1,
                        padding: '11px 14px',
                        borderRadius: 10,
                        border: '1px solid var(--border-strong)',
                        background: 'var(--input-bg)',
                      }}
                    />
                    <button type="submit" className="btn btnPrimary" disabled={verifyLoading}>
                      {verifyLoading ? t.verify.checking : t.verify.btn}
                    </button>
                  </form>

                  {verifyError && (
                    <div className="alertBox alertError" style={{ marginBottom: 14 }}>
                      {verifyError}
                    </div>
                  )}

                  {verifyChecked && verifyResult && (
                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: 'var(--bg-soft)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      {!verifyResult.valid ? (
                        <div>
                          <span className="verifyStatusBadge verifyStatusBadge--invalid">
                            {t.verify.invalidTitle}
                          </span>
                          <p style={{ fontSize: '0.92rem', color: 'var(--muted)' }}>
                            {t.verify.invalidDesc}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <span
                            className={`verifyStatusBadge verifyStatusBadge--${
                              verifyResult.payment_status === 'confirmed' ||
                              verifyResult.upi_paid
                                ? 'valid'
                                : verifyResult.payment_status === 'failed'
                                ? 'failed'
                                : 'pending'
                            }`}
                          >
                            {verifyResult.payment_status === 'confirmed' ||
                            verifyResult.upi_paid
                              ? t.verify.validTitle
                              : verifyResult.payment_status === 'failed'
                              ? t.verify.failedTitle
                              : t.verify.pendingTitle}
                          </span>
                          <div className="passFieldsGrid">
                            <div className="passField">
                              <small>{t.register.pass.passId}</small>
                              <strong>{verifyResult.registration_code}</strong>
                            </div>
                            <div className="passField">
                              <small>{t.register.pass.labels.name}</small>
                              <strong>{verifyResult.name}</strong>
                            </div>
                            <div className="passField">
                              <small>{t.register.pass.labels.institution}</small>
                              <strong>{verifyResult.institution}</strong>
                            </div>
                            <div className="passField">
                              <small>{t.register.pass.labels.tshirt}</small>
                              <strong>{verifyResult.t_shirt_size}</strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Printed Pass Retrieval */}
                <div id="pass" className="verifyCard" style={{ width: '100%', margin: 0 }}>
                  <span className="eyebrow">{t.register.pass.eyebrow}</span>
                  <h2 style={{ fontSize: '1.9rem', marginBottom: 8 }}>
                    {t.register.pass.title}
                  </h2>
                  <p style={{ color: 'var(--muted)', marginBottom: 18 }}>
                    {t.register.pass.sub}
                  </p>

                  <form onSubmit={handleLookupPass} className="formGrid">
                    <div className="field">
                      <label>{t.register.pass.phoneLabel}</label>
                      <input
                        value={lookupPhone}
                        onChange={(e) => setLookupPhone(e.target.value)}
                        placeholder={t.register.pass.phonePh}
                      />
                    </div>
                    <div className="field">
                      <label>{t.register.pass.dobLabel}</label>
                      <input
                        type="date"
                        value={lookupDob}
                        onChange={(e) => setLookupDob(e.target.value)}
                      />
                    </div>
                    <div className="field fieldFull">
                      <button type="submit" className="btn btnPrimary" disabled={lookupLoading}>
                        {lookupLoading
                          ? t.register.pass.searching
                          : t.register.pass.findBtn}
                      </button>
                    </div>
                  </form>

                  {lookupError && (
                    <div className="alertBox alertError" style={{ marginTop: 14 }}>
                      {lookupError}
                    </div>
                  )}
                </div>
              </div>

              {lookupPasses.length > 0 && (
                <div style={{ marginTop: 28 }}>
                  {lookupPasses.map((p) =>
                    renderPassCard(p, lookupQrs[p.registration_code] || ''),
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 8. SPONSORS (Logo + Name Only) */}
          {sponsors.length > 0 && (
            <section className="section">
              <div className="wrap">
                <div className="sectionHead">
                  <span className="eyebrow">{t.sponsors.eyebrow}</span>
                  <h2>{t.sponsors.heading}</h2>
                  <p>{t.sponsors.lead}</p>
                </div>
                <div className="sponsorGrid">
                  {sponsors.map((sp) => (
                    <div className="sponsorCard" key={sp.id}>
                      {sp.logo_url && (
                        <img src={sp.logo_url} alt={sp.name} className="sponsorLogo" />
                      )}
                      <div className="sponsorName">{sp.name}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 9. FAQ */}
          <section id="faq" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.faq.eyebrow}</span>
                <h2>{t.faq.heading}</h2>
                <p>{t.faq.lead}</p>
              </div>

              <div className="faqList">
                {t.faq.items.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div className="faqItem" key={item.q}>
                      <button
                        type="button"
                        className="faqTrigger"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          size={18}
                          style={{
                            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.2s ease',
                          }}
                        />
                      </button>
                      {isOpen && <div className="faqAnswer">{item.a}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 10. ORGANISING LEADERSHIP & CONTACT */}
          <section className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.leadership.eyebrow}</span>
                <h2>{t.leadership.heading}</h2>
                <p>{t.leadership.lead}</p>
              </div>

              <div className="grid2">
                <div className="card">
                  <span className="eyebrow">{t.leadership.founderRole}</span>
                  <h3>{effectiveSite.founder_name}</h3>
                  <p style={{ marginTop: 8 }}>
                    <Phone size={15} style={{ display: 'inline', marginRight: 6 }} />
                    <a href={`tel:${effectiveSite.founder_contact}`}>
                      {effectiveSite.founder_contact}
                    </a>
                  </p>
                </div>

                <div className="card">
                  <span className="eyebrow">{t.leadership.coordinatorRole}</span>
                  <h3>{effectiveSite.lead_coordinator_name}</h3>
                  <p style={{ marginTop: 8 }}>
                    <Phone size={15} style={{ display: 'inline', marginRight: 6 }} />
                    <a href={`tel:${effectiveSite.lead_coordinator_contact}`}>
                      {effectiveSite.lead_coordinator_contact}
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </section>
        </main>
      ) : (
        /* ADMIN DASHBOARD */
        <main className="adminShell">
          <div className="wrap">
            {!session ? (
              <div className="verifyCard" style={{ maxWidth: 460 }}>
                <span className="eyebrow">{t.admin.eyebrow}</span>
                <h1 style={{ fontSize: '2.1rem', marginBottom: 8 }}>{t.admin.heading}</h1>
                <p style={{ color: 'var(--muted)', marginBottom: 20 }}>{t.admin.sub}</p>

                {authError && <div className="alertBox alertError">{authError}</div>}

                <form
                  onSubmit={handleAdminLogin}
                  className="formGrid"
                  style={{ gridTemplateColumns: '1fr' }}
                >
                  <div className="field">
                    <label>{t.admin.email}</label>
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>{t.admin.password}</label>
                    <input
                      type="password"
                      required
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btnPrimary">
                    {t.admin.loginBtn}
                  </button>
                </form>
              </div>
            ) : !isAdminUser ? (
              <div className="verifyCard" style={{ maxWidth: 520 }}>
                <div className="alertBox alertError">{t.admin.noAdminRole}</div>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  onClick={() => supabase.auth.signOut()}
                >
                  <LogOut size={15} />
                  {t.admin.signOut}
                </button>
              </div>
            ) : (
              <div>
                <div className="adminToolbar">
                  <div>
                    <span className="eyebrow">{t.admin.secure}</span>
                    <h1 style={{ fontSize: '2rem' }}>{t.admin.heading}</h1>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`btn btnSm ${
                        adminTab === 'registrations' ? 'btnPrimary' : 'btnSecondary'
                      }`}
                      onClick={() => {
                        setAdminTab('registrations');
                        refreshAllData();
                      }}
                    >
                      {t.admin.tabs.registrations}
                    </button>
                    <button
                      type="button"
                      className={`btn btnSm ${
                        adminTab === 'sponsors' ? 'btnPrimary' : 'btnSecondary'
                      }`}
                      onClick={() => {
                        setAdminTab('sponsors');
                        refreshAllData();
                      }}
                    >
                      {t.admin.tabs.sponsors}
                    </button>
                    <button
                      type="button"
                      className={`btn btnSm ${
                        adminTab === 'content' ? 'btnPrimary' : 'btnSecondary'
                      }`}
                      onClick={() => {
                        setAdminTab('content');
                        refreshAllData();
                      }}
                    >
                      {t.admin.tabs.website}
                    </button>
                    <button
                      type="button"
                      className="btn btnSecondary btnSm"
                      onClick={async () => {
                        await refreshAllData();
                        showToast('Dashboard refreshed.');
                      }}
                    >
                      <RefreshCw size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btnSecondary btnSm"
                      onClick={() => supabase.auth.signOut()}
                    >
                      <LogOut size={15} />
                      {t.admin.signOut}
                    </button>
                  </div>
                </div>

                {schemaSyncPending && (
                  <div className="alertBox alertError" style={{ marginBottom: 18 }}>
                    Database update pending: Run <strong>supabase/schema.sql</strong> in{' '}
                    <a
                      href="https://supabase.com/dashboard/project/fhhkuhlrfajkynymvley/sql/new"
                      target="_blank"
                      rel="noreferrer"
                      style={{ textDecoration: 'underline', fontWeight: 800 }}
                    >
                      Supabase Dashboard → SQL Editor
                    </a>{' '}
                    so public Verify ID, Pass Downloads (Find Passes),{' '}
                    <code>payment_status</code>, <code>MY27-000001</code> IDs, and live
                    1,000-slot counting work for all visitors.
                  </div>
                )}

                {/* 5 Summary Stat Cards */}
                <div className="adminStats5">
                  <div className="statCard">
                    <span>{t.admin.stats.total}</span>
                    <strong>{adminCounts.total}</strong>
                  </div>
                  <div className="statCard">
                    <span>{t.admin.stats.confirmed}</span>
                    <strong style={{ color: 'var(--success)' }}>{adminCounts.confirmed}</strong>
                  </div>
                  <div className="statCard">
                    <span>{t.admin.stats.pending}</span>
                    <strong style={{ color: 'var(--warn)' }}>{adminCounts.pending}</strong>
                  </div>
                  <div className="statCard">
                    <span>{t.admin.stats.failed}</span>
                    <strong style={{ color: 'var(--danger)' }}>{adminCounts.failed}</strong>
                  </div>
                  <div className="statCard">
                    <span>{t.admin.stats.slots}</span>
                    <strong>{adminCounts.available}</strong>
                  </div>
                </div>

                {adminTab === 'registrations' && (
                  <div>
                    {/* Quick Verify ID Box */}
                    <div className="card" style={{ marginBottom: 18 }}>
                      <strong style={{ display: 'block', marginBottom: 10 }}>
                        {t.admin.verifyTitle}
                      </strong>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <input
                          value={adminVerifyInput}
                          onChange={(e) => setAdminVerifyInput(e.target.value.toUpperCase())}
                          placeholder={t.admin.verifyPh}
                          style={{
                            padding: '9px 12px',
                            borderRadius: 9,
                            border: '1px solid var(--border-strong)',
                            background: 'var(--input-bg)',
                            minWidth: 240,
                          }}
                        />
                        <button
                          type="button"
                          className="btn btnPrimary btnSm"
                          onClick={async () => {
                            const code = adminVerifyInput.trim().toUpperCase();
                            if (!code) return;
                            const { data, error } = await supabase.rpc(
                              'verify_registration_code',
                              { p_code: code },
                            );
                            if (!error && data) {
                              setAdminVerifyResult(data as VerifyResult);
                              return;
                            }
                            const found = adminRegs.find(
                              (r) => r.registration_code?.toUpperCase() === code,
                            );
                            setAdminVerifyResult(
                              found
                                ? {
                                    valid: true,
                                    registration_code: found.registration_code,
                                    name: found.name,
                                    institution_type: found.institution_type,
                                    institution: found.institution,
                                    course: found.course,
                                    district: found.district,
                                    t_shirt_size: found.t_shirt_size,
                                    upi_paid: found.upi_paid,
                                    payment_status: normalizeStatus(found),
                                    created_at: found.created_at,
                                  }
                                : { valid: false, registration_code: code },
                            );
                          }}
                        >
                          <QrCode size={15} />
                          {t.admin.verifyBtn}
                        </button>
                        {adminVerifyResult && (
                          <span
                            className={`verifyStatusBadge verifyStatusBadge--${
                              adminVerifyResult.valid
                                ? adminVerifyResult.payment_status === 'confirmed'
                                  ? 'valid'
                                  : adminVerifyResult.payment_status === 'failed'
                                  ? 'failed'
                                  : 'pending'
                                : 'invalid'
                            }`}
                            style={{ marginBottom: 0 }}
                          >
                            {adminVerifyResult.valid
                              ? `${adminVerifyResult.registration_code} — ${adminVerifyResult.name} (${adminVerifyResult.payment_status})`
                              : t.verify.invalidTitle}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Filters & Export Toolbar */}
                    <div className="adminToolbar">
                      <div className="adminFilters">
                        <div style={{ position: 'relative' }}>
                          <Search
                            size={15}
                            style={{
                              position: 'absolute',
                              left: 10,
                              top: 12,
                              color: 'var(--muted)',
                            }}
                          />
                          <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={t.admin.searchPh}
                            style={{ paddingLeft: 32 }}
                          />
                        </div>

                        <select
                          value={instFilter}
                          onChange={(e) => setInstFilter(e.target.value)}
                        >
                          <option value="ALL">{t.admin.allInstitutions}</option>
                          {institutionsList.map((inst) => (
                            <option key={inst} value={inst}>
                              {inst}
                            </option>
                          ))}
                        </select>

                        <select
                          value={statusFilter}
                          onChange={(e) =>
                            setStatusFilter(
                              e.target.value as 'ALL' | 'confirmed' | 'pending' | 'failed',
                            )
                          }
                        >
                          <option value="ALL">{t.admin.allStatuses}</option>
                          <option value="confirmed">{t.admin.btn.confirmed}</option>
                          <option value="pending">{t.admin.btn.pending}</option>
                          <option value="failed">{t.admin.btn.failed}</option>
                        </select>
                      </div>

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          onClick={handleExportCsv}
                        >
                          <Download size={14} />
                          {t.admin.exportCsv}
                        </button>
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          onClick={handleExportExcel}
                        >
                          <FileSpreadsheet size={14} />
                          {t.admin.exportExcel}
                        </button>
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          onClick={handleExportReport}
                        >
                          <FileText size={14} />
                          {t.admin.exportReport}
                        </button>
                      </div>
                    </div>

                    {/* Participant Table */}
                    <div className="tableWrap">
                      <table>
                        <thead>
                          <tr>
                            <th>{t.admin.cols.id}</th>
                            <th>{t.admin.cols.name}</th>
                            <th>{t.admin.cols.institution}</th>
                            <th>{t.admin.cols.course}</th>
                            <th>{t.admin.cols.tshirt}</th>
                            <th>{t.admin.cols.phone}</th>
                            <th>{t.admin.cols.utr}</th>
                            <th>{t.admin.cols.status}</th>
                            <th>{t.admin.cols.certificate}</th>
                            <th>{t.admin.cols.registeredAt}</th>
                            <th>{t.admin.cols.actions}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAdminRegs.map((r) => {
                            const st = normalizeStatus(r);
                            return (
                              <tr key={r.id}>
                                <td>
                                  <strong>
                                    {r.registration_code ||
                                      (st === 'failed' ? 'Not Issued' : 'Pending ID')}
                                  </strong>
                                </td>
                                <td>{r.name}</td>
                                <td>{r.institution}</td>
                                <td>{r.course}</td>
                                <td>{r.t_shirt_size}</td>
                                <td>{r.phone}</td>
                                <td>{r.payment_ref}</td>
                                <td>{renderStatusPill(st)}</td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btnGold btnSm"
                                    disabled={st !== 'confirmed' || !r.registration_code}
                                    title={
                                      st !== 'confirmed' || !r.registration_code
                                        ? 'Confirm payment first to generate Registration ID'
                                        : t.admin.btn.genCert
                                    }
                                    onClick={() => handleIssueCertificate(r)}
                                  >
                                    <Award size={14} />
                                    {r.certificate_issued
                                      ? t.admin.btn.issued
                                      : t.admin.btn.genCert}
                                  </button>
                                </td>
                                <td>
                                  {r.created_at
                                    ? new Date(r.created_at).toLocaleString()
                                    : '-'}
                                </td>
                                <td>
                                  <div style={{ display: 'flex', gap: 6 }}>
                                    <button
                                      type="button"
                                      className="btn btnSecondary btnSm"
                                      title={t.admin.btn.viewDetails}
                                      onClick={() => setDetailModalReg(r)}
                                    >
                                      <Eye size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btnPrimary btnSm"
                                      title={t.admin.btn.confirm}
                                      onClick={() => handleSetPaymentStatus(r, 'confirmed')}
                                    >
                                      ✓
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btnSecondary btnSm"
                                      title={t.admin.btn.edit}
                                      onClick={() => setEditModalReg({ ...r })}
                                    >
                                      <Edit3 size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btnDanger btnSm"
                                      title={t.admin.btn.delete}
                                      onClick={() => handleDeleteReg(r)}
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {adminTab === 'sponsors' && (
                  <div className="grid2">
                    <form className="card" onSubmit={handleSaveSponsor}>
                      <h3>{t.admin.sponsorForm.addTitle}</h3>
                      <div
                        className="formGrid"
                        style={{ gridTemplateColumns: '1fr', marginTop: 14 }}
                      >
                        <div className="field">
                          <label>{t.admin.sponsorForm.fields.name}</label>
                          <input
                            required
                            value={sponsorForm.name}
                            onChange={(e) =>
                              setSponsorForm({ ...sponsorForm, name: e.target.value })
                            }
                          />
                        </div>
                        <div className="field">
                          <label>{t.admin.sponsorForm.fields.category}</label>
                          <input
                            value={sponsorForm.category}
                            onChange={(e) =>
                              setSponsorForm({ ...sponsorForm, category: e.target.value })
                            }
                          />
                        </div>
                        <div className="field">
                          <label>{t.admin.sponsorForm.uploadTab}</label>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleSponsorLogoUpload}
                          />
                        </div>
                        <button type="submit" className="btn btnPrimary">
                          {t.admin.btn.saveSponsor}
                        </button>
                      </div>
                    </form>

                    <div className="card">
                      <h3>{t.admin.sponsorForm.recordsTitle}</h3>
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                          marginTop: 14,
                        }}
                      >
                        {adminSponsors.map((sp) => (
                          <div
                            key={sp.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 12,
                              padding: 12,
                              borderRadius: 10,
                              border: '1px solid var(--border)',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              {sp.logo_url && (
                                <img
                                  src={sp.logo_url}
                                  alt={sp.name}
                                  style={{ width: 48, height: 48, objectFit: 'contain' }}
                                />
                              )}
                              <strong>{sp.name}</strong>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                type="button"
                                className="btn btnSecondary btnSm"
                                onClick={async () => {
                                  const { error } = await supabase
                                    .from('sponsors')
                                    .update({ show_on_site: !sp.show_on_site })
                                    .eq('id', sp.id);
                                  if (error) {
                                    showToast(error.message);
                                    return;
                                  }
                                  await refreshAllData();
                                  showToast(t.admin.notices.sponsorUpdated);
                                }}
                              >
                                {sp.show_on_site ? t.admin.btn.hide : t.admin.btn.view}
                              </button>
                              <button
                                type="button"
                                className="btn btnDanger btnSm"
                                onClick={async () => {
                                  const { error } = await supabase
                                    .from('sponsors')
                                    .delete()
                                    .eq('id', sp.id);
                                  if (error) {
                                    showToast(error.message);
                                    return;
                                  }
                                  await refreshAllData();
                                  showToast(t.admin.notices.sponsorDeleted);
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {adminTab === 'content' && (
                  <form className="card" onSubmit={handleSaveSiteSettings}>
                    <h3>{t.admin.websiteTitle}</h3>
                    <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginTop: 6 }}>
                      {t.admin.websiteHelp}
                    </p>
                    <div className="formGrid" style={{ marginTop: 16 }}>
                      <div className="field">
                        <label>{t.admin.siteFields.title}</label>
                        <input
                          value={siteDraft.title}
                          onChange={(e) => setSiteDraft({ ...siteDraft, title: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>{t.admin.siteFields.tagline}</label>
                        <input
                          value={siteDraft.tagline}
                          onChange={(e) =>
                            setSiteDraft({ ...siteDraft, tagline: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label>{t.admin.siteFields.date}</label>
                        <input
                          value={siteDraft.date}
                          onChange={(e) =>
                            setSiteDraft({ ...siteDraft, date: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label>{t.admin.siteFields.time}</label>
                        <input
                          value={siteDraft.time}
                          onChange={(e) =>
                            setSiteDraft({ ...siteDraft, time: e.target.value })
                          }
                        />
                      </div>
                      <div className="field fieldFull">
                        <label>{t.admin.siteFields.venue}</label>
                        <input
                          value={siteDraft.venue}
                          onChange={(e) => setSiteDraft({ ...siteDraft, venue: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>{t.admin.siteFields.founder_name}</label>
                        <input
                          value={siteDraft.founder_name}
                          onChange={(e) =>
                            setSiteDraft({ ...siteDraft, founder_name: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label>{t.admin.siteFields.founder_contact}</label>
                        <input
                          value={siteDraft.founder_contact}
                          onChange={(e) =>
                            setSiteDraft({ ...siteDraft, founder_contact: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label>{t.admin.siteFields.lead_coordinator_name}</label>
                        <input
                          value={siteDraft.lead_coordinator_name}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              lead_coordinator_name: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="field">
                        <label>{t.admin.siteFields.lead_coordinator_contact}</label>
                        <input
                          value={siteDraft.lead_coordinator_contact}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              lead_coordinator_contact: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="field fieldFull">
                        <label>{t.admin.siteFields.about}</label>
                        <textarea
                          rows={3}
                          value={siteDraft.about}
                          onChange={(e) => setSiteDraft({ ...siteDraft, about: e.target.value })}
                        />
                      </div>
                    </div>
                    <button type="submit" className="btn btnPrimary" style={{ marginTop: 18 }}>
                      {t.admin.btn.saveSite}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </main>
      )}

      {/* Footer */}
      <footer className="footer noPrint">
        <div className="wrap">
          <div className="footerGrid">
            <div>
              <h4>{effectiveSite.organiser}</h4>
              <p>
                <strong>{effectiveSite.title}</strong>
                <br />
                "{effectiveSite.tagline}"
              </p>
              <p style={{ marginTop: 10 }}>
                {effectiveSite.date} • {effectiveSite.time}
                <br />
                {effectiveSite.venue}
              </p>
            </div>
            <div>
              <h4>{t.footer.quickLinks}</h4>
              <p>
                <a href="#gallery">{t.footer.links.gallery}</a>
                <br />
                <a href="#schedule">{t.footer.links.schedule}</a>
                <br />
                <a href="#verify">{t.footer.links.verify}</a>
                <br />
                <a href="#register">{t.footer.links.register}</a>
              </p>
            </div>
            <div>
              <h4>{t.footer.contactTitle}</h4>
              <p>
                {effectiveSite.contact_phone}
                <br />
                {effectiveSite.contact_email}
                <br />
                {t.footer.motto}
              </p>
            </div>
          </div>
          <div className="footerBottom">
            <span>{t.footer.notice}</span>
            <span>{t.hero.limitBanner}</span>
          </div>
        </div>
      </footer>

      {/* Image Lightbox */}
      {lightbox && (
        <div className="modalOverlay" onClick={() => setLightbox(null)}>
          <div className="lightboxCard" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.src} alt={lightbox.title} className="lightboxImg" />
            <div
              style={{
                padding: '18px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.35rem' }}>{lightbox.title}</h3>
                <p style={{ fontSize: '0.92rem', color: 'var(--muted)' }}>
                  {lightbox.caption}
                </p>
              </div>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => setLightbox(null)}
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin View Participant Details Modal */}
      {detailModalReg && (
        <div className="modalOverlay" onClick={() => setDetailModalReg(null)}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div>
                <span className="eyebrow">
                  {detailModalReg.registration_code || 'Pending Payment Verification'}
                </span>
                <h3 style={{ fontSize: '1.5rem' }}>{detailModalReg.name}</h3>
              </div>
              <button
                type="button"
                className="iconBtn"
                onClick={() => setDetailModalReg(null)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="passFieldsGrid">
              <div className="passField">
                <small>{t.admin.regFields.dob}</small>
                <strong>{detailModalReg.dob || '-'}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.gender}</small>
                <strong>{detailModalReg.gender}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.phone}</small>
                <strong>{detailModalReg.phone}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.email}</small>
                <strong>{detailModalReg.email || '-'}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.institution}</small>
                <strong>
                  {detailModalReg.institution} ({detailModalReg.institution_type || 'School'})
                </strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.course}</small>
                <strong>{detailModalReg.course}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.district}</small>
                <strong>{detailModalReg.district}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.t_shirt_size}</small>
                <strong>{detailModalReg.t_shirt_size}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.emergency}</small>
                <strong>{detailModalReg.emergency || '-'}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.guardian}</small>
                <strong>{detailModalReg.guardian}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.regFields.payment_ref}</small>
                <strong>{detailModalReg.payment_ref}</strong>
              </div>
              <div className="passField">
                <small>{t.admin.cols.status}</small>
                <div>{renderStatusPill(normalizeStatus(detailModalReg))}</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 20 }}>
              <button
                type="button"
                className="btn btnPrimary btnSm"
                onClick={() => handleSetPaymentStatus(detailModalReg, 'confirmed')}
              >
                {t.admin.btn.confirmed}
              </button>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => handleSetPaymentStatus(detailModalReg, 'pending')}
              >
                {t.admin.btn.pending}
              </button>
              <button
                type="button"
                className="btn btnDanger btnSm"
                onClick={() => handleSetPaymentStatus(detailModalReg, 'failed')}
              >
                {t.admin.btn.failed}
              </button>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => handleToggleTshirt(detailModalReg)}
              >
                {t.admin.cols.tshirtIssued}:{' '}
                {detailModalReg.t_shirt_distributed ? 'Yes' : 'No'}
              </button>
              <button
                type="button"
                className="btn btnGold btnSm"
                disabled={
                  normalizeStatus(detailModalReg) !== 'confirmed' ||
                  !detailModalReg.registration_code
                }
                onClick={() => handleIssueCertificate(detailModalReg)}
              >
                <Award size={14} />
                {t.admin.btn.genCert}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Modal */}
      {editModalReg && (
        <div className="modalOverlay" onClick={() => setEditModalReg(null)}>
          <form
            className="modalCard"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEditReg}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <h3>
                {t.admin.editParticipant}{' '}
                {editModalReg.registration_code || editModalReg.payment_ref}
              </h3>
              <button
                type="button"
                className="iconBtn"
                onClick={() => setEditModalReg(null)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="formGrid">
              <div className="field">
                <label>{t.admin.regFields.name}</label>
                <input
                  value={editModalReg.name}
                  onChange={(e) => setEditModalReg({ ...editModalReg, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t.admin.regFields.phone}</label>
                <input
                  value={editModalReg.phone}
                  onChange={(e) => setEditModalReg({ ...editModalReg, phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t.admin.regFields.institution}</label>
                <input
                  value={editModalReg.institution}
                  onChange={(e) =>
                    setEditModalReg({ ...editModalReg, institution: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>{t.admin.regFields.course}</label>
                <input
                  value={editModalReg.course}
                  onChange={(e) =>
                    setEditModalReg({ ...editModalReg, course: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>{t.admin.regFields.t_shirt_size}</label>
                <select
                  value={editModalReg.t_shirt_size}
                  onChange={(e) =>
                    setEditModalReg({ ...editModalReg, t_shirt_size: e.target.value })
                  }
                >
                  {TSHIRT_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>{t.admin.regFields.payment_status}</label>
                <select
                  value={normalizeStatus(editModalReg)}
                  onChange={(e) =>
                    setEditModalReg({
                      ...editModalReg,
                      payment_status: e.target.value,
                      upi_paid: e.target.value === 'confirmed',
                    })
                  }
                >
                  <option value="pending">{t.admin.btn.pending}</option>
                  <option value="confirmed">{t.admin.btn.confirmed}</option>
                  <option value="failed">{t.admin.btn.failed}</option>
                </select>
              </div>
              <div className="field fieldFull">
                <label>{t.admin.regFields.payment_ref}</label>
                <input
                  value={editModalReg.payment_ref}
                  onChange={(e) =>
                    setEditModalReg({
                      ...editModalReg,
                      payment_ref: e.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => setEditModalReg(null)}
              >
                {t.admin.btn.cancel}
              </button>
              <button type="submit" className="btn btnPrimary btnSm">
                {t.admin.btn.saveChanges}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
