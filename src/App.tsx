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
  DONATION_CAMPAIGNS,
  DONATION_PRESET_AMOUNTS,
  DONATION_PROJECTS,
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
import {
  downloadVolunteerIdCardPng,
  getVolunteerCode,
  getVolunteerVerifyUrl,
  isVolunteerApproved,
} from './volunteerCardGenerator';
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
  type DonationRecord,
  type MarathonCertificateRecord,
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
    max_capacity: 1000,
    available_slots: 1000,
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

  // Countdown to 7 June 2027 (06:00 AM IST)
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  useEffect(() => {
    const targetMs = new Date('2027-06-07T06:00:00+05:30').getTime();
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

  // Registration Form State (Kaapom Kalingarayan–style fieldsets + Checkout Modal)
  const [selectedCategory, setSelectedCategory] = useState<string>('5 KM Marathon Run');
  const [regForm, setRegForm] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    age: '',
    gender: 'Male',
    phone: '',
    email: '',
    blood_group: '',
    district: DISTRICT_OPTIONS[0] as string,
    customDistrict: '',
    state: 'Tamil Nadu',
    pincode: '',
    address: '',
    institution_type: INSTITUTION_TYPES[0] as string,
    institution: '',
    t_shirt_size: '',
    emergency_person: '',
    emergency_contact: '',
    guardian: '',
    parent_consent: false,
  });
  const [showTermsPanel, setShowTermsPanel] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutUtr, setCheckoutUtr] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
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
  const [volLookupPhone, setVolLookupPhone] = useState('');
  const [volLookupLoading, setVolLookupLoading] = useState(false);
  const [volLookupError, setVolLookupError] = useState('');
  const [volLookupCard, setVolLookupCard] = useState<VolunteerRecord | null>(null);
  const [volCardQr, setVolCardQr] = useState('');

  // Admin State
  const [session, setSession] = useState<Session | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [schemaSyncPending, setSchemaSyncPending] = useState(false);
  const [certSchemaPending, setCertSchemaPending] = useState(false);
  const [certSchemaDetail, setCertSchemaDetail] = useState('');
  const [adminRegs, setAdminRegs] = useState<AdminRegistration[]>([]);
  const [adminCerts, setAdminCerts] = useState<MarathonCertificateRecord[]>([]);
  const [adminSponsors, setAdminSponsors] = useState<Sponsor[]>([]);
  const [adminVolunteers, setAdminVolunteers] = useState<VolunteerRecord[]>([]);
  const [adminDonations, setAdminDonations] = useState<DonationRecord[]>([]);

  // Benevolent Donation State (Bilingual EN & TA)
  const [donAmount, setDonAmount] = useState<number>(1000);
  const [donCustomAmount, setDonCustomAmount] = useState<string>('');
  const [donFrequency, setDonFrequency] = useState<'One-Time' | 'Monthly'>('One-Time');
  const [donPaymentMode, setDonPaymentMode] = useState<string>('UPI (Google Pay, PhonePe, Paytm)');
  const [donProject, setDonProject] = useState<string>(DONATION_PROJECTS[0].value);
  const [donCampaign, setDonCampaign] = useState<string>(DONATION_CAMPAIGNS[0].value);
  const [donForm, setDonForm] = useState({
    donor_name: '',
    email: '',
    mobile: '',
    pan_number: '',
    city_address: '',
  });
  const [donErrors, setDonErrors] = useState<Record<string, string>>({});
  const [donModalOpen, setDonModalOpen] = useState(false);
  const [donUtr, setDonUtr] = useState('');
  const [donUtrError, setDonUtrError] = useState('');
  const [donSubmitting, setDonSubmitting] = useState(false);
  const [donError, setDonError] = useState('');
  const [donReceipt, setDonReceipt] = useState<DonationRecord | null>(null);
  const [donQr, setDonQr] = useState('');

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

  const prizeSummary = useMemo(() => {
    const parseInr = (val?: string) => Number(String(val || '').replace(/[^0-9]/g, '')) || 0;
    let totalWorth = 0;
    let winnerCount = 0;
    for (const p of site.prizes) {
      const p1 = parseInr(p.firstPrize || '3000');
      const p2 = parseInr(p.secondPrize || '2000');
      const p3 = parseInr(p.thirdPrize || '1000');
      const extras = Array.isArray(p.extraPrizes) ? p.extraPrizes : [];
      const extraSum = extras.reduce((sum, ex) => sum + parseInr(ex.amount), 0);
      const hasBothDivisions =
        (p.division || '').toLowerCase().includes('men') &&
        (p.division || '').toLowerCase().includes('women');
      const multiplier = hasBothDivisions ? 2 : 1;
      totalWorth += (p1 + p2 + p3 + extraSum) * multiplier;
      winnerCount += (3 + extras.length) * multiplier;
    }
    return {
      totalWorth: totalWorth > 0 ? totalWorth : 100000,
      winnerCount: winnerCount > 0 ? winnerCount : 36,
    };
  }, [site.prizes]);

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
    if (!configured || !currentSession) {
      setIsAdminUser(false);
      setAdminRegs([]);
      setAdminCerts([]);
      setAdminSponsors([]);
      setAdminVolunteers([]);
      setAdminDonations([]);
      return;
    }
    const { data: prof } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', currentSession.user.id)
      .maybeSingle();

    const adminOk = prof?.role === 'admin';
    setIsAdminUser(adminOk);
    if (!adminOk) {
      setAdminRegs([]);
      setAdminCerts([]);
      setAdminSponsors([]);
      setAdminVolunteers([]);
      setAdminDonations([]);
      return;
    }

    const [{ data: regs }, { data: spList }, { data: vols }, { data: certs, error: certErr }, { data: dons }] =
      await Promise.all([
        supabase.from('registrations').select('*').order('created_at', { ascending: false }),
        supabase.from('sponsors').select('*').order('created_at', { ascending: false }),
        supabase.from('volunteers').select('*').order('created_at', { ascending: false }),
        supabase.from('marathon_certificates').select('*'),
        supabase.from('donations').select('*').order('created_at', { ascending: false }),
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
    if (dons) setAdminDonations(dons as DonationRecord[]);

    if (certErr) {
      setCertSchemaDetail(certErr.message || 'Unknown database error');
      setCertSchemaPending(true);
      setAdminCerts([]);
    } else if (certs) {
      setCertSchemaDetail('');
      setCertSchemaPending(false);
      const sortedCerts = [...(certs as MarathonCertificateRecord[])].sort((a, b) =>
        String(b.updated_at || b.generated_at || b.created_at || '').localeCompare(
          String(a.updated_at || a.generated_at || a.created_at || ''),
        ),
      );
      setAdminCerts(sortedCerts);
    }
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
    const volParam = params.get('vol');
    if (volParam) {
      runVolunteerQrLookup(volParam);
    }
    if (window.location.pathname === '/admin' || params.get('admin') === '1') {
      setView('admin');
    }
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, s) => {
      setSession(s);
      loadAdminData(s);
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

  useEffect(() => {
    if (!volLookupCard || !isVolunteerApproved(volLookupCard)) {
      setVolCardQr('');
      return;
    }
    const volCode = getVolunteerCode(volLookupCard);
    generateQrDataUrl(getVolunteerVerifyUrl(volCode))
      .then(setVolCardQr)
      .catch(() => setVolCardQr(''));
  }, [volLookupCard]);

  const isRegistrationClosed =
    !site.registration_open ||
    (stats.max_capacity > 0 && stats.available_slots === 0) ||
    new Date().toISOString().slice(0, 10) > (site.tshirt_deadline || '2027-05-01');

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

  const selectedFee = useMemo(() => {
    const f = selectedCategoryObj?.fee?.trim();
    return f && f !== '0' ? f : site.fee || '499';
  }, [selectedCategoryObj, site.fee]);

  const activeUpiId = useMemo(
    () => selectedCategoryObj?.upiId?.trim() || site.upi_id,
    [selectedCategoryObj, site.upi_id],
  );

  const upiPayUri = useMemo(
    () =>
      `upi://pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
        site.organiser,
      )}&am=${encodeURIComponent(selectedFee)}&cu=INR&tn=${encodeURIComponent(
        `Grand Marathon 2027 - ${selectedCategory}`,
      )}`,
    [activeUpiId, site.organiser, selectedFee, selectedCategory],
  );

  const [dynamicUpiQr, setDynamicUpiQr] = useState('');
  const [categoryQrMap, setCategoryQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!site.payment_enabled || !activeUpiId) {
      setDynamicUpiQr('');
      return;
    }
    generateQrDataUrl(upiPayUri)
      .then(setDynamicUpiQr)
      .catch(() => setDynamicUpiQr(''));
  }, [upiPayUri, site.payment_enabled, activeUpiId]);

  useEffect(() => {
    if (!site.payment_enabled || !site.upi_id) {
      setCategoryQrMap({});
      return;
    }
    Promise.all(
      activeCategories.map(async (c) => {
        const feeVal = c.fee && c.fee !== '0' ? c.fee : site.fee || '499';
        const catUpi = c.upiId?.trim() || site.upi_id;
        const uri = `upi://pay?pa=${encodeURIComponent(catUpi)}&pn=${encodeURIComponent(
          site.organiser,
        )}&am=${encodeURIComponent(feeVal)}&cu=INR&tn=${encodeURIComponent(
          `Grand Marathon 2027 - ${c.name}`,
        )}`;
        const qr = await generateQrDataUrl(uri).catch(() => '');
        return [c.id, qr] as const;
      }),
    ).then((entries) => setCategoryQrMap(Object.fromEntries(entries)));
  }, [activeCategories, site.payment_enabled, site.upi_id, site.organiser, site.fee]);

  const effectiveDonationAmount = useMemo(() => {
    const customNum = Number(donCustomAmount);
    if (donCustomAmount.trim() && Number.isFinite(customNum) && customNum > 0) {
      return Math.round(customNum * 100) / 100;
    }
    return donAmount;
  }, [donCustomAmount, donAmount]);

  const donUpiUri = useMemo(
    () =>
      `upi://pay?pa=${encodeURIComponent(site.upi_id)}&pn=${encodeURIComponent(
        site.organiser,
      )}&am=${encodeURIComponent(String(effectiveDonationAmount || 500))}&cu=INR&tn=${encodeURIComponent(
        `Namma Uzhavargal Donation - ${donProject}`,
      )}`,
    [site.upi_id, site.organiser, effectiveDonationAmount, donProject],
  );

  useEffect(() => {
    if (!site.upi_id || effectiveDonationAmount < 10) {
      setDonQr('');
      return;
    }
    generateQrDataUrl(donUpiUri)
      .then(setDonQr)
      .catch(() => setDonQr(''));
  }, [donUpiUri, site.upi_id, effectiveDonationAmount]);

  const validateMarathonForm = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    const phoneDigits = regForm.phone.replace(/\D/g, '');
    const emergencyDigits = regForm.emergency_contact.replace(/\D/g, '');
    const pinDigits = regForm.pincode.replace(/\D/g, '');
    const districtVal =
      regForm.district === 'Other' ? regForm.customDistrict.trim() : regForm.district;
    const todayStr = new Date().toISOString().slice(0, 10);

    if (!regForm.firstName.trim()) errs.firstName = 'Please enter your first name.';
    if (!regForm.lastName.trim()) errs.lastName = 'Please enter your last name.';
    if (!regForm.dob) errs.dob = 'Please enter Date of Birth.';
    else if (regForm.dob > todayStr) errs.dob = 'Date of Birth cannot be in the future.';
    if (!regForm.gender) errs.gender = 'Please choose a gender.';
    if (!regForm.blood_group) errs.blood_group = 'Please select a blood group.';
    if (!regForm.t_shirt_size) errs.t_shirt_size = 'Please select a T-shirt size.';
    if (!regForm.address.trim()) errs.address = 'Please enter your postal address.';
    if (!districtVal) errs.district = 'Please specify your district.';
    if (!regForm.state) errs.state = 'Please select a state.';
    if (!/^[1-9][0-9]{5}$/.test(pinDigits)) {
      errs.pincode = 'Pincode must be a valid 6-digit Indian pincode.';
    }
    if (!/^[6-9][0-9]{9}$/.test(phoneDigits)) {
      errs.phone = 'Enter a valid 10-digit WhatsApp / mobile number.';
    }
    if (regForm.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(regForm.email.trim())) {
      errs.email = 'Please enter a valid email ID.';
    }
    if (!regForm.emergency_person.trim()) {
      errs.emergency_person = 'Please enter emergency contact name.';
    }
    if (!/^[0-9]{10}$/.test(emergencyDigits)) {
      errs.emergency_contact = 'Emergency contact number must be 10 digits.';
    }
    if (isMinor && !regForm.guardian.trim()) {
      errs.guardian = 'Parent / Guardian name is required for participants under 18.';
    }
    if (!regForm.parent_consent) {
      errs.parent_consent = 'Please agree to the Terms and Conditions.';
    }
    return errs;
  };

  const completeRegistrationSubmission = async (utrClean: string) => {
    const fullName = `${regForm.firstName.trim()} ${regForm.lastName.trim()}`.trim();
    const phoneDigits = regForm.phone.replace(/\D/g, '');
    const emergencyDigits = regForm.emergency_contact.replace(/\D/g, '');
    const pinDigits = regForm.pincode.replace(/\D/g, '');
    const districtVal =
      regForm.district === 'Other' ? regForm.customDistrict.trim() : regForm.district;

    setSubmitting(true);
    setRegError('');
    setCheckoutError('');

    const legacyPayload = {
      p_name: fullName,
      p_dob: regForm.dob,
      p_gender: regForm.gender,
      p_phone: phoneDigits,
      p_email: regForm.email.trim(),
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
      p_pincode: pinDigits,
    };

    let { data, error } = await supabase.rpc('submit_registration', fullPayload);
    if (error && isSchemaError(error)) {
      const midPayload = {
        ...legacyPayload,
        p_institution_type: regForm.institution_type,
        p_age: currentAgeNum > 0 ? currentAgeNum : null,
        p_state: regForm.state,
        p_address: regForm.address.trim(),
        p_emergency_person: regForm.emergency_person.trim(),
        p_blood_group: regForm.blood_group,
        p_category: selectedCategory,
      };
      const midRetry = await supabase.rpc('submit_registration', midPayload);
      data = midRetry.data;
      error = midRetry.error;
    }
    if (error && isSchemaError(error)) {
      const legacyRetry = await supabase.rpc('submit_registration', legacyPayload);
      data = legacyRetry.data;
      error = legacyRetry.error;
    }

    setSubmitting(false);

    if (error) {
      if (checkoutOpen) setCheckoutError(error.message);
      else setRegError(error.message);
      return;
    }

    const regCode = String(data || '').trim();
    const passObj: RegPass = {
      registration_code: regCode,
      name: fullName,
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
      pincode: pinDigits,
      address: regForm.address.trim(),
      guardian: regForm.guardian.trim() || regForm.emergency_person.trim(),
      emergency: emergencyDigits,
      emergency_person: regForm.emergency_person.trim(),
      blood_group: regForm.blood_group,
      t_shirt_size: regForm.t_shirt_size,
      payment_ref: utrClean,
      upi_paid: false,
      payment_status: site.payment_enabled ? 'pending' : 'confirmed',
      created_at: new Date().toISOString(),
    };
    setCheckoutOpen(false);
    setCheckoutUtr('');
    setSubmittedPass(passObj);
    setFieldErrors({});
    setRegForm({
      firstName: '',
      lastName: '',
      dob: '',
      age: '',
      gender: 'Male',
      phone: '',
      email: '',
      blood_group: '',
      district: DISTRICT_OPTIONS[0],
      customDistrict: '',
      state: 'Tamil Nadu',
      pincode: '',
      address: '',
      institution_type: INSTITUTION_TYPES[0],
      institution: '',
      t_shirt_size: '',
      emergency_person: '',
      emergency_contact: '',
      guardian: '',
      parent_consent: false,
    });
    await refreshAllData();
    showToast(`Registered! Your ID: ${regCode || 'Saved'}`);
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

    const errs = validateMarathonForm();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setRegError(t.register.fixHighlightErr);
      window.setTimeout(() => {
        const firstBad = document.querySelector('#register .field.invalid, #register .termsError');
        if (firstBad) firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
      return;
    }

    if (site.payment_enabled) {
      setCheckoutError('');
      setCheckoutOpen(true);
      return;
    }

    const directRef = `FREE-${Date.now().toString(36).toUpperCase()}`;
    await completeRegistrationSubmission(directRef);
  };

  const handleCheckoutConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    const utrClean = checkoutUtr.trim().toUpperCase();
    if (!/^[A-Z0-9]{8,40}$/.test(utrClean)) {
      setCheckoutError('Please enter a valid 8–40 character UPI Transaction ID / UTR reference.');
      return;
    }
    await completeRegistrationSubmission(utrClean);
  };

  const runVolunteerQrLookup = async (volCodeRaw: string) => {
    const clean = volCodeRaw.trim().toUpperCase();
    if (!clean || !configured) return;
    setVolLookupLoading(true);
    setVolLookupError('');
    const { data, error } = await supabase.rpc('verify_volunteer_code', { p_code: clean });
    setVolLookupLoading(false);
    if (error || !data || !data.found) {
      setVolLookupCard(null);
      setVolLookupError(t.volunteer.cardNotFound);
      return;
    }
    setVolLookupCard(data as VolunteerRecord);
    window.setTimeout(() => {
      const el = document.getElementById('volunteer');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 120);
  };

  const handleVolunteerLookup = async (e: FormEvent) => {
    e.preventDefault();
    setVolLookupError('');
    setVolLookupCard(null);
    const digits = volLookupPhone.replace(/\D/g, '');
    if (digits.length !== 10) {
      setVolLookupError('Please enter a valid 10-digit registered mobile number.');
      return;
    }
    setVolLookupLoading(true);
    const { data, error } = await supabase.rpc('lookup_volunteer_card', { p_mobile: digits });
    setVolLookupLoading(false);
    if (error) {
      setVolLookupError(error.message);
      return;
    }
    if (!data || !data.found) {
      setVolLookupError(t.volunteer.cardNotFound);
      return;
    }
    setVolLookupCard(data as VolunteerRecord);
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
    setVolLookupPhone(mobileDigits);
    setVolLookupCard(null);
    setVolLookupError('');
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

  const handleDonationInitiate = (e: FormEvent) => {
    e.preventDefault();
    setDonError('');
    setDonUtrError('');
    const errs: Record<string, string> = {};
    const mobileDigits = donForm.mobile.replace(/\D/g, '');
    const panClean = donForm.pan_number.trim().toUpperCase();

    if (effectiveDonationAmount < 10 || !Number.isFinite(effectiveDonationAmount)) {
      errs.amount =
        lang === 'ta'
          ? 'குறைந்தபட்சம் ₹10 நன்கொடைத் தொகையைத் தேர்ந்தெடுக்கவும்.'
          : 'Please enter a valid donation amount of at least ₹10.';
    }
    if (!donForm.donor_name.trim()) {
      errs.donor_name =
        lang === 'ta' ? 'நன்கொடையாளர் பெயரை உள்ளிடவும்.' : 'Please enter your full name.';
    }
    if (!/^[6-9][0-9]{9}$/.test(mobileDigits)) {
      errs.mobile =
        lang === 'ta'
          ? 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.'
          : 'Please enter a valid 10-digit mobile number.';
    }
    if (donForm.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(donForm.email.trim())) {
      errs.email =
        lang === 'ta' ? 'சரியான மின்னஞ்சலை உள்ளிடவும்.' : 'Please enter a valid email address.';
    }
    if (panClean && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panClean)) {
      errs.pan_number =
        lang === 'ta'
          ? 'சரியான PAN எண்ணை உள்ளிடவும் (உதா: ABCDE1234F).'
          : 'Invalid PAN format (example: ABCDE1234F).';
    }

    setDonErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setDonUtr('');
    setDonModalOpen(true);
  };

  const handleDonationConfirm = async (e: FormEvent) => {
    e.preventDefault();
    const utrClean = donUtr.trim().toUpperCase();
    if (!utrClean || utrClean.length < 6) {
      setDonUtrError(
        lang === 'ta'
          ? 'சரியான UPI UTR / பரிவர்த்தனை எண்ணை உள்ளிடவும் (குறைந்தது 6 எழுத்துகள்).'
          : 'Enter a valid UPI Transaction ID / UTR (at least 6 characters).',
      );
      return;
    }
    if (!configured) {
      setDonUtrError(t.volunteer.notConfigured);
      return;
    }

    setDonSubmitting(true);
    setDonUtrError('');
    setDonError('');

    const { data, error } = await supabase.rpc('submit_donation', {
      p_donor_name: donForm.donor_name.trim(),
      p_email: donForm.email.trim(),
      p_mobile: donForm.mobile.replace(/\D/g, ''),
      p_pan_number: donForm.pan_number.trim().toUpperCase(),
      p_city_address: donForm.city_address.trim(),
      p_amount: effectiveDonationAmount,
      p_frequency: donFrequency,
      p_payment_mode: donPaymentMode,
      p_project_allocation: donProject,
      p_campaign: donCampaign,
      p_payment_ref: utrClean,
    });

    setDonSubmitting(false);

    if (error) {
      setDonUtrError(error.message);
      return;
    }

    setDonModalOpen(false);
    setDonReceipt(data as DonationRecord);
    setDonForm({ donor_name: '', email: '', mobile: '', pan_number: '', city_address: '' });
    setDonCustomAmount('');
    setDonUtr('');
    await refreshAllData();
    showToast(t.donate.receiptHeading);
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

        <div className="passMandatoryBanner">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{t.register.pass.mandatoryStrip}</span>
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
                `Runner: ${pass.name}\nRegistration ID: ${pass.registration_code}\nCategory: ${pass.marathon_category || pass.course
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
              <a href="#donate">{t.nav.donate}</a>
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
              aria-label={view === 'public' ? t.nav.admin : t.admin.backToSite}
              onClick={() => {
                setView(view === 'public' ? 'admin' : 'public');
                refreshAllData();
              }}
            >
              <Lock size={14} />
              <span className="topbarAdminLabel">
                {view === 'public' ? t.nav.admin : t.admin.backToSite}
              </span>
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
            <a href="#donate" onClick={() => setMobileMenuOpen(false)}>
              {t.nav.donate}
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
          certSchemaPending={certSchemaPending}
          certSchemaDetail={certSchemaDetail}
          site={site}
          stats={stats}
          adminRegs={adminRegs}
          adminCerts={adminCerts}
          adminSponsors={adminSponsors}
          adminVolunteers={adminVolunteers}
          adminDonations={adminDonations}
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
                  <div className="heroBrandLockup">
                    <div
                      className="heroBrandCrest"
                      onClick={() =>
                        setLightbox({
                          src: site.logo_url || '/logo.jpg',
                          title: effectiveSite.organiser,
                          caption: effectiveSite.title,
                        })
                      }
                      title={effectiveSite.organiser}
                    >
                      <img
                        src={site.logo_url || '/logo.jpg'}
                        alt={effectiveSite.organiser}
                      />
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 'clamp(0.95rem, 1.5vw, 1.2rem)',
                          fontWeight: 900,
                          color: '#ffffff',
                          letterSpacing: '0.04em',
                          lineHeight: 1.2,
                        }}
                      >
                        {effectiveSite.organiser}
                      </div>
                      <div
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          color: '#ff946b',
                          letterSpacing: '0.1em',
                          textTransform: 'uppercase',
                          marginTop: 2,
                        }}
                      >
                        {t.hero.presents}
                      </div>
                    </div>
                  </div>
                  <h1 className="heroTitle">{t.hero.title}</h1>
                  <div
                    className="statusPill statusPill--confirmed"
                    style={{ marginBottom: 12, fontSize: '0.8rem', letterSpacing: '0.06em' }}
                  >
                    {t.hero.themeBadge}
                  </div>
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

                  <div className="heroLimitedBanner" role="status">
                    <span className="limitedPulseDot" aria-hidden="true" />
                    <span className="heroLimitedText">{t.hero.limitedBanner}</span>
                    <span className="heroSlotsBadge">
                      {Math.max(
                        0,
                        (stats.max_capacity > 0 ? stats.max_capacity : site.target || 1000) -
                        stats.total_count,
                      ).toLocaleString()}{' '}
                      / {(stats.max_capacity > 0 ? stats.max_capacity : site.target || 1000).toLocaleString()}
                    </span>
                  </div>

                  <div className="heroDeadlinePill">
                    <Clock size={16} />
                    <span>{t.hero.deadlineLine}</span>
                  </div>

                  {/* Hero Starting Prices & Cash Prizes Overview */}
                  <div className="heroPricesBox">
                    <div className="heroPricesSection">
                      <span className="heroPricesHeading">{t.hero.feesTitle}</span>
                      <div className="heroPricePills">
                        {activeCategories.map((cat) => (
                          <button
                            type="button"
                            key={`hero-fee-${cat.id}`}
                            className="heroFeeChip"
                            onClick={() => handleSelectCategoryAndRegister(cat.name)}
                          >
                            <span>{cat.distance}</span>
                            <strong>₹{cat.fee || site.fee}</strong>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="heroPricesSection">
                      <div className="heroPrizeHeadRow">
                        <span className="heroPricesHeading">{t.hero.prizesTitle}</span>
                        <span className="heroTotalPrizeBadge">
                          <Trophy size={13} aria-hidden="true" />
                          {t.hero.totalPrizeLabel}: ₹{prizeSummary.totalWorth.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="heroPricePills">
                        <span className="heroPrizeChip heroPrizeChip--gold">
                          10 KM (Top 10): ₹8,000 – ₹1,500
                        </span>
                        <span className="heroPrizeChip heroPrizeChip--silver">
                          5 KM (Top 5): ₹5,000 – ₹1,500
                        </span>
                        <span className="heroPrizeChip heroPrizeChip--bronze">
                          3 KM (Top 3): ₹3,500 – ₹1,500
                        </span>
                      </div>
                    </div>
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

                  <div className="heroCapBarWrap">
                    <div className="heroCapBarMeta">
                      <span>{t.hero.limitedBanner}</span>
                      <strong>
                        {stats.total_count} /{' '}
                        {(stats.max_capacity > 0 ? stats.max_capacity : site.target || 1000).toLocaleString()}
                      </strong>
                    </div>
                    <div className="progressTrack" style={{ background: 'rgba(255,255,255,0.12)' }}>
                      <div
                        className="progressFill"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (stats.total_count /
                                Math.max(
                                  1,
                                  stats.max_capacity > 0 ? stats.max_capacity : site.target || 1000,
                                )) *
                              100,
                            ),
                          )}%`,
                        }}
                      />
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
                        className={`statusPill statusPill--${isRegistrationClosed ? 'failed' : 'confirmed'
                          }`}
                        style={{ width: 'fit-content', marginTop: 4 }}
                      >
                        {isRegistrationClosed ? t.info.labels.closed : t.info.labels.open}
                      </span>
                    </div>
                  </div>
                  <div className="alertBox alertWarn" style={{ marginTop: 18, marginBottom: 0 }}>
                    {t.info.mandatoryNotice}
                  </div>
                </div>

                <div className="card" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div className="orgIdentityRow">
                      <img
                        src={site.logo_url || '/logo.jpg'}
                        alt={effectiveSite.organiser}
                        className="orgIdentityLogo"
                      />
                      <div>
                        <span className="eyebrow" style={{ marginBottom: 2 }}>
                          {effectiveSite.organiser}
                        </span>
                        <h3 style={{ fontSize: '1.45rem', marginBottom: 0 }}>
                          <Flag
                            size={18}
                            style={{
                              color: 'var(--accent)',
                              display: 'inline',
                              verticalAlign: 'text-bottom',
                              marginRight: 6,
                            }}
                          />
                          {t.info.aboutTitle}
                        </h3>
                      </div>
                    </div>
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
                <div className="totalPrizeBannerChip">
                  <Trophy size={16} aria-hidden="true" />
                  <span>
                    {t.hero.totalPrizeLabel}:{' '}
                    <strong>₹{prizeSummary.totalWorth.toLocaleString('en-IN')}</strong> ({prizeSummary.winnerCount}{' '}
                    {lang === 'ta' ? 'ரொக்கப் பரிசுகள்' : 'Cash Winners'})
                  </span>
                </div>
              </div>

              <div className="grid4">
                {activeCategories.map((cat, idx) => {
                  const isWalk =
                    cat.id === 'cat-1-5k' ||
                    cat.distance?.includes('1.5') ||
                    cat.name?.toLowerCase().includes('awareness walk');
                  const tierClass = isWalk
                    ? 'categoryCard--walk'
                    : cat.distance?.includes('10')
                      ? 'categoryCard--10k'
                      : cat.distance?.includes('5')
                        ? 'categoryCard--5k'
                        : 'categoryCard--3k';
                  const catTitle =
                    lang === 'ta'
                      ? cat.nameTa || cat.name
                      : cat.name.startsWith(cat.distance)
                        ? cat.name.slice(cat.distance.length).trim()
                        : cat.name;

                  return (
                    <article
                      className={`categoryCard ${tierClass}`}
                      key={cat.id}
                      style={{ animationDelay: `${idx * 85}ms` }}
                    >
                      <div className="categoryCardTop">
                        <div className="categoryTopRow">
                          <span className="distanceBadge">
                            <Flag size={12} aria-hidden="true" />
                            <span>{cat.distance}</span>
                          </span>
                          <span className="statusPill statusPill--confirmed categoryGenderPill">
                            {t.categories.allGendersBadge}
                          </span>
                        </div>

                        <h3 className="categoryTitle">{catTitle}</h3>

                        <div className="categoryFeeBar">
                          <div className="categoryFeeTag">
                            {cat.fee && cat.fee !== '0'
                              ? `₹${cat.fee}`
                              : t.categories.labels.feeUnset}
                          </div>
                          <span className="categoryFeeSub">
                            {lang === 'ta' ? 'ஒரு பங்கேற்பாளர்' : 'Per Runner'}
                          </span>
                        </div>

                        <div className="categoryMetaList">
                          <div className="categoryMetaRow">
                            <small>{t.categories.labels.ageLimit}</small>
                            <span>
                              {lang === 'ta' ? cat.ageLimitTa || cat.ageLimit : cat.ageLimit}
                            </span>
                          </div>
                          <div className="categoryMetaRow">
                            <small>{t.categories.labels.eligibility}</small>
                            <span>
                              {lang === 'ta'
                                ? cat.eligibilityTa || cat.eligibility
                                : cat.eligibility}
                            </span>
                          </div>
                          <div className="categoryMetaRow">
                            <small>{t.categories.labels.inclusions}</small>
                            <span>
                              {lang === 'ta'
                                ? cat.inclusionsTa || cat.inclusions
                                : cat.inclusions}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="categoryCardFoot">
                        {!isWalk && (cat.prizeNote || cat.prize1 || cat.prize2 || cat.prize3) ? (
                          <div className="categoryHighlightDock categoryPrizeDock">
                            <div className="categoryDockHead">
                              <Trophy size={13} aria-hidden="true" />
                              <span>
                                {(lang === 'ta' ? cat.prizeNoteTa || cat.prizeNote : cat.prizeNote) ||
                                  t.categories.labels.prizes}
                              </span>
                            </div>
                            <div className="categoryPrizeGrid">
                              <div className="catPrizeChip catPrizeChip--gold">
                                <small>1st</small>
                                <strong>{cat.prize1 || '₹3,000'}</strong>
                              </div>
                              <div className="catPrizeChip catPrizeChip--silver">
                                <small>2nd</small>
                                <strong>{cat.prize2 || '₹2,000'}</strong>
                              </div>
                              <div className="catPrizeChip catPrizeChip--bronze">
                                <small>3rd</small>
                                <strong>{cat.prize3 || '₹1,000'}</strong>
                              </div>
                            </div>
                            {(cat.prizeSummaryTagTa || cat.prizeSummaryTag) && (
                              <div className="catPrizeExtraNote">
                                {lang === 'ta'
                                  ? cat.prizeSummaryTagTa || cat.prizeSummaryTag
                                  : cat.prizeSummaryTag}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="categoryHighlightDock categoryWalkDock">
                            <div className="categoryDockHead">
                              <Users size={13} aria-hidden="true" />
                              <span>
                                {lang === 'ta'
                                  ? 'குடும்பம் & விழிப்புணர்வு நடை'
                                  : 'Non-Competitive Awareness Walk'}
                              </span>
                            </div>
                            <p className="categoryWalkNote">
                              {lang === 'ta'
                                ? 'அனைத்து வயதினருக்கும் • டி-ஷர்ட், சான்றிதழ் & உணவு வழங்கப்படும்'
                                : 'Ideal for families, seniors & beginners • Full runner kit included'}
                            </p>
                          </div>
                        )}

                        <button
                          type="button"
                          className="btn btnPrimary categoryCtaBtn"
                          onClick={() => handleSelectCategoryAndRegister(cat.name)}
                        >
                          <span>
                            {t.categories.cta} — {cat.distance}
                          </span>
                          <Sparkles size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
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
                {site.schedule.map((item) => {
                  const hasSubTimings =
                    Array.isArray(item.subTimings) && item.subTimings.length > 0;
                  return (
                    <div
                      className={`scheduleRow ${hasSubTimings ? 'scheduleRow--highlight' : ''}`}
                      key={item.id}
                    >
                      <div className="scheduleTime">
                        <Clock size={14} aria-hidden="true" />
                        <span>{lang === 'ta' ? item.timeTa || item.time : item.time}</span>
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
                        {hasSubTimings && item.subTimings && (
                          <div className="flagoffChips" role="list">
                            {item.subTimings.map((slot) => (
                              <div className="flagoffChip" role="listitem" key={slot.label}>
                                <Flag size={13} aria-hidden="true" />
                                <span>
                                  {lang === 'ta' ? slot.labelTa || slot.label : slot.label}
                                </span>
                                <span aria-hidden="true">–</span>
                                <strong className="flagoffChipTime">{slot.time}</strong>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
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

              <div className="instructionsGrid">
                <div className="instructionPanel instructionPanel--general">
                  <div className="instructionPanelHead">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <h3>{t.rules.generalTitle}</h3>
                  </div>
                  <ul className="listCheck">
                    {t.rules.generalList.map((item) => (
                      <li key={item}>
                        <CheckCircle2 size={16} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="instructionPanel instructionPanel--mandatory">
                  <div className="instructionPanelHead">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <h3>{t.rules.mandatoryTitle}</h3>
                  </div>
                  <ul className="listCheck">
                    {t.rules.mandatoryList.map((item) => (
                      <li key={item}>
                        <ShieldCheck size={16} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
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

              {/* Common Prize Structure Podium Showcase */}
              <div className="commonPrizeStrip" aria-label={t.awards.commonTitle}>
                <div className="totalPrizeHeroCallout">
                  <Trophy size={20} className="podiumHeroIcon" aria-hidden="true" />
                  <div>
                    <span className="totalPrizeCalloutLabel">{t.hero.totalPrizeLabel}</span>
                    <strong className="totalPrizeCalloutValue">
                      ₹{prizeSummary.totalWorth.toLocaleString('en-IN')}
                    </strong>
                    <span className="totalPrizeCalloutSub">{t.hero.totalPrizeSub}</span>
                  </div>
                </div>
                <div className="commonPrizeHeader">
                  <Trophy size={16} aria-hidden="true" />
                  <span>{t.awards.commonTitle}</span>
                </div>
                <div className="podiumTrio">
                  <div className="podiumStep podiumStep--silver">
                    <span className="rankDot">5 KM • TOP 5</span>
                    <span className="podiumLabel">1st ₹5,000 • 2nd ₹3,500 • 3rd ₹2,500 • 4th–5th ₹1,500</span>
                    <strong>₹28,000</strong>
                  </div>
                  <div className="podiumStep podiumStep--gold">
                    <Trophy size={22} className="podiumHeroIcon" aria-hidden="true" />
                    <span className="rankDot">10 KM • TOP 10</span>
                    <span className="podiumLabel">1st ₹8,000 • 2nd ₹5,000 • 3rd ₹3,500 • 4th ₹2,500 • 5th ₹2,000 • 6th–10th ₹1,500</span>
                    <strong>₹57,000</strong>
                  </div>
                  <div className="podiumStep podiumStep--bronze">
                    <span className="rankDot">3 KM • TOP 3</span>
                    <span className="podiumLabel">1st ₹3,500 • 2nd ₹2,500 • 3rd ₹1,500</span>
                    <strong>₹15,000</strong>
                  </div>
                </div>
              </div>

              <div className="grid3">
                {site.prizes.map((prz) => {
                  const firstAmt = prz.firstPrize || '₹3,000';
                  const secondAmt = prz.secondPrize || '₹2,000';
                  const thirdAmt = prz.thirdPrize || '₹1,000';
                  const cardTitle = lang === 'ta' ? prz.tierTa || prz.tier : prz.tier;
                  const distanceLabel =
                    prz.distance || cardTitle.match(/^\d+(\.\d+)?\s*KM/i)?.[0] || '';
                  const prizeImg =
                    prz.image ||
                    (distanceLabel.includes('10')
                      ? '/prizes/prize-10k.jpg'
                      : distanceLabel.includes('5')
                        ? '/prizes/prize-5k.jpg'
                        : '/prizes/prize-3k.jpg');

                  return (
                    <article className="prizeCategoryCard" key={prz.id}>
                      <div
                        className="prizeMediaWrap"
                        onClick={() =>
                          setLightbox({
                            src: prizeImg,
                            title: cardTitle,
                            caption: `${t.awards.firstPrize}: ${firstAmt} • ${t.awards.secondPrize}: ${secondAmt} • ${t.awards.thirdPrize}: ${thirdAmt}`,
                          })
                        }
                      >
                        <img
                          src={prizeImg}
                          alt={cardTitle}
                          className="prizeMediaImg"
                          loading="lazy"
                        />
                        {distanceLabel && (
                          <span className="prizeMediaBadge">{distanceLabel}</span>
                        )}
                        <span className="prizeMediaZoomHint" aria-hidden="true">
                          <ZoomIn size={14} />
                        </span>
                      </div>

                      <div className="prizeCardTop">
                        <div>
                          {distanceLabel && (
                            <span className="prizeDistancePill">{distanceLabel}</span>
                          )}
                          <h3>{cardTitle}</h3>
                        </div>
                        <div className="prizeTrophyEmblem" aria-hidden="true">
                          <svg viewBox="0 0 48 48" width="38" height="38" fill="none">
                            <path
                              d="M15 9h18v11c0 5-4 9-9 9s-9-4-9-9V9Z"
                              fill={`url(#trophyGold-${prz.id})`}
                              stroke="#fde047"
                              strokeWidth="1.6"
                            />
                            <path
                              d="M15 12h-4.5c-.8 0-1.5.7-1.5 1.5V16c0 3.2 2.4 5.8 5.5 6M33 12h4.5c.8 0 1.5.7 1.5 1.5V16c0 3.2-2.4 5.8-5.5 6"
                              stroke="#fbbf24"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                            />
                            <path
                              d="M24 29v7M17 39h14M19 36h10"
                              stroke="#fbbf24"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <defs>
                              <linearGradient
                                id={`trophyGold-${prz.id}`}
                                x1="15"
                                y1="9"
                                x2="33"
                                y2="29"
                                gradientUnits="userSpaceOnUse"
                              >
                                <stop stopColor="#fef08a" />
                                <stop offset="0.55" stopColor="#f59e0b" />
                                <stop offset="1" stopColor="#b45309" />
                              </linearGradient>
                            </defs>
                          </svg>
                        </div>
                      </div>

                      <div className="prizeDivisionsStack">
                        {/* Men's Category */}
                        <div className="prizeDivisionBox">
                          <div className="prizeDivisionHead">
                            <Users size={14} aria-hidden="true" />
                            <span>{t.awards.mensCategory}</span>
                          </div>
                          <ul className="prizeTierList">
                            <li className="prizeTierRow prizeTierRow--gold">
                              <span className="prizeRankLabel">
                                <Award size={15} aria-hidden="true" />
                                {t.awards.firstPrize}
                              </span>
                              <strong className="prizeAmount">{firstAmt}</strong>
                            </li>
                            <li className="prizeTierRow prizeTierRow--silver">
                              <span className="prizeRankLabel">
                                <Award size={15} aria-hidden="true" />
                                {t.awards.secondPrize}
                              </span>
                              <strong className="prizeAmount">{secondAmt}</strong>
                            </li>
                            <li className="prizeTierRow prizeTierRow--bronze">
                              <span className="prizeRankLabel">
                                <Award size={15} aria-hidden="true" />
                                {t.awards.thirdPrize}
                              </span>
                              <strong className="prizeAmount">{thirdAmt}</strong>
                            </li>
                          </ul>
                          {Array.isArray(prz.extraPrizes) && prz.extraPrizes.length > 0 && (
                            <div className="prizeExtraBox">
                              <span className="prizeExtraHeading">
                                {t.awards.additionalHeading}
                              </span>
                              <div className="prizeExtraGrid">
                                {prz.extraPrizes.map((ex) => (
                                  <div className="prizeExtraRow" key={`men-${prz.id}-${ex.rank}`}>
                                    <span>{lang === 'ta' ? ex.rankTa || ex.rank : ex.rank}</span>
                                    <strong>{ex.amount}</strong>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Women's Category */}
                        <div className="prizeDivisionBox prizeDivisionBox--women">
                          <div className="prizeDivisionHead">
                            <Users size={14} aria-hidden="true" />
                            <span>{t.awards.womensCategory}</span>
                          </div>
                          <ul className="prizeTierList">
                            <li className="prizeTierRow prizeTierRow--gold">
                              <span className="prizeRankLabel">
                                <Award size={15} aria-hidden="true" />
                                {t.awards.firstPrize}
                              </span>
                              <strong className="prizeAmount">{firstAmt}</strong>
                            </li>
                            <li className="prizeTierRow prizeTierRow--silver">
                              <span className="prizeRankLabel">
                                <Award size={15} aria-hidden="true" />
                                {t.awards.secondPrize}
                              </span>
                              <strong className="prizeAmount">{secondAmt}</strong>
                            </li>
                            <li className="prizeTierRow prizeTierRow--bronze">
                              <span className="prizeRankLabel">
                                <Award size={15} aria-hidden="true" />
                                {t.awards.thirdPrize}
                              </span>
                              <strong className="prizeAmount">{thirdAmt}</strong>
                            </li>
                          </ul>
                          {Array.isArray(prz.extraPrizes) && prz.extraPrizes.length > 0 && (
                            <div className="prizeExtraBox">
                              <span className="prizeExtraHeading">
                                {t.awards.additionalHeading}
                              </span>
                              <div className="prizeExtraGrid">
                                {prz.extraPrizes.map((ex) => (
                                  <div className="prizeExtraRow" key={`women-${prz.id}-${ex.rank}`}>
                                    <span>{lang === 'ta' ? ex.rankTa || ex.rank : ex.rank}</span>
                                    <strong>{ex.amount}</strong>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <p className="prizeCardFoot">{t.awards.separateNote}</p>
                    </article>
                  );
                })}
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

              {isRegistrationClosed && !submittedPass && (
                <div className="alertBox alertError">{t.register.closedBanner}</div>
              )}

              {/* Success Screen (hides form, Kaapom Kalingarayan style) */}
              {submittedPass ? (
                <div style={{ maxWidth: 820, margin: '0 auto' }}>
                  <div className="card" style={{ borderTop: '5px solid var(--success)' }}>
                    <span className="eyebrow" style={{ color: 'var(--success)' }}>
                      {t.register.successTitle}: {submittedPass.registration_code}
                    </span>
                    <h3 style={{ fontSize: '1.9rem', marginBottom: 8 }}>
                      {t.register.successHeading}
                    </h3>
                    <p style={{ fontSize: '1.05rem', marginBottom: 6 }}>
                      Thank you, <strong>{submittedPass.name}</strong>. You are registered for the{' '}
                      <strong style={{ color: 'var(--accent)' }}>
                        {submittedPass.marathon_category || submittedPass.course}
                      </strong>
                      .
                    </p>
                    <p style={{ color: 'var(--muted)', fontSize: '0.94rem' }}>
                      {t.register.successSavedNote}
                    </p>

                    {site.community_links?.[
                      submittedPass.marathon_category || submittedPass.course || ''
                    ] &&
                      /^https?:\/\//i.test(
                        site.community_links[
                        submittedPass.marathon_category || submittedPass.course || ''
                        ],
                      ) && (
                        <div className="communityBox">
                          <span>{t.register.successCommunityPrompt}</span>
                          <a
                            href={
                              site.community_links[
                              submittedPass.marathon_category || submittedPass.course || ''
                              ]
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="btn btnPrimary btnSm"
                          >
                            <MessageCircle size={15} /> {t.register.successCommunityBtn}
                          </a>
                        </div>
                      )}

                    <div style={{ marginTop: 18 }}>
                      <button
                        type="button"
                        className="btn btnSecondary btnSm"
                        onClick={() => {
                          setSubmittedPass(null);
                          setRegError('');
                          const el = document.getElementById('register');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                        }}
                      >
                        {t.register.registerAnotherBtn}
                      </button>
                    </div>
                  </div>

                  {renderPassCard(submittedPass, submittedQr)}
                </div>
              ) : (
                <div className="regGrid">
                  <form className="card" noValidate onSubmit={handleRegisterSubmit}>
                    {regError && <div className="alertBox alertError">{regError}</div>}

                    <div className="regNoticeBox">
                      <strong>{t.register.instructionsTitle}</strong>
                      <ul>
                        {t.register.instructionsList.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Fieldset 1: Race Category (Kaapom Kalingarayan pattern) */}
                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">{t.register.raceLegend}</legend>
                      <div className="field">
                        <label>{t.register.fields.category}</label>
                        <div className="choicePills">
                          {activeCategories.map((c) => {
                            const isSel = selectedCategory === c.name;
                            const catFee = c.fee && c.fee !== '0' ? c.fee : site.fee || '450';
                            return (
                              <label
                                key={c.id}
                                className={`choicePill ${isSel ? 'selected' : ''}`}
                              >
                                <input
                                  type="radio"
                                  name="marathonCategory"
                                  checked={isSel}
                                  onChange={() => setSelectedCategory(c.name)}
                                />
                                <span>{lang === 'ta' ? c.nameTa || c.name : c.name}</span>
                                {site.payment_enabled && (
                                  <span className="feeBadge">— ₹{catFee}</span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </fieldset>

                    {/* Fieldset 2: Personal Details */}
                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">{t.register.personalLegend}</legend>
                      <div className="formGrid">
                        <div className={`field ${fieldErrors.firstName ? 'invalid' : ''}`}>
                          <label>{t.register.fields.firstName}</label>
                          <input
                            maxLength={50}
                            value={regForm.firstName}
                            onChange={(e) => {
                              setRegForm({ ...regForm, firstName: e.target.value });
                              setFieldErrors((p) => ({ ...p, firstName: '' }));
                            }}
                            placeholder={t.register.fields.firstNamePh}
                          />
                          {fieldErrors.firstName && (
                            <span className="errorText">{fieldErrors.firstName}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.lastName ? 'invalid' : ''}`}>
                          <label>{t.register.fields.lastName}</label>
                          <input
                            maxLength={50}
                            value={regForm.lastName}
                            onChange={(e) => {
                              setRegForm({ ...regForm, lastName: e.target.value });
                              setFieldErrors((p) => ({ ...p, lastName: '' }));
                            }}
                            placeholder={t.register.fields.lastNamePh}
                          />
                          {fieldErrors.lastName && (
                            <span className="errorText">{fieldErrors.lastName}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.dob ? 'invalid' : ''}`}>
                          <label>{t.register.fields.dob}</label>
                          <input
                            type="date"
                            value={regForm.dob}
                            onChange={(e) => {
                              const dob = e.target.value;
                              setRegForm((prev) => ({
                                ...prev,
                                dob,
                                age: computeAgeFromDob(dob) || prev.age,
                              }));
                              setFieldErrors((p) => ({ ...p, dob: '' }));
                            }}
                          />
                          {fieldErrors.dob && <span className="errorText">{fieldErrors.dob}</span>}
                        </div>
                        <div className={`field ${fieldErrors.gender ? 'invalid' : ''}`}>
                          <label>{t.register.fields.gender}</label>
                          <div className="choicePills">
                            {GENDER_LABELS[lang].map((g) => (
                              <label
                                key={g.value}
                                className={`choicePill ${regForm.gender === g.value ? 'selected' : ''
                                  }`}
                              >
                                <input
                                  type="radio"
                                  name="gender"
                                  checked={regForm.gender === g.value}
                                  onChange={() =>
                                    setRegForm({ ...regForm, gender: g.value })
                                  }
                                />
                                <span>{g.label}</span>
                              </label>
                            ))}
                          </div>
                          {fieldErrors.gender && (
                            <span className="errorText">{fieldErrors.gender}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.blood_group ? 'invalid' : ''}`}>
                          <label>{t.register.fields.bloodGroup}</label>
                          <select
                            value={regForm.blood_group}
                            onChange={(e) => {
                              setRegForm({ ...regForm, blood_group: e.target.value });
                              setFieldErrors((p) => ({ ...p, blood_group: '' }));
                            }}
                          >
                            <option value="">{t.register.fields.bloodGroupSelect}</option>
                            {BLOOD_GROUPS.map((bg) => (
                              <option key={bg} value={bg}>
                                {bg}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.blood_group && (
                            <span className="errorText">{fieldErrors.blood_group}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.t_shirt_size ? 'invalid' : ''}`}>
                          <label>{t.register.fields.tshirt}</label>
                          <select
                            value={regForm.t_shirt_size}
                            onChange={(e) => {
                              setRegForm({ ...regForm, t_shirt_size: e.target.value });
                              setFieldErrors((p) => ({ ...p, t_shirt_size: '' }));
                            }}
                          >
                            <option value="">Select</option>
                            {TSHIRT_SIZES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.t_shirt_size && (
                            <span className="errorText">{fieldErrors.t_shirt_size}</span>
                          )}
                        </div>
                      </div>
                    </fieldset>

                    {/* Fieldset 3: Address */}
                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">{t.register.addressLegend}</legend>
                      <div className="formGrid">
                        <div
                          className={`field fieldFull ${fieldErrors.address ? 'invalid' : ''}`}
                        >
                          <label>{t.register.fields.address}</label>
                          <textarea
                            rows={2}
                            maxLength={300}
                            value={regForm.address}
                            onChange={(e) => {
                              setRegForm({ ...regForm, address: e.target.value });
                              setFieldErrors((p) => ({ ...p, address: '' }));
                            }}
                            placeholder={t.register.fields.addressPh}
                          />
                          {fieldErrors.address && (
                            <span className="errorText">{fieldErrors.address}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.district ? 'invalid' : ''}`}>
                          <label>{t.register.fields.district}</label>
                          <select
                            value={regForm.district}
                            onChange={(e) => {
                              setRegForm({ ...regForm, district: e.target.value });
                              setFieldErrors((p) => ({ ...p, district: '' }));
                            }}
                          >
                            {DISTRICT_OPTIONS.map((d) => (
                              <option key={d} value={d}>
                                {lang === 'ta' ? DISTRICT_LABELS_TA[d] || d : d}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.district && (
                            <span className="errorText">{fieldErrors.district}</span>
                          )}
                        </div>
                        {regForm.district === 'Other' && (
                          <div className={`field ${fieldErrors.district ? 'invalid' : ''}`}>
                            <label>{t.register.fields.customDistrict}</label>
                            <input
                              value={regForm.customDistrict}
                              onChange={(e) => {
                                setRegForm({ ...regForm, customDistrict: e.target.value });
                                setFieldErrors((p) => ({ ...p, district: '' }));
                              }}
                              placeholder={t.register.fields.customDistrictPh}
                            />
                          </div>
                        )}
                        <div className={`field ${fieldErrors.state ? 'invalid' : ''}`}>
                          <label>{t.register.fields.state}</label>
                          <select
                            value={regForm.state}
                            onChange={(e) => {
                              setRegForm({ ...regForm, state: e.target.value });
                              setFieldErrors((p) => ({ ...p, state: '' }));
                            }}
                          >
                            {INDIAN_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.state && (
                            <span className="errorText">{fieldErrors.state}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.pincode ? 'invalid' : ''}`}>
                          <label>{t.register.fields.pincode}</label>
                          <input
                            inputMode="numeric"
                            maxLength={6}
                            value={regForm.pincode}
                            onChange={(e) => {
                              setRegForm({
                                ...regForm,
                                pincode: e.target.value.replace(/\D/g, ''),
                              });
                              setFieldErrors((p) => ({ ...p, pincode: '' }));
                            }}
                            placeholder={t.register.fields.pincodePh}
                          />
                          {fieldErrors.pincode && (
                            <span className="errorText">{fieldErrors.pincode}</span>
                          )}
                        </div>
                      </div>
                    </fieldset>

                    {/* Fieldset 4: Contact */}
                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">{t.register.contactLegend}</legend>
                      <div className="formGrid">
                        <div className={`field ${fieldErrors.phone ? 'invalid' : ''}`}>
                          <label>{t.register.fields.phone}</label>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={regForm.phone}
                            onChange={(e) => {
                              setRegForm({
                                ...regForm,
                                phone: e.target.value.replace(/\D/g, ''),
                              });
                              setFieldErrors((p) => ({ ...p, phone: '' }));
                            }}
                            placeholder={t.register.fields.phonePh}
                          />
                          {fieldErrors.phone && (
                            <span className="errorText">{fieldErrors.phone}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.email ? 'invalid' : ''}`}>
                          <label>{t.register.fields.email}</label>
                          <input
                            type="email"
                            value={regForm.email}
                            onChange={(e) => {
                              setRegForm({ ...regForm, email: e.target.value });
                              setFieldErrors((p) => ({ ...p, email: '' }));
                            }}
                            placeholder={t.register.fields.emailPh}
                          />
                          {fieldErrors.email && (
                            <span className="errorText">{fieldErrors.email}</span>
                          )}
                        </div>
                      </div>
                    </fieldset>

                    {/* Fieldset 5: Emergency Contact */}
                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">{t.register.emergencyLegend}</legend>
                      <div className="formGrid">
                        <div className={`field ${fieldErrors.emergency_person ? 'invalid' : ''}`}>
                          <label>{t.register.fields.emergencyPerson}</label>
                          <input
                            value={regForm.emergency_person}
                            onChange={(e) => {
                              setRegForm({ ...regForm, emergency_person: e.target.value });
                              setFieldErrors((p) => ({ ...p, emergency_person: '' }));
                            }}
                            placeholder={t.register.fields.emergencyPersonPh}
                          />
                          {fieldErrors.emergency_person && (
                            <span className="errorText">{fieldErrors.emergency_person}</span>
                          )}
                        </div>
                        <div className={`field ${fieldErrors.emergency_contact ? 'invalid' : ''}`}>
                          <label>{t.register.fields.emergency}</label>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={regForm.emergency_contact}
                            onChange={(e) => {
                              setRegForm({
                                ...regForm,
                                emergency_contact: e.target.value.replace(/\D/g, ''),
                              });
                              setFieldErrors((p) => ({ ...p, emergency_contact: '' }));
                            }}
                            placeholder={t.register.fields.emergencyPh}
                          />
                          {fieldErrors.emergency_contact && (
                            <span className="errorText">{fieldErrors.emergency_contact}</span>
                          )}
                        </div>
                        {isMinor && (
                          <>
                            <div
                              className={`field fieldFull ${fieldErrors.guardian ? 'invalid' : ''}`}
                            >
                              <label>
                                {t.register.fields.guardian}
                                {' *'}
                              </label>
                              <input
                                value={regForm.guardian}
                                onChange={(e) => {
                                  setRegForm({ ...regForm, guardian: e.target.value });
                                  setFieldErrors((p) => ({ ...p, guardian: '' }));
                                }}
                                placeholder={t.register.fields.guardianPh}
                              />
                              {fieldErrors.guardian && (
                                <span className="errorText">{fieldErrors.guardian}</span>
                              )}
                            </div>
                            <div className="fieldFull alertBox alertWarn" style={{ marginBottom: 0 }}>
                              {t.register.minorAlert}
                            </div>
                          </>
                        )}
                      </div>
                    </fieldset>

                    {/* Expandable Inline Terms & Conditions Panel */}
                    <div
                      className={fieldErrors.parent_consent ? 'termsError' : ''}
                      style={{ marginBottom: 18 }}
                    >
                      <label className="consentBox">
                        <input
                          type="checkbox"
                          checked={regForm.parent_consent}
                          onChange={(e) => {
                            setRegForm({ ...regForm, parent_consent: e.target.checked });
                            setFieldErrors((p) => ({ ...p, parent_consent: '' }));
                          }}
                        />
                        <span>
                          {t.register.termsLabel}{' '}
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.preventDefault();
                              setShowTermsPanel((o) => !o);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--accent)',
                              fontWeight: 800,
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          >
                            {t.register.termsLink}
                          </button>
                        </span>
                      </label>
                      {fieldErrors.parent_consent && (
                        <span className="errorText" style={{ display: 'block', marginTop: 4 }}>
                          {fieldErrors.parent_consent}
                        </span>
                      )}

                      {showTermsPanel && (
                        <div className="termsPanel">
                          <div className="termsText">
                            <h3 style={{ fontSize: '1.15rem', marginBottom: 8 }}>
                              {t.register.termsTitle}
                            </h3>
                            {t.register.termsSections.map((sec) => (
                              <div key={sec.heading}>
                                <h4>{sec.heading}</h4>
                                <ul>
                                  {sec.bullets.map((b) => (
                                    <li key={b}>{b}</li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                            <button
                              type="button"
                              className="btn btnPrimary btnSm"
                              onClick={() => {
                                setRegForm((p) => ({ ...p, parent_consent: true }));
                                setFieldErrors((p) => ({ ...p, parent_consent: '' }));
                                setShowTermsPanel(false);
                              }}
                            >
                              {t.register.termsAgreeBtn}
                            </button>
                            <button
                              type="button"
                              className="btn btnSecondary btnSm"
                              onClick={() => setShowTermsPanel(false)}
                            >
                              {t.register.termsHideBtn}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="btn btnPrimary"
                      style={{ width: '100%' }}
                      disabled={submitting || isRegistrationClosed}
                    >
                      {isRegistrationClosed
                        ? t.register.submitClosed
                        : submitting
                          ? 'Processing…'
                          : site.payment_enabled
                            ? `${t.register.submitPay} — ₹${selectedFee}`
                            : t.register.submitFree}
                    </button>
                  </form>

                  {/* Sticky Order & Payment Preview Sidebar */}
                  <aside className="upiBox">
                    <span className="eyebrow">{t.register.upiTitle}</span>
                    <h3 style={{ fontSize: '1.35rem', marginBottom: 4 }}>{selectedCategory}</h3>
                    <div className="upiMetaRow">
                      <span>{t.register.upiFeeLabel}</span>
                      <strong style={{ color: 'var(--accent)', fontSize: '1.1rem' }}>
                        {site.payment_enabled ? `₹${selectedFee}` : 'Free / Direct'}
                      </strong>
                    </div>
                    {site.payment_enabled && (
                      <>
                        <div className="upiQrFrame">
                          <img
                            src={dynamicUpiQr || site.qr_url || '/upi-qr.png'}
                            alt={`UPI QR for ₹${selectedFee}`}
                          />
                        </div>
                        <div className="upiMetaRow">
                          <span>{t.register.upiIdLabel}</span>
                          <strong>{activeUpiId}</strong>
                        </div>
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          style={{ width: '100%', marginTop: 12 }}
                          onClick={async () => {
                            await navigator.clipboard.writeText(activeUpiId);
                            showToast(t.register.copiedUpi);
                          }}
                        >
                          <Copy size={14} /> {t.register.copyUpi}
                        </button>

                        <div style={{ marginTop: 16 }}>
                          <small
                            style={{
                              display: 'block',
                              fontWeight: 800,
                              fontSize: '0.74rem',
                              textTransform: 'uppercase',
                              color: 'var(--muted)',
                              letterSpacing: '0.06em',
                            }}
                          >
                            {lang === 'ta'
                              ? 'பிரிவு வாரியான தனித்தனி UPI QR'
                              : 'Separate UPI QR per Category'}
                          </small>
                          <div className="catQrGrid">
                            {activeCategories.map((c) => {
                              const feeVal = c.fee && c.fee !== '0' ? c.fee : site.fee || '499';
                              const isActiveCat = selectedCategory === c.name;
                              return (
                                <button
                                  type="button"
                                  key={c.id}
                                  className={`catQrCard ${isActiveCat ? 'active' : ''}`}
                                  onClick={() => setSelectedCategory(c.name)}
                                >
                                  <strong style={{ fontSize: '0.78rem', color: 'var(--accent)' }}>
                                    {c.distance} • ₹{feeVal}
                                  </strong>
                                  <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                                    {c.name.startsWith(c.distance)
                                      ? c.name.slice(c.distance.length).trim()
                                      : c.name}
                                  </span>
                                  <img
                                    src={categoryQrMap[c.id] || site.qr_url || '/upi-qr.png'}
                                    alt={`${c.name} UPI QR ₹${feeVal}`}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                    <p style={{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: 12 }}>
                      {t.register.upiNote}
                    </p>
                  </aside>
                </div>
              )}

              {/* CHECKOUT PAYMENT MODAL (Kaapom Kalingarayan 2-step payment popup experience) */}
              {checkoutOpen && (
                <div
                  className="modalOverlay"
                  onClick={() => {
                    if (!submitting) {
                      setCheckoutOpen(false);
                      setRegError(t.register.checkoutCancelledErr);
                    }
                  }}
                >
                  <div className="modalCard" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
                    <div className="checkoutHeader">
                      <div>
                        <span className="eyebrow" style={{ marginBottom: 2 }}>
                          {effectiveSite.organiser}
                        </span>
                        <h3 style={{ color: '#ffffff', fontSize: '1.35rem' }}>
                          {t.register.checkoutTitle}
                        </h3>
                      </div>
                      <strong style={{ color: 'var(--accent)', fontSize: '1.45rem' }}>
                        ₹{selectedFee}
                      </strong>
                    </div>

                    <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: 14 }}>
                      {t.register.checkoutSub}
                    </p>

                    <div className="upiMetaRow" style={{ marginTop: 0, marginBottom: 14 }}>
                      <span>
                        {regForm.firstName} {regForm.lastName}
                      </span>
                      <strong style={{ color: 'var(--accent)' }}>{selectedCategory}</strong>
                    </div>

                    <div className="upiQrFrame" style={{ maxWidth: 210, margin: '10px auto 14px' }}>
                      <img
                        src={dynamicUpiQr || site.qr_url || '/upi-qr.png'}
                        alt={`UPI QR for ₹${selectedFee}`}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                      <a className="btn btnSecondary btnSm" style={{ flex: 1 }} href={upiPayUri}>
                        <ExternalLink size={14} /> {t.register.openUpiBtn}
                      </a>
                      <button
                        type="button"
                        className="btn btnSecondary btnSm"
                        style={{ flex: 1 }}
                        onClick={async () => {
                          await navigator.clipboard.writeText(activeUpiId);
                          showToast(t.register.copiedUpi);
                        }}
                      >
                        <Copy size={14} /> {activeUpiId}
                      </button>
                    </div>

                    {checkoutError && <div className="alertBox alertError">{checkoutError}</div>}

                    <form onSubmit={handleCheckoutConfirm}>
                      <div className="alertBox alertWarn" style={{ marginBottom: 14 }}>
                        {t.register.checkoutMandatoryNote}
                      </div>
                      <div className="field" style={{ marginBottom: 14 }}>
                        <label>{t.register.fields.utr}</label>
                        <input
                          required
                          autoFocus
                          value={checkoutUtr}
                          onChange={(e) => setCheckoutUtr(e.target.value.toUpperCase())}
                          placeholder={t.register.fields.utrPh}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          type="submit"
                          className="btn btnPrimary"
                          style={{ flex: 1 }}
                          disabled={submitting}
                        >
                          {submitting ? 'Confirming…' : t.register.checkoutConfirmBtn}
                        </button>
                        <button
                          type="button"
                          className="btn btnSecondary"
                          disabled={submitting}
                          onClick={() => {
                            setCheckoutOpen(false);
                            setRegError(t.register.checkoutCancelledErr);
                          }}
                        >
                          {t.register.checkoutCancelBtn}
                        </button>
                      </div>
                    </form>
                  </div>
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
                            className={`verifyStatusBadge verifyStatusBadge--${verifyResult.payment_status === 'confirmed'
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

              {/* Join And Support Agriculture Banner */}
              <div className="joinAgriCard">
                <div className="joinAgriContent">
                  <span className="eyebrow" style={{ marginBottom: 4 }}>
                    {t.joinAgri.eyebrow}
                  </span>
                  <h3>{t.joinAgri.heading}</h3>
                  <p>{t.joinAgri.desc}</p>
                </div>
                <a
                  href="https://namma-uzhavargal26.vercel.app/#join"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btnPrimary"
                >
                  <HeartHandshake size={17} />
                  {t.joinAgri.btn}
                  <ExternalLink size={15} />
                </a>
              </div>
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

              {/* Volunteer Approval Check & ID Card Download (Unlocked Only After Admin Approval) */}
              <div className="verifyCard" style={{ marginTop: 24 }}>
                <span className="eyebrow">VOLUNTEER CREDENTIAL</span>
                <h3 style={{ fontSize: '1.45rem', marginBottom: 6 }}>{t.volunteer.cardTitle}</h3>
                <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: 14 }}>
                  {t.volunteer.cardSub}
                </p>
                <form className="verifyForm" onSubmit={handleVolunteerLookup}>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={volLookupPhone}
                    onChange={(e) => setVolLookupPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder={t.volunteer.cardPhonePh}
                    style={{
                      flex: 1,
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1px solid var(--border-strong)',
                      background: 'var(--input-bg)',
                    }}
                  />
                  <button type="submit" className="btn btnPrimary" disabled={volLookupLoading}>
                    <Search size={15} />
                    {volLookupLoading ? t.volunteer.cardChecking : t.volunteer.cardCheckBtn}
                  </button>
                </form>

                {volLookupError && <div className="alertBox alertError">{volLookupError}</div>}

                {volLookupCard && !isVolunteerApproved(volLookupCard) && (
                  <div className="alertBox alertWarn" style={{ marginBottom: 0 }}>
                    <strong>
                      {volLookupCard.full_name} ({getVolunteerCode(volLookupCard)}) —{' '}
                      {t.volunteer.cardPendingBadge}
                    </strong>
                    <div style={{ marginTop: 4 }}>{t.volunteer.cardPendingMsg}</div>
                  </div>
                )}

                {volLookupCard && isVolunteerApproved(volLookupCard) && (
                  <div className="passCard" style={{ marginTop: 14 }}>
                    <div className="passHeader">
                      <div>
                        <span className="eyebrow">{effectiveSite.organiser}</span>
                        <h3 style={{ fontSize: '1.4rem' }}>{effectiveSite.title} — VOLUNTEER</h3>
                        <p style={{ color: 'var(--muted)', fontSize: '0.86rem' }}>
                          {effectiveSite.date} • {effectiveSite.venue}
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--accent)' }}>
                          {getVolunteerCode(volLookupCard)}
                        </div>
                        <span className="statusPill statusPill--confirmed">
                          {t.volunteer.cardApprovedBadge} ({volLookupCard.status.toUpperCase()})
                        </span>
                      </div>
                    </div>

                    <div className="passBodyGrid">
                      <div className="passFieldsGrid">
                        <div className="passField">
                          <small>Volunteer Name</small>
                          <strong>{volLookupCard.full_name}</strong>
                        </div>
                        <div className="passField">
                          <small>Role / Duty</small>
                          <strong style={{ color: 'var(--accent)' }}>{volLookupCard.interest}</strong>
                        </div>
                        <div className="passField">
                          <small>Availability</small>
                          <strong>{volLookupCard.availability}</strong>
                        </div>
                        <div className="passField">
                          <small>District</small>
                          <strong>{volLookupCard.district}</strong>
                        </div>
                        <div className="passField">
                          <small>Mobile</small>
                          <strong>{volLookupCard.mobile}</strong>
                        </div>
                        <div className="passField">
                          <small>Email</small>
                          <strong>{volLookupCard.email || '—'}</strong>
                        </div>
                        <div className="passField" style={{ gridColumn: '1 / -1' }}>
                          <small>{t.volunteer.cardOrganizerLabel}</small>
                          <strong>
                            {site.event_organizer_name} — Event Organizer (
                            {site.event_organizer_contact})
                          </strong>
                        </div>
                      </div>

                      {volCardQr && (
                        <div className="passQrWrap">
                          <img src={volCardQr} alt="Volunteer QR Verification" className="passQrImg" />
                          <small>{getVolunteerCode(volLookupCard)}</small>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                      <button
                        type="button"
                        className="btn btnPrimary btnSm"
                        onClick={() =>
                          downloadVolunteerIdCardPng(volLookupCard, {
                            ...passMeta,
                            organizerName: site.event_organizer_name,
                            organizerContact: site.event_organizer_contact,
                          })
                        }
                      >
                        <Download size={14} /> {t.volunteer.cardDownloadBtn}
                      </button>
                      <button
                        type="button"
                        className="btn btnSecondary btnSm"
                        onClick={() => window.print()}
                      >
                        <Printer size={14} /> {t.volunteer.cardPrintBtn}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 14. BENEVOLENT DONATION SECTION (EN & TA) */}
          <section id="donate" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.donate.eyebrow}</span>
                <h2>{t.donate.heading}</h2>
                <p>{t.donate.lead}</p>
              </div>

              {donReceipt ? (
                <div className="verifyCard" style={{ maxWidth: 760 }}>
                  <span className="eyebrow" style={{ color: 'var(--success)' }}>
                    {t.donate.receiptEyebrow}: {donReceipt.donation_code}
                  </span>
                  <h3 style={{ fontSize: '1.65rem', marginBottom: 8 }}>
                    {t.donate.receiptHeading}
                  </h3>
                  <p style={{ color: 'var(--muted)', marginBottom: 18 }}>
                    {t.donate.receiptNote}
                  </p>
                  <div className="passFieldsGrid">
                    <div className="passField">
                      <small>Donation ID</small>
                      <strong style={{ color: 'var(--accent)' }}>
                        {donReceipt.donation_code || 'DON27-0001'}
                      </strong>
                    </div>
                    <div className="passField">
                      <small>Donor Name</small>
                      <strong>{donReceipt.donor_name}</strong>
                    </div>
                    <div className="passField">
                      <small>Amount</small>
                      <strong style={{ color: 'var(--success)' }}>₹{donReceipt.amount}</strong>
                    </div>
                    <div className="passField">
                      <small>Frequency</small>
                      <strong>{donReceipt.frequency}</strong>
                    </div>
                    <div className="passField">
                      <small>Allocated Project</small>
                      <strong>{donReceipt.project_allocation}</strong>
                    </div>
                    <div className="passField">
                      <small>Payment Ref / UTR</small>
                      <strong>{donReceipt.payment_ref}</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20 }}>
                    <button
                      type="button"
                      className="btn btnPrimary btnSm"
                      onClick={() => window.print()}
                    >
                      <Printer size={14} /> {t.donate.printReceiptBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btnSecondary btnSm"
                      onClick={() => setDonReceipt(null)}
                    >
                      {t.donate.donateAgainBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="regGrid">
                  <form className="card" noValidate onSubmit={handleDonationInitiate}>
                    {donError && <div className="alertBox alertError">{donError}</div>}

                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">{t.donate.presetLabel}</legend>
                      <div className="donatePresets">
                        {DONATION_PRESET_AMOUNTS.map((amt) => {
                          const isSelected = !donCustomAmount.trim() && donAmount === amt;
                          return (
                            <button
                              type="button"
                              key={amt}
                              className={`donatePresetBtn ${isSelected ? 'selected' : ''}`}
                              onClick={() => {
                                setDonAmount(amt);
                                setDonCustomAmount('');
                                setDonErrors((p) => ({ ...p, amount: '' }));
                              }}
                            >
                              ₹{amt.toLocaleString('en-IN')}
                            </button>
                          );
                        })}
                      </div>

                      <div className={`field ${donErrors.amount ? 'invalid' : ''}`} style={{ marginTop: 14 }}>
                        <label>{t.donate.customLabel}</label>
                        <input
                          type="number"
                          min={10}
                          step={1}
                          value={donCustomAmount}
                          onChange={(e) => {
                            setDonCustomAmount(e.target.value);
                            setDonErrors((p) => ({ ...p, amount: '' }));
                          }}
                          placeholder={t.donate.customPh}
                        />
                        {donErrors.amount && <span className="errorText">{donErrors.amount}</span>}
                      </div>

                      <div className="formGrid" style={{ marginTop: 14 }}>
                        <div className="field">
                          <label>{t.donate.freqLabel}</label>
                          <div className="choicePills">
                            {(['One-Time', 'Monthly'] as const).map((fq) => (
                              <label
                                key={fq}
                                className={`choicePill ${donFrequency === fq ? 'selected' : ''}`}
                              >
                                <input
                                  type="radio"
                                  name="donFrequency"
                                  checked={donFrequency === fq}
                                  onChange={() => setDonFrequency(fq)}
                                />
                                <span>
                                  {fq === 'One-Time'
                                    ? t.donate.freqOneTime
                                    : t.donate.freqMonthly}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="field">
                          <label>{t.donate.modeLabel}</label>
                          <select
                            value={donPaymentMode}
                            onChange={(e) => setDonPaymentMode(e.target.value)}
                          >
                            <option value="UPI (Google Pay, PhonePe, Paytm)">
                              {t.donate.modeUpi}
                            </option>
                            <option value="Direct Bank Transfer / NEFT">
                              {t.donate.modeBank}
                            </option>
                          </select>
                        </div>
                      </div>
                    </fieldset>

                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">{t.donate.projectLabel}</legend>
                      <div className="formGrid">
                        <div className="field">
                          <label>{t.donate.projectLabel}</label>
                          <select
                            value={donProject}
                            onChange={(e) => setDonProject(e.target.value)}
                          >
                            {DONATION_PROJECTS.map((p) => (
                              <option key={p.value} value={p.value}>
                                {lang === 'ta' ? p.ta : p.en}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label>{t.donate.campaignLabel}</label>
                          <select
                            value={donCampaign}
                            onChange={(e) => setDonCampaign(e.target.value)}
                          >
                            {DONATION_CAMPAIGNS.map((c) => (
                              <option key={c.value} value={c.value}>
                                {lang === 'ta' ? c.ta : c.en}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </fieldset>

                    <fieldset className="raceFieldset">
                      <legend className="raceLegend">
                        {lang === 'ta' ? 'நன்கொடையாளர் விவரங்கள்' : 'Donor Information'}
                      </legend>
                      <div className="formGrid">
                        <div className={`field ${donErrors.donor_name ? 'invalid' : ''}`}>
                          <label>{t.donate.fields.name}</label>
                          <input
                            value={donForm.donor_name}
                            onChange={(e) => {
                              setDonForm({ ...donForm, donor_name: e.target.value });
                              setDonErrors((p) => ({ ...p, donor_name: '' }));
                            }}
                            placeholder={t.donate.fields.namePh}
                          />
                          {donErrors.donor_name && (
                            <span className="errorText">{donErrors.donor_name}</span>
                          )}
                        </div>
                        <div className={`field ${donErrors.mobile ? 'invalid' : ''}`}>
                          <label>{t.donate.fields.mobile}</label>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={donForm.mobile}
                            onChange={(e) => {
                              setDonForm({
                                ...donForm,
                                mobile: e.target.value.replace(/\D/g, ''),
                              });
                              setDonErrors((p) => ({ ...p, mobile: '' }));
                            }}
                            placeholder={t.donate.fields.mobilePh}
                          />
                          {donErrors.mobile && (
                            <span className="errorText">{donErrors.mobile}</span>
                          )}
                        </div>
                        <div className={`field ${donErrors.email ? 'invalid' : ''}`}>
                          <label>{t.donate.fields.email}</label>
                          <input
                            type="email"
                            value={donForm.email}
                            onChange={(e) => {
                              setDonForm({ ...donForm, email: e.target.value });
                              setDonErrors((p) => ({ ...p, email: '' }));
                            }}
                            placeholder={t.donate.fields.emailPh}
                          />
                          {donErrors.email && (
                            <span className="errorText">{donErrors.email}</span>
                          )}
                        </div>
                        <div className={`field ${donErrors.pan_number ? 'invalid' : ''}`}>
                          <label>{t.donate.fields.pan}</label>
                          <input
                            maxLength={10}
                            value={donForm.pan_number}
                            onChange={(e) => {
                              setDonForm({
                                ...donForm,
                                pan_number: e.target.value.toUpperCase(),
                              });
                              setDonErrors((p) => ({ ...p, pan_number: '' }));
                            }}
                            placeholder={t.donate.fields.panPh}
                          />
                          {donErrors.pan_number && (
                            <span className="errorText">{donErrors.pan_number}</span>
                          )}
                        </div>
                        <div className="field fieldFull">
                          <label>{t.donate.fields.city}</label>
                          <input
                            value={donForm.city_address}
                            onChange={(e) =>
                              setDonForm({ ...donForm, city_address: e.target.value })
                            }
                            placeholder={t.donate.fields.cityPh}
                          />
                        </div>
                      </div>
                    </fieldset>

                    <div className="donateSecurityBanner">
                      <Lock size={16} aria-hidden="true" />
                      <span>{t.donate.securityNote}</span>
                    </div>

                    <button type="submit" className="btn btnPrimary" style={{ width: '100%' }}>
                      <HeartHandshake size={16} />
                      {t.donate.proceedBtn} — ₹
                      {(effectiveDonationAmount || 0).toLocaleString('en-IN')}
                    </button>
                  </form>

                  <aside className="upiBox">
                    <span className="eyebrow">{t.donate.sideEyebrow}</span>
                    <h3 style={{ fontSize: '1.35rem', marginBottom: 4 }}>
                      {t.donate.sideSummaryTitle}
                    </h3>
                    <div className="upiMetaRow">
                      <span>{t.donate.presetLabel}</span>
                      <strong style={{ color: 'var(--accent)', fontSize: '1.2rem' }}>
                        ₹{(effectiveDonationAmount || 0).toLocaleString('en-IN')}
                      </strong>
                    </div>
                    <div className="upiMetaRow">
                      <span>{t.donate.sideFreqLabel}</span>
                      <strong>
                        {donFrequency === 'One-Time' ? t.donate.freqOneTime : t.donate.freqMonthly}
                      </strong>
                    </div>
                    <div className="upiMetaRow">
                      <span>{t.donate.sideCauseLabel}</span>
                      <strong>
                        {lang === 'ta'
                          ? DONATION_PROJECTS.find((p) => p.value === donProject)?.ta || donProject
                          : donProject}
                      </strong>
                    </div>

                    <div className="upiQrFrame">
                      <img
                        src={donQr || site.qr_url || '/upi-qr.png'}
                        alt={`Donation UPI QR ₹${effectiveDonationAmount}`}
                      />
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
                      {t.donate.sideModeNote}
                    </p>
                  </aside>
                </div>
              )}

              {donModalOpen && (
                <div
                  className="modalOverlay"
                  onClick={() => {
                    if (!donSubmitting) setDonModalOpen(false);
                  }}
                >
                  <div
                    className="modalCard"
                    style={{ maxWidth: 520 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="checkoutHeader">
                      <div>
                        <span className="eyebrow" style={{ marginBottom: 2 }}>
                          {effectiveSite.organiser}
                        </span>
                        <h3 style={{ color: '#ffffff', fontSize: '1.3rem' }}>
                          {t.donate.modalTitle}
                        </h3>
                      </div>
                      <strong style={{ color: 'var(--accent)', fontSize: '1.45rem' }}>
                        ₹{effectiveDonationAmount}
                      </strong>
                    </div>

                    <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: 14 }}>
                      {t.donate.modalSub}
                    </p>

                    <div className="upiQrFrame" style={{ maxWidth: 210, margin: '10px auto 14px' }}>
                      <img
                        src={donQr || site.qr_url || '/upi-qr.png'}
                        alt={`Donation UPI QR ₹${effectiveDonationAmount}`}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                      <a className="btn btnSecondary btnSm" style={{ flex: 1 }} href={donUpiUri}>
                        <ExternalLink size={14} /> {t.register.openUpiBtn}
                      </a>
                      <button
                        type="button"
                        className="btn btnSecondary btnSm"
                        style={{ flex: 1 }}
                        onClick={async () => {
                          await navigator.clipboard.writeText(site.upi_id);
                          showToast(t.register.copiedUpi);
                        }}
                      >
                        <Copy size={14} /> {site.upi_id}
                      </button>
                    </div>

                    {donUtrError && <div className="alertBox alertError">{donUtrError}</div>}

                    <form onSubmit={handleDonationConfirm}>
                      <div className="field" style={{ marginBottom: 14 }}>
                        <label>{t.donate.utrLabel}</label>
                        <input
                          required
                          autoFocus
                          value={donUtr}
                          onChange={(e) => setDonUtr(e.target.value.toUpperCase())}
                          placeholder={t.donate.utrPh}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          type="submit"
                          className="btn btnPrimary"
                          style={{ flex: 1 }}
                          disabled={donSubmitting}
                        >
                          {donSubmitting ? t.donate.submittingBtn : t.donate.confirmBtn}
                        </button>
                        <button
                          type="button"
                          className="btn btnSecondary"
                          disabled={donSubmitting}
                          onClick={() => setDonModalOpen(false)}
                        >
                          {t.donate.cancelBtn}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 15. FAQ */}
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

          {/* 16. CONTACT SECTION */}
          <section id="contact" className="section sectionMuted">
            <div className="wrap">
              <div className="sectionHead">
                <span className="eyebrow">{t.contact.eyebrow}</span>
                <h2>{t.contact.heading}</h2>
              </div>

              <div className="grid2">
                <div className="card">
                  <div className="orgIdentityRow">
                    <img
                      src={site.logo_url || '/logo.jpg'}
                      alt={effectiveSite.organiser}
                      className="orgIdentityLogo"
                    />
                    <div>
                      <span className="eyebrow" style={{ marginBottom: 2 }}>
                        {t.contact.org}
                      </span>
                      <h3 style={{ fontSize: '1.5rem', marginBottom: 0 }}>{t.contact.event}</h3>
                    </div>
                  </div>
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
                  <div className="card">
                    <span className="eyebrow">{t.contact.organizerRole}</span>
                    <h4 style={{ fontSize: '1.15rem', marginBottom: 6 }}>
                      {site.event_organizer_name}
                    </h4>
                    <a
                      href={`tel:${site.event_organizer_contact.replace(/\s+/g, '')}`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--accent)' }}
                    >
                      <Phone size={15} /> {site.event_organizer_contact}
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
              <div className="orgIdentityRow">
                <img
                  src={site.logo_url || '/logo.jpg'}
                  alt={effectiveSite.organiser}
                  className="orgIdentityLogo"
                />
                <div>
                  <h4 style={{ marginBottom: 2, fontSize: '1rem' }}>{effectiveSite.organiser}</h4>
                  <strong style={{ color: '#ffffff', fontSize: '1.05rem' }}>
                    {effectiveSite.title}
                  </strong>
                </div>
              </div>
              <p>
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
                <a href="#donate">{t.nav.donate}</a>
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
