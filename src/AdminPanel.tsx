import { useMemo, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Award,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Upload,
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
import { downloadCertificatePng } from './certificateGenerator';
import { COPY, type Lang } from './translations';
import {
  compressImageToDataUrl,
  computeAgeFromDob,
  DEFAULT_SITE,
  formatParticipantAge,
  isSchemaError,
  normalizeStatus,
  type AdminRegistration,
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
  site: SiteSettings;
  stats: RegistrationStats;
  adminRegs: AdminRegistration[];
  adminSponsors: Sponsor[];
  adminVolunteers: VolunteerRecord[];
  passMeta: PassEventMeta;
  refreshAllData: () => Promise<void>;
  showToast: (msg: string) => void;
};

export function AdminPanel({
  lang,
  session,
  isAdminUser,
  schemaSyncPending,
  site,
  stats,
  adminRegs,
  adminSponsors,
  adminVolunteers,
  passMeta,
  refreshAllData,
  showToast,
}: AdminPanelProps) {
  const t = COPY[lang];
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<
    'registrations' | 'config' | 'sponsorsGallery' | 'volunteers' | 'website'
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
    await downloadCertificatePng(reg, passMeta);
    await supabase
      .from('registrations')
      .update({ certificate_issued: true })
      .eq('id', reg.id);
    await refreshAllData();
    showToast(`${t.admin.notices.certDone} ${reg.name}`);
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
          )}</td><td>${esc(r.institution || '')}</td><td>${esc(r.t_shirt_size)}</td><td>${esc(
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
              </div>
            </div>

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
                            disabled={st !== 'confirmed'}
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

        {/* TAB 2: RACE CATEGORIES, SCHEDULE & PRIZES */}
        {tab === 'config' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Categories Editor */}
            <div className="card">
              <div className="adminToolbar">
                <h3>Marathon Categories (3 KM / 5 KM / 10 KM)</h3>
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
                          prizeNote: 'To be announced by Organiser',
                          prizeNoteTa: 'அமைப்பாளர்களால் அறிவிக்கப்படும்',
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
                          <label>Prize / Recognition Note</label>
                          <input
                            value={cat.prizeNote}
                            onChange={(e) => updateCat({ prizeNote: e.target.value })}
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
                          time: 'To be announced',
                          timeTa: 'அறிவிக்கப்படும்',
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
                          tier: 'Award Category',
                          tierTa: 'விருது',
                          division: 'Male & Female',
                          divisionTa: 'ஆண்கள் & பெண்கள்',
                          details: 'To be confirmed by Organiser',
                          detailsTa: 'அமைப்பாளர்களால் அறிவிக்கப்படும்',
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
                          <label>Award Title (EN)</label>
                          <input
                            value={prz.tier}
                            onChange={(e) => updatePrz({ tier: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label>Division (Male / Female / Age)</label>
                          <input
                            value={prz.division}
                            onChange={(e) => updatePrz({ division: e.target.value })}
                          />
                        </div>
                        <div className="field fieldFull">
                          <label>Details / Prize Information</label>
                          <input
                            value={prz.details}
                            onChange={(e) => updatePrz({ details: e.target.value })}
                          />
                        </div>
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
                  {adminVolunteers.map((v) => (
                    <tr key={v.id}>
                      <td><strong>{v.full_name}</strong></td>
                      <td>{v.mobile}</td>
                      <td>{v.email || '-'}</td>
                      <td>{v.district}</td>
                      <td>{v.interest}</td>
                      <td>{v.availability}</td>
                      <td>
                        <span
                          className={`statusPill statusPill--${
                            v.status === 'approved' || v.status === 'assigned'
                              ? 'confirmed'
                              : 'pending'
                          }`}
                        >
                          {v.status}
                        </span>
                      </td>
                      <td style={{ display: 'flex', gap: 6 }}>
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
                          className="btn btnDanger btnSm"
                          onClick={() => handleDeleteVolunteer(v)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {adminVolunteers.length === 0 && (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
                        No volunteer applications submitted yet.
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
              <div className="field fieldFull">
                <label>About Event</label>
                <textarea
                  rows={3}
                  value={draft.about}
                  onChange={(e) => setDraft({ ...draft, about: e.target.value })}
                />
              </div>
            </div>
            <button type="submit" className="btn btnPrimary" style={{ marginTop: 18 }}>
              {t.admin.btn.saveAll}
            </button>
          </form>
        )}
      </div>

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
                <small>District / State</small>
                <strong>
                  {detailReg.district} {detailReg.state ? `, ${detailReg.state}` : ''}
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
