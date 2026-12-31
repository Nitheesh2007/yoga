import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flag,
  HeartHandshake,
  Instagram,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Navigation,
  Phone,
  Printer,
  QrCode,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { configured, supabase } from './supabase';
import {
  BENEFITS_MEDIA,
  BLOOD_GROUPS,
  DISTRICT_OPTIONS,
  INDIAN_STATES,
  INSTITUTION_TYPES,
  SPONSOR_TIERS,
  TSHIRT_SIZES,
  VOLUNTEER_AVAILABILITY,
  VOLUNTEER_INTERESTS,
} from './eventContent';
import {
  COPY,
  DEFAULT_SITE_TA,
  DISTRICT_LABELS_TA,
  GENDER_LABELS,
  type Lang,
} from './translations';
import {
  downloadPassPng,
  generateQrDataUrl,
  getVerificationUrl,
  type PassEventMeta,
  type RegPass,
} from './passGenerator';
import { AdminPanel } from './AdminPanel';
import {
  computeAgeFromDob,
  computeNextRegCode,
  DEFAULT_SITE,
  formatParticipantAge,
  isSchemaError,
  normalizeStatus,
  sanitizeSiteFromDb,
  type AdminRegistration,
  type RegistrationStats,
  type SiteSettings,
  type Sponsor,
  type Theme,
  type VerifyResult,
  type VolunteerRecord,
} from './types';

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('marathon_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('marathon_lang');
    if (saved === 'en' || saved === 'ta') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [view, setView] = useState<'public' | 'admin'>('public');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [site, setSite] = useState<SiteSettings>(DEFAULT_SITE);
  const [stats, setStats] = useState<RegistrationStats>({
    total_count: 0,
    confirmed_count: 0,
    reserved_count: 0,
    max_capacity: 0,
    available_slots: -1,
    highest_registration_code: 'NONE',
    next_registration_code: 'MY27-000001',
  });
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [galleryFilter, setGalleryFilter] = useState<string>('ALL');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [lightbox, setLightbox] = useState<{
    src: string;
    title: string;
    caption: string;
  } | null>(null);
  const [toast, setToast] = useState('');

  // Countdown to 7 February 2027 (06:00 AM IST)
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  useEffect(() => {
    const targetMs = new Date('2027-02-07T06:00:00+05:30').getTime();
    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      setCountdown({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        mins: Math.floor((diff % 3600000) / 60000),
        secs: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Registration Form State
  const [selectedCategory, setSelectedCategory] = useState<string>('5 KM Marathon');
  const [regForm, setRegForm] = useState({
    name: '',
    dob: '',
    age: '',
    gender: 'Male',
    phone: '',
    email: '',
    blood_group: '',
    district: DISTRICT_OPTIONS[0] as string,
    customDistrict: '',
    state: 'Tamil Nadu',
    address: '',
    institution_type: INSTITUTION_TYPES[0] as string,
    institution: '',
    t_shirt_size: 'M',
    emergency_person: '',
    emergency_contact: '',
    guardian: '',
    payment_ref: '',
    parent_consent: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [regError, setRegError] = useState('');
  const [submittedPass, setSubmittedPass] = useState<RegPass | null>(null);
  const [submittedQr, setSubmittedQr] = useState('');

  // Pass Lookup & Verify ID State
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupDob, setLookupDob] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupPasses, setLookupPasses] = useState<RegPass[]>([]);
  const [lookupQrs, setLookupQrs] = useState<Record<string, string>>({});

  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [verifyChecked, setVerifyChecked] = useState(false);

  // Volunteer Registration State
  const [volForm, setVolForm] = useState({
    full_name: '',
    mobile: '',
    email: '',
    district: DISTRICT_OPTIONS[0] as string,
    interest: VOLUNTEER_INTERESTS[0] as string,
    availability: VOLUNTEER_AVAILABILITY[0] as string,
  });
  const [volSubmitting, setVolSubmitting] = useState(false);
  const [volError, setVolError] = useState('');
  const [volSuccess, setVolSuccess] = useState(false);

  // Admin State
  const [session, setSession] = useState<Session | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(true);
  const [schemaSyncPending, setSchemaSyncPending] = useState(false);
  const [adminRegs, setAdminRegs] = useState<AdminRegistration[]>([]);
  const [adminSponsors, setAdminSponsors] = useState<Sponsor[]>([]);
  const [adminVolunteers, setAdminVolunteers] = useState<VolunteerRecord[]>([]);

  const t = COPY[lang];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3400);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('marathon_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === 'ta' ? 'ta' : 'en';
    try {
      localStorage.setItem('marathon_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const effectiveSite = useMemo<SiteSettings>(() => {
    if (lang === 'ta') {
      return {
        ...site,
        title: DEFAULT_SITE_TA.title,
        tagline: DEFAULT_SITE_TA.tagline,
        organiser: DEFAULT_SITE_TA.organiser,
        date: DEFAULT_SITE_TA.date,
        reporting_time:
          site.reporting_time === DEFAULT_SITE.reporting_time
            ? DEFAULT_SITE_TA.reporting_time
            : site.reporting_time,
        flagoff_time:
          site.flagoff_time === DEFAULT_SITE.flagoff_time
            ? DEFAULT_SITE_TA.flagoff_time
            : site.flagoff_time,
        venue: DEFAULT_SITE_TA.venue,
        district: DEFAULT_SITE_TA.district,
        inclusions: DEFAULT_SITE_TA.inclusions,
        about: DEFAULT_SITE_TA.about,
        eligibility: DEFAULT_SITE_TA.eligibility,
      };
    }
    return site;
  }, [lang, site]);

  const passMeta = useMemo<PassEventMeta>(
    () => ({
      organiser: effectiveSite.organiser,
      title: effectiveSite.title,
      date: effectiveSite.date,
      time: effectiveSite.flagoff_time || effectiveSite.date,
      venue: effectiveSite.venue,
      district: effectiveSite.district,
      logoUrl: site.logo_url || '/logo.jpg',
    }),
    [effectiveSite, site.logo_url],
  );

  const activeCategories = useMemo(
    () => site.categories.filter((c) => c.active !== false),
    [site.categories],
  );

  const selectedCategoryObj = useMemo(
    () =>
      activeCategories.find((c) => c.name === selectedCategory) ||
      activeCategories[0] ||
      site.categories[0],
    [activeCategories, selectedCategory, site.categories],
  );

  const loadStats = async () => {
    if (!configured) return;
    const { data, error } = await supabase.rpc('get_registration_stats');
    if (error) {
      if (isSchemaError(error)) setSchemaSyncPending(true);
      return;
    }
    setSchemaSyncPending(false);
    const row = Array.isArray(data) ? data[0] : data;
    if (row) {
      setStats({
        total_count: Number(row.total_count ?? Number(row.confirmed_count ?? 0) + Number(row.reserved_count ?? 0)),
        confirmed_count: Number(row.confirmed_count ?? 0),
        reserved_count: Number(row.reserved_count ?? 0),
        max_capacity: Number(row.max_capacity ?? 0),
        available_slots: Number(row.available_slots ?? -1),
        highest_registration_code: String(row.highest_registration_code || 'NONE'),
        next_registration_code: String(row.next_registration_code || '').trim() || 'MY27-000001',
      });
    }
  };

  const loadPublicData = async () => {
    if (!configured) return;
    const [{ data: siteRow }, { data: sponsorRows }] = await Promise.all([
      supabase.from('site_settings').select('data').eq('id', 1).maybeSingle(),
      supabase
        .from('sponsors')
        .select('*')
        .eq('show_on_site', true)
        .order('created_at', { ascending: false }),
    ]);

    if (siteRow?.data) {
      setSite(sanitizeSiteFromDb(siteRow.data as Record<string, unknown>));
    }
    if (sponsorRows) {
      setSponsors(sponsorRows as Sponsor[]);
    }
  };

  const loadAdminData = async (currentSession: Session | null) => {
    if (!configured || !currentSession) return;
    const { data: prof } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', currentSession.user.id)
      .maybeSingle();

    const adminOk = prof?.role === 'admin';
    setIsAdminUser(adminOk);
    if (!adminOk) return;

    const [{ data: regs }, { data: spList }, { data: vols }] = await Promise.all([
      supabase.from('registrations').select('*').order('created_at', { ascending: false }),
      supabase.from('sponsors').select('*').order('created_at', { ascending: false }),
      supabase.from('volunteers').select('*').order('created_at', { ascending: false }),
    ]);

    if (regs) {
      const typed = regs as AdminRegistration[];
      setAdminRegs(typed);
      const confirmed = typed.filter((r) => normalizeStatus(r) === 'confirmed').length;
      const pending = typed.filter((r) => normalizeStatus(r) === 'pending').length;
      setStats((prev) => ({
        ...prev,
        total_count: typed.filter((r) => normalizeStatus(r) !== 'failed').length,
        confirmed_count: confirmed,
        reserved_count: pending,
        next_registration_code: computeNextRegCode(typed),
      }));
    }
    if (spList) setAdminSponsors(spList as Sponsor[]);
    if (vols) setAdminVolunteers(vols as VolunteerRecord[]);
  };

  const refreshAllData = async () => {
    await Promise.all([loadStats(), loadPublicData()]);
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      await loadAdminData(data.session);
    }
  };

  useEffect(() => {
    refreshAllData();
    const params = new URLSearchParams(window.location.search);
    const vCode = params.get('verify');
    if (vCode) {
      setVerifyCodeInput(vCode.toUpperCase());
      runVerificationLookup(vCode);
    }
    if (window.location.pathname === '/admin' || params.get('admin') === '1') {
      setView('admin');
    }
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, s) => {
      setSession(s);
      if (s) loadAdminData(s);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!submittedPass?.registration_code) {
      setSubmittedQr('');
      return;
    }
    generateQrDataUrl(getVerificationUrl(submittedPass.registration_code)).then(setSubmittedQr);
  }, [submittedPass]);

  useEffect(() => {
    if (lookupPasses.length === 0) {
      setLookupQrs({});
      return;
    }
    Promise.all(
      lookupPasses
        .filter((p) => p.registration_code)
        .map(async (p) => [
          p.registration_code,
          await generateQrDataUrl(getVerificationUrl(p.registration_code)),
        ]),
    ).then((entries) => setLookupQrs(Object.fromEntries(entries)));
  }, [lookupPasses]);

  const isRegistrationClosed =
    !site.registration_open ||
    (stats.max_capacity > 0 && stats.available_slots === 0) ||
    new Date().toISOString().slice(0, 10) > (site.tshirt_deadline || '2027-01-20');

  const derivedAgeFromDob = useMemo(
    () => (regForm.dob ? Number.parseInt(computeAgeFromDob(regForm.dob) || '0', 10) : 0),
    [regForm.dob],
  );
  const currentAgeNum = Number.parseInt(regForm.age || '0', 10) || derivedAgeFromDob;
  const isMinor = currentAgeNum > 0 && currentAgeNum < 18;

  const runVerificationLookup = async (codeRaw: string) => {
    const clean = codeRaw.trim().toUpperCase();
    if (!clean) return;
    setVerifyLoading(true);
    setVerifyChecked(true);
    if (!configured) {
      setVerifyResult({ valid: false });
      setVerifyLoading(false);
      return;
    }
    const { data, error } = await supabase.rpc('verify_registration_code', { p_code: clean });
    if (error && isSchemaError(error)) {
      setSchemaSyncPending(true);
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
          age: r.age,
          gender: r.gender,
          marathon_category: r.marathon_category || r.course,
          district: r.district,
          t_shirt_size: r.t_shirt_size,
          payment_status: normalizeStatus(r),
        });
      } else {
        setVerifyResult({ valid: false, registration_code: clean });
      }
      setVerifyLoading(false);
      return;
    }
    setVerifyResult((data as VerifyResult) || { valid: false, registration_code: clean });
    setVerifyLoading(false);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (isRegistrationClosed) {
      setRegError(t.register.closedBanner);
      return;
    }
    if (!configured) {
      setRegError('Database is not configured in .env yet.');
      return;
    }

    const phoneDigits = regForm.phone.replace(/\D/g, '');
    const emergencyDigits = regForm.emergency_contact.replace(/\D/g, '');
    const districtVal =
      regForm.district === 'Other' ? regForm.customDistrict.trim() : regForm.district;
    const utrClean = regForm.payment_ref.trim().toUpperCase();

    if (regForm.name.trim().length < 2) {
      setRegError('Please enter participant full name.');
      return;
    }
    if (!regForm.dob) {
      setRegError('Please enter Date of Birth.');
      return;
    }
    if (phoneDigits.length !== 10) {
      setRegError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!districtVal) {
      setRegError('Please specify your district.');
      return;
    }
    if (!regForm.address.trim()) {
      setRegError('Please enter your postal address.');
      return;
    }
    if (!regForm.emergency_person.trim() || emergencyDigits.length < 10) {
      setRegError('Please enter emergency contact person name and 10-digit number.');
      return;
    }
    if (isMinor && !regForm.guardian.trim()) {
      setRegError('Parent / Guardian name is required for participants under 18 years.');
      return;
    }
    if (!regForm.parent_consent) {
      setRegError('Please confirm the marathon declaration and consent checkbox.');
      return;
    }
    if (!/^[A-Z0-9]{8,40}$/.test(utrClean)) {
      setRegError('Please enter a valid 8–40 character Payment Reference / UTR.');
      return;
    }

    setSubmitting(true);

    const legacyPayload = {
      p_name: regForm.name.trim(),
      p_dob: regForm.dob,
      p_gender: regForm.gender,
      p_phone: phoneDigits,
      p_email: regForm.email.trim() || null,
      p_institution: regForm.institution.trim() || 'Open Participant',
      p_course: selectedCategory,
      p_district: districtVal,
      p_guardian: regForm.guardian.trim() || regForm.emergency_person.trim(),
      p_emergency: emergencyDigits,
      p_payment_ref: utrClean,
      p_t_shirt_size: regForm.t_shirt_size,
      p_parent_consent: regForm.parent_consent,
    };

    const fullPayload = {
      ...legacyPayload,
      p_institution_type: regForm.institution_type,
      p_age: currentAgeNum > 0 ? currentAgeNum : null,
      p_state: regForm.state,
      p_address: regForm.address.trim(),
      p_emergency_person: regForm.emergency_person.trim(),
      p_blood_group: regForm.blood_group,
      p_category: selectedCategory,
    };

    let { data, error } = await supabase.rpc('submit_registration', fullPayload);
    if (error && isSchemaError(error)) {
      const legacyRetry = await supabase.rpc('submit_registration', legacyPayload);
      data = legacyRetry.data;
      error = legacyRetry.error;
    }

    setSubmitting(false);

    if (error) {
      setRegError(error.message);
      return;
    }

    const regCode = String(data || '').trim();
    const passObj: RegPass = {
      registration_code: regCode,
      name: regForm.name.trim(),
      dob: regForm.dob,
      age: currentAgeNum > 0 ? currentAgeNum : null,
      gender: regForm.gender,
      phone: phoneDigits,
      institution_type: regForm.institution_type,
      institution: regForm.institution.trim(),
      course: selectedCategory,
      marathon_category: selectedCategory,
      district: districtVal,
      state: regForm.state,
      address: regForm.address.trim(),
      guardian: regForm.guardian.trim() || regForm.emergency_person.trim(),
      emergency: emergencyDigits,
      emergency_person: regForm.emergency_person.trim(),
      blood_group: regForm.blood_group,
      t_shirt_size: regForm.t_shirt_size,
      payment_ref: utrClean,
      upi_paid: false,
      payment_status: 'pending',
      created_at: new Date().toISOString(),
    };
    setSubmittedPass(passObj);
    setRegForm({
      name: '',
      dob: '',
      age: '',
      gender: 'Male',
      phone: '',
      email: '',
      blood_group: '',
      district: DISTRICT_OPTIONS[0],
      customDistrict: '',
      state: 'Tamil Nadu',
      address: '',
      institution_type: INSTITUTION_TYPES[0],
      institution: '',
      t_shirt_size: 'M',
      emergency_person: '',
      emergency_contact: '',
      guardian: '',
      payment_ref: '',
      parent_consent: false,
    });
    await refreshAllData();
    showToast(`Registered! Your ID: ${regCode || 'Saved'}`);
  };

  const handleVolunteerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setVolError('');
    setVolSuccess(false);
    if (!configured) {
      setVolError(t.volunteer.notConfigured);
      return;
    }
    const mobileDigits = volForm.mobile.replace(/\D/g, '');
    if (volForm.full_name.trim().length < 2 || mobileDigits.length !== 10) {
      setVolError('Please enter your full name and valid 10-digit mobile number.');
      return;
    }
    setVolSubmitting(true);
    let { error } = await supabase.rpc('submit_volunteer', {
      p_full_name: volForm.full_name.trim(),
      p_mobile: mobileDigits,
      p_email: volForm.email.trim(),
      p_district: volForm.district,
      p_interest: volForm.interest,
      p_availability: volForm.availability,
    });
    if (error && isSchemaError(error)) {
      const retry = await supabase.from('volunteers').insert({
        full_name: volForm.full_name.trim(),
        mobile: mobileDigits,
        email: volForm.email.trim(),
        district: volForm.district,
        interest: volForm.interest,
        availability: volForm.availability,
      });
      error = retry.error;
    }
    setVolSubmitting(false);
    if (error) {
      setVolError(error.message);
      return;
    }
    setVolSuccess(true);
    setVolForm({
      full_name: '',
      mobile: '',
      email: '',
      district: DISTRICT_OPTIONS[0],
      interest: VOLUNTEER_INTERESTS[0],
      availability: VOLUNTEER_AVAILABILITY[0],
    });
    showToast(t.volunteer.successMsg);
  };

  const handleLookupPass = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupPasses([]);
    const digits = lookupPhone.replace(/\D/g, '');
    if (!digits && !lookupDob) {
      setLookupError(t.register.pass.needInput);
      return;
    }
    setLookupLoading(true);
    const { data, error } = await supabase.rpc('lookup_registration_passes', {
      p_phone: digits || '',
      p_dob: lookupDob || null,
    });
    setLookupLoading(false);
    if (error || !data || (data as RegPass[]).length === 0) {
      setLookupError(t.register.pass.noMatches);
      return;
    }
    setLookupPasses(data as RegPass[]);
  };

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'ALL') return site.gallery_items;
    return site.gallery_items.filter((g) => g.category === galleryFilter);
  }, [site.gallery_items, galleryFilter]);

  const groupedSponsors = useMemo(() => {
    const map: Record<string, Sponsor[]> = {};
    for (const tier of SPONSOR_TIERS) map[tier] = [];
    for (const sp of sponsors) {
      const tKey = SPONSOR_TIERS.includes((sp.tier || sp.category) as typeof SPONSOR_TIERS[number])
        ? String(sp.tier || sp.category)
        : 'Supporting Partners';
      map[tKey].push(sp);
    }
    return SPONSOR_TIERS.filter((tier) => map[tier].length > 0).map((tier) => ({
      tier,
      items: map[tier],
    }));
  }, [sponsors]);

  const validWhatsappDigits = site.whatsapp_number.replace(/\D/g, '');
  const validPhoneHref = site.contact_phone.trim();
  const validEmailHref = site.contact_email.trim();
  const hasValidMapsUrl =
    /^https?:\/\//i.test(site.maps_url.trim()) &&
    !site.maps_url.toLowerCase().includes('placeholder');
  const hasValidInstagram = /^https?:\/\//i.test(site.instagram_url.trim());

  const handleSelectCategoryAndRegister = (catName: string) => {
    setSelectedCategory(catName);
    const el = document.getElementById('register');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const renderPassCard = (pass: RegPass, qrDataUrl: string) => {
    const st = normalizeStatus(pass);
    return (
      <div className="passCard" key={pass.registration_code || pass.payment_ref}>
        <div className="passHeader">
          <div>
            <span className="eyebrow">{effectiveSite.organiser}</span>
            <h3 style={{ fontSize: '1.5rem' }}>{effectiveSite.title}</h3>
            <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>
              {effectiveSite.date} • {effectiveSite.venue}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--accent)' }}>
              {pass.registration_code || 'PENDING ID'}
            </div>
            <span className={`statusPill statusPill--${st}`}>
              {st === 'confirmed'
                ? t.register.pass.verified
                : st === 'failed'
                  ? t.register.pass.failed
                  : t.register.pass.pending}
            </span>
          </div>
        </div>

        <div className="passBodyGrid">
          <div className="passFieldsGrid">
            <div className="passField">
              <small>{t.register.pass.labels.name}</small>
              <strong>{pass.name}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.category}</small>
              <strong style={{ color: 'var(--accent)' }}>
                {pass.marathon_category || pass.course || '5 KM Marathon'}
              </strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.gender}</small>
              <strong>{pass.gender}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.age}</small>
              <strong>{formatParticipantAge(pass)}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.tshirt}</small>
              <strong>{pass.t_shirt_size}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.blood}</small>
              <strong>{pass.blood_group || '—'}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.phone}</small>
              <strong>{pass.phone}</strong>
            </div>
            <div className="passField">
              <small>{t.register.pass.labels.utr}</small>
              <strong>{pass.payment_ref}</strong>
            </div>
          </div>

          {qrDataUrl && (
            <div className="passQrWrap">
              <img src={qrDataUrl} alt="Verification QR" className="passQrImg" />
              <small>{pass.registration_code}</small>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
          <button
            type="button"
            className="btn btnPrimary btnSm"
            onClick={() => downloadPassPng(pass, passMeta)}
          >
            <Download size={14} /> {t.register.pass.downloadOne}
          </button>
          <button
            type="button"
            className="btn btnSecondary btnSm"
            onClick={() => window.print()}
          >
            <Printer size={14} /> {t.register.pass.printOne}
          </button>
          {validEmailHref && (
            <a
              className="btn btnSecondary btnSm"
              href={`mailto:${validEmailHref}?subject=${encodeURIComponent(
                `Grand Marathon 2027 Confirmation — ${pass.registration_code}`,
              )}&body=${encodeURIComponent(
                `Runner: ${pass.name}\nRegistration ID: ${pass.registration_code}\nCategory: ${
                  pass.marathon_category || pass.course
                }\nPayment Ref: ${pass.payment_ref}\nStatus: ${st}`,
              )}`}
            >
              <Mail size={14} /> {t.register.emailCopyBtn}
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* TOP NAVIGATION BAR */}
      <header className="topbar noPrint">
        <div className="wrap topbarInner">
          <a href="#top" className="brand" onClick={() => setView('public')}>
            <div className="brandLogoWrap">
              <img src={site.logo_url || '/logo.jpg'} alt="Namma Uzhavargal Foundation" className="brandLogo" />
            </div>
            <div className="brandText">
              <strong>{effectiveSite.organiser}</strong>
              <span>{effectiveSite.title}</span>
            </div>
          </a>

          {view === 'public' && (
            <nav className="navLinks" aria-label="Main Navigation">
              <a href="#categories">{t.nav.categories}</a>
              <a href="#benefits">{t.nav.benefits}</a>
              <a href="#schedule">{t.nav.schedule}</a>
              <a href="#rules">{t.nav.rules}</a>
              <a href="#gallery">{t.nav.gallery}</a>
              <a href="#sponsors">{t.nav.sponsors}</a>
              <a href="#volunteer">{t.nav.volunteer}</a>
              <a href="#faq">{t.nav.faq}</a>
              <a href="#contact">{t.nav.contact}</a>
            </nav>
          )}

          <div className="navRight">
            <div className="langToggle" role="group" aria-label="Language Switcher">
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
              aria-label="Toggle Light or Dark Mode"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <button
              type="button"
              className="btn btnSm topbarAdminBtn"
              onClick={() => {
                setView(view === 'public' ? 'admin' : 'public');
                refreshAllData();
              }}
            >
              <Lock size={14} />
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
            <a href="#details" onClick={() => setMobileMenuOpen(false)}>
              {t.hero.ctaDetails}
            </a>
            <a href="#categories" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.categories}
            </a>
            <a href="#benefits" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.benefits}
            </a>
            <a href="#schedule" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.schedule}
            </a>
            <a href="#rules" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.rules}
            </a>
            <a href="#gallery" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.gallery}
            </a>
            <a href="#sponsors" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.sponsors}
            </a>
            <a href="#volunteer" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.volunteer}
            </a>
            <a href="#verify" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.verify}
            </a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.faq}
            </a>
            <a href="#contact" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.contact}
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

      {view === 'admin' ? (
        <AdminPanel
          lang={lang}
          session={session}
          isAdminUser={isAdminUser}
          schemaSyncPending={schemaSyncPending}
          site={site}
          stats={stats}
          adminRegs={adminRegs}
          adminSponsors={adminSponsors}
          adminVolunteers={adminVolunteers}
          passMeta={passMeta}
          refreshAllData={refreshAllData}
          showToast={showToast}
        />
      ) : (
        <main id="top">
          {/* ENERGETIC ORANGE TICKER STRIP */}
          <div className="tickerStrip" role="status">
            <div className="tickerTrack">
              {[0, 1].map((idx) => (
                <span className="tickerItem" key={idx} aria-hidden={idx === 1}>
                  <Sparkles size={14} />
                  <span>{isRegistrationClosed ? t.hero.closedBanner : t.hero.marqueeText}</span>
                </span>
              ))}
            </div>
          </div>

          {/* 3. FULL-BLEED ATHLETIC HERO BANNER */}
          <section
            className="hero"
            style={{ backgroundImage: `url('${site.hero_image_url || '/hero-marathon.jpg'}')` }}
          >
            <div className="heroOverlay" />
            <div className="wrap">
              <div className="heroGrid">
                <div>
                  <div className="heroPresents">{t.hero.presents}</div>
                  <h1 className="heroTitle">{t.hero.title}</h1>
                  <p className="heroTagline">{t.hero.tagline}</p>

                  <div className="heroMetaBadges">
                    <div className="heroMetaRow">
                      <Calendar size={18} />
                      <span>{t.hero.dateBanner}</span>
                    </div>
                    <div className="heroMetaRow">
                      <MapPin size={18} />
                      <span>{t.hero.venueBanner}</span>
                    </div>
                  </div>

                  <div className="heroDeadlinePill">
                    <Clock size={16} />
                    <span>{t.hero.deadlineLine}</span>
                  </div>

                  <div className="heroInclusiveBadge">
                    <Users size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                    <span>{t.hero.inclusivePill}</span>
                  </div>

                  <div className="heroActions">
                    <a href="#register" className="btn btnPrimary">
                      {t.hero.ctaRegister}
                    </a>
                    <a href="#categories" className="btn btnHeroOutline">
                      {t.hero.ctaCategories}
                    </a>
                    <a href="#details" className="btn btnHeroOutline">
                      {t.hero.ctaDetails}
                    </a>
                  </div>

                  <div className="shareRow">
                    <button
                      type="button"
                      className="btn btnDark btnSm"
                      onClick={() => {
                        const text = `${t.hero.presents} ${t.hero.title} — ${t.hero.tagline} Date: ${t.hero.dateBanner} at ${t.hero.venueBanner}. Open to everyone! Register before ${site.tshirt_deadline}: ${window.location.origin}`;
                        window.open(
                          `https://wa.me/?text=${encodeURIComponent(text)}`,
                          '_blank',
                          'noopener,noreferrer',
                        );
                      }}
                    >
                      <Share2 size={14} /> {t.hero.shareWhatsapp}
                    </button>
                    <button
                      type="button"
                      className="btn btnDark btnSm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(window.location.origin);
                          showToast(t.hero.linkCopied);
                        } catch {
                          showToast(window.location.origin);
                        }
                      }}
                    >
                      <Copy size={14} /> {t.hero.copyLink}
                    </button>
                  </div>
                </div>

                {/* Right Glass Athletic Stats & Countdown Panel */}
                <aside className="heroPanel">
                  <span className="eyebrow" style={{ marginBottom: 4 }}>
                    {t.hero.countdownLabel}
                  </span>
                  <div className="countdownGrid">
                    <div className="countBox">
                      <strong>{countdown.days}</strong>
                      <span>{t.hero.units[0]}</span>
                    </div>
                    <div className="countBox">
                      <strong>{String(countdown.hours).padStart(2, '0')}</strong>
                      <span>{t.hero.units[1]}</span>
                    </div>
                    <div className="countBox">
                      <strong>{String(countdown.mins).padStart(2, '0')}</strong>
                      <span>{t.hero.units[2]}</span>
                    </div>
                    <div className="countBox">
                      <strong>{String(countdown.secs).padStart(2, '0')}</strong>
                      <span>{t.hero.units[3]}</span>
                    </div>
                  </div>

                  <div className="heroStatGrid">
                    <div className="heroStatCell">
                      <span>{t.hero.liveStats.registered}</span>
                      <strong>{stats.total_count}</strong>
                    </div>
                    <div className="heroStatCell">
                      <span>{t.hero.liveStats.confirmed}</span>
                      <strong style={{ color: '#4ade80' }}>{stats.confirmed_count}</strong>
                    </div>
                    <div className="heroStatCell">
                      <span>{t.hero.liveStats.nextId}</span>
                      <strong style={{ color: 'var(--accent)', fontSize: '1.08rem' }}>
                        {stats.next_registration_code}
                      </strong>
                    </div>
                    <div className="heroStatCell">
                      <span>{t.hero.liveStats.categories}</span>
                      <strong>{activeCategories.length}</strong>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </section>

          {/* 4. EVENT INFORMATION */}
          <section id="details" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.info.eyebrow}</span>
                <h2>{t.info.heading}</h2>
                <p>{t.info.lead}</p>
              </div>

              <div className="grid2">
                <div className="card">
                  <div className="categoryMetaList" style={{ borderTop: 'none', paddingTop: 0 }}>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.eventName}</small>
                      <span>{effectiveSite.title}</span>
                    </div>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.organiser}</small>
                      <span>{effectiveSite.organiser}</span>
                    </div>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.date}</small>
                      <span>{effectiveSite.date}</span>
                    </div>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.reporting}</small>
                      <span>{effectiveSite.reporting_time}</span>
                    </div>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.flagoff}</small>
                      <span>{effectiveSite.flagoff_time}</span>
                    </div>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.venue}</small>
                      <span>{effectiveSite.venue}</span>
                    </div>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.deadline}</small>
                      <span>{site.tshirt_deadline}</span>
                    </div>
                    <div className="categoryMetaRow">
                      <small>{t.info.labels.status}</small>
                      <span
                        className={`statusPill statusPill--${
                          isRegistrationClosed ? 'failed' : 'confirmed'
                        }`}
                        style={{ width: 'fit-content', marginTop: 4 }}
                      >
                        {isRegistrationClosed ? t.info.labels.closed : t.info.labels.open}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="card" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div className="cardIcon">
                      <Flag size={22} />
                    </div>
                    <h3 style={{ fontSize: '1.45rem', marginBottom: 10 }}>{t.info.aboutTitle}</h3>
                    <p style={{ color: 'var(--muted)', marginBottom: 18 }}>{effectiveSite.about}</p>
                    <h4 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 8 }}>
                      {t.info.eligibleGroupsTitle}
                    </h4>
                    <ul className="listCheck">
                      {t.info.eligibleGroups.map((grp) => (
                        <li key={grp}>
                          <CheckCircle2 size={17} />
                          <span>{grp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 5. MARATHON CATEGORIES */}
          <section id="categories" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.categories.eyebrow}</span>
                <h2>{t.categories.heading}</h2>
                <p>{t.categories.lead}</p>
              </div>

              <div className="grid3">
                {activeCategories.map((cat) => (
                  <article className="categoryCard" key={cat.id}>
                    <div>
                      <div className="distanceBadge">{cat.distance}</div>
                      <h3 style={{ fontSize: '1.65rem', marginTop: 12 }}>
                        {lang === 'ta' ? cat.nameTa || cat.name : cat.name}
                      </h3>
                      <div className="categoryFeeTag" style={{ marginTop: 6 }}>
                        {cat.fee && cat.fee !== '0'
                          ? `₹${cat.fee}`
                          : t.categories.labels.feeUnset}
                      </div>
                      <span
                        className="statusPill statusPill--confirmed"
                        style={{ marginTop: 10 }}
                      >
                        {t.categories.allGendersBadge}
                      </span>

                      <div className="categoryMetaList" style={{ marginTop: 16 }}>
                        <div className="categoryMetaRow">
                          <small>{t.categories.labels.ageLimit}</small>
                          <span>{lang === 'ta' ? cat.ageLimitTa || cat.ageLimit : cat.ageLimit}</span>
                        </div>
                        <div className="categoryMetaRow">
                          <small>{t.categories.labels.eligibility}</small>
                          <span>
                            {lang === 'ta' ? cat.eligibilityTa || cat.eligibility : cat.eligibility}
                          </span>
                        </div>
                        <div className="categoryMetaRow">
                          <small>{t.categories.labels.inclusions}</small>
                          <span>
                            {lang === 'ta' ? cat.inclusionsTa || cat.inclusions : cat.inclusions}
                          </span>
                        </div>
                        <div className="categoryMetaRow">
                          <small>{t.categories.labels.prizes}</small>
                          <span>
                            {lang === 'ta' ? cat.prizeNoteTa || cat.prizeNote : cat.prizeNote}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btnPrimary"
                      onClick={() => handleSelectCategoryAndRegister(cat.name)}
                    >
                      {t.categories.cta} — {cat.distance}
                    </button>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* 7. REGISTRATION INCLUSIONS (WHAT EVERY REGISTERED RUNNER RECEIVES) */}
          <section id="benefits" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.benefits.eyebrow}</span>
                <h2>{t.benefits.heading}</h2>
                <p>{t.benefits.subtitle}</p>
              </div>

              <div className="galleryGrid">
                {BENEFITS_MEDIA.map((item) => {
                  const info = t.benefits.items[item.id];
                  return (
                    <article className="galleryCard" key={item.id}>
                      <div
                        className="galleryImgWrap"
                        onClick={() =>
                          setLightbox({
                            src: item.image,
                            title: info.title,
                            caption: info.caption,
                          })
                        }
                      >
                        <img
                          src={item.image}
                          alt={info.title}
                          className="galleryImg"
                          loading="lazy"
                        />
                        {item.sampleLabel && (
                          <span className="sampleBadge">{t.benefits.sampleBadge}</span>
                        )}
                      </div>
                      <div className="galleryBody">
                        <div className="galleryTitleRow">
                          <h3 style={{ fontSize: '1.3rem' }}>{info.title}</h3>
                          <button
                            type="button"
                            className="surfaceIconBtn"
                            title={t.benefits.zoomHint}
                            onClick={() =>
                              setLightbox({
                                src: item.image,
                                title: info.title,
                                caption: info.caption,
                              })
                            }
                          >
                            <ZoomIn size={16} />
                          </button>
                        </div>
                        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
                          {info.caption}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 8. EVENT SCHEDULE */}
          <section id="schedule" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.schedule.eyebrow}</span>
                <h2>{t.schedule.heading}</h2>
                <p>{t.schedule.lead}</p>
              </div>

              <div className="scheduleCard">
                {site.schedule.map((item) => (
                  <div className="scheduleRow" key={item.id}>
                    <div className="scheduleTime">
                      {lang === 'ta' ? item.timeTa || item.time : item.time}
                    </div>
                    <div>
                      <h4 style={{ fontSize: '1.08rem', fontWeight: 800, marginBottom: 4 }}>
                        {lang === 'ta' ? item.titleTa || item.title : item.title}
                      </h4>
                      <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
                        {lang === 'ta'
                          ? item.descriptionTa || item.description
                          : item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 9. MARATHON RULES & GUIDELINES */}
          <section id="rules" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.rules.eyebrow}</span>
                <h2>{t.rules.heading}</h2>
                <p>{t.rules.lead}</p>
              </div>

              <div className="grid3">
                {t.rules.items.map((rule) => (
                  <div className="card" key={rule.title}>
                    <div className="cardIcon">
                      <ShieldCheck size={22} />
                    </div>
                    <h3 style={{ fontSize: '1.22rem', marginBottom: 8 }}>{rule.title}</h3>
                    <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>{rule.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 10. PRIZES & AWARDS */}
          <section id="awards" className="section sectionDark">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.awards.eyebrow}</span>
                <h2>{t.awards.heading}</h2>
                <p>{t.awards.lead}</p>
              </div>

              <div className="grid3">
                {site.prizes.map((prz) => (
                  <div
                    className="card"
                    key={prz.id}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      borderColor: 'rgba(255, 90, 31, 0.35)',
                    }}
                  >
                    <div className="cardIcon">
                      <Trophy size={22} />
                    </div>
                    <h3 style={{ fontSize: '1.3rem', marginBottom: 6 }}>
                      {lang === 'ta' ? prz.tierTa || prz.tier : prz.tier}
                    </h3>
                    <strong style={{ color: '#ff8c61', fontSize: '0.88rem', marginBottom: 8 }}>
                      {lang === 'ta' ? prz.divisionTa || prz.division : prz.division}
                    </strong>
                    <p style={{ color: '#cbd5e1', fontSize: '0.92rem' }}>
                      {lang === 'ta' ? prz.detailsTa || prz.details : prz.details}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 11. DEDICATED GALLERY */}
          <section id="gallery" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.gallery.eyebrow}</span>
                <h2>{t.gallery.heading}</h2>
                <p>{t.gallery.lead}</p>
              </div>

              <div className="filterPills">
                {['ALL', 'Running', 'Training', 'Preparations', 'Volunteers', 'Highlights'].map(
                  (cat) => (
                    <button
                      type="button"
                      key={cat}
                      className={`filterPill ${galleryFilter === cat ? 'active' : ''}`}
                      onClick={() => setGalleryFilter(cat)}
                    >
                      {t.gallery.filters[cat] || cat}
                    </button>
                  ),
                )}
              </div>

              <div className="photoGrid3">
                {filteredGallery.map((photo) => {
                  const title = lang === 'ta' ? photo.titleTa || photo.title : photo.title;
                  return (
                    <article className="galleryCard" key={photo.id}>
                      <div
                        className="galleryImgWrap"
                        onClick={() =>
                          setLightbox({
                            src: photo.image,
                            title,
                            caption: t.gallery.filters[photo.category] || photo.category,
                          })
                        }
                      >
                        <img
                          src={photo.image}
                          alt={title}
                          className="galleryImg"
                          loading="lazy"
                        />
                        <span className="sampleBadge">
                          {t.gallery.filters[photo.category] || photo.category}
                        </span>
                      </div>
                      <div className="galleryBody">
                        <strong style={{ fontSize: '0.98rem' }}>{title}</strong>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 12. SPONSORS & PARTNERS */}
          <section id="sponsors" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.sponsors.eyebrow}</span>
                <h2>{t.sponsors.heading}</h2>
                <p>{t.sponsors.lead}</p>
              </div>

              {groupedSponsors.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  {t.sponsors.empty}
                </div>
              ) : (
                groupedSponsors.map(({ tier, items }) => (
                  <div className="sponsorTierGroup" key={tier}>
                    <div className="sponsorTierHeading">
                      <Award size={16} />
                      <span>{tier}</span>
                    </div>
                    <div className="sponsorGrid">
                      {items.map((sp) => (
                        <div className="sponsorCard" key={sp.id}>
                          {sp.logo_url && (
                            <img
                              src={sp.logo_url}
                              alt={sp.name}
                              className="sponsorLogo"
                              onClick={() =>
                                setLightbox({
                                  src: sp.logo_url || '',
                                  title: sp.name,
                                  caption: sp.tier || sp.category || t.sponsors.lightboxSub,
                                })
                              }
                            />
                          )}
                          <strong style={{ fontSize: '1rem' }}>{sp.name}</strong>
                          {sp.website_url && /^https?:\/\//i.test(sp.website_url) && (
                            <a
                              href={sp.website_url}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btnSecondary btnSm"
                            >
                              {t.sponsors.visitSite} <ExternalLink size={13} />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 6. ONLINE REGISTRATION + UPI PAYMENT + CONFIRMATION PASS */}
          <section id="register" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.register.eyebrow}</span>
                <h2>{t.register.heading}</h2>
                <p>{t.register.lead}</p>
              </div>

              <div className="nextIdBanner">
                <span>{t.register.nextIdLabel}</span>
                <span className="nextIdBadge">{stats.next_registration_code}</span>
              </div>

              {isRegistrationClosed && (
                <div className="alertBox alertError">{t.register.closedBanner}</div>
              )}

              <div className="regGrid">
                <form className="card" onSubmit={handleRegisterSubmit}>
                  {regError && <div className="alertBox alertError">{regError}</div>}

                  <h3 style={{ fontSize: '1.25rem', marginBottom: 14 }}>{t.register.sec1}</h3>
                  <div className="formGrid" style={{ marginBottom: 22 }}>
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
                        onChange={(e) => {
                          const dob = e.target.value;
                          setRegForm((prev) => ({
                            ...prev,
                            dob,
                            age: computeAgeFromDob(dob) || prev.age,
                          }));
                        }}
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
                      <label>{t.register.fields.bloodGroup}</label>
                      <select
                        value={regForm.blood_group}
                        onChange={(e) =>
                          setRegForm({ ...regForm, blood_group: e.target.value })
                        }
                      >
                        <option value="">{t.register.fields.bloodGroupSelect}</option>
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <h3 style={{ fontSize: '1.25rem', marginBottom: 14 }}>{t.register.sec2}</h3>
                  <div className="formGrid" style={{ marginBottom: 22 }}>
                    <div className="field">
                      <label>{t.register.fields.district}</label>
                      <select
                        value={regForm.district}
                        onChange={(e) => setRegForm({ ...regForm, district: e.target.value })}
                      >
                        {DISTRICT_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            {lang === 'ta' ? DISTRICT_LABELS_TA[d] || d : d}
                          </option>
                        ))}
                      </select>
                    </div>
                    {regForm.district === 'Other' && (
                      <div className="field">
                        <label>{t.register.fields.customDistrict}</label>
                        <input
                          required
                          value={regForm.customDistrict}
                          onChange={(e) =>
                            setRegForm({ ...regForm, customDistrict: e.target.value })
                          }
                          placeholder={t.register.fields.customDistrictPh}
                        />
                      </div>
                    )}
                    <div className="field">
                      <label>{t.register.fields.state}</label>
                      <select
                        value={regForm.state}
                        onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field fieldFull">
                      <label>{t.register.fields.address}</label>
                      <input
                        required
                        value={regForm.address}
                        onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                        placeholder={t.register.fields.addressPh}
                      />
                    </div>
                    <div className="field">
                      <label>{t.register.fields.institutionType}</label>
                      <select
                        value={regForm.institution_type}
                        onChange={(e) =>
                          setRegForm({ ...regForm, institution_type: e.target.value })
                        }
                      >
                        {INSTITUTION_TYPES.map((it) => (
                          <option key={it} value={it}>
                            {it}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>{t.register.fields.institution}</label>
                      <input
                        value={regForm.institution}
                        onChange={(e) =>
                          setRegForm({ ...regForm, institution: e.target.value })
                        }
                        placeholder={t.register.fields.institutionPh}
                      />
                    </div>
                  </div>

                  <h3 style={{ fontSize: '1.25rem', marginBottom: 14 }}>{t.register.sec3}</h3>
                  <div className="formGrid">
                    <div className="field">
                      <label>{t.register.fields.category}</label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                      >
                        {activeCategories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {lang === 'ta' ? `${c.nameTa || c.name} (${c.distance})` : `${c.name} (${c.distance})`}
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
                        {TSHIRT_SIZES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>{t.register.fields.emergencyPerson}</label>
                      <input
                        required
                        value={regForm.emergency_person}
                        onChange={(e) =>
                          setRegForm({ ...regForm, emergency_person: e.target.value })
                        }
                        placeholder={t.register.fields.emergencyPersonPh}
                      />
                    </div>
                    <div className="field">
                      <label>{t.register.fields.emergency}</label>
                      <input
                        type="tel"
                        required
                        value={regForm.emergency_contact}
                        onChange={(e) =>
                          setRegForm({ ...regForm, emergency_contact: e.target.value })
                        }
                        placeholder={t.register.fields.emergencyPh}
                      />
                    </div>
                    <div className="field fieldFull">
                      <label>
                        {t.register.fields.guardian}
                        {isMinor ? ' *' : ''}
                      </label>
                      <input
                        required={isMinor}
                        value={regForm.guardian}
                        onChange={(e) => setRegForm({ ...regForm, guardian: e.target.value })}
                        placeholder={t.register.fields.guardianPh}
                      />
                    </div>
                    {isMinor && (
                      <div className="fieldFull alertBox alertWarn" style={{ marginBottom: 0 }}>
                        {t.register.minorAlert}
                      </div>
                    )}
                    <div className="field fieldFull">
                      <label>{t.register.fields.utr}</label>
                      <input
                        required
                        value={regForm.payment_ref}
                        onChange={(e) =>
                          setRegForm({ ...regForm, payment_ref: e.target.value.toUpperCase() })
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
                    <div className="field fieldFull">
                      <button
                        type="submit"
                        className="btn btnPrimary"
                        disabled={submitting || isRegistrationClosed}
                      >
                        {isRegistrationClosed
                          ? t.register.submitClosed
                          : submitting
                            ? 'Submitting…'
                            : t.register.submitOpen}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Sticky UPI Payment Box */}
                <aside className="upiBox">
                  <span className="eyebrow">{t.register.upiTitle}</span>
                  <h3 style={{ fontSize: '1.4rem', marginBottom: 4 }}>{selectedCategory}</h3>
                  <div className="upiMetaRow">
                    <span>{t.register.upiFeeLabel}</span>
                    <strong style={{ color: 'var(--accent)', fontSize: '1.05rem' }}>
                      {selectedCategoryObj?.fee && selectedCategoryObj.fee !== '0'
                        ? `₹${selectedCategoryObj.fee}`
                        : `₹${site.fee}`}
                    </strong>
                  </div>
                  <div className="upiQrFrame">
                    <img src={site.qr_url || '/upi-qr.png'} alt="Official UPI QR Code" />
                  </div>
                  <div className="upiMetaRow">
                    <span>{t.register.upiIdLabel}</span>
                    <strong>{site.upi_id}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn btnSecondary btnSm"
                    style={{ width: '100%', marginTop: 12 }}
                    onClick={async () => {
                      await navigator.clipboard.writeText(site.upi_id);
                      showToast(t.register.copiedUpi);
                    }}
                  >
                    <Copy size={14} /> {t.register.copyUpi}
                  </button>
                  <p style={{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: 12 }}>
                    {t.register.upiNote}
                  </p>
                </aside>
              </div>

              {/* Instant Registration Confirmation */}
              {submittedPass && (
                <div style={{ marginTop: 28 }}>
                  <div className="alertBox alertSuccess">
                    {t.register.thankYou} — <strong>{submittedPass.registration_code}</strong>
                  </div>
                  {renderPassCard(submittedPass, submittedQr)}
                </div>
              )}

              {/* 10. VERIFY ID & DOWNLOAD PASS */}
              <div className="grid2" style={{ marginTop: 40 }}>
                <div id="verify" className="verifyCard" style={{ width: '100%', margin: 0 }}>
                  <span className="eyebrow">{t.verify.eyebrow}</span>
                  <h3 style={{ fontSize: '1.65rem', marginBottom: 8 }}>{t.verify.heading}</h3>
                  <p style={{ color: 'var(--muted)', fontSize: '0.92rem', marginBottom: 16 }}>
                    {t.verify.sub}
                  </p>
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
                      <QrCode size={16} />
                      {verifyLoading ? t.verify.checking : t.verify.btn}
                    </button>
                  </form>

                  {verifyChecked && verifyResult && (
                    <div>
                      {!verifyResult.valid ? (
                        <div className="alertBox alertError">
                          <strong>{t.verify.invalidTitle}:</strong> {t.verify.invalidDesc}
                        </div>
                      ) : (
                        <div>
                          <span
                            className={`verifyStatusBadge verifyStatusBadge--${
                              verifyResult.payment_status === 'confirmed'
                                ? 'valid'
                                : verifyResult.payment_status === 'failed'
                                  ? 'failed'
                                  : 'pending'
                            }`}
                          >
                            {verifyResult.payment_status === 'confirmed'
                              ? t.verify.validTitle
                              : verifyResult.payment_status === 'failed'
                                ? t.verify.failedTitle
                                : t.verify.pendingTitle}
                          </span>
                          <div className="passFieldsGrid">
                            <div className="passField">
                              <small>{t.register.pass.labels.id}</small>
                              <strong>{verifyResult.registration_code}</strong>
                            </div>
                            <div className="passField">
                              <small>{t.register.pass.labels.name}</small>
                              <strong>{verifyResult.name}</strong>
                            </div>
                            <div className="passField">
                              <small>{t.register.pass.labels.category}</small>
                              <strong>{verifyResult.marathon_category || '-'}</strong>
                            </div>
                            <div className="passField">
                              <small>{t.register.pass.labels.district}</small>
                              <strong>{verifyResult.district || '-'}</strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div id="pass" className="verifyCard" style={{ width: '100%', margin: 0 }}>
                  <span className="eyebrow">{t.register.pass.eyebrow}</span>
                  <h3 style={{ fontSize: '1.65rem', marginBottom: 8 }}>
                    {t.register.pass.title}
                  </h3>
                  <p style={{ color: 'var(--muted)', fontSize: '0.92rem', marginBottom: 16 }}>
                    {t.register.pass.sub}
                  </p>
                  <form className="formGrid" onSubmit={handleLookupPass}>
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
                    <div className="field fieldFull" style={{ flexDirection: 'row', gap: 10 }}>
                      <button type="submit" className="btn btnPrimary btnSm" disabled={lookupLoading}>
                        <Search size={14} />
                        {lookupLoading ? t.register.pass.searching : t.register.pass.findBtn}
                      </button>
                      {(lookupPasses.length > 0 || lookupError) && (
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          onClick={() => {
                            setLookupPasses([]);
                            setLookupError('');
                          }}
                        >
                          {t.register.pass.clearBtn}
                        </button>
                      )}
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
                <div style={{ marginTop: 20 }}>
                  {lookupPasses.map((p) =>
                    renderPassCard(p, lookupQrs[p.registration_code] || ''),
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 13. VOLUNTEER REGISTRATION */}
          <section id="volunteer" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.volunteer.eyebrow}</span>
                <h2>{t.volunteer.heading}</h2>
                <p>{t.volunteer.lead}</p>
              </div>

              <form className="verifyCard" onSubmit={handleVolunteerSubmit}>
                {volError && <div className="alertBox alertError">{volError}</div>}
                {volSuccess && <div className="alertBox alertSuccess">{t.volunteer.successMsg}</div>}
                <div className="formGrid">
                  <div className="field">
                    <label>{t.volunteer.fields.fullName}</label>
                    <input
                      required
                      value={volForm.full_name}
                      onChange={(e) => setVolForm({ ...volForm, full_name: e.target.value })}
                      placeholder={t.volunteer.fields.fullNamePh}
                    />
                  </div>
                  <div className="field">
                    <label>{t.volunteer.fields.mobile}</label>
                    <input
                      type="tel"
                      required
                      value={volForm.mobile}
                      onChange={(e) => setVolForm({ ...volForm, mobile: e.target.value })}
                      placeholder={t.volunteer.fields.mobilePh}
                    />
                  </div>
                  <div className="field">
                    <label>{t.volunteer.fields.email}</label>
                    <input
                      type="email"
                      value={volForm.email}
                      onChange={(e) => setVolForm({ ...volForm, email: e.target.value })}
                      placeholder={t.volunteer.fields.emailPh}
                    />
                  </div>
                  <div className="field">
                    <label>{t.volunteer.fields.district}</label>
                    <select
                      value={volForm.district}
                      onChange={(e) => setVolForm({ ...volForm, district: e.target.value })}
                    >
                      {DISTRICT_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {lang === 'ta' ? DISTRICT_LABELS_TA[d] || d : d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>{t.volunteer.fields.interest}</label>
                    <select
                      value={volForm.interest}
                      onChange={(e) => setVolForm({ ...volForm, interest: e.target.value })}
                    >
                      {VOLUNTEER_INTERESTS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>{t.volunteer.fields.availability}</label>
                    <select
                      value={volForm.availability}
                      onChange={(e) => setVolForm({ ...volForm, availability: e.target.value })}
                    >
                      {VOLUNTEER_AVAILABILITY.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field fieldFull">
                    <button type="submit" className="btn btnPrimary" disabled={volSubmitting}>
                      <HeartHandshake size={16} />
                      {volSubmitting ? t.volunteer.submitting : t.volunteer.submitBtn}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </section>

          {/* 14. FAQ */}
          <section id="faq" className="section sectionMuted">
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
                            flexShrink: 0,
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

          {/* 15. CONTACT SECTION */}
          <section id="contact" className="section">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.contact.eyebrow}</span>
                <h2>{t.contact.heading}</h2>
              </div>

              <div className="grid2">
                <div className="card">
                  <span className="eyebrow">{t.contact.org}</span>
                  <h3 style={{ fontSize: '1.6rem', marginBottom: 14 }}>{t.contact.event}</h3>
                  <div className="categoryMetaList" style={{ borderTop: 'none', paddingTop: 0 }}>
                    <div className="categoryMetaRow">
                      <small>{t.contact.venueLabel}</small>
                      <span>{effectiveSite.venue}</span>
                    </div>
                    {validPhoneHref && (
                      <div className="categoryMetaRow">
                        <small>{t.contact.phoneLabel}</small>
                        <a href={`tel:${validPhoneHref.replace(/\s+/g, '')}`}>
                          <strong>{validPhoneHref}</strong>
                        </a>
                      </div>
                    )}
                    {validEmailHref && (
                      <div className="categoryMetaRow">
                        <small>{t.contact.emailLabel}</small>
                        <a href={`mailto:${validEmailHref}`}>
                          <strong>{validEmailHref}</strong>
                        </a>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                    {validWhatsappDigits.length >= 10 && (
                      <a
                        href={`https://wa.me/${validWhatsappDigits}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btnPrimary btnSm"
                      >
                        <MessageCircle size={15} /> {t.contact.whatsappBtn}
                      </a>
                    )}
                    {hasValidMapsUrl && (
                      <a
                        href={site.maps_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btnSecondary btnSm"
                      >
                        <Navigation size={15} /> {t.contact.mapsBtn}
                      </a>
                    )}
                    {hasValidInstagram && (
                      <a
                        href={site.instagram_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btnSecondary btnSm"
                      >
                        <Instagram size={15} /> {t.contact.socialLabel}
                      </a>
                    )}
                  </div>
                </div>

                <div className="grid2" style={{ gridTemplateColumns: '1fr', gap: 16 }}>
                  <div className="card">
                    <span className="eyebrow">{t.contact.founderRole}</span>
                    <h4 style={{ fontSize: '1.15rem', marginBottom: 6 }}>{site.founder_name}</h4>
                    <a
                      href={`tel:${site.founder_contact.replace(/\s+/g, '')}`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--accent)' }}
                    >
                      <Phone size={15} /> {site.founder_contact}
                    </a>
                  </div>
                  <div className="card">
                    <span className="eyebrow">{t.contact.coordinatorRole}</span>
                    <h4 style={{ fontSize: '1.15rem', marginBottom: 6 }}>
                      {site.lead_coordinator_name}
                    </h4>
                    <a
                      href={`tel:${site.lead_coordinator_contact.replace(/\s+/g, '')}`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--accent)' }}
                    >
                      <Phone size={15} /> {site.lead_coordinator_contact}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* FOOTER */}
      <footer className="footer noPrint">
        <div className="wrap">
          <div className="footerGrid">
            <div>
              <h4>{effectiveSite.organiser}</h4>
              <p>
                <strong>{effectiveSite.title}</strong>
                <br />
                {effectiveSite.tagline}
              </p>
              <p style={{ marginTop: 10 }}>
                {effectiveSite.date}
                <br />
                {effectiveSite.venue}
              </p>
            </div>
            <div>
              <h4>{t.footer.quickLinks}</h4>
              <p>
                <a href="#categories">{t.nav.categories}</a>
                <br />
                <a href="#benefits">{t.nav.benefits}</a>
                <br />
                <a href="#schedule">{t.nav.schedule}</a>
                <br />
                <a href="#volunteer">{t.nav.volunteer}</a>
                <br />
                <a href="#register">{t.nav.register}</a>
              </p>
            </div>
            <div>
              <h4>{t.footer.contactTitle}</h4>
              <p>
                {site.contact_phone}
                <br />
                {site.contact_email}
                <br />
                {t.hero.deadlineLine}
              </p>
            </div>
          </div>
          <div className="footerBottom">
            <span>{t.footer.notice}</span>
            <a href="#top" style={{ color: 'var(--accent)', fontWeight: 700 }}>
              {t.footer.topBtn}
            </a>
          </div>
        </div>
      </footer>

      {/* LIGHTBOX */}
      {lightbox && (
        <div className="modalOverlay" onClick={() => setLightbox(null)}>
          <div className="lightboxCard" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.src} alt={lightbox.title} className="lightboxImg" />
            <div
              style={{
                padding: '16px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.2rem' }}>{lightbox.title}</h3>
                <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>{lightbox.caption}</p>
              </div>
              <button
                type="button"
                className="surfaceIconBtn"
                onClick={() => setLightbox(null)}
              >
                <X size={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast noPrint">{toast}</div>}
    </div>
  );
}
