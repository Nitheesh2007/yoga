import { useMemo, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Award,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Lock,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { configured, supabase } from './supabase';
import {
  BLOOD_GROUPS,
  INDIAN_STATES,
  INSTITUTION_TYPES,
  SPONSOR_TIERS,
  TSHIRT_SIZES,
  type EventGalleryPhoto,
  type MarathonCategory,
  type PrizeEntry,
  type ScheduleEntry,
} from './eventContent';
import { downloadPassPng, type PassEventMeta } from './passGenerator';
import {
  downloadVolunteerIdCardPng,
  getVolunteerCode,
  isVolunteerApproved,
} from './volunteerCardGenerator';
import {
  buildDirectCertificatesZipBlob,
  createCertificateSignedPreviewUrl,
  downloadBlob,
  downloadStoredCertificateBlob,
  generateAndStoreCertificate,
  generateCertificatePdfBlob,
  getCertificateNumber,
  matchesDistanceFilter,
} from './certificateGenerator';
import { COPY, type Lang } from './translations';
import {
  compressImageToDataUrl,
  computeAgeFromDob,
  DEFAULT_SITE,
  formatParticipantAge,
  isSchemaError,
  normalizeStatus,
  type AdminRegistration,
  type DonationRecord,
  type MarathonCertificateRecord,
  type RegistrationStats,
  type SiteSettings,
  type Sponsor,
  type VerifyResult,
  type VolunteerRecord,
} from './types';

type AdminPanelProps = {
  lang: Lang;
  session: Session | null;
  isAdminUser: boolean;
  schemaSyncPending: boolean;
  certSchemaPending: boolean;
  certSchemaDetail?: string;
  site: SiteSettings;
  stats: RegistrationStats;
  adminRegs: AdminRegistration[];
  adminCerts: MarathonCertificateRecord[];
  adminSponsors: Sponsor[];
  adminVolunteers: VolunteerRecord[];
  adminDonations: DonationRecord[];
  passMeta: PassEventMeta;
  refreshAllData: () => Promise<void>;
  showToast: (msg: string) => void;
};

export function AdminPanel({
  lang,
  session,
  isAdminUser,
  schemaSyncPending,
  certSchemaPending,
  certSchemaDetail,
  site,
  stats,
  adminRegs,
  adminCerts,
  adminSponsors,
  adminVolunteers,
  adminDonations,
  passMeta,
  refreshAllData,
  showToast,
}: AdminPanelProps) {
  const t = COPY[lang];
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<
    | 'registrations'
    | 'certificates'
    | 'config'
    | 'sponsorsGallery'
    | 'volunteers'
    | 'donations'
    | 'website'
  >('registrations');

  // Registration management states
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'confirmed' | 'pending' | 'failed'>(
    'ALL',
  );
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [detailReg, setDetailReg] = useState<AdminRegistration | null>(null);
  const [editReg, setEditReg] = useState<AdminRegistration | null>(null);

  // Editable configuration draft
  const [draft, setDraft] = useState<SiteSettings>(() => ({ ...site }));
  const syncDraftFromSite = () => setDraft({ ...site });

  // Digital Certificate Management state (Admin-only)
  const [certSearch, setCertSearch] = useState('');
  const [certDistFilter, setCertDistFilter] = useState<'ALL' | '10' | '5' | '3' | '1.5'>('ALL');
  const [certAttFilter, setCertAttFilter] = useState<'ALL' | 'verified' | 'unverified'>('ALL');
  const [certTemplateDate, setCertTemplateDate] = useState(() => passMeta.date || '7 June 2027');
  const [certTemplateVenue, setCertTemplateVenue] = useState(() => passMeta.venue);
  const [certBusy, setCertBusy] = useState(false);
  const [certProgress, setCertProgress] = useState<{
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [certError, setCertError] = useState('');
  const [previewCert, setPreviewCert] = useState<{
    reg: AdminRegistration;
    certNumber: string;
    fileName: string;
    url: string;
    blob?: Blob;
  } | null>(null);

  // Sponsor form
  const [editingSponsorId, setEditingSponsorId] = useState<string | null>(null);
  const [sponsorForm, setSponsorForm] = useState({
    name: '',
    tier: 'Supporting Partners',
    website_url: '',
    contact_name: '',
    phone: '',
    logo_url: '',
    show_on_site: true,
  });

  // Gallery item add form
  const [newGallery, setNewGallery] = useState<{
    title: string;
    titleTa: string;
    category: EventGalleryPhoto['category'];
    image: string;
  }>({
    title: '',
    titleTa: '',
    category: 'Running',
    image: '',
  });

  const analytics = useMemo(() => {
    let male = 0;
    let female = 0;
    let other = 0;
    let confirmed = 0;
    let pending = 0;
    let failed = 0;
    const byCategory: Record<string, number> = {};
    const byDistrict: Record<string, number> = {};

    for (const r of adminRegs) {
      const g = (r.gender || '').toLowerCase();
      if (g === 'male') male++;
      else if (g === 'female') female++;
      else other++;

      const st = normalizeStatus(r);
      if (st === 'confirmed') confirmed++;
      else if (st === 'failed') failed++;
      else pending++;

      const cat = r.marathon_category || r.course || '5 KM Marathon';
      byCategory[cat] = (byCategory[cat] || 0) + 1;

      const dist = r.district || 'Unspecified';
      byDistrict[dist] = (byDistrict[dist] || 0) + 1;
    }

    return {
      total: adminRegs.length,
      male,
      female,
      other,
      confirmed,
      pending,
      failed,
      byCategory,
      byDistrict,
      categories: Object.keys(byCategory).sort(),
      districts: Object.keys(byDistrict).sort(),
    };
  }, [adminRegs]);

  const filteredRegs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return adminRegs.filter((r) => {
      const st = normalizeStatus(r);
      const cat = r.marathon_category || r.course || '';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (catFilter !== 'ALL' && cat !== catFilter) return false;
      if (districtFilter !== 'ALL' && r.district !== districtFilter) return false;
      if (genderFilter !== 'ALL' && (r.gender || '') !== genderFilter) return false;
      if (!q) return true;
      return [
        r.registration_code,
        r.name,
        r.phone,
        r.email,
        r.payment_ref,
        r.institution,
        r.district,
        cat,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [adminRegs, searchQuery, catFilter, districtFilter, genderFilter, statusFilter]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({
      email: authEmail.trim(),
      password: authPassword,
    });
    if (error) {
      setAuthError(error.message);
      return;
    }
    await refreshAllData();
  };

  const handleSetPaymentStatus = async (
    reg: AdminRegistration,
    status: 'confirmed' | 'pending' | 'failed',
  ) => {
    let { error } = await supabase
      .from('registrations')
      .update({ payment_status: status, upi_paid: status === 'confirmed' })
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
    await refreshAllData();
    if (detailReg?.id === reg.id) {
      setDetailReg({ ...reg, payment_status: status, upi_paid: status === 'confirmed' });
    }
    showToast(`${reg.registration_code || reg.payment_ref}: ${status.toUpperCase()}`);
  };

  const handleDeleteReg = async (reg: AdminRegistration) => {
    const label = reg.registration_code || reg.payment_ref || reg.name;
    if (!window.confirm(`Delete registration ${label} (${reg.name})? This cannot be undone.`)) {
      return;
    }
    const { error } = await supabase.from('registrations').delete().eq('id', reg.id);
    if (error) {
      showToast(error.message);
      return;
    }
    if (detailReg?.id === reg.id) setDetailReg(null);
    await refreshAllData();
    showToast(`${label} ${t.admin.notices.deleted}`);
  };

  const handleSaveEditReg = async (e: FormEvent) => {
    e.preventDefault();
    if (!editReg) return;
    const st = normalizeStatus(editReg);
    const parsedAge =
      typeof editReg.age === 'number' && Number.isFinite(editReg.age)
        ? editReg.age
        : Number.parseInt(String(editReg.age || ''), 10) || null;

    const fullPayload = {
      name: editReg.name,
      dob: editReg.dob,
      age: parsedAge,
      gender: editReg.gender,
      phone: editReg.phone,
      email: editReg.email || '',
      institution_type: editReg.institution_type || 'Individual / Open Public',
      institution: editReg.institution || '',
      course: editReg.marathon_category || editReg.course || '5 KM Marathon',
      marathon_category: editReg.marathon_category || editReg.course || '5 KM Marathon',
      district: editReg.district,
      state: editReg.state || 'Tamil Nadu',
      pincode: editReg.pincode || '',
      address: editReg.address || '',
      guardian: editReg.guardian || editReg.emergency_person || '',
      emergency: editReg.emergency || '',
      emergency_person: editReg.emergency_person || '',
      blood_group: editReg.blood_group || '',
      t_shirt_size: editReg.t_shirt_size,
      payment_ref: editReg.payment_ref,
      payment_status: st,
      upi_paid: st === 'confirmed',
    };

    let { error } = await supabase
      .from('registrations')
      .update(fullPayload)
      .eq('id', editReg.id);

    if (error && isSchemaError(error)) {
      const legacy = await supabase
        .from('registrations')
        .update({
          name: editReg.name,
          dob: editReg.dob,
          gender: editReg.gender,
          phone: editReg.phone,
          email: editReg.email || '',
          institution: editReg.institution || '',
          course: editReg.marathon_category || editReg.course || '5 KM Marathon',
          district: editReg.district,
          guardian: editReg.guardian || '',
          emergency: editReg.emergency || '',
          t_shirt_size: editReg.t_shirt_size,
          payment_ref: editReg.payment_ref,
          upi_paid: st === 'confirmed',
        })
        .eq('id', editReg.id);
      error = legacy.error;
    }

    if (error) {
      showToast(error.message);
      return;
    }
    setEditReg(null);
    await refreshAllData();
    showToast(t.admin.notices.updated);
  };

  const handleIssueCert = async (reg: AdminRegistration) => {
    if (normalizeStatus(reg) === 'failed') {
      showToast('Failed / cancelled registrations cannot receive a certificate.');
      return;
    }
    const certRecord = certByRegId.get(reg.id);
    const verified = Boolean(reg.attendance_verified || certRecord?.attendance_verified);
    try {
      setCertError('');
      if (verified && !certSchemaPending) {
        try {
          const res = await generateAndStoreCertificate(reg, passMeta, {
            eventDate: certTemplateDate,
            venue: certTemplateVenue,
          });
          downloadBlob(res.blob, res.fileName);
          await refreshAllData();
          showToast(`${t.admin.notices.certDone} ${reg.name} (${res.record.certificate_number})`);
          return;
        } catch {
          // Fall back cleanly to direct in-memory A4 PDF download
        }
      }
      const generated = await generateCertificatePdfBlob(reg, passMeta, {
        eventDate: certTemplateDate,
        venue: certTemplateVenue,
      });
      downloadBlob(generated.blob, generated.fileName);
      showToast(`${t.admin.notices.certDone} ${reg.name} (${generated.certificateNumber})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to generate certificate PDF.');
    }
  };

  const certByRegId = useMemo(() => {
    const map = new Map<string, MarathonCertificateRecord>();
    for (const c of adminCerts) {
      map.set(c.registration_id, c);
    }
    return map;
  }, [adminCerts]);

  // Exclude failed, cancelled, pending, unassigned, or deleted registrations
  const confirmedActiveRegs = useMemo(
    () =>
      adminRegs.filter(
        (r) =>
          normalizeStatus(r) === 'confirmed' && Boolean(r.registration_code?.trim()),
      ),
    [adminRegs],
  );

  const eligibleCertRegs = useMemo(
    () =>
      confirmedActiveRegs.filter((r) =>
        Boolean(r.attendance_verified || certByRegId.get(r.id)?.attendance_verified),
      ),
    [confirmedActiveRegs, certByRegId],
  );

  const certMetrics = useMemo(() => {
    const storedCount = eligibleCertRegs.filter((r) =>
      Boolean(certByRegId.get(r.id)?.storage_path),
    ).length;
    const countConfirmedDist = (d: '10' | '5' | '3') =>
      confirmedActiveRegs.filter((r) =>
        matchesDistanceFilter(r.marathon_category || r.course || '', d),
      ).length;
    const countDist = (d: '10' | '5' | '3') =>
      eligibleCertRegs.filter((r) =>
        matchesDistanceFilter(r.marathon_category || r.course || '', d),
      ).length;
    const storedDist = (d: '10' | '5' | '3') =>
      eligibleCertRegs.filter(
        (r) =>
          matchesDistanceFilter(r.marathon_category || r.course || '', d) &&
          Boolean(certByRegId.get(r.id)?.storage_path),
      ).length;

    return {
      confirmedCount: confirmedActiveRegs.length,
      confirmed10k: countConfirmedDist('10'),
      confirmed5k: countConfirmedDist('5'),
      confirmed3k: countConfirmedDist('3'),
      eligibleCount: eligibleCertRegs.length,
      storedCount,
      pendingGenCount: Math.max(0, eligibleCertRegs.length - storedCount),
      eligible10k: countDist('10'),
      eligible5k: countDist('5'),
      eligible3k: countDist('3'),
      stored10k: storedDist('10'),
      stored5k: storedDist('5'),
      stored3k: storedDist('3'),
    };
  }, [confirmedActiveRegs, eligibleCertRegs, certByRegId]);

  const filteredCertRows = useMemo(() => {
    const q = certSearch.trim().toLowerCase();
    return confirmedActiveRegs.filter((r) => {
      const cat = r.marathon_category || r.course || '';
      const verified = Boolean(r.attendance_verified || certByRegId.get(r.id)?.attendance_verified);
      if (certDistFilter !== 'ALL' && !matchesDistanceFilter(cat, certDistFilter)) return false;
      if (certAttFilter === 'verified' && !verified) return false;
      if (certAttFilter === 'unverified' && verified) return false;
      if (!q) return true;
      return [
        r.registration_code,
        r.name,
        r.phone,
        r.district,
        cat,
        getCertificateNumber(r.registration_code),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [confirmedActiveRegs, certByRegId, certSearch, certDistFilter, certAttFilter]);

  const handleToggleAttendance = async (reg: AdminRegistration, nextVerified: boolean) => {
    try {
      setCertError('');
      const { error } = await supabase.rpc('admin_set_attendance_verified', {
        p_registration_id: reg.id,
        p_verified: nextVerified,
      });
      if (error) {
        setCertError(error.message);
        showToast(error.message);
        return;
      }
      await refreshAllData();
      showToast(
        `${reg.registration_code} attendance: ${nextVerified ? 'VERIFIED' : 'UNVERIFIED'}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Attendance verification failed.';
      setCertError(msg);
      showToast(msg);
    }
  };

  const handleVerifyFilteredAttendance = async () => {
    const unverifiedList = filteredCertRows.filter(
      (r) => !(r.attendance_verified || certByRegId.get(r.id)?.attendance_verified),
    );
    if (unverifiedList.length === 0) {
      showToast('All filtered confirmed participants already have verified attendance.');
      return;
    }
    if (
      !window.confirm(
        `Mark attendance as VERIFIED for ${unverifiedList.length} confirmed participant(s)?`,
      )
    ) {
      return;
    }
    setCertBusy(true);
    setCertError('');
    try {
      for (let i = 0; i < unverifiedList.length; i++) {
        const reg = unverifiedList[i];
        setCertProgress({
          done: i + 1,
          total: unverifiedList.length,
          label: `Verifying attendance ${reg.registration_code}…`,
        });
        const { error } = await supabase.rpc('admin_set_attendance_verified', {
          p_registration_id: reg.id,
          p_verified: true,
        });
        if (error) throw new Error(error.message);
      }
      await refreshAllData();
      showToast(`Verified attendance for ${unverifiedList.length} participant(s).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bulk attendance verification failed.';
      setCertError(msg);
      showToast(msg);
    } finally {
      setCertProgress(null);
      setCertBusy(false);
    }
  };

  const handleGenerateSingleCert = async (reg: AdminRegistration, isRegenerate = false) => {
    setCertBusy(true);
    setCertError('');
    try {
      setCertProgress({
        done: 1,
        total: 1,
        label: `${isRegenerate ? 'Regenerating' : 'Generating'} ${reg.registration_code}…`,
      });
      const res = await generateAndStoreCertificate(reg, passMeta, {
        eventDate: certTemplateDate,
        venue: certTemplateVenue,
      });
      await refreshAllData();
      showToast(
        `${isRegenerate ? 'Regenerated' : 'Generated'} ${res.record.certificate_number} (${reg.name})`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Certificate generation failed.';
      setCertError(msg);
      showToast(msg);
    } finally {
      setCertProgress(null);
      setCertBusy(false);
    }
  };

  const handleGenerateAllEligible = async () => {
    const queue = eligibleCertRegs.filter((r) => !certByRegId.get(r.id)?.storage_path);
    if (eligibleCertRegs.length === 0) {
      setCertError('No attendance-verified participants found. Verify attendance first.');
      return;
    }
    if (queue.length === 0) {
      showToast('All attendance-verified participants already have stored certificates.');
      return;
    }
    setCertBusy(true);
    setCertError('');
    let okCount = 0;
    try {
      for (let i = 0; i < queue.length; i++) {
        const reg = queue[i];
        setCertProgress({
          done: i + 1,
          total: queue.length,
          label: `Generating ${reg.registration_code} (${reg.name})…`,
        });
        await generateAndStoreCertificate(reg, passMeta, {
          eventDate: certTemplateDate,
          venue: certTemplateVenue,
        });
        okCount += 1;
      }
      await refreshAllData();
      showToast(`Generated & stored ${okCount} A4 PDF certificate(s) securely.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Batch generation interrupted.';
      setCertError(msg);
      showToast(msg);
    } finally {
      setCertProgress(null);
      setCertBusy(false);
    }
  };

  const handlePreviewCert = async (reg: AdminRegistration) => {
    setCertBusy(true);
    setCertError('');
    try {
      let cert = certByRegId.get(reg.id);
      let directBlob: Blob | undefined;
      const isVerified = Boolean(reg.attendance_verified || cert?.attendance_verified);

      if (!cert?.storage_path) {
        setCertProgress({
          done: 1,
          total: 1,
          label: `Generating PDF preview for ${reg.registration_code || reg.name}…`,
        });
        if (isVerified && !certSchemaPending) {
          try {
            const generated = await generateAndStoreCertificate(reg, passMeta, {
              eventDate: certTemplateDate,
              venue: certTemplateVenue,
            });
            cert = generated.record;
            directBlob = generated.blob;
            await refreshAllData();
          } catch {
            // Fall back to direct in-memory preview
          }
        }
        if (!directBlob) {
          const generatedDirect = await generateCertificatePdfBlob(reg, passMeta, {
            eventDate: certTemplateDate,
            venue: certTemplateVenue,
          });
          directBlob = generatedDirect.blob;
        }
      }

      const certNo = cert?.certificate_number || getCertificateNumber(reg.registration_code);
      const codePrefix = reg.registration_code || cert?.registration_code || 'REG';
      const fileName = `${codePrefix}-${reg.name.replace(/[^a-zA-Z0-9_-]+/g, '-')}.pdf`;

      let previewUrl = '';
      if (directBlob) {
        previewUrl = URL.createObjectURL(directBlob);
      } else if (cert?.storage_path) {
        const blob = await downloadStoredCertificateBlob(cert.storage_path);
        directBlob = blob;
        try {
          await createCertificateSignedPreviewUrl(cert.storage_path);
        } catch {
          // Blob was already verified and fetched via admin JWT
        }
        previewUrl = URL.createObjectURL(blob);
      }

      setPreviewCert({ reg, certNumber: certNo, fileName, url: previewUrl, blob: directBlob });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to preview certificate.';
      setCertError(msg);
      showToast(msg);
    } finally {
      setCertProgress(null);
      setCertBusy(false);
    }
  };

  const handleDownloadStoredSingle = async (reg: AdminRegistration) => {
    const cert = certByRegId.get(reg.id);
    setCertBusy(true);
    setCertError('');
    try {
      let blob: Blob | null = null;
      if (cert?.storage_path) {
        try {
          blob = await downloadStoredCertificateBlob(cert.storage_path);
        } catch {
          blob = null;
        }
      }
      if (!blob) {
        const generated = await generateCertificatePdfBlob(reg, passMeta, {
          eventDate: certTemplateDate,
          venue: certTemplateVenue,
        });
        blob = generated.blob;
      }
      const codePrefix = reg.registration_code || cert?.registration_code || 'REG';
      downloadBlob(blob, `${codePrefix}-${reg.name.replace(/[^a-zA-Z0-9_-]+/g, '-')}.pdf`);
      showToast(`Downloaded ${cert?.certificate_number || getCertificateNumber(codePrefix)}.pdf`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download failed.';
      setCertError(msg);
      showToast(msg);
    } finally {
      setCertBusy(false);
    }
  };

  const handleDownloadZipByDistance = async (
    target: 'ALL' | '10' | '5' | '3',
    customList?: AdminRegistration[],
  ) => {
    const sourceRegs = customList ?? confirmedActiveRegs;
    const matchingEntries = sourceRegs
      .filter(
        (r) =>
          normalizeStatus(r) !== 'failed' &&
          matchesDistanceFilter(r.marathon_category || r.course || '', target),
      )
      .map((r) => ({ reg: r, cert: certByRegId.get(r.id) }));

    if (matchingEntries.length === 0) {
      setCertError(
        `No active registrations found for ${
          target === 'ALL' ? 'all categories' : `${target} KM`
        }.`,
      );
      showToast(
        `No active registrations found for ${
          target === 'ALL' ? 'all categories' : `${target} KM`
        }.`,
      );
      return;
    }

    setCertBusy(true);
    setCertError('');
    try {
      const { zipBlob, includedCount } = await buildDirectCertificatesZipBlob(
        matchingEntries,
        passMeta,
        {
          eventDate: certTemplateDate,
          venue: certTemplateVenue,
        },
        (done, total, code) =>
          setCertProgress({ done, total, label: `Preparing certificate ZIP (${code})…` }),
      );
      const label = target === 'ALL' ? 'all-categories' : `${target}km`;
      downloadBlob(zipBlob, `grand-marathon-2027-certificates-${label}.zip`);
      showToast(`Downloaded ZIP with ${includedCount} certificate PDF(s).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ZIP download failed.';
      setCertError(msg);
      showToast(msg);
    } finally {
      setCertProgress(null);
      setCertBusy(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Registration ID',
      'Name',
      'Category',
      'Gender',
      'DOB',
      'Age',
      'Blood Group',
      'Mobile',
      'Email',
      'District',
      'State',
      'Pincode',
      'Address',
      'Institution Type',
      'Institution / Org',
      'T-Shirt',
      'Emergency Person',
      'Emergency Contact',
      'Guardian',
      'Payment Ref',
      'Status',
      'Registered At',
    ];
    const rows = filteredRegs.map((r) => [
      r.registration_code || '',
      r.name,
      r.marathon_category || r.course || '',
      r.gender,
      r.dob || '',
      formatParticipantAge(r),
      r.blood_group || '',
      r.phone,
      r.email || '',
      r.district,
      r.state || '',
      r.pincode || '',
      r.address || '',
      r.institution_type || '',
      r.institution || '',
      r.t_shirt_size,
      r.emergency_person || '',
      r.emergency || '',
      r.guardian || '',
      r.payment_ref,
      normalizeStatus(r),
      r.created_at || '',
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grand-marathon-2027-participants.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const esc = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const cols = [
      'Registration ID',
      'Name',
      'Marathon Category',
      'Gender',
      'Age',
      'Blood Group',
      'Mobile',
      'District',
      'State',
      'Pincode',
      'Institution',
      'T-Shirt',
      'Payment Ref',
      'Status',
    ];
    const body = filteredRegs
      .map(
        (r) =>
          `<tr><td>${esc(r.registration_code || '')}</td><td>${esc(r.name)}</td><td>${esc(
            r.marathon_category || r.course || '',
          )}</td><td>${esc(r.gender)}</td><td>${esc(formatParticipantAge(r))}</td><td>${esc(
            r.blood_group || '',
          )}</td><td>${esc(r.phone)}</td><td>${esc(r.district)}</td><td>${esc(
            r.state || '',
          )}</td><td>${esc(r.pincode || '')}</td><td>${esc(r.institution || '')}</td><td>${esc(r.t_shirt_size)}</td><td>${esc(
            r.payment_ref,
          )}</td><td>${esc(normalizeStatus(r))}</td></tr>`,
      )
      .join('');
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr>${cols
      .map((c) => `<th>${c}</th>`)
      .join('')}</tr></thead><tbody>${body}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grand-marathon-2027-participants.xls';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportReport = () => {
    const lines = [
      `${site.organiser} — ${site.title}`,
      `Date: ${site.date}`,
      `Venue: ${site.venue}`,
      `Generated: ${new Date().toLocaleString()}`,
      `---------------------------------------------------`,
      `Total Registrations: ${analytics.total}`,
      `Male: ${analytics.male} | Female: ${analytics.female} | Other: ${analytics.other}`,
      `Confirmed: ${analytics.confirmed} | Pending: ${analytics.pending} | Failed: ${analytics.failed}`,
      `Next Sequential ID: ${stats.next_registration_code}`,
      `---------------------------------------------------`,
      `By Marathon Category:`,
      ...Object.entries(analytics.byCategory).map(([k, v]) => `  - ${k}: ${v}`),
      `By District:`,
      ...Object.entries(analytics.byDistrict).map(([k, v]) => `  - ${k}: ${v}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grand-marathon-2027-summary-report.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveSiteSettingsPayload = async (nextSettings: SiteSettings) => {
    const { error } = await supabase.from('site_settings').upsert({
      id: 1,
      data: {
        ...nextSettings,
        registration_open: String(nextSettings.registration_open),
        payment_enabled: String(nextSettings.payment_enabled),
      },
      updated_at: new Date().toISOString(),
    });
    if (error) {
      showToast(error.message);
      return;
    }
    await refreshAllData();
    showToast(t.admin.notices.saved);
  };

  const handleSaveSponsor = async (e: FormEvent) => {
    e.preventDefault();
    if (!sponsorForm.name.trim()) return;

    const payload = {
      name: sponsorForm.name.trim(),
      tier: sponsorForm.tier,
      category: sponsorForm.tier,
      website_url: sponsorForm.website_url.trim(),
      contact_name: sponsorForm.contact_name.trim(),
      phone: sponsorForm.phone.trim(),
      logo_url: sponsorForm.logo_url.trim(),
      show_on_site: sponsorForm.show_on_site,
      status: 'Confirmed',
    };

    let error;
    if (editingSponsorId) {
      const res = await supabase.from('sponsors').update(payload).eq('id', editingSponsorId);
      error = res.error;
    } else {
      const res = await supabase.from('sponsors').insert(payload);
      error = res.error;
    }
    if (error && isSchemaError(error)) {
      const fallback = {
        name: sponsorForm.name.trim(),
        category: sponsorForm.tier,
        logo_url: sponsorForm.logo_url.trim(),
        show_on_site: sponsorForm.show_on_site,
      };
      const res = editingSponsorId
        ? await supabase.from('sponsors').update(fallback).eq('id', editingSponsorId)
        : await supabase.from('sponsors').insert(fallback);
      error = res.error;
    }
    if (error) {
      showToast(error.message);
      return;
    }
    setEditingSponsorId(null);
    setSponsorForm({
      name: '',
      tier: 'Supporting Partners',
      website_url: '',
      contact_name: '',
      phone: '',
      logo_url: '',
      show_on_site: true,
    });
    await refreshAllData();
    showToast(t.admin.notices.saved);
  };

  const handleDeleteSponsor = async (id: string) => {
    const { error } = await supabase.from('sponsors').delete().eq('id', id);
    if (error) {
      showToast(error.message);
      return;
    }
    await refreshAllData();
    showToast(t.admin.notices.deleted);
  };

  const handleVolunteerStatus = async (
    v: VolunteerRecord,
    status: 'pending' | 'approved' | 'assigned',
  ) => {
    const { error } = await supabase
      .from('volunteers')
      .update({ status })
      .eq('id', v.id);
    if (error) {
      showToast(error.message);
      return;
    }
    await refreshAllData();
    showToast(`${v.full_name}: ${status.toUpperCase()}`);
  };

  const handleDeleteVolunteer = async (v: VolunteerRecord) => {
    if (!window.confirm(`Delete volunteer application from ${v.full_name}?`)) return;
    const { error } = await supabase.from('volunteers').delete().eq('id', v.id);
    if (error) {
      showToast(error.message);
      return;
    }
    await refreshAllData();
    showToast(t.admin.notices.deleted);
  };

  const handleDonationStatus = async (
    d: DonationRecord,
    status: 'pending' | 'confirmed' | 'failed',
  ) => {
    const { error } = await supabase.from('donations').update({ status }).eq('id', d.id);
    if (error) {
      showToast(error.message);
      return;
    }
    await refreshAllData();
    showToast(`${d.donor_name} (${d.donation_code || 'Donation'}): ${status.toUpperCase()}`);
  };

  const handleDeleteDonation = async (d: DonationRecord) => {
    if (!window.confirm(`Delete donation record from ${d.donor_name} (₹${d.amount})?`)) return;
    const { error } = await supabase.from('donations').delete().eq('id', d.id);
    if (error) {
      showToast(error.message);
      return;
    }
    await refreshAllData();
    showToast(t.admin.notices.deleted);
  };

  const handleExportDonationsCsv = () => {
    const headers = [
      'Donation ID',
      'Donor Name',
      'Mobile',
      'Email',
      'PAN',
      'City / Address',
      'Amount (INR)',
      'Frequency',
      'Payment Mode',
      'Project Allocation',
      'Campaign',
      'UTR / Ref',
      'Status',
      'Created At',
    ];
    const rows = adminDonations.map((d) => [
      d.donation_code || '',
      d.donor_name,
      d.mobile,
      d.email || '',
      d.pan_number || '',
      d.city_address || '',
      String(d.amount ?? 0),
      d.frequency,
      d.payment_mode,
      d.project_allocation,
      d.campaign || '',
      d.payment_ref,
      d.status,
      d.created_at || '',
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, 'namma-uzhavargal-donations.csv');
  };

  if (!configured) {
    return (
      <main className="adminShell">
        <div className="wrap">
          <div className="alertBox alertError">Database is not configured in .env yet.</div>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="adminShell">
        <div className="wrap">
          <div className="verifyCard" style={{ maxWidth: 460 }}>
            <span className="eyebrow">{t.admin.eyebrow}</span>
            <h1 style={{ fontSize: '1.9rem', marginBottom: 8 }}>{t.admin.heading}</h1>
            <p style={{ color: 'var(--muted)', fontSize: '0.92rem', marginBottom: 18 }}>
              {t.admin.secure}
            </p>
            {authError && <div className="alertBox alertError">{authError}</div>}
            <form onSubmit={handleLogin} className="formGrid" style={{ gridTemplateColumns: '1fr' }}>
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
        </div>
      </main>
    );
  }

  if (!isAdminUser) {
    return (
      <main className="adminShell">
        <div className="wrap">
          <div className="verifyCard" style={{ maxWidth: 500 }}>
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
        </div>
      </main>
    );
  }

  return (
    <main className="adminShell">
      <div className="wrap">
        {/* Toolbar */}
        <div className="adminToolbar">
          <div>
            <span className="eyebrow">{t.admin.secure}</span>
            <h1 style={{ fontSize: '2rem' }}>{t.admin.heading}</h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btnSm ${tab === 'registrations' ? 'btnPrimary' : 'btnSecondary'}`}
              onClick={() => {
                setTab('registrations');
                refreshAllData();
              }}
            >
              {t.admin.tabs.registrations}
            </button>
            <button
              type="button"
              className={`btn btnSm ${tab === 'certificates' ? 'btnPrimary' : 'btnSecondary'}`}
              onClick={() => {
                setTab('certificates');
                refreshAllData();
              }}
            >
              <Award size={14} />
              {t.admin.tabs.certificates}
            </button>
            <button
              type="button"
              className={`btn btnSm ${tab === 'config' ? 'btnPrimary' : 'btnSecondary'}`}
              onClick={() => {
                syncDraftFromSite();
                setTab('config');
              }}
            >
              {t.admin.tabs.config}
            </button>
            <button
              type="button"
              className={`btn btnSm ${tab === 'sponsorsGallery' ? 'btnPrimary' : 'btnSecondary'}`}
              onClick={() => {
                syncDraftFromSite();
                setTab('sponsorsGallery');
              }}
            >
              {t.admin.tabs.sponsorsGallery}
            </button>
            <button
              type="button"
              className={`btn btnSm ${tab === 'volunteers' ? 'btnPrimary' : 'btnSecondary'}`}
              onClick={() => {
                setTab('volunteers');
                refreshAllData();
              }}
            >
              {t.admin.tabs.volunteers} ({adminVolunteers.length})
            </button>
            <button
              type="button"
              className={`btn btnSm ${tab === 'donations' ? 'btnPrimary' : 'btnSecondary'}`}
              onClick={() => {
                setTab('donations');
                refreshAllData();
              }}
            >
              {t.admin.tabs.donations} ({adminDonations.length})
            </button>
            <button
              type="button"
              className={`btn btnSm ${tab === 'website' ? 'btnPrimary' : 'btnSecondary'}`}
              onClick={() => {
                syncDraftFromSite();
                setTab('website');
              }}
            >
              {t.admin.tabs.website}
            </button>
            <button
              type="button"
              className="btn btnSecondary btnSm"
              aria-label="Refresh Dashboard"
              onClick={async () => {
                await refreshAllData();
                showToast('Refreshed.');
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
          <div className="alertBox alertWarn">
            Database update pending: Run <strong>supabase/schema.sql</strong> in your Supabase
            Dashboard SQL Editor to enable marathon columns, volunteer table, and automatic{' '}
            <code>MY27-000001</code> ID reset.
          </div>
        )}

        {/* 6 Live Analytics Cards */}
        <div className="adminStats6">
          <div className="statCard">
            <span>{t.admin.stats.total}</span>
            <strong>{analytics.total}</strong>
          </div>
          <div className="statCard">
            <span>{t.admin.stats.male}</span>
            <strong>{analytics.male}</strong>
          </div>
          <div className="statCard">
            <span>{t.admin.stats.female}</span>
            <strong>{analytics.female}</strong>
          </div>
          <div className="statCard">
            <span>{t.admin.stats.confirmed}</span>
            <strong style={{ color: 'var(--success)' }}>{analytics.confirmed}</strong>
          </div>
          <div className="statCard">
            <span>{t.admin.stats.pending}</span>
            <strong style={{ color: 'var(--warn)' }}>{analytics.pending}</strong>
          </div>
          <div className="statCard">
            <span>{t.admin.stats.nextId}</span>
            <strong style={{ color: 'var(--accent)', fontSize: '1.2rem' }}>
              {stats.next_registration_code}
            </strong>
          </div>
        </div>

        {/* Category & District Breakdown + Sequence Monitor */}
        <div className="grid2" style={{ marginBottom: 24 }}>
          <div className="card">
            <strong>{t.admin.categoryBreakdownTitle}</strong>
            <div className="chipStrip">
              {Object.entries(analytics.byCategory).length === 0 ? (
                <span style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>No entries yet.</span>
              ) : (
                Object.entries(analytics.byCategory).map(([cat, count]) => (
                  <span className="countChip" key={cat}>
                    {cat}: <strong style={{ color: 'var(--accent)' }}>{count}</strong>
                  </span>
                ))
              )}
            </div>
            <strong style={{ display: 'block', marginTop: 14 }}>
              {t.admin.districtBreakdownTitle}
            </strong>
            <div className="chipStrip">
              {Object.entries(analytics.byDistrict).length === 0 ? (
                <span style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>No entries yet.</span>
              ) : (
                Object.entries(analytics.byDistrict).map(([dist, count]) => (
                  <span className="countChip" key={dist}>
                    {dist}: <strong>{count}</strong>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="card">
            <strong>{t.admin.seqCardTitle}</strong>
            <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginTop: 6 }}>
              {t.admin.seqRuleNote}
            </p>
            <div className="chipStrip" style={{ marginTop: 12 }}>
              <span className="countChip">
                Highest Assigned:{' '}
                <strong>{stats.highest_registration_code || 'NONE'}</strong>
              </span>
              <span className="countChip">
                Next Sequential ID:{' '}
                <strong style={{ color: 'var(--accent)' }}>
                  {stats.next_registration_code}
                </strong>
              </span>
              <span className="countChip">
                Other Gender: <strong>{analytics.other}</strong>
              </span>
              <span className="countChip">
                Failed: <strong style={{ color: 'var(--danger)' }}>{analytics.failed}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* TAB 1: PARTICIPANTS & PAYMENTS */}
        {tab === 'registrations' && (
          <div>
            {/* Quick Verify */}
            <div className="card" style={{ marginBottom: 18 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value.toUpperCase())}
                  placeholder={t.admin.verifyPh}
                  style={{
                    padding: '9px 12px',
                    borderRadius: 9,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--input-bg)',
                    minWidth: 220,
                  }}
                />
                <button
                  type="button"
                  className="btn btnPrimary btnSm"
                  onClick={() => {
                    const clean = verifyInput.trim().toUpperCase();
                    if (!clean) return;
                    const found = adminRegs.find(
                      (r) => (r.registration_code || '').toUpperCase() === clean,
                    );
                    setVerifyResult(
                      found
                        ? {
                            valid: true,
                            registration_code: found.registration_code,
                            name: found.name,
                            marathon_category: found.marathon_category || found.course,
                            gender: found.gender,
                            district: found.district,
                            payment_status: normalizeStatus(found),
                          }
                        : { valid: false, registration_code: clean },
                    );
                  }}
                >
                  <QrCode size={14} />
                  {t.admin.verifyBtn}
                </button>
                {verifyResult && (
                  <span
                    className={`verifyStatusBadge verifyStatusBadge--${
                      verifyResult.valid ? 'valid' : 'invalid'
                    }`}
                    style={{ marginBottom: 0 }}
                  >
                    {verifyResult.valid
                      ? `${verifyResult.registration_code} • ${verifyResult.name} (${verifyResult.marathon_category}) • ${verifyResult.payment_status}`
                      : `Not Found: ${verifyResult.registration_code}`}
                  </span>
                )}
              </div>
            </div>

            {/* Filters + Exports */}
            <div className="adminToolbar">
              <div className="adminFilters">
                <div style={{ position: 'relative', flex: 1, minWidth: 210 }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--muted)',
                    }}
                  />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.admin.searchPh}
                    style={{ paddingLeft: 32, width: '100%' }}
                  />
                </div>
                <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                  <option value="ALL">{t.admin.allCategories}</option>
                  {analytics.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                >
                  <option value="ALL">{t.admin.allDistricts}</option>
                  {analytics.districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)}>
                  <option value="ALL">{t.admin.allGenders}</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'ALL' | 'confirmed' | 'pending' | 'failed')
                  }
                >
                  <option value="ALL">{t.admin.allStatuses}</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btnSecondary btnSm" onClick={handleExportCsv}>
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
                <button
                  type="button"
                  className="btn btnPrimary btnSm"
                  disabled={
                    certBusy ||
                    filteredRegs.filter((r) => normalizeStatus(r) !== 'failed').length === 0
                  }
                  onClick={() =>
                    handleDownloadZipByDistance(
                      'ALL',
                      filteredRegs.filter((r) => normalizeStatus(r) !== 'failed'),
                    )
                  }
                >
                  <FileArchive size={14} />
                  Download All Certificates (ZIP) (
                  {filteredRegs.filter((r) => normalizeStatus(r) !== 'failed').length})
                </button>
              </div>
            </div>

            {certProgress && (
              <div className="certProgressWrap" role="status" style={{ marginBottom: 14 }}>
                <div className="certProgressMeta">
                  <span>{certProgress.label}</span>
                  <strong>
                    {certProgress.done} / {certProgress.total}
                  </strong>
                </div>
                <div className="progressTrack">
                  <div
                    className="progressFill"
                    style={{
                      width: `${Math.round(
                        (certProgress.done / Math.max(1, certProgress.total)) * 100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Table */}
            <div className="tableWrap">
              <table>
                <thead>
                  <tr>
                    <th>{t.admin.cols.id}</th>
                    <th>{t.admin.cols.name}</th>
                    <th>{t.admin.cols.category}</th>
                    <th>{t.admin.cols.gender}</th>
                    <th>{t.admin.cols.age}</th>
                    <th>{t.admin.cols.district}</th>
                    <th>{t.admin.cols.tshirt}</th>
                    <th>{t.admin.cols.phone}</th>
                    <th>{t.admin.cols.utr}</th>
                    <th>{t.admin.cols.status}</th>
                    <th>{t.admin.cols.certificate}</th>
                    <th>{t.admin.cols.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRegs.map((r) => {
                    const st = normalizeStatus(r);
                    return (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.registration_code || 'Not Assigned'}</strong>
                        </td>
                        <td>{r.name}</td>
                        <td>{r.marathon_category || r.course || '5 KM Marathon'}</td>
                        <td>{r.gender}</td>
                        <td>{formatParticipantAge(r)}</td>
                        <td>{r.district}</td>
                        <td>{r.t_shirt_size}</td>
                        <td>{r.phone}</td>
                        <td>{r.payment_ref}</td>
                        <td>
                          <span className={`statusPill statusPill--${st}`}>{st}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btnSecondary btnSm"
                            disabled={st === 'failed'}
                            title={
                              st === 'failed'
                                ? 'Cancelled / failed registrations are excluded'
                                : 'Download A4 PDF Certificate directly'
                            }
                            onClick={() => handleIssueCert(r)}
                          >
                            <Award size={13} />
                            {t.admin.btn.cert}
                          </button>
                        </td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btnSecondary btnSm"
                            onClick={() => setDetailReg(r)}
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btnSecondary btnSm"
                            onClick={() => setEditReg(r)}
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btnPrimary btnSm"
                            title="Confirm Payment"
                            onClick={() => handleSetPaymentStatus(r, 'confirmed')}
                          >
                            <CheckCircle2 size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btnDanger btnSm"
                            onClick={() => handleDeleteReg(r)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRegs.length === 0 && (
                    <tr>
                      <td colSpan={12} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                        No registrations match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 1B: DIGITAL CERTIFICATE MANAGEMENT (ADMIN-ONLY) */}
        {tab === 'certificates' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {certSchemaPending && (
              <div className="alertBox alertWarn">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    Database migration required: Run{' '}
                    <strong>supabase/migrations/20270207_marathon_certificates.sql</strong> (or{' '}
                    <strong>supabase/schema.sql</strong>) in Supabase Dashboard → SQL Editor to enable the{' '}
                    <code>marathon_certificates</code> table, private{' '}
                    <code>marathon-certificates</code> storage bucket, and server-side Admin RPCs.
                    {certSchemaDetail && (
                      <div style={{ marginTop: 6, fontSize: '0.82rem', fontFamily: 'monospace' }}>
                        Details: {certSchemaDetail}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btnSecondary btnSm"
                    onClick={async () => {
                      await refreshAllData();
                      showToast('Re-checked Supabase connection.');
                    }}
                  >
                    <RefreshCw size={13} /> Re-check Database
                  </button>
                </div>
              </div>
            )}

            {certError && <div className="alertBox alertError">{certError}</div>}

            <div className="card">
              <div className="adminToolbar" style={{ marginBottom: 14 }}>
                <div>
                  <span className="eyebrow">
                    <Lock size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 5 }} />
                    ADMIN-ONLY PRIVATE STORAGE ({'marathon-certificates'})
                  </span>
                  <h2 style={{ fontSize: '1.55rem' }}>{t.admin.tabs.certificates}</h2>
                  <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: 4 }}>
                    Landscape A4 Black, White &amp; Gold PDF certificates are generated strictly for{' '}
                    <strong>confirmed, attendance-verified</strong> participants and stored privately in
                    Supabase Storage with server-side Admin RLS authorization. Cancelled, failed, pending,
                    and deleted registrations are automatically excluded.
                  </p>
                </div>
              </div>

              {/* Certificate Metrics Strip */}
              <div className="certStats6">
                <div className="statCard">
                  <span>Confirmed Runners</span>
                  <strong>{certMetrics.confirmedCount}</strong>
                </div>
                <div className="statCard">
                  <span>Eligible (Attendance Verified)</span>
                  <strong style={{ color: 'var(--success)' }}>{certMetrics.eligibleCount}</strong>
                </div>
                <div className="statCard">
                  <span>Stored PDFs (Private Bucket)</span>
                  <strong style={{ color: 'var(--accent)' }}>{certMetrics.storedCount}</strong>
                </div>
                <div className="statCard">
                  <span>10 KM Eligible / Stored</span>
                  <strong>
                    {certMetrics.eligible10k} / {certMetrics.stored10k}
                  </strong>
                </div>
                <div className="statCard">
                  <span>5 KM Eligible / Stored</span>
                  <strong>
                    {certMetrics.eligible5k} / {certMetrics.stored5k}
                  </strong>
                </div>
                <div className="statCard">
                  <span>3 KM Eligible / Stored</span>
                  <strong>
                    {certMetrics.eligible3k} / {certMetrics.stored3k}
                  </strong>
                </div>
              </div>

              {/* Certificate Template Details */}
              <div className="formGrid" style={{ marginTop: 18 }}>
                <div className="field">
                  <label>Printed Event Date on A4 Certificate</label>
                  <input
                    value={certTemplateDate}
                    onChange={(e) => setCertTemplateDate(e.target.value)}
                    placeholder="7 February 2027"
                  />
                </div>
                <div className="field">
                  <label>Printed Venue on A4 Certificate</label>
                  <input
                    value={certTemplateVenue}
                    onChange={(e) => setCertTemplateVenue(e.target.value)}
                    placeholder="Thamarai Matric Higher Secondary School, Thamaraipalayam"
                  />
                </div>
              </div>

              {/* Bulk Actions */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginTop: 18,
                  paddingTop: 16,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <button
                  type="button"
                  className="btn btnPrimary btnSm"
                  disabled={certBusy || certMetrics.eligibleCount === 0}
                  onClick={handleGenerateAllEligible}
                >
                  <Award size={15} />
                  Generate All Eligible Certificates ({certMetrics.pendingGenCount} Pending /{' '}
                  {certMetrics.eligibleCount} Eligible)
                </button>
                <button
                  type="button"
                  className="btn btnDark btnSm"
                  disabled={certBusy || certMetrics.confirmedCount === 0}
                  onClick={() => handleDownloadZipByDistance('ALL')}
                >
                  <FileArchive size={15} />
                  Download All Certificates as ZIP ({certMetrics.confirmedCount})
                </button>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  disabled={certBusy || certMetrics.confirmed10k === 0}
                  onClick={() => handleDownloadZipByDistance('10')}
                >
                  <Download size={14} />
                  Download 10 KM Certificates ({certMetrics.confirmed10k})
                </button>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  disabled={certBusy || certMetrics.confirmed5k === 0}
                  onClick={() => handleDownloadZipByDistance('5')}
                >
                  <Download size={14} />
                  Download 5 KM Certificates ({certMetrics.confirmed5k})
                </button>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  disabled={certBusy || certMetrics.confirmed3k === 0}
                  onClick={() => handleDownloadZipByDistance('3')}
                >
                  <Download size={14} />
                  Download 3 KM Certificates ({certMetrics.confirmed3k})
                </button>
              </div>

              {certProgress && (
                <div className="certProgressWrap" role="status">
                  <div className="certProgressMeta">
                    <span>{certProgress.label}</span>
                    <strong>
                      {certProgress.done} / {certProgress.total}
                    </strong>
                  </div>
                  <div className="progressTrack">
                    <div
                      className="progressFill"
                      style={{
                        width: `${Math.round(
                          (certProgress.done / Math.max(1, certProgress.total)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Attendance Verification & Individual Certificate Controls */}
            <div className="card">
              <div className="adminToolbar">
                <div className="adminFilters">
                  <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
                    <Search
                      size={15}
                      style={{
                        position: 'absolute',
                        left: 11,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--muted)',
                      }}
                    />
                    <input
                      value={certSearch}
                      onChange={(e) => setCertSearch(e.target.value)}
                      placeholder="Filter by Registration ID, Name, Certificate No., Category…"
                      style={{ paddingLeft: 32, width: '100%' }}
                    />
                  </div>
                  <select
                    value={certDistFilter}
                    onChange={(e) =>
                      setCertDistFilter(e.target.value as 'ALL' | '10' | '5' | '3' | '1.5')
                    }
                  >
                    <option value="ALL">All Distances</option>
                    <option value="10">10 KM Category</option>
                    <option value="5">5 KM Category</option>
                    <option value="3">3 KM Category</option>
                    <option value="1.5">1.5 KM Category</option>
                  </select>
                  <select
                    value={certAttFilter}
                    onChange={(e) =>
                      setCertAttFilter(e.target.value as 'ALL' | 'verified' | 'unverified')
                    }
                  >
                    <option value="ALL">All Attendance Status</option>
                    <option value="verified">Attendance Verified Only</option>
                    <option value="unverified">Pending Attendance</option>
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  disabled={certBusy || filteredCertRows.length === 0}
                  onClick={handleVerifyFilteredAttendance}
                >
                  <UserCheck size={14} />
                  Verify Attendance (Filtered)
                </button>
              </div>

              <div className="tableWrap">
                <table>
                  <thead>
                    <tr>
                      <th>Registration ID</th>
                      <th>Participant Name</th>
                      <th>Race Category</th>
                      <th>Certificate No.</th>
                      <th>Attendance</th>
                      <th>Storage / PDF Status</th>
                      <th>Generated Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCertRows.map((r) => {
                      const cert = certByRegId.get(r.id);
                      const isVerified = Boolean(
                        r.attendance_verified || cert?.attendance_verified,
                      );
                      const certNo =
                        cert?.certificate_number || getCertificateNumber(r.registration_code);
                      const hasPdf = Boolean(cert?.storage_path);
                      return (
                        <tr key={r.id}>
                          <td>
                            <strong>{r.registration_code}</strong>
                          </td>
                          <td>{r.name}</td>
                          <td>{r.marathon_category || r.course || '5 KM Marathon'}</td>
                          <td>
                            <code>{certNo}</code>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`btn btnSm ${isVerified ? 'btnPrimary' : 'btnSecondary'}`}
                              disabled={certBusy}
                              onClick={() => handleToggleAttendance(r, !isVerified)}
                            >
                              <ShieldCheck size={13} />
                              {isVerified ? 'Verified' : 'Verify Attendance'}
                            </button>
                          </td>
                          <td>
                            <span
                              className={`statusPill statusPill--${
                                hasPdf ? 'confirmed' : isVerified ? 'pending' : 'failed'
                              }`}
                            >
                              {hasPdf
                                ? 'Stored (Private PDF)'
                                : isVerified
                                  ? 'Eligible — Not Generated'
                                  : 'Attendance Required'}
                            </span>
                          </td>
                          <td>
                            {cert?.generated_at
                              ? new Date(cert.generated_at).toLocaleString()
                              : '—'}
                          </td>
                          <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btnSecondary btnSm"
                              disabled={certBusy}
                              onClick={() => handlePreviewCert(r)}
                            >
                              <Eye size={13} />
                              Preview Individual Certificate
                            </button>
                            <button
                              type="button"
                              className="btn btnSecondary btnSm"
                              disabled={certBusy || !isVerified}
                              onClick={() => handleGenerateSingleCert(r, hasPdf)}
                            >
                              <RefreshCw size={13} />
                              {hasPdf ? 'Regenerate Certificate' : 'Store Private PDF'}
                            </button>
                            <button
                              type="button"
                              className="btn btnPrimary btnSm"
                              disabled={certBusy}
                              onClick={() => handleDownloadStoredSingle(r)}
                            >
                              <Download size={13} />
                              PDF
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredCertRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}
                        >
                          No confirmed active participants match the current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: RACE CATEGORIES, SCHEDULE & PRIZES */}
        {tab === 'config' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Categories Editor */}
            <div className="card">
              <div className="adminToolbar">
                <h3>Marathon Categories (1.5 KM / 3 KM / 5 KM / 10 KM)</h3>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      categories: [
                        ...d.categories,
                        {
                          id: `cat-${Date.now()}`,
                          name: 'New Category',
                          nameTa: 'புதிய பிரிவு',
                          distance: '5 KM',
                          fee: d.fee || '450',
                          ageLimit: 'Open to all eligible ages',
                          ageLimitTa: 'அனைத்து வயதினருக்கும்',
                          eligibility: 'Men, Women, Boys & Girls',
                          eligibilityTa: 'ஆண்கள், பெண்கள் & அனைவரும்',
                          inclusions: d.inclusions,
                          inclusionsTa: '',
                          prizeNote: 'Top 3 Cash Prizes (1st, 2nd & 3rd Places)',
                          prizeNoteTa: 'முதல் 3 இடங்களுக்கு ரொக்கப் பரிசு',
                          prize1: '1st Cash Prize',
                          prize2: '2nd Cash Prize',
                          prize3: '3rd Cash Prize',
                          active: true,
                        },
                      ],
                    }))
                  }
                >
                  <Plus size={14} /> Add Category
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {draft.categories.map((cat, idx) => {
                  const updateCat = (patch: Partial<MarathonCategory>) =>
                    setDraft((d) => ({
                      ...d,
                      categories: d.categories.map((item, i) =>
                        i === idx ? { ...item, ...patch } : item,
                      ),
                    }));
                  return (
                    <div
                      key={cat.id}
                      style={{
                        border: '1px solid var(--border-strong)',
                        borderRadius: 12,
                        padding: 16,
                      }}
                    >
                      <div className="formGrid">
                        <div className="field">
                          <label>Category Name (EN)</label>
                          <input
                            value={cat.name}
                            onChange={(e) => updateCat({ name: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Category Name (Tamil)</label>
                          <input
                            value={cat.nameTa}
                            onChange={(e) => updateCat({ nameTa: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Distance</label>
                          <input
                            value={cat.distance}
                            onChange={(e) => updateCat({ distance: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Registration Fee (₹ or leave blank if TBA)</label>
                          <input
                            value={cat.fee}
                            onChange={(e) => updateCat({ fee: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Age Limits</label>
                          <input
                            value={cat.ageLimit}
                            onChange={(e) => updateCat({ ageLimit: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Eligibility</label>
                          <input
                            value={cat.eligibility}
                            onChange={(e) => updateCat({ eligibility: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Inclusions</label>
                          <input
                            value={cat.inclusions}
                            onChange={(e) => updateCat({ inclusions: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Top 3 Cash Prizes Headline</label>
                          <input
                            value={cat.prizeNote}
                            onChange={(e) => updateCat({ prizeNote: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>1st Cash Prize (e.g. ₹5,000)</label>
                          <input
                            value={cat.prize1 || ''}
                            placeholder="1st Cash Prize"
                            onChange={(e) => updateCat({ prize1: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>2nd Cash Prize (e.g. ₹3,000)</label>
                          <input
                            value={cat.prize2 || ''}
                            placeholder="2nd Cash Prize"
                            onChange={(e) => updateCat({ prize2: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>3rd Cash Prize (e.g. ₹2,000)</label>
                          <input
                            value={cat.prize3 || ''}
                            placeholder="3rd Cash Prize"
                            onChange={(e) => updateCat({ prize3: e.target.value })}
                          />
                        </div>
                        <div className="field fieldFull">
                          <label>Separate Category UPI ID (leave blank for common UPI)</label>
                          <input
                            value={cat.upiId || ''}
                            placeholder={draft.upi_id}
                            onChange={(e) => updateCat({ upiId: e.target.value })}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                          <input
                            type="checkbox"
                            checked={cat.active}
                            onChange={(e) => updateCat({ active: e.target.checked })}
                          />
                          Active / Visible on Public Site
                        </label>
                        {draft.categories.length > 1 && (
                          <button
                            type="button"
                            className="btn btnDanger btnSm"
                            onClick={() =>
                              setDraft((d) => ({
                                ...d,
                                categories: d.categories.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={13} /> Remove
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Schedule Editor */}
            <div className="card">
              <div className="adminToolbar">
                <h3>Event Schedule Timeline</h3>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      schedule: [
                        ...d.schedule,
                        {
                          id: `sch-${Date.now()}`,
                          time: '5:00 AM – 9:30 AM',
                          timeTa: '5:00 AM – 9:30 AM',
                          title: 'New Schedule Stage',
                          titleTa: 'புதிய நிகழ்ச்சி',
                          description: '',
                          descriptionTa: '',
                        },
                      ],
                    }))
                  }
                >
                  <Plus size={14} /> Add Slot
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {draft.schedule.map((slot, idx) => {
                  const updateSlot = (patch: Partial<ScheduleEntry>) =>
                    setDraft((d) => ({
                      ...d,
                      schedule: d.schedule.map((item, i) =>
                        i === idx ? { ...item, ...patch } : item,
                      ),
                    }));
                  return (
                    <div
                      key={slot.id}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: 12,
                      }}
                    >
                      <div className="formGrid">
                        <div className="field">
                          <label>Time (EN)</label>
                          <input
                            value={slot.time}
                            onChange={(e) => updateSlot({ time: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Title (EN)</label>
                          <input
                            value={slot.title}
                            onChange={(e) => updateSlot({ title: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Title (Tamil)</label>
                          <input
                            value={slot.titleTa}
                            onChange={(e) => updateSlot({ titleTa: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Description (EN)</label>
                          <input
                            value={slot.description}
                            onChange={(e) => updateSlot({ description: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Prizes Editor */}
            <div className="card">
              <div className="adminToolbar">
                <h3>Prizes & Awards Configuration</h3>
                <button
                  type="button"
                  className="btn btnSecondary btnSm"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      prizes: [
                        ...d.prizes,
                        {
                          id: `prz-${Date.now()}`,
                          distance: 'New',
                          tier: 'Race Category',
                          tierTa: 'பந்தயப் பிரிவு',
                          division: "Men's Category & Women's Category",
                          divisionTa: 'ஆண்கள் & பெண்கள் பிரிவு',
                          firstPrize: '₹3,000',
                          secondPrize: '₹2,000',
                          thirdPrize: '₹1,000',
                          details: 'First: ₹3,000, Second: ₹2,000, Third: ₹1,000',
                          detailsTa: 'முதல்: ₹3,000, இரண்டாம்: ₹2,000, மூன்றாம்: ₹1,000',
                        },
                      ],
                    }))
                  }
                >
                  <Plus size={14} /> Add Award
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {draft.prizes.map((prz, idx) => {
                  const updatePrz = (patch: Partial<PrizeEntry>) =>
                    setDraft((d) => ({
                      ...d,
                      prizes: d.prizes.map((item, i) =>
                        i === idx ? { ...item, ...patch } : item,
                      ),
                    }));
                  return (
                    <div
                      key={prz.id}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: 12,
                      }}
                    >
                      <div className="formGrid">
                        <div className="field">
                          <label>Category Title (EN)</label>
                          <input
                            value={prz.tier}
                            onChange={(e) => updatePrz({ tier: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Category Title (Tamil)</label>
                          <input
                            value={prz.tierTa}
                            onChange={(e) => updatePrz({ tierTa: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>First Prize (Gold)</label>
                          <input
                            value={prz.firstPrize || '₹3,000'}
                            onChange={(e) => updatePrz({ firstPrize: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Second Prize (Silver)</label>
                          <input
                            value={prz.secondPrize || '₹2,000'}
                            onChange={(e) => updatePrz({ secondPrize: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Third Prize (Bronze)</label>
                          <input
                            value={prz.thirdPrize || '₹1,000'}
                            onChange={(e) => updatePrz({ thirdPrize: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Divisions</label>
                          <input
                            value={prz.division}
                            onChange={(e) => updatePrz({ division: e.target.value })}
                          />
                        </div>
                        {Array.isArray(prz.extraPrizes) && prz.extraPrizes.length > 0 && (
                          <div className="field fieldFull">
                            <label>
                              Additional Cash Prize Ranks (4th – {3 + prz.extraPrizes.length}th Place)
                            </label>
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                                gap: 8,
                                marginTop: 4,
                              }}
                            >
                              {prz.extraPrizes.map((ex, exIdx) => (
                                <div key={`${prz.id}-ex-${exIdx}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                  <small style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--muted)' }}>
                                    {ex.rank}
                                  </small>
                                  <input
                                    value={ex.amount}
                                    onChange={(e) => {
                                      const nextExtra = prz.extraPrizes!.map((item, j) =>
                                        j === exIdx ? { ...item, amount: e.target.value } : item,
                                      );
                                      updatePrz({ extraPrizes: nextExtra });
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <button
                type="button"
                className="btn btnPrimary"
                onClick={() => saveSiteSettingsPayload(draft)}
              >
                {t.admin.btn.saveAll}
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: SPONSORS & GALLERY */}
        {tab === 'sponsorsGallery' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div className="grid2">
              <form className="card" onSubmit={handleSaveSponsor}>
                <h3>{editingSponsorId ? 'Edit Sponsor / Partner' : 'Add Sponsor / Partner'}</h3>
                <div className="formGrid" style={{ marginTop: 14 }}>
                  <div className="field">
                    <label>Sponsor / Partner Name *</label>
                    <input
                      required
                      value={sponsorForm.name}
                      onChange={(e) =>
                        setSponsorForm({ ...sponsorForm, name: e.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Sponsor Tier *</label>
                    <select
                      value={sponsorForm.tier}
                      onChange={(e) =>
                        setSponsorForm({ ...sponsorForm, tier: e.target.value })
                      }
                    >
                      {SPONSOR_TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field fieldFull">
                    <label>Website Link (https://...)</label>
                    <input
                      placeholder="https://example.com"
                      value={sponsorForm.website_url}
                      onChange={(e) =>
                        setSponsorForm({ ...sponsorForm, website_url: e.target.value })
                      }
                    />
                  </div>
                  <div className="field fieldFull">
                    <label>Logo URL or Upload Image</label>
                    <input
                      placeholder="https://... or upload below"
                      value={sponsorForm.logo_url}
                      onChange={(e) =>
                        setSponsorForm({ ...sponsorForm, logo_url: e.target.value })
                      }
                    />
                    <label className="btn btnSecondary btnSm" style={{ width: 'fit-content', marginTop: 6 }}>
                      <Upload size={14} /> Upload Logo File
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const dataUrl = await compressImageToDataUrl(file, 420);
                          setSponsorForm((prev) => ({ ...prev, logo_url: dataUrl }));
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                  <button type="submit" className="btn btnPrimary btnSm">
                    {t.admin.btn.saveSponsor}
                  </button>
                  {editingSponsorId && (
                    <button
                      type="button"
                      className="btn btnSecondary btnSm"
                      onClick={() => {
                        setEditingSponsorId(null);
                        setSponsorForm({
                          name: '',
                          tier: 'Supporting Partners',
                          website_url: '',
                          contact_name: '',
                          phone: '',
                          logo_url: '',
                          show_on_site: true,
                        });
                      }}
                    >
                      {t.admin.btn.cancel}
                    </button>
                  )}
                </div>
              </form>

              <div className="card">
                <h3>Saved Sponsors ({adminSponsors.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
                  {adminSponsors.map((sp) => (
                    <div
                      key={sp.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: 10,
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {sp.logo_url && (
                          <img
                            src={sp.logo_url}
                            alt={sp.name}
                            style={{ width: 44, height: 32, objectFit: 'contain' }}
                          />
                        )}
                        <div>
                          <strong style={{ display: 'block', fontSize: '0.9rem' }}>{sp.name}</strong>
                          <small style={{ color: 'var(--muted)' }}>
                            {sp.tier || sp.category}
                          </small>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          onClick={async () => {
                            await supabase
                              .from('sponsors')
                              .update({ show_on_site: !sp.show_on_site })
                              .eq('id', sp.id);
                            await refreshAllData();
                          }}
                        >
                          {sp.show_on_site ? <Eye size={13} /> : <EyeOff size={13} />}
                        </button>
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          onClick={() => {
                            setEditingSponsorId(sp.id);
                            setSponsorForm({
                              name: sp.name,
                              tier: sp.tier || sp.category || 'Supporting Partners',
                              website_url: sp.website_url || '',
                              contact_name: sp.contact_name || '',
                              phone: sp.phone || '',
                              logo_url: sp.logo_url || '',
                              show_on_site: sp.show_on_site,
                            });
                          }}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btnDanger btnSm"
                          onClick={() => handleDeleteSponsor(sp.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Event Gallery Manager */}
            <div className="card">
              <h3>Manage Gallery Photos</h3>
              <div className="formGrid" style={{ marginTop: 14 }}>
                <div className="field">
                  <label>Photo Title (EN)</label>
                  <input
                    value={newGallery.title}
                    onChange={(e) => setNewGallery({ ...newGallery, title: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Photo Title (Tamil)</label>
                  <input
                    value={newGallery.titleTa}
                    onChange={(e) => setNewGallery({ ...newGallery, titleTa: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Category</label>
                  <select
                    value={newGallery.category}
                    onChange={(e) =>
                      setNewGallery({
                        ...newGallery,
                        category: e.target.value as EventGalleryPhoto['category'],
                      })
                    }
                  >
                    <option value="Running">Running</option>
                    <option value="Training">Training</option>
                    <option value="Preparations">Preparations</option>
                    <option value="Volunteers">Volunteers</option>
                    <option value="Highlights">Highlights</option>
                  </select>
                </div>
                <div className="field">
                  <label>Image URL or Upload</label>
                  <input
                    value={newGallery.image}
                    onChange={(e) => setNewGallery({ ...newGallery, image: e.target.value })}
                  />
                  <label className="btn btnSecondary btnSm" style={{ width: 'fit-content', marginTop: 6 }}>
                    <Upload size={14} /> Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const dataUrl = await compressImageToDataUrl(file, 900);
                        setNewGallery((prev) => ({ ...prev, image: dataUrl }));
                      }}
                    />
                  </label>
                </div>
              </div>
              <button
                type="button"
                className="btn btnPrimary btnSm"
                style={{ marginTop: 12 }}
                onClick={() => {
                  if (!newGallery.title.trim() || !newGallery.image.trim()) return;
                  const nextDraft: SiteSettings = {
                    ...draft,
                    gallery_items: [
                      {
                        id: `gal-${Date.now()}`,
                        title: newGallery.title.trim(),
                        titleTa: newGallery.titleTa.trim() || newGallery.title.trim(),
                        category: newGallery.category,
                        image: newGallery.image.trim(),
                      },
                      ...draft.gallery_items,
                    ],
                  };
                  setDraft(nextDraft);
                  setNewGallery({ title: '', titleTa: '', category: 'Running', image: '' });
                  saveSiteSettingsPayload(nextDraft);
                }}
              >
                <Plus size={14} /> Add & Publish Photo
              </button>

              <div className="photoGrid3" style={{ marginTop: 20 }}>
                {draft.gallery_items.map((item) => (
                  <div className="galleryCard" key={item.id}>
                    <img
                      src={item.image}
                      alt={item.title}
                      style={{ height: 150, objectFit: 'cover' }}
                    />
                    <div className="galleryBody" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '0.88rem', display: 'block' }}>
                          {item.title}
                        </strong>
                        <small style={{ color: 'var(--muted)' }}>{item.category}</small>
                      </div>
                      <button
                        type="button"
                        className="btn btnDanger btnSm"
                        onClick={() => {
                          const nextDraft: SiteSettings = {
                            ...draft,
                            gallery_items: draft.gallery_items.filter((g) => g.id !== item.id),
                          };
                          setDraft(nextDraft);
                          saveSiteSettingsPayload(nextDraft);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: VOLUNTEER APPLICATIONS */}
        {tab === 'volunteers' && (
          <div className="card">
            <h3>Volunteer Applications ({adminVolunteers.length})</h3>
            <div className="tableWrap" style={{ marginTop: 14 }}>
              <table>
                <thead>
                  <tr>
                    <th>Volunteer ID</th>
                    <th>Full Name</th>
                    <th>Mobile</th>
                    <th>Email</th>
                    <th>District</th>
                    <th>Area of Interest</th>
                    <th>Availability</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {adminVolunteers.map((v) => {
                    const approved = isVolunteerApproved(v);
                    const volCode = getVolunteerCode(v);
                    return (
                      <tr key={v.id}>
                        <td><code>{volCode}</code></td>
                        <td><strong>{v.full_name}</strong></td>
                        <td>{v.mobile}</td>
                        <td>{v.email || '-'}</td>
                        <td>{v.district}</td>
                        <td>{v.interest}</td>
                        <td>{v.availability}</td>
                        <td>
                          <span
                            className={`statusPill statusPill--${
                              approved ? 'confirmed' : 'pending'
                            }`}
                          >
                            {v.status}
                          </span>
                        </td>
                        <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btnPrimary btnSm"
                            onClick={() => handleVolunteerStatus(v, 'approved')}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btnSecondary btnSm"
                            onClick={() => handleVolunteerStatus(v, 'assigned')}
                          >
                            Assign
                          </button>
                          <button
                            type="button"
                            className="btn btnSecondary btnSm"
                            disabled={!approved}
                            title={
                              approved
                                ? 'Download Volunteer ID Card (PNG)'
                                : 'Approve volunteer first to unlock ID Card'
                            }
                            onClick={() =>
                              downloadVolunteerIdCardPng(v, {
                                ...passMeta,
                                organizerName: site.event_organizer_name,
                                organizerContact: site.event_organizer_contact,
                              })
                            }
                          >
                            <Download size={13} /> ID Card
                          </button>
                          <button
                            type="button"
                            className="btn btnDanger btnSm"
                            onClick={() => handleDeleteVolunteer(v)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {adminVolunteers.length === 0 && (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
                        No volunteer applications submitted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4B: DONATIONS */}
        {tab === 'donations' && (
          <div className="card">
            <div className="adminToolbar">
              <div>
                <h3>Benevolent Donations ({adminDonations.length})</h3>
                <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginTop: 4 }}>
                  Confirmed Total:{' '}
                  <strong style={{ color: 'var(--success)' }}>
                    ₹
                    {adminDonations
                      .filter((d) => d.status === 'confirmed')
                      .reduce((sum, d) => sum + Number(d.amount || 0), 0)
                      .toLocaleString('en-IN')}
                  </strong>{' '}
                  • Pending:{' '}
                  <strong>{adminDonations.filter((d) => d.status === 'pending').length}</strong>
                </p>
              </div>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                disabled={adminDonations.length === 0}
                onClick={handleExportDonationsCsv}
              >
                <Download size={14} /> Export Donations CSV
              </button>
            </div>
            <div className="tableWrap" style={{ marginTop: 14 }}>
              <table>
                <thead>
                  <tr>
                    <th>Donation ID</th>
                    <th>Donor Name</th>
                    <th>Amount</th>
                    <th>Frequency</th>
                    <th>Project / Cause</th>
                    <th>Mobile</th>
                    <th>Email / PAN</th>
                    <th>UTR / Ref</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {adminDonations.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <code>{d.donation_code || '-'}</code>
                      </td>
                      <td>
                        <strong>{d.donor_name}</strong>
                        {d.city_address && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                            {d.city_address}
                          </div>
                        )}
                      </td>
                      <td>
                        <strong style={{ color: 'var(--accent)' }}>₹{d.amount}</strong>
                      </td>
                      <td>{d.frequency}</td>
                      <td>{d.project_allocation}</td>
                      <td>{d.mobile}</td>
                      <td>
                        {d.email || '-'}
                        {d.pan_number && (
                          <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                            PAN: {d.pan_number}
                          </div>
                        )}
                      </td>
                      <td>
                        <code>{d.payment_ref}</code>
                      </td>
                      <td>
                        <span
                          className={`statusPill statusPill--${
                            d.status === 'confirmed'
                              ? 'confirmed'
                              : d.status === 'failed'
                                ? 'failed'
                                : 'pending'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btnPrimary btnSm"
                          onClick={() => handleDonationStatus(d, 'confirmed')}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn btnSecondary btnSm"
                          onClick={() => handleDonationStatus(d, 'failed')}
                        >
                          Fail
                        </button>
                        <button
                          type="button"
                          className="btn btnDanger btnSm"
                          onClick={() => handleDeleteDonation(d)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {adminDonations.length === 0 && (
                    <tr>
                      <td colSpan={10} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
                        No donations submitted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: WEBSITE CONTENT & DEADLINE */}
        {tab === 'website' && (
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              saveSiteSettingsPayload(draft);
            }}
          >
            <h3>Website Content, Deadline & Official Contacts</h3>
            <div className="formGrid" style={{ marginTop: 16 }}>
              <div className="field">
                <label>Event Name</label>
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Organizer</label>
                <input
                  value={draft.organiser}
                  onChange={(e) => setDraft({ ...draft, organiser: e.target.value })}
                />
              </div>
              <div className="field fieldFull">
                <label>Hero Tagline</label>
                <input
                  value={draft.tagline}
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Event Date</label>
                <input
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Registration Deadline</label>
                <input
                  type="date"
                  value={draft.tshirt_deadline}
                  onChange={(e) => setDraft({ ...draft, tshirt_deadline: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Reporting Time</label>
                <input
                  value={draft.reporting_time}
                  onChange={(e) => setDraft({ ...draft, reporting_time: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Flag-Off Time</label>
                <input
                  value={draft.flagoff_time}
                  onChange={(e) => setDraft({ ...draft, flagoff_time: e.target.value })}
                />
              </div>
              <div className="field fieldFull">
                <label>Venue</label>
                <input
                  value={draft.venue}
                  onChange={(e) => setDraft({ ...draft, venue: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Registration Status</label>
                <select
                  value={String(draft.registration_open)}
                  onChange={(e) =>
                    setDraft({ ...draft, registration_open: e.target.value === 'true' })
                  }
                >
                  <option value="true">Open for Registration</option>
                  <option value="false">Closed</option>
                </select>
              </div>
              <div className="field">
                <label>Payment Mode</label>
                <select
                  value={String(draft.payment_enabled)}
                  onChange={(e) =>
                    setDraft({ ...draft, payment_enabled: e.target.value === 'true' })
                  }
                >
                  <option value="true">UPI Checkout Modal (Register & Pay)</option>
                  <option value="false">Direct Registration (No Online Payment)</option>
                </select>
              </div>
              <div className="field">
                <label>Optional Capacity Cap (0 = Unlimited)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.target}
                  onChange={(e) =>
                    setDraft({ ...draft, target: Number.parseInt(e.target.value || '0', 10) || 0 })
                  }
                />
              </div>
              <div className="field">
                <label>UPI ID</label>
                <input
                  value={draft.upi_id}
                  onChange={(e) => setDraft({ ...draft, upi_id: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Default Registration Fee (₹)</label>
                <input
                  value={draft.fee}
                  onChange={(e) => setDraft({ ...draft, fee: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Contact Phone</label>
                <input
                  value={draft.contact_phone}
                  onChange={(e) => setDraft({ ...draft, contact_phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Contact Email</label>
                <input
                  value={draft.contact_email}
                  onChange={(e) => setDraft({ ...draft, contact_email: e.target.value })}
                />
              </div>
              <div className="field">
                <label>WhatsApp Support Number</label>
                <input
                  value={draft.whatsapp_number}
                  onChange={(e) => setDraft({ ...draft, whatsapp_number: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Instagram Link (https://instagram.com/...)</label>
                <input
                  placeholder="https://instagram.com/..."
                  value={draft.instagram_url}
                  onChange={(e) => setDraft({ ...draft, instagram_url: e.target.value })}
                />
              </div>
              <div className="field fieldFull">
                <label>Google Maps Directions URL (shown on site only when filled)</label>
                <input
                  placeholder="https://maps.google.com/?q=..."
                  value={draft.maps_url}
                  onChange={(e) => setDraft({ ...draft, maps_url: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Founder Name</label>
                <input
                  value={draft.founder_name}
                  onChange={(e) => setDraft({ ...draft, founder_name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Founder Contact</label>
                <input
                  value={draft.founder_contact}
                  onChange={(e) => setDraft({ ...draft, founder_contact: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Lead Coordinator Name</label>
                <input
                  value={draft.lead_coordinator_name}
                  onChange={(e) =>
                    setDraft({ ...draft, lead_coordinator_name: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Lead Coordinator Contact</label>
                <input
                  value={draft.lead_coordinator_contact}
                  onChange={(e) =>
                    setDraft({ ...draft, lead_coordinator_contact: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Event Organizer Name</label>
                <input
                  value={draft.event_organizer_name}
                  onChange={(e) =>
                    setDraft({ ...draft, event_organizer_name: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Event Organizer Contact</label>
                <input
                  value={draft.event_organizer_contact}
                  onChange={(e) =>
                    setDraft({ ...draft, event_organizer_contact: e.target.value })
                  }
                />
              </div>
              <div className="field fieldFull">
                <label>About Event</label>
                <textarea
                  rows={3}
                  value={draft.about}
                  onChange={(e) => setDraft({ ...draft, about: e.target.value })}
                />
              </div>
              {draft.categories.map((cat) => (
                <div className="field" key={`comm-${cat.id}`}>
                  <label>WhatsApp Community Link — {cat.distance} (optional)</label>
                  <input
                    placeholder="https://chat.whatsapp.com/..."
                    value={draft.community_links?.[cat.name] || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        community_links: {
                          ...(draft.community_links || {}),
                          [cat.name]: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              ))}
            </div>
            <button type="submit" className="btn btnPrimary" style={{ marginTop: 18 }}>
              {t.admin.btn.saveAll}
            </button>
          </form>
        )}
      </div>

      {/* CERTIFICATE PDF PREVIEW MODAL (ADMIN-ONLY) */}
      {previewCert && (
        <div
          className="modalOverlay"
          onClick={() => {
            if (previewCert.url.startsWith('blob:')) URL.revokeObjectURL(previewCert.url);
            setPreviewCert(null);
          }}
        >
          <div className="modalCard modalCard--wide" onClick={(e) => e.stopPropagation()}>
            <div className="adminToolbar">
              <div>
                <span className="eyebrow">{previewCert.certNumber}</span>
                <h3>
                  {previewCert.reg.name} —{' '}
                  {previewCert.reg.marathon_category || previewCert.reg.course}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {previewCert.blob && (
                  <button
                    type="button"
                    className="btn btnPrimary btnSm"
                    onClick={() =>
                      previewCert.blob && downloadBlob(previewCert.blob, previewCert.fileName)
                    }
                  >
                    <Download size={14} /> Download A4 PDF
                  </button>
                )}
                <button
                  type="button"
                  className="surfaceIconBtn"
                  onClick={() => {
                    if (previewCert.url.startsWith('blob:')) URL.revokeObjectURL(previewCert.url);
                    setPreviewCert(null);
                  }}
                >
                  <X size={17} />
                </button>
              </div>
            </div>
            <iframe
              title={`Certificate Preview ${previewCert.certNumber}`}
              src={previewCert.url}
              className="certPreviewFrame"
            />
          </div>
        </div>
      )}

      {/* PARTICIPANT DETAILS MODAL */}
      {detailReg && (
        <div className="modalOverlay" onClick={() => setDetailReg(null)}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <div className="adminToolbar">
              <div>
                <span className="eyebrow">
                  {detailReg.registration_code || detailReg.payment_ref}
                </span>
                <h3>{detailReg.name}</h3>
              </div>
              <button
                type="button"
                className="surfaceIconBtn"
                onClick={() => setDetailReg(null)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="passFieldsGrid">
              <div className="passField">
                <small>Marathon Category</small>
                <strong>{detailReg.marathon_category || detailReg.course || '-'}</strong>
              </div>
              <div className="passField">
                <small>Gender / Age</small>
                <strong>
                  {detailReg.gender} • {formatParticipantAge(detailReg)}
                </strong>
              </div>
              <div className="passField">
                <small>Mobile / Email</small>
                <strong>
                  {detailReg.phone} {detailReg.email ? `• ${detailReg.email}` : ''}
                </strong>
              </div>
              <div className="passField">
                <small>Blood Group</small>
                <strong>{detailReg.blood_group || 'Not specified'}</strong>
              </div>
              <div className="passField">
                <small>District / State / Pincode</small>
                <strong>
                  {[detailReg.district, detailReg.state, detailReg.pincode].filter(Boolean).join(', ')}
                </strong>
              </div>
              <div className="passField">
                <small>Institution / Type</small>
                <strong>
                  {[detailReg.institution_type, detailReg.institution].filter(Boolean).join(' • ') ||
                    '-'}
                </strong>
              </div>
              <div className="passField" style={{ gridColumn: '1 / -1' }}>
                <small>Postal Address</small>
                <strong>{detailReg.address || '-'}</strong>
              </div>
              <div className="passField">
                <small>Emergency Contact</small>
                <strong>
                  {[detailReg.emergency_person, detailReg.emergency || detailReg.guardian]
                    .filter(Boolean)
                    .join(' • ')}
                </strong>
              </div>
              <div className="passField">
                <small>Payment Ref / Status</small>
                <strong>
                  {detailReg.payment_ref} ({normalizeStatus(detailReg)})
                </strong>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 20 }}>
              <button
                type="button"
                className="btn btnPrimary btnSm"
                onClick={() => handleSetPaymentStatus(detailReg, 'confirmed')}
              >
                {t.admin.btn.confirm}
              </button>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => handleSetPaymentStatus(detailReg, 'pending')}
              >
                {t.admin.btn.pending}
              </button>
              <button
                type="button"
                className="btn btnDanger btnSm"
                onClick={() => handleSetPaymentStatus(detailReg, 'failed')}
              >
                {t.admin.btn.failed}
              </button>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => downloadPassPng(detailReg, passMeta)}
              >
                <Download size={14} /> {t.admin.btn.pass}
              </button>
              <button
                type="button"
                className="btn btnSecondary btnSm"
                onClick={() => handleIssueCert(detailReg)}
              >
                <Award size={14} /> {t.admin.btn.cert}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PARTICIPANT MODAL */}
      {editReg && (
        <div className="modalOverlay" onClick={() => setEditReg(null)}>
          <form
            className="modalCard"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEditReg}
          >
            <div className="adminToolbar">
              <h3>Edit Runner — {editReg.registration_code || editReg.payment_ref}</h3>
              <button
                type="button"
                className="surfaceIconBtn"
                onClick={() => setEditReg(null)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="formGrid">
              <div className="field">
                <label>Full Name</label>
                <input
                  value={editReg.name}
                  onChange={(e) => setEditReg({ ...editReg, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Marathon Category</label>
                <select
                  value={editReg.marathon_category || editReg.course || '5 KM Marathon'}
                  onChange={(e) =>
                    setEditReg({ ...editReg, marathon_category: e.target.value })
                  }
                >
                  {site.categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Gender</label>
                <select
                  value={editReg.gender}
                  onChange={(e) => setEditReg({ ...editReg, gender: e.target.value })}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Age (Years)</label>
                <input
                  type="number"
                  value={editReg.age ?? (computeAgeFromDob(editReg.dob || '') || '')}
                  onChange={(e) =>
                    setEditReg({
                      ...editReg,
                      age: e.target.value ? Number.parseInt(e.target.value, 10) : null,
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Mobile</label>
                <input
                  value={editReg.phone}
                  onChange={(e) => setEditReg({ ...editReg, phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Blood Group</label>
                <select
                  value={editReg.blood_group || ''}
                  onChange={(e) => setEditReg({ ...editReg, blood_group: e.target.value })}
                >
                  <option value="">Not specified</option>
                  {BLOOD_GROUPS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>District</label>
                <input
                  value={editReg.district}
                  onChange={(e) => setEditReg({ ...editReg, district: e.target.value })}
                />
              </div>
              <div className="field">
                <label>State</label>
                <select
                  value={editReg.state || 'Tamil Nadu'}
                  onChange={(e) => setEditReg({ ...editReg, state: e.target.value })}
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Institution Type</label>
                <select
                  value={editReg.institution_type || 'Individual / Open Public'}
                  onChange={(e) => setEditReg({ ...editReg, institution_type: e.target.value })}
                >
                  {INSTITUTION_TYPES.map((it) => (
                    <option key={it} value={it}>
                      {it}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Institution / Org</label>
                <input
                  value={editReg.institution || ''}
                  onChange={(e) => setEditReg({ ...editReg, institution: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Pincode</label>
                <input
                  maxLength={6}
                  value={editReg.pincode || ''}
                  onChange={(e) => setEditReg({ ...editReg, pincode: e.target.value })}
                />
              </div>
              <div className="field fieldFull">
                <label>Address</label>
                <input
                  value={editReg.address || ''}
                  onChange={(e) => setEditReg({ ...editReg, address: e.target.value })}
                />
              </div>
              <div className="field">
                <label>T-Shirt Size</label>
                <select
                  value={editReg.t_shirt_size}
                  onChange={(e) => setEditReg({ ...editReg, t_shirt_size: e.target.value })}
                >
                  {editReg.t_shirt_size &&
                    !TSHIRT_SIZES.some((s) => s === editReg.t_shirt_size) && (
                      <option value={editReg.t_shirt_size}>{editReg.t_shirt_size}</option>
                    )}
                  {TSHIRT_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Payment Status</label>
                <select
                  value={normalizeStatus(editReg)}
                  onChange={(e) =>
                    setEditReg({
                      ...editReg,
                      payment_status: e.target.value,
                      upi_paid: e.target.value === 'confirmed',
                    })
                  }
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button type="submit" className="btn btnPrimary">
                {t.admin.btn.saveChanges}
              </button>
              <button
                type="button"
                className="btn btnSecondary"
                onClick={() => setEditReg(null)}
              >
                {t.admin.btn.cancel}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
