import React, { useEffect, useState } from 'react';
import {
  Award,
  CalendarDays,
  Download,
  PhoneCall,
  CheckCircle2,
  Package,
  ArrowLeftRight,
  Users,
  ShieldAlert,
  FileSpreadsheet,
  Megaphone,
  Trash2,
  Plus,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { useApp } from '../context/AppContext.tsx';
import {
  BLOOD_GROUPS,
  type AppointmentRecord,
  type AuditLog,
  type BloodBank,
  type BloodGroup,
  type BloodRequest,
  type DonationRecord,
  type DonorProfile,
  type ReportItem,
  type TransferRecord,
} from '../types/blood.ts';
import { BloodGroupBadge, StatusChip, StockGrid } from '../components/BloodBadge.tsx';
import { computeDonorBadges, generateDonationCertificatePDF } from '../utils/bloodUtils.ts';

// ============================================================
// DONOR DASHBOARD
// ============================================================

export function DonorDashboardPage() {
  const { user, donor, apiFetch, refreshMe, addToast, navigate, setAuthModalOpen } = useApp();
  const [tab, setTab] = useState<'overview' | 'history' | 'appointments' | 'verify'>('overview');
  const [history, setHistory] = useState<DonationRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [phoneInput, setPhoneInput] = useState(user?.phone || donor?.phone || '');
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch<{ donor: DonorProfile | null; history: DonationRecord[]; appointments: AppointmentRecord[] }>(
      '/api/donors/me',
    )
      .then((data) => {
        setHistory(data.history || []);
        setAppointments(data.appointments || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, apiFetch]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl">Donor Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Sign in to view your eligibility status, digital donor card, donation certificates, and appointments.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[44px] px-6 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!donor) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl">Complete Your Donor Profile</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Add your blood group, city, and health metrics to unlock your donor card and certificates.
        </p>
        <button
          type="button"
          onClick={() => navigate('donate')}
          className="min-h-[44px] px-6 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
        >
          Register as Donor
        </button>
      </div>
    );
  }

  const badges = computeDonorBadges(donor.donationsCount);

  const toggleAvailability = async () => {
    try {
      await apiFetch('/api/donors/availability', {
        method: 'PATCH',
        body: JSON.stringify({ available: !donor.available }),
      });
      await refreshMe();
      addToast('success', !donor.available ? 'Marked available for requests.' : 'Marked unavailable.');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const sendOtp = async () => {
    try {
      const res = await apiFetch<{ previewCode: string }>('/api/auth/phone/send', {
        method: 'POST',
        body: JSON.stringify({ phone: phoneInput }),
      });
      setOtpPreview(res.previewCode);
      addToast('info', 'Verification code generated.');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/phone/verify', {
        method: 'POST',
        body: JSON.stringify({ code: otpCode }),
      });
      await refreshMe();
      setOtpPreview(null);
      setOtpCode('');
      addToast('success', 'Phone number verified!');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Desktop Sidebar / Mobile Tabs */}
      <aside className="lg:col-span-3 space-y-2">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex lg:flex-col gap-2 overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview & Card' },
            { id: 'history', label: `History (${history.length})` },
            { id: 'appointments', label: `Appointments (${appointments.length})` },
            { id: 'verify', label: 'Phone Verification' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-left whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-[#D32F2F] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="lg:col-span-9 space-y-6">
        {/* Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Donations</div>
            <div className="font-display font-bold text-2xl text-[#D32F2F] tabular-nums mt-1">
              {donor.donationsCount}
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Blood Group</div>
            <div className="font-display font-bold text-2xl mt-1">{donor.bloodGroup}</div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Eligibility</div>
            <div className="mt-1.5">
              <StatusChip
                kind={donor.eligible ? 'eligible' : 'low_stock'}
                label={donor.eligible ? 'Eligible' : `${donor.daysUntilEligible}d wait`}
              />
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Availability</div>
            <button
              type="button"
              onClick={toggleAvailability}
              className={`mt-1.5 min-h-[32px] px-3 rounded-lg text-xs font-semibold ${
                donor.available
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {donor.available ? 'Available (On)' : 'Paused (Off)'}
            </button>
          </div>
        </div>

        {/* Eligible Again Reminder Card */}
        <div className="rounded-2xl bg-[#FDECEA]/65 dark:bg-red-950/30 border border-[#D32F2F]/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-[#9A0007] dark:text-red-300">
              {donor.eligible ? 'Eligible Again Reminder' : 'Recovery Countdown'}
            </div>
            <p className="text-sm mt-1">
              {donor.eligible
                ? 'You have passed the 90-day donation window and can safely schedule your next visit.'
                : `Your next eligible donation date is ${donor.nextEligibleDate} (${donor.daysUntilEligible} days remaining).`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('find')}
            className="min-h-[40px] px-4 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Book at a Bank
          </button>
        </div>

        {tab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Digital Donor Card with QR */}
            <div className="md:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Digital Donor Card</div>
                  <h2 className="font-display font-bold text-xl">{donor.name}</h2>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {donor.city} · {donor.phone}
                  </div>
                </div>
                <BloodGroupBadge group={donor.bloodGroup} size="lg" />
              </div>
              <div className="flex items-center gap-4 pt-2">
                <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                  <QRCodeSVG
                    value={`VITALDROP-DONOR:${donor.id}:${donor.bloodGroup}:${donor.city}`}
                    size={92}
                  />
                </div>
                <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                  <div>{donor.verified ? 'Verified Phone Identity' : 'Phone Pending Verification'}</div>
                  <div>Last Donation: {donor.lastDonationDate || 'First-time Donor'}</div>
                  <button
                    type="button"
                    onClick={() => navigate('donate')}
                    className="text-[#D32F2F] font-semibold hover:underline"
                  >
                    Edit Donor Profile →
                  </button>
                </div>
              </div>
            </div>

            {/* Badges Grid */}
            <div className="md:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Award className="w-5 h-5 text-[#D32F2F]" />
                <h2 className="font-display font-bold text-lg">Milestone Badges</h2>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {badges.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-3 ${
                      b.unlocked
                        ? 'border-[#D32F2F]/40 bg-[#FDECEA]/60 dark:bg-red-950/30'
                        : 'border-slate-200 dark:border-slate-800 opacity-50'
                    }`}
                  >
                    <div className="text-xs font-bold">{b.label}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      {b.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <h2 className="font-display font-bold text-lg">Verified Donation History & Certificates</h2>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">
                No completed donations recorded yet. Once a clinic marks your appointment completed, your official PDF certificate will appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-sm">{h.bankName}</div>
                      <div className="text-xs text-slate-500">
                        {h.donatedAt} · {h.units} unit ({h.bloodGroup}) · Code: {h.certificateCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        generateDonationCertificatePDF({
                          donorName: donor.name,
                          bloodGroup: h.bloodGroup,
                          bankName: h.bankName,
                          donatedAt: h.donatedAt,
                          units: h.units,
                          certificateCode: h.certificateCode,
                        })
                      }
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF Certificate</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'appointments' && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">Your Clinic Appointments</h2>
              <button
                type="button"
                onClick={() => navigate('find')}
                className="min-h-[36px] px-3.5 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold"
              >
                Book New Slot
              </button>
            </div>
            {appointments.length === 0 ? (
              <p className="text-sm text-slate-500">No appointments scheduled yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {appointments.map((a) => (
                  <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">{a.bankName}</div>
                      <div className="text-xs text-slate-500">
                        {a.appointmentDate} at {a.slot}
                      </div>
                    </div>
                    <StatusChip
                      kind={a.status === 'completed' || a.status === 'confirmed' ? 'verified' : 'urgent'}
                      label={a.status}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'verify' && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4 max-w-lg">
            <div className="flex items-center gap-2">
              <PhoneCall className="w-5 h-5 text-[#D32F2F]" />
              <h2 className="font-display font-bold text-lg">Phone Number Verification</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Confirm your phone number for account recovery and verified donor identity.
            </p>
            <div className="flex gap-2">
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98201 44510"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <button
                type="button"
                onClick={sendOtp}
                className="min-h-[42px] px-4 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold"
              >
                Send Code
              </button>
            </div>

            {otpPreview && (
              <form onSubmit={verifyOtp} className="space-y-3 pt-2">
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  Preview Verification Code: <strong className="font-mono">{otpPreview}</strong>
                </div>
                <div className="flex gap-2">
                  <input
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Verify
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// BANK ADMIN DASHBOARD
// ============================================================

export function BankAdminDashboardPage() {
  const { user, banks, apiFetch, addToast, refreshPublicData, setAuthModalOpen } = useApp();
  const [tab, setTab] = useState<'inventory' | 'transfers' | 'appointments' | 'requests'>('inventory');
  const [overview, setOverview] = useState<{
    bank: BloodBank;
    matchingRequests: BloodRequest[];
    transfers: TransferRecord[];
    appointments: AppointmentRecord[];
  } | null>(null);
  const [bulkDraft, setBulkDraft] = useState<Record<BloodGroup, number>>({
    'A+': 0,
    'A-': 0,
    'B+': 0,
    'B-': 0,
    'AB+': 0,
    'AB-': 0,
    'O+': 0,
    'O-': 0,
  });

  // Add batch form
  const [batchGroup, setBatchGroup] = useState<BloodGroup>('O+');
  const [batchUnits, setBatchUnits] = useState(5);
  const [collectionDate, setCollectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 35 * 86400000).toISOString().slice(0, 10),
  );

  // Transfer request form
  const [fromBankId, setFromBankId] = useState<string>('');
  const [trGroup, setTrGroup] = useState<BloodGroup>('O-');
  const [trUnits, setTrUnits] = useState(2);
  const [trNotes, setTrNotes] = useState('');

  const loadOverview = async () => {
    try {
      const data = await apiFetch<any>('/api/bank-admin/overview');
      setOverview(data);
      if (data?.bank?.stockByGroup) setBulkDraft(data.bank.stockByGroup);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  useEffect(() => {
    if (user && (user.role === 'bank_admin' || user.role === 'super_admin')) {
      loadOverview();
    }
  }, [user]);

  if (!user || (user.role !== 'bank_admin' && user.role !== 'super_admin')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl">Bank Admin Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Sign in with a Blood Bank Admin account (e.g. bank.mumbai@vitaldrop.org) to manage batches, transfers, and appointments.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[44px] px-6 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  const addBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/bank-admin/batches', {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup: batchGroup,
          units: batchUnits,
          collectionDate,
          expiryDate,
        }),
      });
      await Promise.all([loadOverview(), refreshPublicData()]);
      addToast('success', 'Stock batch added.');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const saveBulkStock = async () => {
    try {
      await apiFetch('/api/bank-admin/bulk-stock', {
        method: 'POST',
        body: JSON.stringify({ stockByGroup: bulkDraft }),
      });
      await Promise.all([loadOverview(), refreshPublicData()]);
      addToast('success', 'Bulk stock inventory updated across all 8 groups.');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const deleteBatch = async (id: number) => {
    try {
      await apiFetch(`/api/bank-admin/batches/${id}`, { method: 'DELETE' });
      await Promise.all([loadOverview(), refreshPublicData()]);
      addToast('info', 'Batch removed.');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const requestTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/bank-admin/transfers', {
        method: 'POST',
        body: JSON.stringify({
          fromBankId: Number(fromBankId),
          bloodGroup: trGroup,
          units: trUnits,
          notes: trNotes,
        }),
      });
      await loadOverview();
      setTrNotes('');
      addToast('success', 'Inter-bank transfer request sent.');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const updateTransfer = async (id: number, status: 'accepted' | 'rejected' | 'completed') => {
    try {
      await apiFetch(`/api/bank-admin/transfers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await Promise.all([loadOverview(), refreshPublicData()]);
      addToast('success', `Transfer marked ${status}.`);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const updateAppointment = async (id: number, status: 'confirmed' | 'completed' | 'cancelled') => {
    try {
      await apiFetch(`/api/bank-admin/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await Promise.all([loadOverview(), refreshPublicData()]);
      addToast('success', `Appointment ${status}.`);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const totalUnits = Object.values(overview.bank.stockByGroup).reduce((s, n) => s + n, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
      <aside className="lg:col-span-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex lg:flex-col gap-2 overflow-x-auto">
          {[
            { id: 'inventory', label: 'Batches & Bulk Stock', Icon: Package },
            { id: 'transfers', label: `Transfers (${overview.transfers.length})`, Icon: ArrowLeftRight },
            { id: 'appointments', label: `Appointments (${overview.appointments.length})`, Icon: CalendarDays },
            { id: 'requests', label: `City Requests (${overview.matchingRequests.length})`, Icon: Users },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-[#D32F2F] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <item.Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </aside>

      <div className="lg:col-span-9 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-bold text-2xl">{overview.bank.name}</h1>
            <p className="text-xs text-slate-500">{overview.bank.city} · Cold-Chain Inventory Console</p>
          </div>
          <div className="flex items-center gap-2">
            {overview.bank.lowStockGroups.length > 0 && (
              <StatusChip
                kind="low_stock"
                label={`Low: ${overview.bank.lowStockGroups.join(', ')}`}
              />
            )}
            {overview.bank.expiringSoonCount > 0 && (
              <StatusChip
                kind="expiring_soon"
                label={`${overview.bank.expiringSoonCount} expiring <=5d`}
              />
            )}
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Valid Units</div>
            <div className="font-display font-bold text-2xl text-[#D32F2F] tabular-nums mt-1">
              {totalUnits}
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Expiring (&le;5d)</div>
            <div className="font-display font-bold text-2xl text-amber-600 tabular-nums mt-1">
              {overview.bank.expiringSoonCount}
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Pending Transfers</div>
            <div className="font-display font-bold text-2xl tabular-nums mt-1">
              {overview.transfers.filter((t) => t.status === 'pending').length}
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Pending Slots</div>
            <div className="font-display font-bold text-2xl tabular-nums mt-1">
              {overview.appointments.filter((a) => a.status === 'pending').length}
            </div>
          </div>
        </div>

        <StockGrid stockByGroup={overview.bank.stockByGroup} />

        {tab === 'inventory' && (
          <div className="space-y-6">
            {/* Bulk Stock Table */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg">Bulk Stock Update</h2>
                <button
                  type="button"
                  onClick={saveBulkStock}
                  className="min-h-[38px] px-4 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold"
                >
                  Save All 8 Groups
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {BLOOD_GROUPS.map((g) => (
                  <div key={g} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                    <label className="text-xs font-bold block mb-1">{g}</label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={bulkDraft[g] ?? 0}
                      onChange={(e) =>
                        setBulkDraft((prev) => ({ ...prev, [g]: Number(e.target.value) }))
                      }
                      className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Add Batch */}
            <form
              onSubmit={addBatch}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
            >
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#D32F2F]" />
                <span>Add New Collection Batch</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <select
                  value={batchGroup}
                  onChange={(e) => setBatchGroup(e.target.value as BloodGroup)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {BLOOD_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={batchUnits}
                  onChange={(e) => setBatchUnits(Number(e.target.value))}
                  placeholder="Units"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm tabular-nums"
                />
                <input
                  type="date"
                  required
                  value={collectionDate}
                  onChange={(e) => setCollectionDate(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
                <input
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-5 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold"
              >
                Add Batch
              </button>
            </form>

            {/* Batches Table */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm overflow-x-auto">
              <h2 className="font-display font-bold text-lg mb-3">
                Stock Batches (Expired Automatically Excluded)
              </h2>
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Group</th>
                    <th className="py-2 pr-3">Units</th>
                    <th className="py-2 pr-3">Collected</th>
                    <th className="py-2 pr-3">Expires</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(overview.bank.batches || []).map((b) => (
                    <tr key={b.id} className={b.isExpired ? 'opacity-50' : ''}>
                      <td className="py-2.5 pr-3 font-bold">{b.bloodGroup}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{b.units}</td>
                      <td className="py-2.5 pr-3 tabular-nums text-xs">{b.collectionDate}</td>
                      <td className="py-2.5 pr-3 tabular-nums text-xs">{b.expiryDate}</td>
                      <td className="py-2.5 pr-3">
                        {b.isExpired ? (
                          <span className="text-xs font-semibold text-red-600">Expired (Excluded)</span>
                        ) : b.isExpiringSoon ? (
                          <StatusChip kind="expiring_soon" />
                        ) : (
                          <span className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteBatch(b.id)}
                          className="p-1.5 text-slate-400 hover:text-[#D32F2F]"
                          aria-label="Delete batch"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'transfers' && (
          <div className="space-y-6">
            <form
              onSubmit={requestTransfer}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
            >
              <h2 className="font-display font-bold text-lg">Request Units from Another Bank</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  required
                  value={fromBankId}
                  onChange={(e) => setFromBankId(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">Select supplying bank...</option>
                  {banks
                    .filter((b) => b.id !== overview.bank.id)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.city})
                      </option>
                    ))}
                </select>
                <select
                  value={trGroup}
                  onChange={(e) => setTrGroup(e.target.value as BloodGroup)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {BLOOD_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={trUnits}
                  onChange={(e) => setTrUnits(Number(e.target.value))}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm tabular-nums"
                />
              </div>
              <input
                type="text"
                value={trNotes}
                onChange={(e) => setTrNotes(e.target.value)}
                placeholder="Clinical reason / urgency notes"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold"
              >
                Send Transfer Request
              </button>
            </form>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
              <h2 className="font-display font-bold text-lg">Inter-Bank Transfers</h2>
              {overview.transfers.length === 0 ? (
                <p className="text-sm text-slate-500">No transfers recorded.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.transfers.map((tr) => {
                    const isSupplier = tr.fromBankId === overview.bank.id;
                    return (
                      <div key={tr.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold">
                            {tr.units}u {tr.bloodGroup} · {tr.fromBankName} → {tr.toBankName}
                          </div>
                          <div className="text-xs text-slate-500">
                            Status: <span className="font-semibold capitalize">{tr.status}</span>
                            {tr.notes ? ` · ${tr.notes}` : ''}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {tr.status === 'pending' && isSupplier && (
                            <>
                              <button
                                type="button"
                                onClick={() => updateTransfer(tr.id, 'accepted')}
                                className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                              >
                                Accept & Transfer Stock
                              </button>
                              <button
                                type="button"
                                onClick={() => updateTransfer(tr.id, 'rejected')}
                                className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {tr.status === 'accepted' && (
                            <button
                              type="button"
                              onClick={() => updateTransfer(tr.id, 'completed')}
                              className="min-h-[36px] px-3 rounded-lg bg-[#D32F2F] text-white text-xs font-semibold"
                            >
                              Mark Completed
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'appointments' && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
            <h2 className="font-display font-bold text-lg">Donor Appointments</h2>
            {overview.appointments.length === 0 ? (
              <p className="text-sm text-slate-500">No donor appointments yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.appointments.map((a) => (
                  <div key={a.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {a.donorName} ({a.donorBloodGroup}) · {a.donorPhone}
                      </div>
                      <div className="text-xs text-slate-500">
                        {a.appointmentDate} at {a.slot} · Status:{' '}
                        <span className="font-semibold capitalize">{a.status}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {a.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => updateAppointment(a.id, 'confirmed')}
                          className="min-h-[36px] px-3 rounded-lg bg-amber-500 text-white text-xs font-semibold"
                        >
                          Confirm
                        </button>
                      )}
                      {(a.status === 'pending' || a.status === 'confirmed') && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateAppointment(a.id, 'completed')}
                            className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                          >
                            Complete Donation
                          </button>
                          <button
                            type="button"
                            onClick={() => updateAppointment(a.id, 'cancelled')}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'requests' && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
            <h2 className="font-display font-bold text-lg">Open Requests in {overview.bank.city}</h2>
            {overview.matchingRequests.length === 0 ? (
              <p className="text-sm text-slate-500">No open requests in {overview.bank.city}.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.matchingRequests.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">
                        {r.patientName} — {r.units}u {r.bloodGroup}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.hospital} · {r.contactPhone}
                      </div>
                    </div>
                    <StatusChip kind={r.urgency === 'emergency' ? 'emergency' : 'urgent'} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// SUPER ADMIN DASHBOARD
// ============================================================

export function SuperAdminDashboardPage() {
  const { user, stats, announcement, token, apiFetch, refreshPublicData, addToast, setAuthModalOpen } =
    useApp();
  const [tab, setTab] = useState<'analytics' | 'banks' | 'donors' | 'requests' | 'reports' | 'audit'>(
    'analytics',
  );
  const [data, setData] = useState<{
    banks: BloodBank[];
    donors: DonorProfile[];
    requests: BloodRequest[];
    reports: ReportItem[];
    auditLogs: AuditLog[];
  } | null>(null);
  const [annEnabled, setAnnEnabled] = useState(announcement.enabled);
  const [annText, setAnnText] = useState(announcement.text);

  const loadData = async () => {
    try {
      const res = await apiFetch<any>('/api/super-admin/overview');
      setData(res);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  useEffect(() => {
    setAnnEnabled(announcement.enabled);
    setAnnText(announcement.text);
  }, [announcement]);

  useEffect(() => {
    if (user?.role === 'super_admin') loadData();
  }, [user]);

  if (!user || user.role !== 'super_admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl">Super Admin Governance Console</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Unlock Super Admin access to review blood banks, flagged reports, audit logs, and CSV exports.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[44px] px-6 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
        >
          Open Admin Sign In
        </button>
      </div>
    );
  }

  const downloadCsv = async (type: 'donors' | 'requests' | 'stock') => {
    try {
      const res = await fetch(`/api/super-admin/export/${type}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const csv = await res.text();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vitaldrop-${type}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      addToast('error', 'Failed to export CSV.');
    }
  };

  const setBankStatus = async (id: number, status: 'approved' | 'rejected') => {
    await apiFetch(`/api/super-admin/banks/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await Promise.all([loadData(), refreshPublicData()]);
    addToast('success', `Blood bank ${status}.`);
  };

  const verifyDonor = async (id: number, verified: boolean) => {
    await apiFetch(`/api/super-admin/donors/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified }),
    });
    await loadData();
    addToast('success', 'Donor verification updated.');
  };

  const verifyRequest = async (id: number, verifiedHospital: boolean) => {
    await apiFetch(`/api/super-admin/requests/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verifiedHospital }),
    });
    await Promise.all([loadData(), refreshPublicData()]);
    addToast('success', 'Request verification updated.');
  };

  const resolveReport = async (id: number, status: 'reviewed' | 'dismissed', removeRequest: boolean) => {
    await apiFetch(`/api/super-admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, removeRequest }),
    });
    await Promise.all([loadData(), refreshPublicData()]);
    addToast('success', `Report marked ${status}.`);
  };

  const saveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/super-admin/announcement', {
      method: 'PUT',
      body: JSON.stringify({ enabled: annEnabled, text: annText }),
    });
    await refreshPublicData();
    addToast('success', 'Announcement banner updated.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
      <aside className="lg:col-span-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex lg:flex-col gap-2 overflow-x-auto">
          {[
            { id: 'analytics', label: 'Analytics & Banner' },
            { id: 'banks', label: `Banks (${data?.banks.length ?? 0})` },
            { id: 'donors', label: `Donors (${data?.donors.length ?? 0})` },
            { id: 'requests', label: `Requests (${data?.requests.length ?? 0})` },
            { id: 'reports', label: `Flagged Reports (${data?.reports.length ?? 0})` },
            { id: 'audit', label: 'Audit Log' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-left whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-[#D32F2F] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="lg:col-span-9 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display font-bold text-2xl">Network Super Admin Console</h1>
          <div className="flex flex-wrap gap-2">
            {(['donors', 'requests', 'stock'] as const).map((csvType) => (
              <button
                key={csvType}
                type="button"
                onClick={() => downloadCsv(csvType)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#D32F2F]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#D32F2F]" />
                <span className="capitalize">Export {csvType} CSV</span>
              </button>
            ))}
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Total Donations</div>
            <div className="font-display font-bold text-2xl text-[#D32F2F] tabular-nums mt-1">
              {stats?.totalDonations ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Requests Fulfilled</div>
            <div className="font-display font-bold text-2xl text-emerald-600 tabular-nums mt-1">
              {stats?.requestsFulfilled ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Approved Banks</div>
            <div className="font-display font-bold text-2xl tabular-nums mt-1">
              {stats?.activeBanks ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500">Available Units</div>
            <div className="font-display font-bold text-2xl tabular-nums mt-1">
              {stats?.totalUnitsAvailable ?? 0}
            </div>
          </div>
        </div>

        {tab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                <h2 className="font-display font-bold text-base mb-4">Stock by Blood Group</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats?.stockByGroup || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="group" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="units" fill="#D32F2F" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                <h2 className="font-display font-bold text-base mb-4">Monthly Donations & Fulfillments</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats?.monthlyDonations || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="donations"
                        stroke="#D32F2F"
                        fill="#FDECEA"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="fulfilled"
                        stroke="#16A34A"
                        fill="#DCFCE7"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Announcement Banner Controls */}
            <form
              onSubmit={saveAnnouncement}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-[#D32F2F]" />
                  <h2 className="font-display font-bold text-lg">Global Announcement Banner</h2>
                </div>
                <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annEnabled}
                    onChange={(e) => setAnnEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#D32F2F]"
                  />
                  <span>{annEnabled ? 'Active' : 'Off'}</span>
                </label>
              </div>
              <input
                type="text"
                value={annText}
                onChange={(e) => setAnnText(e.target.value)}
                placeholder="Urgent notice displayed across the top of all pages..."
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <button
                type="submit"
                className="min-h-[40px] px-5 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold"
              >
                Save Announcement
              </button>
            </form>
          </div>
        )}

        {tab === 'banks' && data && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
            <h2 className="font-display font-bold text-lg">Approve or Reject Blood Banks</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.banks.map((b) => (
                <div key={b.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm">{b.name}</div>
                    <div className="text-xs text-slate-500">
                      {b.city} · {b.phone} · Status: <strong className="capitalize">{b.status}</strong>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBankStatus(b.id, 'approved')}
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setBankStatus(b.id, 'rejected')}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'donors' && data && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm overflow-x-auto">
            <h2 className="font-display font-bold text-lg mb-3">Registered Donors</h2>
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Group</th>
                  <th className="py-2 pr-3">City</th>
                  <th className="py-2 pr-3">Donations</th>
                  <th className="py-2 text-right">Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.donors.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-3 font-semibold">{d.name}</td>
                    <td className="py-2.5 pr-3 font-bold text-[#D32F2F]">{d.bloodGroup}</td>
                    <td className="py-2.5 pr-3">{d.city}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{d.donationsCount}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => verifyDonor(d.id, !d.verified)}
                        className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold ${
                          d.verified
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {d.verified ? 'Verified' : 'Verify'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'requests' && data && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
            <h2 className="font-display font-bold text-lg">Hospital Request Verification</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.requests.map((r) => (
                <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm">
                      {r.patientName} ({r.units}u {r.bloodGroup}) — {r.hospital}, {r.city}
                    </div>
                    <div className="text-xs text-slate-500">
                      Urgency: {r.urgency} · Status: {r.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => verifyRequest(r.id, !r.verifiedHospital)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                      r.verifiedHospital
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{r.verifiedHospital ? 'Hospital Verified' : 'Verify Hospital'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'reports' && data && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#D32F2F]" />
              <h2 className="font-display font-bold text-lg">Flagged Misuse Reports</h2>
            </div>
            {data.reports.length === 0 ? (
              <p className="text-sm text-slate-500">No flagged requests right now.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.reports.map((rep) => (
                  <div key={rep.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        Request #{rep.requestId}: {rep.patientName} ({rep.hospital})
                      </div>
                      <div className="text-xs text-slate-500">
                        Reason: {rep.reason} · By {rep.reporterName} · Status: {rep.status}
                      </div>
                    </div>
                    {rep.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => resolveReport(rep.id, 'reviewed', true)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#D32F2F] text-white text-xs font-semibold"
                        >
                          Close Request
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveReport(rep.id, 'dismissed', false)}
                          className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'audit' && data && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm overflow-x-auto">
            <h2 className="font-display font-bold text-lg mb-3">System Audit Log</h2>
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 font-mono whitespace-nowrap">{l.createdAt}</td>
                    <td className="py-2 pr-3 font-semibold">{l.actorName}</td>
                    <td className="py-2 pr-3 font-mono text-[#D32F2F]">{l.action}</td>
                    <td className="py-2">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
