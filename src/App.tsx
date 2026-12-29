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
  MapPin,
  Menu,
  Moon,
  Pause,
  Play,
  Save,
  Settings,
  ShieldCheck,
  Shirt,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Users,
  Wind,
  X,
} from 'lucide-react';
import {
  BRING_ITEMS,
  CLASS_OPTIONS,
  COLLEGE_DEPARTMENTS,
  DISTRICT_OPTIONS,
  FAQ_ITEMS,
  KIT_ITEMS,
  REGISTRATION_STEPS,
  SAFETY_RULES,
  SCHEDULE_ITEMS,
  SIZE_GUIDE,
  TSHIRT_SIZES,
} from './eventContent';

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
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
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
    if (loading) return;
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
  }, [loading]);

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

  const formattedDeadline = useMemo(() => {
    const d = new Date(`${site.tshirt_deadline || '2027-01-20'}T00:00:00`);
    return Number.isNaN(d.getTime())
      ? site.tshirt_deadline
      : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  }, [site.tshirt_deadline]);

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
    else setNotice('Signed in.');
  }

  async function saveSite() {
    const payload = { ...site, fee: FIXED_FEE };
    setSite(payload);
    const { error } = await supabase
      .from('site_settings')
      .upsert({ id: 1, data: payload, updated_at: new Date().toISOString() });
    setNotice(error ? error.message : 'Website content updated successfully.');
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
    setNotice(
      editing
        ? 'Sponsor details updated.'
        : 'Sponsor saved. Click "View" in the Sponsor records table to display it on the public site.'
    );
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
    setNotice('Sponsor deleted.');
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
    setNotice(`Participant ${registration_code || ''} updated successfully.`);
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
    setNotice(`Registration ${r.registration_code || r.name} deleted.`);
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
      upi_paid: 'Payment',
      t_shirt_distributed: 'T-shirt distribution',
      certificate_issued: 'Certificate',
    };
    if (error) {
      setNotice(error.message);
      return;
    }
    if (!data || data.length === 0) {
      setNotice('Update failed: admin permission required or registration not found.');
      return;
    }
    setNotice(`${labels[field]} status updated.`);
    await load();
  }

  async function register(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    setSuccessCode('');
    if (!ready) {
      setNotice('Website database is not configured yet.');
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
    setSuccessCode(String(data || ''));
    setNotice(
      'Registration submitted successfully. Save your registration ID for T-shirt collection and certificate tracking.'
    );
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

  if (loading) return <main className="center">Loading event website…</main>;

  const navLinks: Array<[string, string, string?]> = [
    ['#about', 'About'],
    ['#schedule', 'Schedule'],
    ['#details', 'Details'],
    ['#guidelines', 'Guidelines'],
    ['#sponsors', 'Sponsors'],
    ['#faq', 'FAQ'],
    ['#register', 'Register', 'navbtn'],
    ['#admin', 'Admin', 'adminlink'],
  ];

  const breathLabels: Record<BreathPhase, string> = {
    inhale: 'Inhale · 4s',
    hold: 'Hold · 2s',
    exhale: 'Exhale · 4s',
  };

  return (
    <>
      <div className="scrollProgress" style={{ width: `${scrollPct}%` }} aria-hidden="true" />

      <header className="top">
        <a className="brand" href="#home">
          <img
            className="logoimg"
            src={logoSrc}
            alt={`${site.organiser} official emblem`}
            title="Click to view logo in large size"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setLightbox({
                src: logoSrc,
                title: site.organiser,
                subtitle: 'ஒற்றுமை • உரிமை • முன்னேற்றம் · விவசாயம் காப்போம்!',
              });
            }}
          />
          <span>
            {site.organiser}
            <small>நம்ம உழவர்கள் · OFFICIAL EVENT WEBSITE</small>
          </span>
        </a>

        <div className="headerControls">
          <nav className={`mainNav ${menuOpen ? 'open' : ''}`}>
            {navLinks.map(([href, label, cls]) => (
              <a
                key={href}
                href={href}
                className={cls}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            className="themeToggle"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-label={`Switch to ${theme === 'dark' ? 'white' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'white' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === 'dark' ? 'White' : 'Dark'}</span>
          </button>

          <button
            type="button"
            className="menuBtn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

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
                title: site.organiser,
                subtitle: 'ஒற்றுமை • உரிமை • முன்னேற்றம் · விவசாயம் காப்போம்!',
              })
            }
            aria-label="View Namma Uzhavargal Foundation emblem in large size"
            title="Click to view large logo"
          >
            <img
              className="heroEmblem"
              src={logoSrc}
              alt="Namma Uzhavargal Foundation Emblem"
            />
          </button>
        </div>

        <span className="zoomHint">Click logo to view full size</span>

        <div className="heroMotto">ஒற்றுமை • உரிமை • முன்னேற்றம் · விவசாயம் காப்போம்!</div>

        <div className="heroPills">
          <span className={`statusBadge ${registrationsOpen ? '' : 'closed'}`}>
            <CheckCircle2 size={14} />
            {registrationsOpen
              ? 'Registrations Open · School & College Students'
              : 'Registrations Currently Closed'}
          </span>
          <span className="deadlineBadge">
            <Calendar size={14} /> Registration deadline: {formattedDeadline}
          </span>
        </div>

        <div className="eyebrow">{site.organiser.toUpperCase()} PRESENTS</div>
        <h1>{site.title}</h1>
        <p className="tagline">{site.tagline}</p>

        <div className="heroFacts">
          <span>
            <Calendar size={15} /> {site.date}
          </span>
          <span>
            <Clock size={15} /> {site.time} (Reporting 6:15 AM)
          </span>
          <span>
            <MapPin size={15} /> {site.venue}, {site.district}
          </span>
        </div>

        <div className="heroActions">
          <a className="goldbtn" href="#register">
            Register Now <ArrowUpRight size={17} />
          </a>
          <a className="outline" href="#schedule">
            View Morning Schedule
          </a>
          <a className="outline" href="#guidelines">
            Student Guidelines
          </a>
        </div>

        <div className="heroDock">
          <div className="countdownBar">
            <div className="countdownTitle">
              <small>Countdown to Event Morning</small>
              <strong>{site.date} · {site.time}</strong>
            </div>
            <div className="countdownGrid">
              {[
                ['Days', countdown.days],
                ['Hours', countdown.hours],
                ['Min', countdown.minutes],
                ['Sec', countdown.seconds],
              ].map(([label, value]) => (
                <div className="countdownBox" key={label}>
                  <strong>{String(value).padStart(2, '0')}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="heroStats">
            <div className="heroStatCard">
              <small>Student Target</small>
              <strong>{site.target}+</strong>
              <span>Participants across schools</span>
            </div>
            <div className="heroStatCard">
              <small>Eligibility</small>
              <strong>School & College</strong>
              <span>Classes 4–12 & College students</span>
            </div>
            <div className="heroStatCard">
              <small>Fixed Fee</small>
              <strong>{money(FIXED_FEE_NUM)}</strong>
              <span>T-shirt, snacks & certificate</span>
            </div>
            <div className="heroStatCard">
              <small>Guided Session</small>
              <strong>2.5 Hours</strong>
              <span>Pranayama, Surya Namaskar & Asanas</span>
            </div>
          </div>
        </div>

        <div className="heroNote">STUDENT PARTICIPATION • WELLNESS • DISCIPLINE • UNITY</div>
      </section>

      <main>
        <section className="section reveal" id="about">
          <div className="eyebrow">THE EVENT</div>
          <h2>A morning dedicated to mindful movement and student wellbeing.</h2>
          <p className="lead">{site.about}</p>

          <div className="breathCard">
            <div className={`breathOrbWrap ${breathRunning ? breathPhase : ''}`}>
              <div className="breathOrbRing" />
              <div className="breathOrbCore">
                {breathRunning ? breathLabels[breathPhase] : 'Paused'}
              </div>
            </div>
            <div className="breathInfo">
              <h3>
                <Wind size={16} style={{ verticalAlign: '-2px', marginRight: 8, color: 'var(--gold)' }} />
                Pranayama Mindful Breathing Preview
              </h3>
              <p>
                Follow the calm 4–2–4 rhythm (Inhale 4s, Hold 2s, Exhale 4s) — a preview of the
                guided breathing awareness students practice before Surya Namaskar.
              </p>
            </div>
            <button
              type="button"
              className="outline"
              onClick={() => setBreathRunning((prev) => !prev)}
            >
              {breathRunning ? <Pause size={15} /> : <Play size={15} />}
              {breathRunning ? 'Pause Guide' : 'Resume Guide'}
            </button>
          </div>

          <div className="featuregrid">
            <article>
              <div className="featureIconWrap">
                <Activity size={22} />
              </div>
              <h3>Guided Mass Yoga Session</h3>
              <p>
                Structured Pranayama breathing, joint warm-ups, Surya Namaskar, and foundational
                postures paced comfortably for school students.
              </p>
            </article>
            <article>
              <div className="featureIconWrap">
                <Users size={22} />
              </div>
              <h3>School & College Community</h3>
              <p>{site.eligibility}</p>
            </article>
            <article>
              <div className="featureIconWrap">
                <Shirt size={22} />
              </div>
              <h3>Complete Participant Kit</h3>
              <p>{site.inclusions} — prepared for every verified participant.</p>
            </article>
            <article>
              <div className="featureIconWrap">
                <HeartPulse size={22} />
              </div>
              <h3>Safety & On-Site Supervision</h3>
              <p>
                Dedicated drinking water refill points, volunteer marshals, teacher coordinators,
                and an active first-aid desk on the ground.
              </p>
            </article>
            <article>
              <div className="featureIconWrap">
                <Sparkles size={22} />
              </div>
              <h3>Focus, Posture & Positive Habits</h3>
              <p>
                Encourages daily physical activity, spinal alignment, exam stress relief, and
                healthy screen-life discipline among youth.
              </p>
            </article>
            <article>
              <div className="featureIconWrap">
                <ShieldCheck size={22} />
              </div>
              <h3>Verified Digital Tracking</h3>
              <p>
                Every submitted registration receives a unique MY27-xxxxxx ID to track UPI payment
                verification, T-shirt distribution, and certificates.
              </p>
            </article>
          </div>
        </section>

        <section className="band reveal" id="schedule">
          <div className="bandInner">
            <div className="eyebrow">MORNING PROGRAM TIMETABLE</div>
            <h2>Event Schedule ({site.time})</h2>
            <p className="lead">
              Students should report by 6:15 AM for smooth check-in, class-zone placement, and
              morning alignment ahead of the 7:00 AM opening session.
            </p>
            <div className="timeline">
              {SCHEDULE_ITEMS.map((item) => (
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
            <div className="eyebrow">PLAN YOUR MORNING</div>
            <h2>Complete Event Details</h2>
            <p className="lead">
              Review the official venue, reporting time, eligibility criteria, and T-shirt sizing
              schedule before submitting your registration.
            </p>
            <dl>
              <dt>Organiser</dt>
              <dd>{site.organiser}</dd>
              <dt>Event date</dt>
              <dd>{site.date}</dd>
              <dt>Session timing</dt>
              <dd>{site.time} (Gates open at 6:15 AM)</dd>
              <dt>Venue</dt>
              <dd>
                {site.venue}, {site.district}
              </dd>
              <dt>Eligibility</dt>
              <dd>School students (Classes 4 to 12) & College students across all departments</dd>
              <dt>Registration fee</dt>
              <dd>{money(FIXED_FEE_NUM)} fixed per student</dd>
              <dt>Registration deadline</dt>
              <dd>{formattedDeadline}</dd>
              <dt>Target participants</dt>
              <dd>{site.target} students</dd>
              <dt>Registration status</dt>
              <dd>{registrationsOpen ? 'Open for submissions' : 'Closed'}</dd>
              {(site.contact_email || site.contact_phone) && (
                <>
                  <dt>Event helpdesk</dt>
                  <dd>{[site.contact_phone, site.contact_email].filter(Boolean).join(' · ')}</dd>
                </>
              )}
            </dl>

            <div className="sizeGuideBox">
              <h3>T-Shirt Size Reference</h3>
              <div className="sizeGuideGrid">
                {SIZE_GUIDE.map((item) => (
                  <div className="sizeGuideItem" key={item.size}>
                    <b>{item.size}</b>
                    <small>{item.note}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="feeCard">
            <span className="eyebrowLabel">FIXED PARTICIPANT FEE</span>
            <strong className="priceTag">{money(FIXED_FEE_NUM)}</strong>
            <p>{site.inclusions}</p>
            <ul className="kitList">
              {KIT_ITEMS.map((item) => (
                <li key={item}>
                  <Check size={16} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <a className="goldbtn" href="#register">
              Secure Your Place <ArrowUpRight size={16} />
            </a>
          </div>
        </section>

        <section className="band reveal" id="guidelines">
          <div className="bandInner">
            <div className="eyebrow">PREPARATION & SAFETY</div>
            <h2>Student Guidelines & Checklist</h2>
            <p className="lead">
              Follow these simple guidelines so every student has a safe, comfortable, and enriching
              experience on the yoga ground.
            </p>
            <div className="guidelinesGrid">
              <div className="guidelineCard">
                <div className="guidelineHead">
                  <CheckCircle2 size={22} />
                  <h3>What to Bring & Wear</h3>
                </div>
                <ul className="checkList">
                  {BRING_ITEMS.map((item) => (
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
                  <h3>Safety, Reporting & Consent Rules</h3>
                </div>
                <ul className="checkList">
                  {SAFETY_RULES.map((item) => (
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
          <div className="eyebrow">PARTNERS & SUPPORTERS</div>
          <h2>Our Sponsors</h2>
          <p className="lead">
            We gratefully acknowledge the companies and organisations supporting student wellness.
          </p>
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
                          subtitle: 'Official Event Sponsor',
                        })
                      }
                      aria-label={`View ${s.name} logo in large size`}
                      title="Click to enlarge logo"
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
              <p className="muted">Sponsor logos will be displayed here once published.</p>
            )}
          </div>
        </section>

        <section className="band reveal" id="faq">
          <div className="bandInner">
            <div className="faqLayout">
              <div className="faqIntro">
                <div className="eyebrow">HELPFUL ANSWERS</div>
                <h2>Frequently Asked Questions</h2>
                <p className="lead">
                  Common questions from parents, students, and school or college coordinators
                  regarding eligibility, UPI verification, T-shirt sizing, and event day reporting.
                </p>
              </div>
              <div className="faqList">
                {FAQ_ITEMS.map((item, idx) => {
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
              {REGISTRATION_STEPS.map((item) => (
                <div className="stepCard" key={item.step}>
                  <span className="stepNum">STEP {item.step}</span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              ))}
            </div>

            <div className="registerSection">
              <div>
                <div className="eyebrow">JOIN THE EVENT</div>
                <h2>Student Registration</h2>
                <p>
                  Open to school students (Classes 4–12) and college students. Select your
                  institution type, enter your class or college department, choose a T-shirt size
                  (S–XXL), and enter your UPI transaction reference. Fixed registration fee:{' '}
                  <strong>{money(FIXED_FEE_NUM)}</strong>. Registration deadline:{' '}
                  <strong>{formattedDeadline}</strong>.
                </p>

                <div className="paymentBox">
                  <b>UPI Payment</b>
                  <p>Fixed registration fee: {money(FIXED_FEE_NUM)}</p>
                  <img
                    className="qr zoomableImg"
                    src={site.qr_url || '/upi-qr.png'}
                    alt="Nitheesh Yuvaraj UPI payment QR code"
                    title="Click to view QR in large size"
                    onClick={() =>
                      setLightbox({
                        src: site.qr_url || '/upi-qr.png',
                        title: 'UPI Payment QR Code',
                        subtitle: `${upiId} · Fixed Amount ₹450`,
                      })
                    }
                  />
                  <p>
                    UPI ID: <strong>{upiId}</strong>
                  </p>
                  <p className="payAmount">
                    Pay fixed amount <strong>{money(FIXED_FEE_NUM)}</strong>
                  </p>
                  <div className="paymentActions">
                    <a
                      className="outline"
                      href={
                        'upi://pay?pa=' +
                        encodeURIComponent(upiId) +
                        '&pn=' +
                        encodeURIComponent('Nitheesh Yuvaraj') +
                        '&am=' +
                        encodeURIComponent(FIXED_FEE) +
                        '&cu=INR'
                      }
                    >
                      Open UPI app
                    </a>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => copyText(upiId, 'upi')}
                    >
                      <Copy size={14} />
                      {copiedKey === 'upi' ? 'Copied UPI ID!' : 'Copy UPI ID'}
                    </button>
                  </div>
                  <small>
                    Scan this QR code using any UPI app, pay the registration fee, and enter the UPI
                    transaction reference (UTR) in the form. Keep your payment confirmation. The
                    event team manually verifies each payment; registration submission alone does
                    not confirm payment.
                  </small>
                </div>
              </div>

              <form className="regForm" onSubmit={register}>
                <div className="formSectionTitle">1. Participant Details</div>
                <div className="formgrid">
                  <label>
                    Student full name *
                    <input
                      required
                      placeholder="e.g., Aarav Karthik"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </label>
                  <label>
                    Date of birth *
                    <input
                      required
                      type="date"
                      value={form.dob}
                      onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    />
                  </label>
                  <label>
                    Gender *
                    <select
                      required
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    >
                      <option value="">Select gender</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </label>
                  <label>
                    Student / Parent mobile number *
                    <input
                      required
                      placeholder="10-digit mobile number"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </label>
                  <label>
                    Email address
                    <input
                      type="email"
                      placeholder="optional@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </label>
                  <label>
                    T-shirt size *
                    <select
                      required
                      value={form.t_shirt_size}
                      onChange={(e) => setForm({ ...form, t_shirt_size: e.target.value })}
                    >
                      <option value="">Select T-shirt size</option>
                      {TSHIRT_SIZES.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="formSectionTitle">2. School / College & District</div>
                <div className="formgrid">
                  <label>
                    Institution type *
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
                      <option value="School">School (Classes 4–12)</option>
                      <option value="College">College</option>
                    </select>
                  </label>
                  <label>
                    {form.institution_type === 'College' ? 'College name *' : 'School name *'}
                    <input
                      required
                      placeholder={
                        form.institution_type === 'College'
                          ? 'Full name of your college'
                          : 'Full name of your school'
                      }
                      value={form.institution}
                      onChange={(e) => setForm({ ...form, institution: e.target.value })}
                    />
                  </label>
                  {form.institution_type === 'College' ? (
                    <>
                      <label>
                        Department *
                        <select
                          required
                          value={form.course}
                          onChange={(e) =>
                            setForm({ ...form, course: e.target.value, custom_department: '' })
                          }
                        >
                          <option value="">Select your department</option>
                          {COLLEGE_DEPARTMENTS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                      {form.course === 'Other' && (
                        <label>
                          Specify department *
                          <input
                            required
                            placeholder="e.g., B.Sc. Biotechnology"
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
                      Class / Standard (4–12) *
                      <select
                        required
                        value={form.course}
                        onChange={(e) => setForm({ ...form, course: e.target.value })}
                      >
                        <option value="">Select your class</option>
                        {CLASS_OPTIONS.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    District *
                    <select
                      required
                      value={form.district}
                      onChange={(e) =>
                        setForm({ ...form, district: e.target.value, custom_district: '' })
                      }
                    >
                      <option value="">Select district</option>
                      {DISTRICT_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  {form.district === 'Other' && (
                    <label>
                      Specify district *
                      <input
                        required
                        placeholder="Enter your district"
                        value={form.custom_district}
                        onChange={(e) => setForm({ ...form, custom_district: e.target.value })}
                      />
                    </label>
                  )}
                </div>

                <div className="formSectionTitle">3. Guardian & UPI Payment Reference</div>
                <div className="formgrid">
                  <label>
                    Parent / Guardian name *
                    <input
                      required
                      placeholder="Parent or guardian full name"
                      value={form.guardian}
                      onChange={(e) => setForm({ ...form, guardian: e.target.value })}
                    />
                  </label>
                  <label>
                    Emergency contact number *
                    <input
                      required
                      placeholder="Reachable on event morning"
                      value={form.emergency}
                      onChange={(e) => setForm({ ...form, emergency: e.target.value })}
                    />
                  </label>
                  <label style={{ gridColumn: '1 / -1' }}>
                    UPI transaction reference / UTR *
                    <input
                      required
                      placeholder="e.g., 12-digit UTR number from your ₹450 UPI receipt"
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
                  <span>
                    I confirm that I am an eligible student (School Classes 4–12 or College), the
                    information is correct, and parent/guardian consent has been approved where
                    applicable.
                  </span>
                </label>

                <button className="goldbtn" disabled={!registrationsOpen}>
                  {registrationsOpen ? 'Submit Registration' : 'Registrations Closed'}
                </button>

                {successCode && (
                  <div className="successCode">
                    <div className="successCodeHead">
                      <div>
                        <b>Your Registration ID</b>
                        <br />
                        <strong>{successCode}</strong>
                      </div>
                      <button
                        type="button"
                        className="outline"
                        onClick={() => copyText(successCode, 'code')}
                      >
                        <Copy size={14} />
                        {copiedKey === 'code' ? 'Copied ID!' : 'Copy ID'}
                      </button>
                    </div>
                    <span>
                      Save this ID. You will need it when collecting your T-shirt and Participation
                      Certificate.
                    </span>
                  </div>
                )}

                <p className="muted tiny">
                  Do not submit sensitive identity documents. Payment status is verified separately
                  by the admin team. Your registration ID is required for participant record lookup.
                </p>
              </form>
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
                alt={`${site.organiser} emblem`}
                title="Click to view logo in large size"
                onClick={() =>
                  setLightbox({
                    src: logoSrc,
                    title: site.organiser,
                    subtitle: 'ஒற்றுமை • உரிமை • முன்னேற்றம் · விவசாயம் காப்போம்!',
                  })
                }
              />
              <div>
                <h4 style={{ marginBottom: 2 }}>{site.organiser}</h4>
                <small style={{ color: 'var(--emerald)', fontWeight: 700 }}>
                  விவசாயம் காப்போம்! விவசாயிகளை உயர்த்துவோம்!
                </small>
              </div>
            </div>
            <p>
              <strong>{site.title}</strong> — {site.tagline}
            </p>
            <p>
              {site.date} · {site.time}
            </p>
            <p>
              {site.venue}, {site.district}
            </p>
          </div>
          <div>
            <h4>Quick Links</h4>
            <div className="footerLinks">
              <a href="#about">About the Event</a>
              <a href="#schedule">Morning Schedule</a>
              <a href="#details">Event Details & Size Guide</a>
              <a href="#guidelines">Student Guidelines</a>
              <a href="#faq">Frequently Asked Questions</a>
              <a href="#register">Student Registration</a>
            </div>
          </div>
          <div>
            <h4>Contact & Notice</h4>
            <p>
              {site.contact_email || site.contact_phone
                ? [site.contact_phone, site.contact_email].filter(Boolean).join(' · ')
                : 'Contact details are updated in the Admin website settings.'}
            </p>
            <p>
              Open to School (Classes 4–12) & College students with parent/guardian consent for
              minors. Never share your UPI PIN or OTP with anyone.
            </p>
          </div>
        </div>
        <div className="footerBottom">
          <span>
            {site.organiser} · {site.title}
          </span>
          <button
            type="button"
            className="themeToggle"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            <span>{theme === 'dark' ? 'Switch to White Theme' : 'Switch to Dark Theme'}</span>
          </button>
        </div>
      </footer>

      {showBackTop && (
        <button
          type="button"
          className="backTop"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
        >
          <ArrowUp size={15} /> Top
        </button>
      )}

      <section className="adminArea" id="admin">
        <div className="adminHead">
          <div>
            <div className="eyebrow">RESTRICTED AREA</div>
            <h2>Admin Dashboard</h2>
            <p>Sign in with an authorised administrator account.</p>
          </div>
          <span className="secure">
            <ShieldCheck size={16} /> Secure access
          </span>
        </div>

        {!ready && (
          <div className="warning">
            Supabase is not configured. Follow SETUP.md, add your project URL and anon key to{' '}
            <code>.env</code>, then restart the app.
          </div>
        )}

        {!session ? (
          <form className="login" onSubmit={login}>
            <label>
              Email
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                required
              />
            </label>
            <button className="goldbtn" disabled={!ready}>
              Admin Login
            </button>
          </form>
        ) : !isAdmin ? (
          <div className="warning">
            <span>
              This account is signed in but does not have the admin role. Ask the database owner to
              grant the admin role in the profiles table.
            </span>
            <button className="outline" onClick={() => supabase.auth.signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <>
            <div className="adminToolbar">
              <div className="tabs">
                {[
                  ['overview', 'Overview'],
                  ['registrations', 'Registrations'],
                  ['sponsors', 'Sponsors'],
                  ['website', 'Edit Public Website'],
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
                <LogOut size={15} /> Sign out
              </button>
            </div>
            {notice && <p className="notice">{notice}</p>}

            {tab === 'overview' && (
              <div className="stats">
                <div>
                  <Users />
                  <small>Registrations</small>
                  <strong>{regs.length}</strong>
                </div>
                <div>
                  <Activity />
                  <small>Payments verified / UTRs</small>
                  <strong>
                    {verifiedPaymentsCount} / {regs.filter((r) => r.payment_ref).length}
                  </strong>
                </div>
                <div>
                  <Handshake />
                  <small>Confirmed sponsor value</small>
                  <strong>{money(confirmedSponsorValue)}</strong>
                </div>
                <div>
                  <Settings />
                  <small>Target participants</small>
                  <strong>{site.target}</strong>
                </div>
              </div>
            )}

            {tab === 'registrations' && (
              <>
                <div className="sizeSummary">
                  <b>T-shirt size count</b>
                  {TSHIRT_SIZES.map((size) => (
                    <span key={size}>
                      {size}: <strong>{regs.filter((r) => r.t_shirt_size === size).length}</strong>
                    </span>
                  ))}
                </div>
                <div className="tableWrap">
                  <div className="tableHead">
                    <h3>
                      Participant registrations ({filteredRegs.length}
                      {regSearch ? ` of ${regs.length}` : ''})
                    </h3>
                    <div className="tableControls">
                      <div className="searchWrap">
                        <input
                          className="searchInput"
                          type="search"
                          placeholder="Search ID, name, school, phone, UTR…"
                          value={regSearch}
                          onChange={(e) => setRegSearch(e.target.value)}
                        />
                      </div>
                      <button className="outline" onClick={exportCsv}>
                        <Download size={15} /> Export CSV / Sheets
                      </button>
                    </div>
                  </div>
                  <table>
                    <thead>
                      <tr>
                        <th>Registration ID</th>
                        <th>Actions</th>
                        <th>Name</th>
                        <th>Institution</th>
                        <th>Class / Department</th>
                        <th>T-shirt</th>
                        <th>Phone</th>
                        <th>Payment ref / UTR</th>
                        <th>Payment verification</th>
                        <th>Declaration</th>
                        <th>T-shirt issued</th>
                        <th>Certificate</th>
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
                                <Edit3 size={13} /> Edit
                              </button>
                              {confirmDeleteRegId === r.id ? (
                                <>
                                  <button
                                    type="button"
                                    className="dangerbtn"
                                    onClick={() => deleteRegistration(r)}
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    className="outline"
                                    onClick={() => setConfirmDeleteRegId(null)}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="dangerbtn"
                                  onClick={() => setConfirmDeleteRegId(r.id)}
                                >
                                  <Trash2 size={13} /> Delete
                                </button>
                              )}
                            </div>
                          </td>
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
                              {r.upi_paid ? 'Verified' : 'Mark verified'}
                            </button>
                          </td>
                          <td>{r.parent_consent ? 'Received' : 'Missing'}</td>
                          <td>
                            <button
                              type="button"
                              className="outline"
                              onClick={() => updateRegistrationFlag(r, 't_shirt_distributed')}
                            >
                              {r.t_shirt_distributed ? 'Issued' : 'Mark issued'}
                            </button>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="outline"
                              onClick={() => updateRegistrationFlag(r, 'certificate_issued')}
                            >
                              {r.certificate_issued ? 'Issued' : 'Mark issued'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {editingReg && (
                  <div className="editCard">
                    <h3>Edit participant: {editingReg.registration_code}</h3>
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
                          {k === 'course' ? 'Class / Department' : k.replaceAll('_', ' ')}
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
                              <option value="">Select</option>
                              <option>Female</option>
                              <option>Male</option>
                              <option>Prefer not to say</option>
                            </select>
                          ) : k === 't_shirt_size' ? (
                            <select
                              value={editingReg[k] || ''}
                              onChange={(e) =>
                                setEditingReg({ ...editingReg, [k]: e.target.value })
                              }
                            >
                              <option value="">Select size</option>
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
                        Parent/guardian consent recorded
                      </label>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={Boolean(editingReg.upi_paid)}
                          onChange={(e) =>
                            setEditingReg({ ...editingReg, upi_paid: e.target.checked })
                          }
                        />{' '}
                        UPI payment verified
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
                        T-shirt issued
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
                        Certificate issued
                      </label>
                    </div>
                    <div className="actions">
                      <button type="button" className="goldbtn" onClick={saveRegistration}>
                        <Save size={15} /> Save participant changes
                      </button>
                      <button
                        type="button"
                        className="outline"
                        onClick={() => setEditingReg(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === 'sponsors' && (
              <div className="sponsorAdmin">
                <div className="editCard">
                  <h3>{editing ? 'Edit sponsor' : 'Add sponsor'}</h3>
                  <div className="formgrid">
                    {[
                      ['name', 'Company / Sponsor name'],
                      ['category', 'Sponsorship category'],
                      ['amount', 'Amount (₹)'],
                      ['contact_name', 'Contact person'],
                      ['phone', 'Phone'],
                      ['email', 'Email'],
                      ['status', 'Status'],
                      ['notes', 'Notes'],
                    ].map(([k, l]) => (
                      <label key={k}>
                        {l}
                        {k === 'status' ? (
                          <select
                            value={sponsor.status}
                            onChange={(e) => setSponsor({ ...sponsor, status: e.target.value })}
                          >
                            <option value="Prospective">Prospective</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Inactive">Inactive</option>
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
                      Sponsor Industry Logo (choose any one)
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
                        Upload Image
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
                        Image from Link
                      </button>
                    </div>

                    {logoSource === 'link' ? (
                      <div className="sponsorLogoUpload" style={{ marginTop: 0 }}>
                        {sponsor.logo_url ? (
                          <img
                            className="sponsorLogoPreview"
                            src={sponsor.logo_url}
                            alt="Sponsor logo preview"
                            title="Click to view large logo"
                            onClick={() =>
                              setLightbox({
                                src: sponsor.logo_url,
                                title: sponsor.name || 'Sponsor Logo Preview',
                              })
                            }
                          />
                        ) : (
                          <Handshake size={28} style={{ color: 'var(--gold)' }} />
                        )}
                        <div style={{ flex: 1, minWidth: 200, display: 'grid', gap: 8 }}>
                          <input
                            className="searchInput"
                            placeholder="Paste image link (https://...)"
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
                              Remove logo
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
                            title="Click to view large logo"
                            onClick={() =>
                              setLightbox({
                                src: sponsor.logo_url,
                                title: sponsor.name || 'Sponsor Logo Preview',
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
                            <Upload size={14} /> Upload Image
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
                              Remove logo
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="actions">
                    <button type="button" className="goldbtn" onClick={saveSponsor}>
                      <Save size={15} /> Save sponsor
                    </button>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => {
                        setSponsor(blankSponsor);
                        setEditing(null);
                      }}
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="tableWrap">
                  <h3>Sponsor records</h3>
                  <table>
                    <thead>
                      <tr>
                        <th>Logo</th>
                        <th>Company Name</th>
                        <th>Public Site</th>
                        <th>Category</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Actions</th>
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
                                title="Click to view large logo"
                                onClick={() =>
                                  setLightbox({
                                    src: s.logo_url,
                                    title: s.name,
                                    subtitle: 'Sponsor Logo',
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
                                    <EyeOff size={14} /> Hide
                                  </>
                                ) : (
                                  <>
                                    <Eye size={14} /> View
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                          <td>{s.category}</td>
                          <td>{money(s.amount)}</td>
                          <td>{s.status}</td>
                          <td>
                            <div className="rowActions">
                              <button
                                type="button"
                                className="iconbtn"
                                title="Edit sponsor"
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
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    className="outline"
                                    onClick={() => setConfirmDeleteSponsorId(null)}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="iconbtn"
                                  title="Delete sponsor"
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
                <h3>Edit all public website content</h3>
                <div className="formgrid">
                  {Object.entries(site).map(([k, v]) => (
                    <label key={k}>
                      {k === 'fee'
                        ? 'fee (fixed ₹450)'
                        : k === 'tshirt_deadline'
                          ? 'registration deadline'
                          : k.replaceAll('_', ' ')}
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
                <p className="muted tiny">
                  The Namma Uzhavargal logo is bundled at /logo.jpg and the UPI QR image is at
                  /upi-qr.png. You may replace logo_url or qr_url with any publicly accessible
                  image URL. Set registration_open to true or false.
                </p>
                <button className="goldbtn" onClick={saveSite}>
                  <Save size={15} /> Save public website changes
                </button>
              </div>
            )}
          </>
        )}
        {notice && <p className="notice">{notice}</p>}
      </section>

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
