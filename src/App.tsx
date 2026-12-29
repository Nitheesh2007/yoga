import { useEffect, useMemo, useState } from 'react';
import { supabase, configured } from './supabase';
import {
  Activity,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Handshake,
  HeartPulse,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Moon,
  Pause,
  Phone,
  Play,
  Printer,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Shirt,
  Sparkles,
  Sun,
  Ticket,
  Trash2,
  Upload,
  Users,
  Wind,
  X,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  COLLEGE_DEPARTMENTS,
  DISTRICT_OPTIONS,
  TSHIRT_SIZES,
} from './eventContent';
import { downloadPassPng, type PassEventMeta, type RegPass } from './passGenerator';
import {
  CLASS_LABELS_TA,
  COPY,
  DEFAULT_SITE_TA,
  DEPARTMENT_LABELS_TA,
  DISTRICT_LABELS_TA,
  GENDER_LABELS,
  type Lang,
} from './translations';

type ThemeMode = 'dark' | 'light';
type BreathPhase = 'inhale' | 'hold' | 'exhale';

type Site = {
  logo_url: string;
  title: string;
  tagline: string;
  organiser: string;
  date: string;
  time: string;
  venue: string;
  district: string;
  fee: string;
  target: string;
  about: string;
  inclusions: string;
  eligibility: string;
  contact_email: string;
  contact_phone: string;
  founder_name: string;
  founder_contact: string;
  lead_coordinator_name: string;
  lead_coordinator_contact: string;
  upi_id: string;
  qr_url: string;
  registration_open: string;
  tshirt_deadline: string;
};

type Sponsor = {
  id?: string;
  name: string;
  category: string;
  amount: number;
  contact_name: string;
  phone: string;
  email: string;
  status: string;
  notes: string;
  logo_url: string;
  show_on_site: boolean;
};

const FIXED_FEE = '450';
const FIXED_FEE_NUM = 450;

const defaults: Site = {
  logo_url: '/logo.jpg',
  title: 'MASS YOGA EVENT 2027',
  tagline: 'A collective celebration of yoga, discipline and wellbeing.',
  organiser: 'Namma Uzhavargal Foundation',
  date: 'Sunday, 7 February 2027',
  time: '7:00 AM – 9:30 AM',
  venue: 'Thamarai Matric Hr. Secondary School, Thamaraipalayam',
  district: 'Erode District, Tamil Nadu',
  fee: FIXED_FEE,
  target: '1000',
  about:
    'Join school students (Classes 4 to 12) and college students for a meaningful morning dedicated to yoga, health and positive habits.',
  inclusions: 'Event T-shirt • Refreshments • Participation Certificate',
  eligibility:
    'Open to school students (Classes 4 to 12) and college students. Parent/guardian consent is required for school minors.',
  contact_email: '',
  contact_phone: '',
  founder_name: '',
  founder_contact: '',
  lead_coordinator_name: '',
  lead_coordinator_contact: '',
  upi_id: 'nitheeshyuvaraj0@okhdfcbank',
  qr_url: '/upi-qr.png',
  registration_open: 'true',
  tshirt_deadline: '2027-01-20',
};

const blankSponsor: Sponsor = {
  name: '',
  category: 'Supporting Sponsor',
  amount: 0,
  contact_name: '',
  phone: '',
  email: '',
  status: 'Prospective',
  notes: '',
  logo_url: '',
  show_on_site: false,
};

const LOGO_MARKER = '\n__LOGO__:';

function normalizeSponsorRow(row: any): Sponsor {
  const rawNotes = String(row?.notes || '');
  const markerIdx = rawNotes.indexOf(LOGO_MARKER);
  const cleanNotes = markerIdx >= 0 ? rawNotes.slice(0, markerIdx) : rawNotes;
  const embeddedLogo =
    markerIdx >= 0 ? rawNotes.slice(markerIdx + LOGO_MARKER.length).trim() : '';
  const logoUrl = String(row?.logo_url || embeddedLogo || '');
  const showOnSite =
    typeof row?.show_on_site === 'boolean' ? row.show_on_site : row?.status === 'Confirmed';
  return {
    ...blankSponsor,
    ...row,
    notes: cleanNotes,
    logo_url: logoUrl,
    show_on_site: showOnSite,
  };
}

function isMissingSponsorColError(err: any) {
  const msg = String(err?.message || '').toLowerCase();
  return msg.includes('schema cache') || msg.includes('logo_url') || msg.includes('show_on_site');
}

const money = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n || 0);

const EVENT_TARGET_MS = new Date('2027-02-07T07:00:00+05:30').getTime();

function getCountdownParts() {
  const diff = Math.max(0, EVENT_TARGET_MS - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

const LEGACY_EN_TEXT: Partial<Record<keyof typeof DEFAULT_SITE_TA, string[]>> = {
  about: [
    'Join students from Classes 4 to 12 for a meaningful morning dedicated to yoga, health and positive habits.',
  ],
  eligibility: [
    'Open exclusively to students studying in Classes 4 to 12. Parent/guardian consent is required.',
  ],
};

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('yoga_lang');
    if (saved === 'ta' || saved === 'en') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('yoga_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
}

function App() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [showAdmin, setShowAdmin] = useState(
    () => window.location.hash === '#admin' || window.location.search.includes('admin')
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [showBackTop, setShowBackTop] = useState(false);
  const [countdown, setCountdown] = useState(getCountdownParts);
  const [breathRunning, setBreathRunning] = useState(true);
  const [breathPhase, setBreathPhase] = useState<BreathPhase>('inhale');

  const [site, setSite] = useState<Site>(defaults);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [regs, setRegs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState('overview');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [notice, setNotice] = useState('');
  const [sponsor, setSponsor] = useState<Sponsor>(blankSponsor);
  const [logoSource, setLogoSource] = useState<'upload' | 'link'>('upload');
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDeleteSponsorId, setConfirmDeleteSponsorId] = useState<string | null>(null);
  const [successCode, setSuccessCode] = useState('');
  const [latestPass, setLatestPass] = useState<RegPass | null>(null);
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupDob, setLookupDob] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupSubmitted, setLookupSubmitted] = useState(false);
  const [foundPasses, setFoundPasses] = useState<RegPass[]>([]);
  const [printPasses, setPrintPasses] = useState<RegPass[] | null>(null);
  const [editingReg, setEditingReg] = useState<any | null>(null);
  const [confirmDeleteRegId, setConfirmDeleteRegId] = useState<string | null>(null);
  const [regSearch, setRegSearch] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedKey, setCopiedKey] = useState<'upi' | 'code' | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; title: string; subtitle?: string } | null>(
    null
  );
  const [form, setForm] = useState({
    name: '',
    dob: '',
    gender: '',
    phone: '',
    email: '',
    institution_type: 'School' as 'School' | 'College',
    institution: '',
    course: '',
    custom_department: '',
    district: 'Erode',
    custom_district: '',
    guardian: '',
    emergency: '',
    payment_ref: '',
    t_shirt_size: '',
    consent: false,
  });

  const ready = configured;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#080908' : '#ffffff');
    try {
      localStorage.setItem('yoga_theme', theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
    document.title =
      lang === 'ta'
        ? 'மாபெரும் யோகா நிகழ்வு 2027 | நம்ம உழவர்கள் அறக்கட்டளை'
        : 'Mass Yoga Event 2027 | Namma Uzhavargal Foundation';
    try {
      localStorage.setItem('yoga_lang', lang);
    } catch {
      // Ignore storage access errors
    }
  }, [lang]);

  useEffect(() => {
    const id = setInterval(() => setCountdown(getCountdownParts()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  useEffect(() => {
    if (!breathRunning) return;
    let timer: ReturnType<typeof setTimeout>;
    const cycle = () => {
      setBreathPhase('inhale');
      timer = setTimeout(() => {
        setBreathPhase('hold');
        timer = setTimeout(() => {
          setBreathPhase('exhale');
          timer = setTimeout(cycle, 4000);
        }, 2000);
      }, 4000);
    };
    cycle();
    return () => clearTimeout(timer);
  }, [breathRunning]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
      setShowBackTop(window.scrollY > 480);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onAfterPrint = () => setPrintPasses(null);
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#admin') setShowAdmin(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (loading || showAdmin) return;
    const nodes = Array.from(document.querySelectorAll('.reveal'));
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [loading, showAdmin]);

  async function load() {
    if (!ready) {
      setLoading(false);
      return;
    }
    const [{ data: settings }, { data: sp }, { data: rr }, { data: user }] = await Promise.all([
      supabase.from('site_settings').select('data').eq('id', 1).maybeSingle(),
      supabase.from('sponsors').select('*').order('created_at', { ascending: false }),
      supabase.from('registrations').select('*').order('created_at', { ascending: false }),
      supabase.auth.getUser(),
    ]);
    if (settings?.data) setSite({ ...defaults, ...settings.data, fee: FIXED_FEE });
    setSponsors((sp || []).map(normalizeSponsorRow));
    setRegs(rr || []);
    if (user.user) {
      setSession(user.user);
      const { data: p } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.user.id)
        .maybeSingle();
      setIsAdmin(p?.role === 'admin');
    } else {
      setSession(null);
      setIsAdmin(false);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      setTimeout(load, 0);
    });
    return () => subscription.unsubscribe();
  }, []);

  const confirmedSponsors = useMemo(
    () => sponsors.filter((s) => s.status === 'Confirmed'),
    [sponsors]
  );

  const visibleSponsors = useMemo(
    () =>
      sponsors.filter(
        (s) => s.show_on_site === true || (s.show_on_site === undefined && s.status === 'Confirmed')
      ),
    [sponsors]
  );

  const confirmedSponsorValue = useMemo(
    () => confirmedSponsors.reduce((a, s) => a + Number(s.amount || 0), 0),
    [confirmedSponsors]
  );

  const verifiedPaymentsCount = useMemo(
    () => regs.filter((r) => r.upi_paid).length,
    [regs]
  );

  const filteredRegs = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    if (!q) return regs;
    return regs.filter((r) =>
      [r.registration_code, r.name, r.institution, r.course, r.phone, r.payment_ref, r.district]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [regs, regSearch]);

  const t = COPY[lang];

  function siteText(key: keyof typeof DEFAULT_SITE_TA): string {
    const val = String(site[key] || '').trim();
    if (lang === 'en') return val;
    if (
      !val ||
      val === defaults[key] ||
      LEGACY_EN_TEXT[key]?.includes(val) ||
      !/[\u0B80-\u0BFF]/.test(val)
    ) {
      return DEFAULT_SITE_TA[key];
    }
    return val;
  }

  function formatRegDateTime(iso?: string) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }

  const formattedDeadline = useMemo(() => {
    const d = new Date(`${site.tshirt_deadline || '2027-01-20'}T00:00:00`);
    return Number.isNaN(d.getTime())
      ? site.tshirt_deadline
      : d.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
  }, [site.tshirt_deadline, lang]);

  const logoSrc = site.logo_url || '/logo.jpg';
  const upiId = site.upi_id || 'nitheeshyuvaraj0@okhdfcbank';
  const registrationsOpen = site.registration_open === 'true';

  async function copyText(value: string, key: 'upi' | 'code') {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPass,
    });
    if (error) setNotice(error.message);
    else setNotice(t.admin.notices.signedIn);
  }

  async function saveSite() {
    const payload = { ...site, fee: FIXED_FEE };
    setSite(payload);
    const { error } = await supabase
      .from('site_settings')
      .upsert({ id: 1, data: payload, updated_at: new Date().toISOString() });
    setNotice(error ? error.message : t.admin.notices.siteUpdated);
  }

  function handleSponsorLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/png');
          setSponsor((prev) => ({ ...prev, logo_url: dataUrl }));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function saveSponsor() {
    setNotice('');
    if (!sponsor.name.trim()) {
      setNotice('Please enter the company / sponsor name.');
      return;
    }
    const cleanNotes = sponsor.notes.split(LOGO_MARKER)[0].trim();
    const cleanLogo = sponsor.logo_url.trim();
    const basePayload = {
      name: sponsor.name.trim(),
      category: sponsor.category.trim() || 'Supporting Sponsor',
      amount: Number(sponsor.amount || 0),
      contact_name: sponsor.contact_name.trim(),
      phone: sponsor.phone.trim(),
      email: sponsor.email.trim(),
      status: editing ? sponsor.status.trim() || 'Prospective' : 'Prospective',
      notes: cleanNotes,
    };
    const fullPayload = {
      ...basePayload,
      logo_url: cleanLogo,
      show_on_site: editing ? Boolean(sponsor.show_on_site) : false,
    };
    let result = editing
      ? await supabase.from('sponsors').update(fullPayload).eq('id', editing).select()
      : await supabase.from('sponsors').insert(fullPayload).select();

    if (result.error && isMissingSponsorColError(result.error)) {
      const legacyPayload = {
        ...basePayload,
        notes: cleanLogo ? `${cleanNotes}${LOGO_MARKER}${cleanLogo}` : cleanNotes,
      };
      result = editing
        ? await supabase.from('sponsors').update(legacyPayload).eq('id', editing).select()
        : await supabase.from('sponsors').insert(legacyPayload).select();
    }

    if (result.error) {
      setNotice(result.error.message);
      return;
    }
    if (!result.data || result.data.length === 0) {
      setNotice('Sponsor save failed: admin permission required.');
      return;
    }
    setSponsor(blankSponsor);
    setEditing(null);
    await load();
    setNotice(editing ? t.admin.notices.sponsorUpdated : t.admin.notices.sponsorSaved);
  }

  async function toggleSponsorView(s: Sponsor) {
    if (!s.id) return;
    setNotice('');
    const nextShow = !s.show_on_site;
    const nextStatus = nextShow ? 'Confirmed' : 'Prospective';
    let { data, error } = await supabase
      .from('sponsors')
      .update({
        show_on_site: nextShow,
        status: nextStatus,
      })
      .eq('id', s.id)
      .select();

    if (error && isMissingSponsorColError(error)) {
      const fallback = await supabase
        .from('sponsors')
        .update({ status: nextStatus })
        .eq('id', s.id)
        .select();
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      setNotice(error.message);
      return;
    }
    if (!data || data.length === 0) {
      setNotice('Update failed: admin permission required or sponsor not found.');
      return;
    }
    await load();
    setNotice(
      nextShow
        ? `"${s.name}" is now displayed on the public site.`
        : `"${s.name}" is now hidden from the public site.`
    );
  }

  async function removeSponsor(id: string) {
    setNotice('');
    const { data, error } = await supabase.from('sponsors').delete().eq('id', id).select();
    if (error) {
      setNotice(error.message);
      return;
    }
    if (!data || data.length === 0) {
      setNotice('Delete failed: admin permission required or sponsor not found.');
      return;
    }
    setConfirmDeleteSponsorId(null);
    if (editing === id) {
      setSponsor(blankSponsor);
      setEditing(null);
    }
    setNotice(t.admin.notices.sponsorDeleted);
    await load();
  }

  async function saveRegistration() {
    if (!editingReg) return;
    setNotice('');
    const {
      id,
      registration_code,
      created_at,
      name,
      dob,
      gender,
      phone,
      email,
      institution,
      course,
      district,
      guardian,
      emergency,
      payment_ref,
      t_shirt_size,
      parent_consent,
      upi_paid,
      t_shirt_distributed,
      certificate_issued,
    } = editingReg;
    const updatePayload = {
      name: String(name || '').trim(),
      dob: dob ? String(dob) : null,
      gender: String(gender || ''),
      phone: String(phone || '').trim(),
      email: String(email || '').trim(),
      institution: String(institution || '').trim(),
      course: String(course || '').trim(),
      district: String(district || '').trim(),
      guardian: String(guardian || '').trim(),
      emergency: String(emergency || '').trim(),
      payment_ref: String(payment_ref || '').trim(),
      t_shirt_size: String(t_shirt_size || ''),
      parent_consent: Boolean(parent_consent),
      upi_paid: Boolean(upi_paid),
      t_shirt_distributed: Boolean(t_shirt_distributed),
      certificate_issued: Boolean(certificate_issued),
    };
    const { data, error } = await supabase
      .from('registrations')
      .update(updatePayload)
      .eq('id', id)
      .select();
    if (error) {
      setNotice(error.message);
      return;
    }
    if (!data || data.length === 0) {
      setNotice('Update failed: admin permission required or registration record not found.');
      return;
    }
    setNotice(`${registration_code || ''} ${t.admin.notices.regUpdated}`.trim());
    setEditingReg(null);
    await load();
  }

  async function deleteRegistration(r: any) {
    setNotice('');
    const { data, error } = await supabase
      .from('registrations')
      .delete()
      .eq('id', r.id)
      .select();
    if (error) {
      setNotice(error.message);
      return;
    }
    if (!data || data.length === 0) {
      setNotice('Delete failed: admin permission required or registration already removed.');
      return;
    }
    setConfirmDeleteRegId(null);
    if (editingReg?.id === r.id) setEditingReg(null);
    setNotice(`${r.registration_code || r.name} ${t.admin.notices.regDeleted}`.trim());
    await load();
  }

  async function updateRegistrationFlag(
    r: any,
    field: 'upi_paid' | 't_shirt_distributed' | 'certificate_issued'
  ) {
    setNotice('');
    const { data, error } = await supabase
      .from('registrations')
      .update({ [field]: !r[field] })
      .eq('id', r.id)
      .select();
    const labels = {
      upi_paid: t.admin.cols.payment,
      t_shirt_distributed: t.admin.cols.tshirtIssued,
      certificate_issued: t.admin.cols.cert,
    };
    if (error) {
      setNotice(error.message);
      return;
    }
    if (!data || data.length === 0) {
      setNotice('Update failed: admin permission required or registration not found.');
      return;
    }
    setNotice(`${labels[field]} ${t.admin.notices.flagUpdated}`);
    await load();
  }

  const passMeta: PassEventMeta = {
    organiser: site.organiser || defaults.organiser,
    title: site.title || defaults.title,
    date: site.date || defaults.date,
    time: site.time || defaults.time,
    venue: site.venue || defaults.venue,
    district: site.district || defaults.district,
    logoUrl: logoSrc,
  };

  function triggerPrint(passes: RegPass[]) {
    setPrintPasses(passes);
    setTimeout(() => window.print(), 80);
  }

  async function downloadAllFoundPasses() {
    for (const p of foundPasses) {
      await downloadPassPng(p, passMeta);
      await new Promise((r) => setTimeout(r, 260));
    }
  }

  async function findPasses(e: React.FormEvent) {
    e.preventDefault();
    setLookupError('');
    setLookupSubmitted(false);
    if (!ready) {
      setLookupError(t.register.notConfiguredErr);
      return;
    }
    const cleanPhone = lookupPhone.trim();
    if (!cleanPhone && !lookupDob) {
      setLookupError(t.register.pass.needInput);
      return;
    }
    setLookupLoading(true);
    const { data, error } = await supabase.rpc('lookup_registration_passes', {
      p_phone: cleanPhone,
      p_dob: lookupDob || null,
    });
    setLookupLoading(false);
    setLookupSubmitted(true);
    if (error) {
      setLookupError(error.message);
      setFoundPasses([]);
      return;
    }
    setFoundPasses(Array.isArray(data) ? (data as RegPass[]) : []);
  }

  async function register(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    setSuccessCode('');
    setLatestPass(null);
    if (!ready) {
      setNotice(t.register.notConfiguredErr);
      return;
    }
    const resolvedCourse =
      form.institution_type === 'College' && form.course === 'Other'
        ? form.custom_department.trim()
        : form.course;
    const resolvedDistrict =
      form.district === 'Other' ? form.custom_district.trim() : form.district;
    const { data, error } = await supabase.rpc('submit_registration', {
      p_name: form.name,
      p_dob: form.dob || null,
      p_gender: form.gender,
      p_phone: form.phone,
      p_email: form.email,
      p_institution: form.institution,
      p_course: resolvedCourse,
      p_district: resolvedDistrict,
      p_guardian: form.guardian,
      p_emergency: form.emergency,
      p_payment_ref: form.payment_ref,
      p_t_shirt_size: form.t_shirt_size,
      p_parent_consent: form.consent,
    });
    if (error) {
      setNotice(error.message);
      return;
    }
    const generatedCode = String(data || '');
    setSuccessCode(generatedCode);
    setLatestPass({
      registration_code: generatedCode,
      name: form.name.trim(),
      dob: form.dob || null,
      gender: form.gender,
      phone: form.phone.trim(),
      institution: form.institution.trim(),
      course: resolvedCourse,
      district: resolvedDistrict,
      guardian: form.guardian.trim(),
      t_shirt_size: form.t_shirt_size,
      payment_ref: form.payment_ref.trim(),
      upi_paid: false,
      created_at: new Date().toISOString(),
    });
    setNotice(t.register.successMsg);
    setForm({
      name: '',
      dob: '',
      gender: '',
      phone: '',
      email: '',
      institution_type: 'School',
      institution: '',
      course: '',
      custom_department: '',
      district: 'Erode',
      custom_district: '',
      guardian: '',
      emergency: '',
      payment_ref: '',
      t_shirt_size: '',
      consent: false,
    });
  }

  function exportCsv() {
    const cols = [
      'registration_code',
      'created_at',
      'name',
      'dob',
      'gender',
      'phone',
      'email',
      'institution',
      'course',
      'district',
      'guardian',
      'emergency',
      't_shirt_size',
      'payment_ref',
      'upi_paid',
      't_shirt_distributed',
      'certificate_issued',
    ];
    const csv = [
      cols.join(','),
      ...regs.map((r) =>
        cols.map((k) => '"' + String(r[k] ?? '').replaceAll('"', '""') + '"').join(',')
      ),
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'mass-yoga-registrations.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (loading) return <main className="center">{t.loading}</main>;

  const navLinks: Array<[string, string]> = [
    ['#about', t.nav.about],
    ['#schedule', t.nav.schedule],
    ['#details', t.nav.details],
    ['#guidelines', t.nav.guidelines],
    ['#sponsors', t.nav.sponsors],
    ['#faq', t.nav.faq],
  ];

  function openAdminPortal() {
    setMenuOpen(false);
    setShowAdmin(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeAdminPortal() {
    setShowAdmin(false);
    if (window.location.hash === '#admin') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const breathLabels: Record<BreathPhase, string> = {
    inhale: t.about.breathPhases.inhale,
    hold: t.about.breathPhases.hold,
    exhale: t.about.breathPhases.exhale,
  };

  function renderPassCard(p: RegPass, key?: string) {
    return (
      <div className="passCard" key={key || p.registration_code}>
        <div className="passCardTop">
          <div className="passBrand">
            <img src={logoSrc} alt={siteText('organiser')} />
            <div>
              <small>{t.register.pass.passHeading}</small>
              <strong>{siteText('title')}</strong>
              <span className="muted tiny">
                {siteText('date')} · {siteText('time')} ({t.register.pass.reporting})
              </span>
            </div>
          </div>
          <div className="passIdPill">
            <small>{t.register.pass.passId}</small>
            <strong>{p.registration_code}</strong>
          </div>
        </div>

        <div className="passMetaGrid">
          <div>
            <small>{t.register.pass.labels.name}</small>
            <b>{p.name}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.tshirt}</small>
            <b>{p.t_shirt_size || '—'}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.institution}</small>
            <b>{p.institution}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.course}</small>
            <b>{p.course}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.phone}</small>
            <b>{p.phone}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.dob}</small>
            <b>{p.dob || '—'}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.district}</small>
            <b>{p.district || '—'}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.guardian}</small>
            <b>{p.guardian || '—'}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.utr}</small>
            <b>{p.payment_ref || '—'}</b>
          </div>
          <div>
            <small>{t.register.pass.labels.registeredAt}</small>
            <b>{formatRegDateTime(p.created_at)}</b>
          </div>
        </div>

        <div className="passFooterRow">
          <span className={`statusBadge ${p.upi_paid ? '' : 'pending'}`}>
            <CheckCircle2 size={13} />
            {p.upi_paid ? t.register.pass.verified : t.register.pass.pending}
          </span>
          <div className="passActions">
            <button
              type="button"
              className="goldbtn"
              style={{ padding: '8px 14px', fontSize: 12 }}
              onClick={() => downloadPassPng(p, passMeta)}
            >
              <Download size={14} /> {t.register.pass.downloadOne}
            </button>
            <button
              type="button"
              className="outline"
              onClick={() => triggerPrint([p])}
            >
              <Printer size={14} /> {t.register.pass.printOne}
            </button>
          </div>
        </div>

        <p className="muted tiny" style={{ margin: 0 }}>
          {siteText('venue')}, {siteText('district')} — {t.register.pass.note}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="scrollProgress" style={{ width: `${scrollPct}%` }} aria-hidden="true" />

      <header className="top">
        <a
          className="brand"
          href="#home"
          onClick={() => {
            if (showAdmin) closeAdminPortal();
          }}
        >
          <img
            className="logoimg"
            src={logoSrc}
            alt={`${siteText('organiser')} emblem`}
            title={t.hero.zoomHint}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setLightbox({
                src: logoSrc,
                title: siteText('organiser'),
                subtitle: t.hero.motto,
              });
            }}
          />
          <span>
            {siteText('organiser')}
            <small>{t.brandSub}</small>
          </span>
        </a>

        <div className="headerControls">
          {!showAdmin && (
            <nav className={`mainNav ${menuOpen ? 'open' : ''}`}>
              {navLinks.map(([href, label]) => (
                <a key={href} href={href} onClick={() => setMenuOpen(false)}>
                  {label}
                </a>
              ))}
              <a
                href="#register"
                className="navbtn mobileOnlyNavItem"
                onClick={() => setMenuOpen(false)}
              >
                {t.nav.register}
              </a>
              <button
                type="button"
                className="outline mobileOnlyNavItem"
                onClick={openAdminPortal}
              >
                {t.nav.admin}
              </button>
            </nav>
          )}

          <div className="headerActions">
            {showAdmin ? (
              <button type="button" className="outline" onClick={closeAdminPortal}>
                {t.admin.backToSite}
              </button>
            ) : (
              <>
                <a href="#register" className="navbtn">
                  {t.nav.register}
                </a>
                <button
                  type="button"
                  className="outline adminHeaderBtn"
                  onClick={openAdminPortal}
                >
                  {t.nav.admin}
                </button>
              </>
            )}

            <div className="langSwitch" role="group" aria-label="Language switcher">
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
              className="themeToggle"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? t.theme.footerToLight : t.theme.footerToDark}
              title={theme === 'dark' ? t.theme.footerToLight : t.theme.footerToDark}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === 'dark' ? t.theme.toLight : t.theme.toDark}</span>
            </button>

            {!showAdmin && (
              <button
                type="button"
                className="menuBtn"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            )}
          </div>
        </div>
      </header>

      {!showAdmin ? (
        <>

      <section className="hero" id="home">
        <div className="heroOrbitBg">
          <div className="heroAura" aria-hidden="true" />
          <svg className="heroRingOuter" viewBox="0 0 200 200" aria-hidden="true">
            <circle
              cx="100"
              cy="100"
              r="95"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="6 8"
            />
          </svg>
          <svg className="heroRingInner" viewBox="0 0 200 200" aria-hidden="true">
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="2 10"
            />
          </svg>
          <button
            type="button"
            className="heroEmblemBtn"
            onClick={() =>
              setLightbox({
                src: logoSrc,
                title: siteText('organiser'),
                subtitle: t.hero.motto,
              })
            }
            aria-label={t.hero.zoomHint}
            title={t.hero.zoomHint}
          >
            <img
              className="heroEmblem"
              src={logoSrc}
              alt={`${siteText('organiser')} Emblem`}
            />
          </button>
        </div>

        <div className="heroMotto">{t.hero.motto}</div>

        <div className="heroPills">
          <span className={`statusBadge ${registrationsOpen ? '' : 'closed'}`}>
            <CheckCircle2 size={14} />
            {registrationsOpen ? t.hero.openBadge : t.hero.closedBadge}
          </span>
          <span className="deadlineBadge">
            <Calendar size={14} /> {t.hero.deadlineLabel} {formattedDeadline}
          </span>
        </div>

        <div className="eyebrow">
          {siteText('organiser').toUpperCase()} {t.hero.presents}
        </div>
        <h1>{siteText('title')}</h1>
        <p className="tagline">{siteText('tagline')}</p>

        <div className="heroFacts">
          <span>
            <Calendar size={15} /> {siteText('date')}
          </span>
          <span>
            <Clock size={15} /> {siteText('time')} {t.hero.reporting}
          </span>
          <span>
            <MapPin size={15} /> {siteText('venue')}, {siteText('district')}
          </span>
        </div>

        <div className="heroActions">
          <a className="goldbtn" href="#register">
            {t.hero.ctaRegister} <ArrowUpRight size={17} />
          </a>
          <a className="outline" href="#schedule">
            {t.hero.ctaSchedule}
          </a>
          <a className="outline" href="#guidelines">
            {t.hero.ctaGuidelines}
          </a>
        </div>

        <div className="heroDock">
          <div className="countdownBar">
            <div className="countdownTitle">
              <small>{t.hero.countdownLabel}</small>
              <strong>
                {siteText('date')} · {siteText('time')}
              </strong>
            </div>
            <div className="countdownGrid">
              {[
                [t.hero.units[0], countdown.days],
                [t.hero.units[1], countdown.hours],
                [t.hero.units[2], countdown.minutes],
                [t.hero.units[3], countdown.seconds],
              ].map(([label, value]) => (
                <div className="countdownBox" key={String(label)}>
                  <strong>{String(value).padStart(2, '0')}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="heroStats">
            <div className="heroStatCard">
              <small>{t.hero.stats[0].label}</small>
              <strong>
                {site.target}
                {t.hero.stats[0].suffix}
              </strong>
              <span>{t.hero.stats[0].sub}</span>
            </div>
            <div className="heroStatCard">
              <small>{t.hero.stats[1].label}</small>
              <strong>{t.hero.stats[1].val}</strong>
              <span>{t.hero.stats[1].sub}</span>
            </div>
            <div className="heroStatCard">
              <small>{t.hero.stats[2].label}</small>
              <strong>{money(FIXED_FEE_NUM)}</strong>
              <span>{t.hero.stats[2].sub}</span>
            </div>
            <div className="heroStatCard">
              <small>{t.hero.stats[3].label}</small>
              <strong>{t.hero.stats[3].val}</strong>
              <span>{t.hero.stats[3].sub}</span>
            </div>
          </div>
        </div>

        <div className="heroNote">{t.hero.note}</div>
      </section>

      <main>
        <section className="section reveal" id="about">
          <div className="eyebrow">{t.about.eyebrow}</div>
          <h2>{t.about.heading}</h2>
          <p className="lead">{siteText('about')}</p>

          <div className="breathCard">
            <div className={`breathOrbWrap ${breathRunning ? breathPhase : ''}`}>
              <div className="breathOrbRing" />
              <div className="breathOrbCore">
                {breathRunning ? breathLabels[breathPhase] : t.about.breathPhases.paused}
              </div>
            </div>
            <div className="breathInfo">
              <h3>
                <Wind size={16} style={{ verticalAlign: '-2px', marginRight: 8, color: 'var(--gold)' }} />
                {t.about.breathTitle}
              </h3>
              <p>{t.about.breathDesc}</p>
            </div>
            <button
              type="button"
              className="outline"
              onClick={() => setBreathRunning((prev) => !prev)}
            >
              {breathRunning ? <Pause size={15} /> : <Play size={15} />}
              {breathRunning ? t.about.pauseBtn : t.about.resumeBtn}
            </button>
          </div>

          <div className="featuregrid">
            <article>
              <div className="featureIconWrap">
                <Activity size={22} />
              </div>
              <h3>{t.about.cards[0].title}</h3>
              <p>{t.about.cards[0].body}</p>
            </article>
            <article>
              <div className="featureIconWrap">
                <Users size={22} />
              </div>
              <h3>{t.about.cards[1].title}</h3>
              <p>{siteText('eligibility')}</p>
            </article>
            <article>
              <div className="featureIconWrap">
                <Shirt size={22} />
              </div>
              <h3>{t.about.cards[2].title}</h3>
              <p>
                {siteText('inclusions')}
                {t.about.cards[2].suffix}
              </p>
            </article>
            <article>
              <div className="featureIconWrap">
                <HeartPulse size={22} />
              </div>
              <h3>{t.about.cards[3].title}</h3>
              <p>{t.about.cards[3].body}</p>
            </article>
            <article>
              <div className="featureIconWrap">
                <Sparkles size={22} />
              </div>
              <h3>{t.about.cards[4].title}</h3>
              <p>{t.about.cards[4].body}</p>
            </article>
            <article>
              <div className="featureIconWrap">
                <ShieldCheck size={22} />
              </div>
              <h3>{t.about.cards[5].title}</h3>
              <p>{t.about.cards[5].body}</p>
            </article>
          </div>
        </section>

        <section className="band reveal" id="schedule">
          <div className="bandInner">
            <div className="eyebrow">{t.schedule.eyebrow}</div>
            <h2>
              {t.schedule.heading} ({siteText('time')})
            </h2>
            <p className="lead">{t.schedule.lead}</p>
            <div className="timeline">
              {t.schedule.items.map((item) => (
                <div className="timelineItem" key={item.time}>
                  <div className="timelineTime">
                    <Clock size={15} /> {item.time}
                  </div>
                  <div className="timelineBody">
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="details reveal" id="details">
          <div>
            <div className="eyebrow">{t.details.eyebrow}</div>
            <h2>{t.details.heading}</h2>
            <p className="lead">{t.details.lead}</p>
            <dl>
              <dt>{t.details.labels.organiser}</dt>
              <dd>{siteText('organiser')}</dd>
              <dt>{t.details.labels.date}</dt>
              <dd>{siteText('date')}</dd>
              <dt>{t.details.labels.time}</dt>
              <dd>
                {siteText('time')}
                {t.details.labels.timeValSuffix}
              </dd>
              <dt>{t.details.labels.venue}</dt>
              <dd>
                {siteText('venue')}, {siteText('district')}
              </dd>
              <dt>{t.details.labels.eligibility}</dt>
              <dd>{t.details.labels.eligibilityVal}</dd>
              <dt>{t.details.labels.fee}</dt>
              <dd>
                {money(FIXED_FEE_NUM)}
                {t.details.labels.feeValSuffix}
              </dd>
              <dt>{t.details.labels.deadline}</dt>
              <dd>{formattedDeadline}</dd>
              <dt>{t.details.labels.target}</dt>
              <dd>
                {site.target}
                {t.details.labels.targetSuffix}
              </dd>
              <dt>{t.details.labels.status}</dt>
              <dd>{registrationsOpen ? t.details.labels.open : t.details.labels.closed}</dd>
              {(site.contact_email || site.contact_phone) && (
                <>
                  <dt>{t.details.labels.helpdesk}</dt>
                  <dd>{[site.contact_phone, site.contact_email].filter(Boolean).join(' · ')}</dd>
                </>
              )}
            </dl>

            <div className="sizeGuideBox">
              <h3>{t.details.sizeGuideTitle}</h3>
              <div className="sizeGuideGrid">
                {t.details.sizeGuide.map((item) => (
                  <div className="sizeGuideItem" key={item.size}>
                    <b>{item.size}</b>
                    <small>{item.note}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="feeCard">
            <span className="eyebrowLabel">{t.details.feeEyebrow}</span>
            <strong className="priceTag">{money(FIXED_FEE_NUM)}</strong>
            <p>{siteText('inclusions')}</p>
            <ul className="kitList">
              {t.details.kitItems.map((item) => (
                <li key={item}>
                  <Check size={16} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <a className="goldbtn" href="#register">
              {t.details.feeCta} <ArrowUpRight size={16} />
            </a>
          </div>
        </section>

        <section className="band reveal" id="guidelines">
          <div className="bandInner">
            <div className="eyebrow">{t.guidelines.eyebrow}</div>
            <h2>{t.guidelines.heading}</h2>
            <p className="lead">{t.guidelines.lead}</p>
            <div className="guidelinesGrid">
              <div className="guidelineCard">
                <div className="guidelineHead">
                  <CheckCircle2 size={22} />
                  <h3>{t.guidelines.bringTitle}</h3>
                </div>
                <ul className="checkList">
                  {t.guidelines.bringItems.map((item) => (
                    <li key={item}>
                      <Check size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="guidelineCard">
                <div className="guidelineHead">
                  <ShieldCheck size={22} />
                  <h3>{t.guidelines.safetyTitle}</h3>
                </div>
                <ul className="checkList">
                  {t.guidelines.safetyItems.map((item) => (
                    <li key={item}>
                      <Check size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="section sponsorSection reveal" id="sponsors">
          <div className="eyebrow">{t.sponsors.eyebrow}</div>
          <h2>{t.sponsors.heading}</h2>
          <p className="lead">{t.sponsors.lead}</p>
          <div className="sponsorTiles">
            {visibleSponsors.length ? (
              visibleSponsors.map((s) => (
                <div className="sponsorTile" key={s.id}>
                  {s.logo_url ? (
                    <button
                      type="button"
                      className="sponsorLogoBtn"
                      onClick={() =>
                        setLightbox({
                          src: s.logo_url,
                          title: s.name,
                          subtitle: t.sponsors.lightboxSub,
                        })
                      }
                      aria-label={s.name}
                      title={t.hero.zoomHint}
                    >
                      <img
                        className="sponsorTileLogo"
                        src={s.logo_url}
                        alt={`${s.name} logo`}
                      />
                    </button>
                  ) : (
                    <Handshake size={32} />
                  )}
                  <b>{s.name}</b>
                </div>
              ))
            ) : (
              <p className="muted">{t.sponsors.empty}</p>
            )}
          </div>
        </section>

        <section className="band reveal" id="faq">
          <div className="bandInner">
            <div className="faqLayout">
              <div className="faqIntro">
                <div className="eyebrow">{t.faq.eyebrow}</div>
                <h2>{t.faq.heading}</h2>
                <p className="lead">{t.faq.lead}</p>
              </div>
              <div className="faqList">
                {t.faq.items.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div className={`faqItem ${isOpen ? 'open' : ''}`} key={item.q}>
                      <button
                        type="button"
                        className="faqTrigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                      >
                        <span>{item.q}</span>
                        <ChevronDown size={18} />
                      </button>
                      {isOpen && <p className="faqAnswer">{item.a}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="registerWrap reveal" id="register">
          <div className="registerInner">
            <div className="stepsGrid">
              {t.register.steps.map((item) => (
                <div className="stepCard" key={item.step}>
                  <span className="stepNum">
                    {t.register.stepLabel} {item.step}
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              ))}
            </div>

            <div className="registerSection">
              <div>
                <div className="eyebrow">{t.register.eyebrow}</div>
                <h2>{t.register.heading}</h2>
                <p>
                  {t.register.introPrefix} <strong>{money(FIXED_FEE_NUM)}</strong>.{' '}
                  {t.register.introDeadline} <strong>{formattedDeadline}</strong>.
                </p>

                <div className="paymentBox">
                  <b>{t.register.upiTitle}</b>
                  <p>
                    {t.register.upiFee} {money(FIXED_FEE_NUM)}
                  </p>
                  <img
                    className="qr zoomableImg"
                    src={site.qr_url || '/upi-qr.png'}
                    alt="Nitheesh Yuvaraj UPI payment QR code"
                    title={t.hero.zoomHint}
                    onClick={() =>
                      setLightbox({
                        src: site.qr_url || '/upi-qr.png',
                        title: t.register.upiTitle,
                        subtitle: `${upiId} · ₹450`,
                      })
                    }
                  />
                  <p>
                    {t.register.upiIdLabel} <strong>{upiId}</strong>
                  </p>
                  <p className="payAmount">
                    {t.register.upiAmountLabel} <strong>{money(FIXED_FEE_NUM)}</strong>
                  </p>
                  <div className="paymentActions">
                    <button
                      type="button"
                      className="outline"
                      onClick={() => copyText(upiId, 'upi')}
                    >
                      <Copy size={14} />
                      {copiedKey === 'upi' ? t.register.copiedUpi : t.register.copyUpi}
                    </button>
                  </div>
                  <small>{t.register.upiNote}</small>
                </div>
              </div>

              <form className="regForm" onSubmit={register}>
                <div className="formSectionTitle">{t.register.sec1}</div>
                <div className="formgrid">
                  <label>
                    {t.register.fields.name}
                    <input
                      required
                      placeholder={t.register.fields.namePh}
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </label>
                  <label>
                    {t.register.fields.dob}
                    <input
                      required
                      type="date"
                      value={form.dob}
                      onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    />
                  </label>
                  <label>
                    {t.register.fields.gender}
                    <select
                      required
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    >
                      <option value="">{t.register.fields.genderSelect}</option>
                      {GENDER_LABELS[lang].map((g) => (
                        <option key={g.value} value={g.value}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t.register.fields.phone}
                    <input
                      required
                      placeholder={t.register.fields.phonePh}
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </label>
                  <label>
                    {t.register.fields.email}
                    <input
                      type="email"
                      placeholder={t.register.fields.emailPh}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </label>
                  <label>
                    {t.register.fields.tshirt}
                    <select
                      required
                      value={form.t_shirt_size}
                      onChange={(e) => setForm({ ...form, t_shirt_size: e.target.value })}
                    >
                      <option value="">{t.register.fields.tshirtSelect}</option>
                      {TSHIRT_SIZES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="formSectionTitle">{t.register.sec2}</div>
                <div className="formgrid">
                  <label>
                    {t.register.fields.instType}
                    <select
                      required
                      value={form.institution_type}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          institution_type: e.target.value as 'School' | 'College',
                          institution: '',
                          course: '',
                          custom_department: '',
                        })
                      }
                    >
                      <option value="School">{t.register.fields.instSchoolOpt}</option>
                      <option value="College">{t.register.fields.instCollegeOpt}</option>
                    </select>
                  </label>
                  <label>
                    {form.institution_type === 'College'
                      ? t.register.fields.collegeName
                      : t.register.fields.schoolName}
                    <input
                      required
                      placeholder={
                        form.institution_type === 'College'
                          ? t.register.fields.collegePh
                          : t.register.fields.schoolPh
                      }
                      value={form.institution}
                      onChange={(e) => setForm({ ...form, institution: e.target.value })}
                    />
                  </label>
                  {form.institution_type === 'College' ? (
                    <>
                      <label>
                        {t.register.fields.dept}
                        <select
                          required
                          value={form.course}
                          onChange={(e) =>
                            setForm({ ...form, course: e.target.value, custom_department: '' })
                          }
                        >
                          <option value="">{t.register.fields.deptSelect}</option>
                          {COLLEGE_DEPARTMENTS.map((v) => (
                            <option key={v} value={v}>
                              {lang === 'ta' ? DEPARTMENT_LABELS_TA[v] || v : v}
                            </option>
                          ))}
                        </select>
                      </label>
                      {form.course === 'Other' && (
                        <label>
                          {t.register.fields.customDept}
                          <input
                            required
                            placeholder={t.register.fields.customDeptPh}
                            value={form.custom_department}
                            onChange={(e) =>
                              setForm({ ...form, custom_department: e.target.value })
                            }
                          />
                        </label>
                      )}
                    </>
                  ) : (
                    <label>
                      {t.register.fields.classLabel}
                      <select
                        required
                        value={form.course}
                        onChange={(e) => setForm({ ...form, course: e.target.value })}
                      >
                        <option value="">{t.register.fields.classSelect}</option>
                        {CLASS_OPTIONS.map((v) => (
                          <option key={v} value={v}>
                            {lang === 'ta' ? CLASS_LABELS_TA[v] || v : v}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    {t.register.fields.district}
                    <select
                      required
                      value={form.district}
                      onChange={(e) =>
                        setForm({ ...form, district: e.target.value, custom_district: '' })
                      }
                    >
                      <option value="">{t.register.fields.districtSelect}</option>
                      {DISTRICT_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {lang === 'ta' ? DISTRICT_LABELS_TA[v] || v : v}
                        </option>
                      ))}
                    </select>
                  </label>
                  {form.district === 'Other' && (
                    <label>
                      {t.register.fields.customDistrict}
                      <input
                        required
                        placeholder={t.register.fields.customDistrictPh}
                        value={form.custom_district}
                        onChange={(e) => setForm({ ...form, custom_district: e.target.value })}
                      />
                    </label>
                  )}
                </div>

                <div className="formSectionTitle">{t.register.sec3}</div>
                <div className="formgrid">
                  <label>
                    {t.register.fields.guardian}
                    <input
                      required
                      placeholder={t.register.fields.guardianPh}
                      value={form.guardian}
                      onChange={(e) => setForm({ ...form, guardian: e.target.value })}
                    />
                  </label>
                  <label>
                    {t.register.fields.emergency}
                    <input
                      required
                      placeholder={t.register.fields.emergencyPh}
                      value={form.emergency}
                      onChange={(e) => setForm({ ...form, emergency: e.target.value })}
                    />
                  </label>
                  <label style={{ gridColumn: '1 / -1' }}>
                    {t.register.fields.utr}
                    <input
                      required
                      placeholder={t.register.fields.utrPh}
                      value={form.payment_ref}
                      onChange={(e) => setForm({ ...form, payment_ref: e.target.value })}
                    />
                  </label>
                </div>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.consent}
                    onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                    required
                  />
                  <span>{t.register.consent}</span>
                </label>

                <button className="goldbtn" disabled={!registrationsOpen}>
                  {registrationsOpen ? t.register.submitOpen : t.register.submitClosed}
                </button>

                {successCode && (
                  <div className="successCode">
                    <div className="successCodeHead">
                      <div>
                        <b>{t.register.successTitle}</b>
                        <br />
                        <strong>{successCode}</strong>
                      </div>
                      <button
                        type="button"
                        className="outline"
                        onClick={() => copyText(successCode, 'code')}
                      >
                        <Copy size={14} />
                        {copiedKey === 'code' ? t.register.copiedId : t.register.copyId}
                      </button>
                    </div>
                    <span>{t.register.successNote}</span>
                  </div>
                )}

                {latestPass && renderPassCard(latestPass, 'latest-pass')}

                <p className="muted tiny">{t.register.privacyNote}</p>
              </form>
            </div>

            <div className="passSection" id="pass">
              <div className="passLookupCard">
                <div className="eyebrow">
                  <Ticket size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                  {t.register.pass.eyebrow}
                </div>
                <h3 style={{ font: "800 24px 'Plus Jakarta Sans', sans-serif", margin: '8px 0 8px' }}>
                  {t.register.pass.title}
                </h3>
                <p className="lead" style={{ fontSize: 14 }}>
                  {t.register.pass.sub}
                </p>

                <form className="passLookupForm" onSubmit={findPasses}>
                  <label>
                    {t.register.pass.phoneLabel}
                    <input
                      type="tel"
                      placeholder={t.register.pass.phonePh}
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value)}
                    />
                  </label>
                  <label>
                    {t.register.pass.dobLabel}
                    <input
                      type="date"
                      value={lookupDob}
                      onChange={(e) => setLookupDob(e.target.value)}
                    />
                  </label>
                  <button type="submit" className="goldbtn" disabled={lookupLoading}>
                    <Search size={15} />
                    {lookupLoading ? t.register.pass.searching : t.register.pass.findBtn}
                  </button>
                  {(lookupPhone || lookupDob || lookupSubmitted) && (
                    <button
                      type="button"
                      className="outline"
                      onClick={() => {
                        setLookupPhone('');
                        setLookupDob('');
                        setFoundPasses([]);
                        setLookupError('');
                        setLookupSubmitted(false);
                      }}
                    >
                      {t.register.pass.clearBtn}
                    </button>
                  )}
                </form>

                {lookupError && <p className="notice">{lookupError}</p>}

                {lookupSubmitted && !lookupError && (
                  <>
                    {foundPasses.length > 0 ? (
                      <>
                        <div className="passResultsBar">
                          <strong>
                            {foundPasses.length}{' '}
                            {foundPasses.length === 1
                              ? t.register.pass.foundSingle
                              : t.register.pass.foundCount}
                          </strong>
                          <div className="passActions">
                            {foundPasses.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  className="goldbtn"
                                  style={{ padding: '9px 16px', fontSize: 12.5 }}
                                  onClick={downloadAllFoundPasses}
                                >
                                  <Download size={15} /> {t.register.pass.downloadAll} (
                                  {foundPasses.length})
                                </button>
                                <button
                                  type="button"
                                  className="outline"
                                  onClick={() => triggerPrint(foundPasses)}
                                >
                                  <Printer size={15} /> {t.register.pass.printAll}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="passGrid">
                          {foundPasses.map((p) => renderPassCard(p, p.registration_code))}
                        </div>
                      </>
                    ) : (
                      <p className="muted" style={{ marginTop: 18 }}>
                        {t.register.pass.noMatches}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="band reveal" id="leadership">
          <div className="bandInner">
            <div className="eyebrow">{t.leadership.eyebrow}</div>
            <h2>{t.leadership.heading}</h2>
            <p className="lead">{t.leadership.lead}</p>
            <div className="leadershipGrid">
              {[
                {
                  role: t.leadership.founderRole,
                  name: site.founder_name,
                  contact: site.founder_contact,
                },
                {
                  role: t.leadership.coordinatorRole,
                  name: site.lead_coordinator_name,
                  contact: site.lead_coordinator_contact,
                },
              ].map((person) => {
                const contactVal = person.contact.trim();
                const isEmail = contactVal.includes('@');
                const href = contactVal
                  ? isEmail
                    ? `mailto:${contactVal}`
                    : `tel:${contactVal.replaceAll(/\s+/g, '')}`
                  : '';
                return (
                  <div className="leaderCard" key={person.role}>
                    <span className="leaderRole">
                      <Users size={13} /> {person.role}
                    </span>
                    <h3>{person.name.trim() || person.role}</h3>
                    <p className="leaderOrg">{t.leadership.org}</p>
                    {contactVal ? (
                      <a className="leaderContact" href={href}>
                        {isEmail ? <Mail size={15} /> : <Phone size={15} />}
                        <span>{contactVal}</span>
                      </a>
                    ) : (
                      <span className="leaderContact muted">
                        <Phone size={15} />
                        <span>{t.leadership.notSet}</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="footerGrid">
          <div>
            <div className="footerBrandRow">
              <img
                className="footerBrandLogo"
                src={logoSrc}
                alt={`${siteText('organiser')} emblem`}
                title={t.hero.zoomHint}
                onClick={() =>
                  setLightbox({
                    src: logoSrc,
                    title: siteText('organiser'),
                    subtitle: t.hero.motto,
                  })
                }
              />
              <div>
                <h4 style={{ marginBottom: 2 }}>{siteText('organiser')}</h4>
                <small style={{ color: 'var(--emerald)', fontWeight: 700 }}>
                  {t.footer.motto}
                </small>
              </div>
            </div>
            <p>
              <strong>{siteText('title')}</strong> — {siteText('tagline')}
            </p>
            <p>
              {siteText('date')} · {siteText('time')}
            </p>
            <p>
              {siteText('venue')}, {siteText('district')}
            </p>
          </div>
          <div>
            <h4>{t.footer.quickLinks}</h4>
            <div className="footerLinks">
              <a href="#about">{t.footer.links.about}</a>
              <a href="#schedule">{t.footer.links.schedule}</a>
              <a href="#details">{t.footer.links.details}</a>
              <a href="#guidelines">{t.footer.links.guidelines}</a>
              <a href="#faq">{t.footer.links.faq}</a>
              <a href="#register">{t.footer.links.register}</a>
              <a href="#leadership">{t.footer.links.leadership}</a>
            </div>
          </div>
          <div>
            <h4>{t.footer.contactTitle}</h4>
            <p>
              {site.contact_email || site.contact_phone
                ? [site.contact_phone, site.contact_email].filter(Boolean).join(' · ')
                : t.footer.contactEmpty}
            </p>
            <p>{t.footer.notice}</p>
          </div>
        </div>
        <div className="footerBottom">
          <span>
            {siteText('organiser')} · {siteText('title')}
          </span>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="langSwitch" role="group" aria-label="Language switcher">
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
              className="themeToggle"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? t.theme.footerToLight : t.theme.footerToDark}</span>
            </button>
          </div>
        </div>
      </footer>

      {showBackTop && (
        <button
          type="button"
          className="backTop"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
        >
          <ArrowUp size={15} /> {t.footer.topBtn}
        </button>
      )}

      <div className="mobileQuickBar" role="navigation" aria-label="Quick actions">
        <a className="outline" href="#schedule">
          {t.nav.schedule}
        </a>
        <a className="outline" href="#details">
          {t.nav.details}
        </a>
        <a className="goldbtn" href="#register">
          {t.hero.ctaRegister} · ₹450
        </a>
      </div>
        </>
      ) : (
        <section className="adminArea" id="admin">
        <div className="adminHead">
          <div>
            <div className="eyebrow">{t.admin.eyebrow}</div>
            <h2>{t.admin.heading}</h2>
            <p>{t.admin.sub}</p>
          </div>
          <span className="secure">
            <ShieldCheck size={16} /> {t.admin.secure}
          </span>
        </div>

        {!ready && <div className="warning">{t.admin.notConfigured}</div>}

        {!session ? (
          <form className="login" onSubmit={login}>
            <label>
              {t.admin.email}
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </label>
            <label>
              {t.admin.password}
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                required
              />
            </label>
            <button className="goldbtn" disabled={!ready}>
              {t.admin.loginBtn}
            </button>
          </form>
        ) : !isAdmin ? (
          <div className="warning">
            <span>{t.admin.noAdminRole}</span>
            <button className="outline" onClick={() => supabase.auth.signOut()}>
              {t.admin.signOut}
            </button>
          </div>
        ) : (
          <>
            <div className="adminToolbar">
              <div className="tabs">
                {[
                  ['overview', t.admin.tabs.overview],
                  ['registrations', t.admin.tabs.registrations],
                  ['sponsors', t.admin.tabs.sponsors],
                  ['website', t.admin.tabs.website],
                ].map(([v, l]) => (
                  <button
                    className={tab === v ? 'active' : ''}
                    onClick={() => setTab(v)}
                    key={v}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <button className="outline" onClick={() => supabase.auth.signOut()}>
                <LogOut size={15} /> {t.admin.signOut}
              </button>
            </div>
            {notice && <p className="notice">{notice}</p>}

            {tab === 'overview' && (
              <div className="stats">
                <div>
                  <Users />
                  <small>{t.admin.stats.regs}</small>
                  <strong>{regs.length}</strong>
                </div>
                <div>
                  <Activity />
                  <small>{t.admin.stats.payments}</small>
                  <strong>
                    {verifiedPaymentsCount} / {regs.filter((r) => r.payment_ref).length}
                  </strong>
                </div>
                <div>
                  <Handshake />
                  <small>{t.admin.stats.sponsorVal}</small>
                  <strong>{money(confirmedSponsorValue)}</strong>
                </div>
                <div>
                  <Settings />
                  <small>{t.admin.stats.target}</small>
                  <strong>{site.target}</strong>
                </div>
              </div>
            )}

            {tab === 'registrations' && (
              <>
                <div className="sizeSummary">
                  <b>{t.admin.sizeSummaryTitle}</b>
                  {TSHIRT_SIZES.map((size) => (
                    <span key={size}>
                      {size}: <strong>{regs.filter((r) => r.t_shirt_size === size).length}</strong>
                    </span>
                  ))}
                </div>
                <div className="tableWrap">
                  <div className="tableHead">
                    <h3>
                      {t.admin.regListTitle} ({filteredRegs.length}
                      {regSearch ? ` ${t.admin.of} ${regs.length}` : ''})
                    </h3>
                    <div className="tableControls">
                      <div className="searchWrap">
                        <input
                          className="searchInput"
                          type="search"
                          placeholder={t.admin.searchPh}
                          value={regSearch}
                          onChange={(e) => setRegSearch(e.target.value)}
                        />
                      </div>
                      <button className="outline" onClick={exportCsv}>
                        <Download size={15} /> {t.admin.exportCsv}
                      </button>
                    </div>
                  </div>
                  <table>
                    <thead>
                      <tr>
                        <th>{t.admin.cols.id}</th>
                        <th>{t.admin.cols.actions}</th>
                        <th>{t.admin.cols.registeredAt}</th>
                        <th>{t.admin.cols.name}</th>
                        <th>{t.admin.cols.institution}</th>
                        <th>{t.admin.cols.course}</th>
                        <th>{t.admin.cols.tshirt}</th>
                        <th>{t.admin.cols.phone}</th>
                        <th>{t.admin.cols.utr}</th>
                        <th>{t.admin.cols.payment}</th>
                        <th>{t.admin.cols.consent}</th>
                        <th>{t.admin.cols.tshirtIssued}</th>
                        <th>{t.admin.cols.cert}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRegs.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <b>{r.registration_code || '—'}</b>
                          </td>
                          <td>
                            <div className="rowActions">
                              <button
                                type="button"
                                className="outline"
                                onClick={() => {
                                  setConfirmDeleteRegId(null);
                                  setEditingReg({ ...r });
                                }}
                              >
                                <Edit3 size={13} /> {t.admin.btn.edit}
                              </button>
                              {confirmDeleteRegId === r.id ? (
                                <>
                                  <button
                                    type="button"
                                    className="dangerbtn"
                                    onClick={() => deleteRegistration(r)}
                                  >
                                    {t.admin.btn.confirm}
                                  </button>
                                  <button
                                    type="button"
                                    className="outline"
                                    onClick={() => setConfirmDeleteRegId(null)}
                                  >
                                    {t.admin.btn.cancel}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="dangerbtn"
                                  onClick={() => setConfirmDeleteRegId(r.id)}
                                >
                                  <Trash2 size={13} /> {t.admin.btn.delete}
                                </button>
                              )}
                            </div>
                          </td>
                          <td>{formatRegDateTime(r.created_at)}</td>
                          <td>{r.name}</td>
                          <td>{r.institution}</td>
                          <td>{r.course}</td>
                          <td>{r.t_shirt_size || '—'}</td>
                          <td>{r.phone}</td>
                          <td>{r.payment_ref || '—'}</td>
                          <td>
                            <button
                              type="button"
                              className="outline"
                              onClick={() => updateRegistrationFlag(r, 'upi_paid')}
                            >
                              {r.upi_paid ? t.admin.btn.verified : t.admin.btn.markVerified}
                            </button>
                          </td>
                          <td>{r.parent_consent ? t.admin.btn.received : t.admin.btn.missing}</td>
                          <td>
                            <button
                              type="button"
                              className="outline"
                              onClick={() => updateRegistrationFlag(r, 't_shirt_distributed')}
                            >
                              {r.t_shirt_distributed
                                ? t.admin.btn.issued
                                : t.admin.btn.markIssued}
                            </button>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="outline"
                              onClick={() => updateRegistrationFlag(r, 'certificate_issued')}
                            >
                              {r.certificate_issued ? t.admin.btn.issued : t.admin.btn.markIssued}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {editingReg && (
                  <div className="editCard">
                    <h3>
                      {t.admin.editParticipant} {editingReg.registration_code}
                    </h3>
                    {editingReg.created_at && (
                      <p className="muted tiny" style={{ marginTop: -10, marginBottom: 16 }}>
                        {t.admin.registeredOn}: {formatRegDateTime(editingReg.created_at)}
                      </p>
                    )}
                    <datalist id="course-options">
                      {[...CLASS_OPTIONS, ...COLLEGE_DEPARTMENTS.filter((d) => d !== 'Other')].map(
                        (v) => (
                          <option key={v} value={v} />
                        )
                      )}
                    </datalist>
                    <div className="formgrid">
                      {[
                        'name',
                        'dob',
                        'gender',
                        'phone',
                        'email',
                        'institution',
                        'course',
                        'district',
                        'guardian',
                        'emergency',
                        'payment_ref',
                        't_shirt_size',
                      ].map((k) => (
                        <label key={k}>
                          {t.admin.regFields[k] || k.replaceAll('_', ' ')}
                          {k === 'course' ? (
                            <input
                              list="course-options"
                              value={editingReg[k] || ''}
                              onChange={(e) =>
                                setEditingReg({ ...editingReg, [k]: e.target.value })
                              }
                            />
                          ) : k === 'gender' ? (
                            <select
                              value={editingReg[k] || ''}
                              onChange={(e) =>
                                setEditingReg({ ...editingReg, [k]: e.target.value })
                              }
                            >
                              <option value="">{t.register.fields.genderSelect}</option>
                              {GENDER_LABELS[lang].map((g) => (
                                <option key={g.value} value={g.value}>
                                  {g.label}
                                </option>
                              ))}
                            </select>
                          ) : k === 't_shirt_size' ? (
                            <select
                              value={editingReg[k] || ''}
                              onChange={(e) =>
                                setEditingReg({ ...editingReg, [k]: e.target.value })
                              }
                            >
                              <option value="">{t.register.fields.tshirtSelect}</option>
                              {TSHIRT_SIZES.map((v) => (
                                <option key={v}>{v}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={k === 'dob' ? 'date' : 'text'}
                              value={editingReg[k] || ''}
                              onChange={(e) =>
                                setEditingReg({ ...editingReg, [k]: e.target.value })
                              }
                            />
                          )}
                        </label>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginTop: 14 }}>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={Boolean(editingReg.parent_consent)}
                          onChange={(e) =>
                            setEditingReg({ ...editingReg, parent_consent: e.target.checked })
                          }
                        />{' '}
                        {t.admin.checks.consent}
                      </label>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={Boolean(editingReg.upi_paid)}
                          onChange={(e) =>
                            setEditingReg({ ...editingReg, upi_paid: e.target.checked })
                          }
                        />{' '}
                        {t.admin.checks.paid}
                      </label>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={Boolean(editingReg.t_shirt_distributed)}
                          onChange={(e) =>
                            setEditingReg({
                              ...editingReg,
                              t_shirt_distributed: e.target.checked,
                            })
                          }
                        />{' '}
                        {t.admin.checks.tshirt}
                      </label>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={Boolean(editingReg.certificate_issued)}
                          onChange={(e) =>
                            setEditingReg({
                              ...editingReg,
                              certificate_issued: e.target.checked,
                            })
                          }
                        />{' '}
                        {t.admin.checks.cert}
                      </label>
                    </div>
                    <div className="actions">
                      <button type="button" className="goldbtn" onClick={saveRegistration}>
                        <Save size={15} /> {t.admin.btn.saveChanges}
                      </button>
                      <button
                        type="button"
                        className="outline"
                        onClick={() => setEditingReg(null)}
                      >
                        {t.admin.btn.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === 'sponsors' && (
              <div className="sponsorAdmin">
                <div className="editCard">
                  <h3>{editing ? t.admin.sponsorForm.editTitle : t.admin.sponsorForm.addTitle}</h3>
                  <div className="formgrid">
                    {(
                      [
                        ['name', t.admin.sponsorForm.fields.name],
                        ['category', t.admin.sponsorForm.fields.category],
                        ['amount', t.admin.sponsorForm.fields.amount],
                        ['contact_name', t.admin.sponsorForm.fields.contact_name],
                        ['phone', t.admin.sponsorForm.fields.phone],
                        ['email', t.admin.sponsorForm.fields.email],
                        ['status', t.admin.sponsorForm.fields.status],
                        ['notes', t.admin.sponsorForm.fields.notes],
                      ] as const
                    ).map(([k, l]) => (
                      <label key={k}>
                        {l}
                        {k === 'status' ? (
                          <select
                            value={sponsor.status}
                            onChange={(e) => setSponsor({ ...sponsor, status: e.target.value })}
                          >
                            <option value="Prospective">
                              {t.admin.sponsorForm.statuses.Prospective}
                            </option>
                            <option value="Confirmed">
                              {t.admin.sponsorForm.statuses.Confirmed}
                            </option>
                            <option value="Inactive">
                              {t.admin.sponsorForm.statuses.Inactive}
                            </option>
                          </select>
                        ) : (
                          <input
                            value={(sponsor as any)[k]}
                            type={k === 'amount' ? 'number' : 'text'}
                            onChange={(e) =>
                              setSponsor({ ...sponsor, [k]: e.target.value } as Sponsor)
                            }
                          />
                        )}
                      </label>
                    ))}
                  </div>

                  <div style={{ marginTop: 18 }}>
                    <span
                      style={{
                        display: 'block',
                        fontSize: 12,
                        color: 'var(--text-soft)',
                        fontWeight: 500,
                        marginBottom: 8,
                      }}
                    >
                      {t.admin.sponsorForm.logoChoice}
                    </span>
                    <div className="tabs" style={{ marginBottom: 12 }}>
                      <button
                        type="button"
                        className={logoSource === 'upload' ? 'active' : ''}
                        onClick={() => {
                          setLogoSource('upload');
                          if (sponsor.logo_url.startsWith('http')) {
                            setSponsor({ ...sponsor, logo_url: '' });
                          }
                        }}
                      >
                        {t.admin.sponsorForm.uploadTab}
                      </button>
                      <button
                        type="button"
                        className={logoSource === 'link' ? 'active' : ''}
                        onClick={() => {
                          setLogoSource('link');
                          if (sponsor.logo_url.startsWith('data:')) {
                            setSponsor({ ...sponsor, logo_url: '' });
                          }
                        }}
                      >
                        {t.admin.sponsorForm.linkTab}
                      </button>
                    </div>

                    {logoSource === 'link' ? (
                      <div className="sponsorLogoUpload" style={{ marginTop: 0 }}>
                        {sponsor.logo_url ? (
                          <img
                            className="sponsorLogoPreview"
                            src={sponsor.logo_url}
                            alt="Sponsor logo preview"
                            title={t.hero.zoomHint}
                            onClick={() =>
                              setLightbox({
                                src: sponsor.logo_url,
                                title: sponsor.name || 'Sponsor Logo',
                              })
                            }
                          />
                        ) : (
                          <Handshake size={28} style={{ color: 'var(--gold)' }} />
                        )}
                        <div style={{ flex: 1, minWidth: 200, display: 'grid', gap: 8 }}>
                          <input
                            className="searchInput"
                            placeholder={t.admin.sponsorForm.linkPh}
                            value={sponsor.logo_url}
                            onChange={(e) => setSponsor({ ...sponsor, logo_url: e.target.value })}
                          />
                          {sponsor.logo_url && (
                            <button
                              type="button"
                              className="outline"
                              style={{ justifySelf: 'start' }}
                              onClick={() => setSponsor({ ...sponsor, logo_url: '' })}
                            >
                              {t.admin.btn.removeLogo}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="sponsorLogoUpload" style={{ marginTop: 0 }}>
                        {sponsor.logo_url ? (
                          <img
                            className="sponsorLogoPreview"
                            src={sponsor.logo_url}
                            alt="Sponsor logo preview"
                            title={t.hero.zoomHint}
                            onClick={() =>
                              setLightbox({
                                src: sponsor.logo_url,
                                title: sponsor.name || 'Sponsor Logo',
                              })
                            }
                          />
                        ) : (
                          <Handshake size={28} style={{ color: 'var(--gold)' }} />
                        )}
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 8,
                            alignItems: 'center',
                          }}
                        >
                          <label className="outline" style={{ cursor: 'pointer', margin: 0 }}>
                            <Upload size={14} /> {t.admin.btn.uploadImg}
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={handleSponsorLogoUpload}
                            />
                          </label>
                          {sponsor.logo_url && (
                            <button
                              type="button"
                              className="outline"
                              onClick={() => setSponsor({ ...sponsor, logo_url: '' })}
                            >
                              {t.admin.btn.removeLogo}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="actions">
                    <button type="button" className="goldbtn" onClick={saveSponsor}>
                      <Save size={15} /> {t.admin.btn.saveSponsor}
                    </button>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => {
                        setSponsor(blankSponsor);
                        setEditing(null);
                      }}
                    >
                      {t.admin.btn.clear}
                    </button>
                  </div>
                </div>
                <div className="tableWrap">
                  <h3>{t.admin.sponsorForm.recordsTitle}</h3>
                  <table>
                    <thead>
                      <tr>
                        <th>{t.admin.sponsorForm.thLogo}</th>
                        <th>{t.admin.sponsorForm.thCompany}</th>
                        <th>{t.admin.sponsorForm.thPublic}</th>
                        <th>{t.admin.sponsorForm.thCat}</th>
                        <th>{t.admin.sponsorForm.thAmt}</th>
                        <th>{t.admin.sponsorForm.thStatus}</th>
                        <th>{t.admin.sponsorForm.thAct}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sponsors.map((s) => (
                        <tr key={s.id}>
                          <td>
                            {s.logo_url ? (
                              <img
                                className="sponsorThumb"
                                src={s.logo_url}
                                alt={`${s.name} logo`}
                                title={t.hero.zoomHint}
                                onClick={() =>
                                  setLightbox({
                                    src: s.logo_url,
                                    title: s.name,
                                    subtitle: t.sponsors.lightboxSub,
                                  })
                                }
                              />
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <b>{s.name}</b>
                          </td>
                          <td>
                            <div className="rowActions">
                              <button
                                type="button"
                                className={s.show_on_site ? 'outline' : 'goldbtn'}
                                style={
                                  s.show_on_site
                                    ? undefined
                                    : { padding: '7px 12px', fontSize: 12 }
                                }
                                onClick={() => toggleSponsorView(s)}
                              >
                                {s.show_on_site ? (
                                  <>
                                    <EyeOff size={14} /> {t.admin.btn.hide}
                                  </>
                                ) : (
                                  <>
                                    <Eye size={14} /> {t.admin.btn.view}
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                          <td>{s.category}</td>
                          <td>{money(s.amount)}</td>
                          <td>{t.admin.sponsorForm.statuses[s.status] || s.status}</td>
                          <td>
                            <div className="rowActions">
                              <button
                                type="button"
                                className="iconbtn"
                                title={t.admin.btn.edit}
                                onClick={() => {
                                  setConfirmDeleteSponsorId(null);
                                  setLogoSource(
                                    (s.logo_url || '').startsWith('http') ? 'link' : 'upload'
                                  );
                                  setSponsor({
                                    ...blankSponsor,
                                    ...s,
                                    logo_url: s.logo_url || '',
                                    show_on_site: Boolean(s.show_on_site),
                                  });
                                  setEditing(s.id || null);
                                }}
                              >
                                <Edit3 size={15} />
                              </button>
                              {confirmDeleteSponsorId === s.id ? (
                                <>
                                  <button
                                    type="button"
                                    className="dangerbtn"
                                    onClick={() => s.id && removeSponsor(s.id)}
                                  >
                                    {t.admin.btn.confirm}
                                  </button>
                                  <button
                                    type="button"
                                    className="outline"
                                    onClick={() => setConfirmDeleteSponsorId(null)}
                                  >
                                    {t.admin.btn.cancel}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="iconbtn"
                                  title={t.admin.btn.delete}
                                  onClick={() => setConfirmDeleteSponsorId(s.id || null)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'website' && (
              <div className="editCard">
                <h3>{t.admin.websiteTitle}</h3>
                <div className="formgrid">
                  {Object.entries(site).map(([k, v]) => (
                    <label key={k}>
                      {t.admin.siteFields[k] || k.replaceAll('_', ' ')}
                      {k === 'about' || k === 'eligibility' || k === 'inclusions' ? (
                        <textarea
                          rows={3}
                          value={v}
                          onChange={(e) => setSite({ ...site, [k]: e.target.value })}
                        />
                      ) : k === 'fee' ? (
                        <input type="text" value={FIXED_FEE} readOnly disabled />
                      ) : (
                        <input
                          type={k === 'tshirt_deadline' ? 'date' : 'text'}
                          value={v}
                          onChange={(e) => setSite({ ...site, [k]: e.target.value })}
                        />
                      )}
                    </label>
                  ))}
                </div>
                <p className="muted tiny">{t.admin.websiteHelp}</p>
                <button className="goldbtn" onClick={saveSite}>
                  <Save size={15} /> {t.admin.btn.saveSite}
                </button>
              </div>
            )}
          </>
        )}
        {notice && <p className="notice">{notice}</p>}
      </section>
      )}

      {printPasses && printPasses.length > 0 && (
        <div className="printSheet" aria-hidden="true">
          {printPasses.map((p) => renderPassCard(p, `print-${p.registration_code}`))}
        </div>
      )}

      {lightbox && (
        <div
          className="lightboxOverlay"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={() => setLightbox(null)}
        >
          <div className="lightboxCard" onClick={(e) => e.stopPropagation()}>
            <div className="lightboxHead">
              <div>
                <strong>{lightbox.title}</strong>
                {lightbox.subtitle && <small>{lightbox.subtitle}</small>}
              </div>
              <button
                type="button"
                className="lightboxClose"
                onClick={() => setLightbox(null)}
                aria-label="Close large image view"
              >
                <X size={18} />
              </button>
            </div>
            <img className="lightboxImg" src={lightbox.src} alt={lightbox.title} />
          </div>
        </div>
      )}
    </>
  );
}

export default App;
