import React, { useEffect, useState } from 'react';
import {
  HeartHandshake,
  Siren,
  Share2,
  Flag,
  CheckCircle2,
  Phone,
  Users,
  X,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BLOOD_GROUPS, type BloodGroup, type BloodRequest } from '../types/blood.ts';
import { BloodGroupBadge, StatusChip } from '../components/BloodBadge.tsx';
import { calculateEligibility } from '../utils/bloodUtils.ts';

export function BecomeDonorPage() {
  const { user, donor, setAuthModalOpen, apiFetch, refreshMe, addToast, navigate } = useApp();

  const [name, setName] = useState(donor?.name || user?.name || '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(donor?.bloodGroup || 'O+');
  const [city, setCity] = useState(donor?.city || '');
  const [phone, setPhone] = useState(donor?.phone || user?.phone || '');
  const [age, setAge] = useState<number>(donor?.age || 25);
  const [weight, setWeight] = useState<number>(donor?.weight || 65);
  const [lastDonationDate, setLastDonationDate] = useState(donor?.lastDonationDate || '');
  const [consentGiven, setConsentGiven] = useState(donor?.consentGiven ?? true);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(donor?.leaderboardOptIn ?? false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (donor) {
      setName(donor.name);
      setBloodGroup(donor.bloodGroup);
      setCity(donor.city);
      setPhone(donor.phone);
      setAge(donor.age);
      setWeight(donor.weight);
      setLastDonationDate(donor.lastDonationDate || '');
      setConsentGiven(donor.consentGiven);
      setLeaderboardOptIn(donor.leaderboardOptIn);
    } else if (user && !name) {
      setName(user.name);
    }
  }, [donor, user]);

  const liveElig = calculateEligibility(age, weight, lastDonationDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/donors/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          bloodGroup,
          city,
          phone,
          age,
          weight,
          lastDonationDate: lastDonationDate || null,
          consentGiven,
          leaderboardOptIn,
        }),
      });
      await refreshMe();
      addToast('success', 'Donor profile saved! You can now respond to requests and book slots.');
      navigate('donor-dashboard');
    } catch (err: any) {
      addToast('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">Become a Blood Donor</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Register your blood group and city to receive alerts when nearby patients need your match.
          </p>
        </div>
        {liveElig.eligible ? (
          <StatusChip kind="eligible" label="Eligible Now" />
        ) : (
          <StatusChip kind="low_stock" label="Deferred Temporarily" />
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-5"
      >
        {!user && (
          <div className="rounded-xl bg-[#FDECEA] dark:bg-red-950/40 p-4 text-sm text-[#9A0007] dark:text-red-200 flex items-center justify-between gap-3">
            <span>Sign in or create an account to save your verified donor card.</span>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="min-h-[38px] px-4 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold whitespace-nowrap"
            >
              Sign In
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Blood Group</label>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">City</label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai / Delhi / Bengaluru"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Phone Number</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98201 44510"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Age (18–65 eligible)</label>
            <input
              type="number"
              required
              min={16}
              max={80}
              value={age}
              onChange={(e) => setAge(Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Weight in kg (50kg+ eligible)</label>
            <input
              type="number"
              required
              min={35}
              max={200}
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm tabular-nums"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">
              Last Donation Date (leave blank if first-time donor; 90+ days required)
            </label>
            <input
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={lastDonationDate}
              onChange={(e) => setLastDonationDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
        </div>

        {/* Live Eligibility Feedback */}
        <div
          className={`rounded-xl p-4 text-xs sm:text-sm ${
            liveElig.eligible
              ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          {liveElig.eligible ? (
            <span className="font-medium">
              Eligible status verified: Age, weight, and 90-day recovery criteria met.
            </span>
          ) : (
            <div>
              <span className="font-semibold">Not currently eligible to donate:</span>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">
                {liveElig.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              required
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#D32F2F]"
            />
            <span>
              I voluntarily consent to be contacted by verified hospitals and blood banks when matching patients require blood in my city.
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={leaderboardOptIn}
              onChange={(e) => setLeaderboardOptIn(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#D32F2F]"
            />
            <span>
              Show my first name and city on the opt-in community Top Donors Leaderboard.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto min-h-[48px] px-8 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
        >
          <HeartHandshake className="w-4 h-4" />
          <span>{saving ? 'Saving...' : donor ? 'Update Donor Profile' : 'Complete Donor Registration'}</span>
        </button>
      </form>
    </div>
  );
}

export function RequestFormModal({
  open,
  onClose,
  defaultUrgency = 'normal',
}: {
  open: boolean;
  onClose: () => void;
  defaultUrgency?: 'normal' | 'urgent' | 'emergency';
}) {
  const { apiFetch, refreshPublicData, addToast } = useApp();
  const [patientName, setPatientName] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [units, setUnits] = useState(1);
  const [hospital, setHospital] = useState('');
  const [city, setCity] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'emergency'>(defaultUrgency);
  const [contactPhone, setContactPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setUrgency(defaultUrgency);
  }, [defaultUrgency, open]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          patientName,
          bloodGroup,
          units,
          hospital,
          city,
          urgency,
          contactPhone,
        }),
      });
      await refreshPublicData();
      addToast('success', 'Blood request posted and matching eligible donors notified.');
      setPatientName('');
      setHospital('');
      setCity('');
      setContactPhone('');
      onClose();
    } catch (err: any) {
      addToast('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div
          className={`px-6 py-4 border-b flex items-center justify-between ${
            urgency === 'emergency'
              ? 'bg-[#FDECEA] dark:bg-red-950/60 border-[#D32F2F]/30'
              : 'border-slate-100 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {urgency === 'emergency' && <Siren className="w-5 h-5 text-[#D32F2F]" />}
            <h2 className="font-display font-bold text-lg">
              {urgency === 'emergency' ? 'Post Emergency Blood Request' : 'Post Blood Request'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-black/5 inline-flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold mb-1">Patient Name</label>
              <input
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Patient full name"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Blood Group Needed</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Units Required</label>
              <input
                type="number"
                required
                min={1}
                max={20}
                value={units}
                onChange={(e) => setUnits(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Urgency Level</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as any)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="emergency">Emergency (Immediate)</option>
                <option value="urgent">Urgent (Within 24h)</option>
                <option value="normal">Scheduled / Normal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hospital Name</label>
              <input
                required
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
                placeholder="City Medical Hospital"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">City</label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Contact Phone</label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98204 55102"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white font-semibold text-sm transition-colors"
          >
            {submitting ? 'Submitting...' : 'Publish Request'}
          </button>
        </form>
      </div>
    </div>
  );
}

function RequestCard({ req }: { req: BloodRequest }) {
  const { user, donor, setAuthModalOpen, apiFetch, refreshPublicData, addToast, navigate } = useApp();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [busy, setBusy] = useState(false);

  const isRequesterOrAdmin =
    user && (user.id === req.requesterId || user.role === 'super_admin');

  const isMatchingDonor =
    donor &&
    donor.eligible &&
    donor.available &&
    donor.bloodGroup === req.bloodGroup &&
    donor.city.toLowerCase() === req.city.toLowerCase() &&
    req.status === 'open' &&
    user?.id !== req.requesterId;

  const shareUrl = `${window.location.origin}${window.location.pathname}?page=request-detail&id=${req.id}`;
  const whatsappText = encodeURIComponent(
    `${req.urgency === 'emergency' ? 'EMERGENCY ' : ''}Blood Needed: ${req.units} unit(s) of ${req.bloodGroup} for ${req.patientName} at ${req.hospital}, ${req.city}. Contact: ${req.contactPhone}. Help here: ${shareUrl}`,
  );

  const handleRespond = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/requests/${req.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ message: 'Available to donate today.' }),
      });
      await refreshPublicData();
      addToast('success', 'Thank you! The requester now sees your contact details.');
    } catch (err: any) {
      addToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleFulfill = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/requests/${req.id}/fulfill`, { method: 'PATCH' });
      await refreshPublicData();
      addToast('success', 'Request marked as fulfilled.');
    } catch (err: any) {
      addToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      await apiFetch(`/api/requests/${req.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason }),
      });
      setReportOpen(false);
      setReportReason('');
      addToast('info', 'Report submitted to Super Admin moderation queue.');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4 ${
        req.status === 'fulfilled'
          ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-85'
          : req.urgency === 'emergency'
            ? 'bg-[#FDECEA]/75 dark:bg-red-950/35 border-[#D32F2F]/50'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <BloodGroupBadge group={req.bloodGroup} />
          <div>
            <button
              type="button"
              onClick={() => navigate('request-detail', req.id)}
              className="font-display font-bold text-lg text-left hover:text-[#D32F2F] transition-colors"
            >
              {req.patientName}
            </button>
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {req.hospital} · {req.city}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {req.status === 'fulfilled' ? (
            <StatusChip kind="fulfilled" />
          ) : (
            <StatusChip
              kind={req.urgency === 'emergency' ? 'emergency' : 'urgent'}
              label={req.urgency === 'normal' ? 'Active' : undefined}
            />
          )}
          {req.verifiedHospital && <StatusChip kind="verified" label="Hospital Verified" />}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs sm:text-sm pt-1">
        <div>
          <span className="text-slate-500 block text-xs">Units Required</span>
          <span className="font-bold tabular-nums">{req.units} unit(s)</span>
        </div>
        <div>
          <span className="text-slate-500 block text-xs">Contact</span>
          <a href={`tel:${req.contactPhone}`} className="font-semibold text-[#D32F2F] inline-flex items-center gap-1">
            <Phone className="w-3.5 h-3.5" />
            <span>{req.contactPhone}</span>
          </a>
        </div>
        <div>
          <span className="text-slate-500 block text-xs">Donor Responses</span>
          <span className="font-bold tabular-nums inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span>{req.responseCount}</span>
          </span>
        </div>
      </div>

      {/* Responders visible to Requester / Super Admin */}
      {isRequesterOrAdmin && req.responders && req.responders.length > 0 && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Matching Responders ({req.responders.length})
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {req.responders.map((resp) => (
              <div key={resp.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold">{resp.name}</span> ({resp.bloodGroup}) · {resp.city}
                </div>
                <a href={`tel:${resp.phone}`} className="font-semibold text-[#D32F2F] hover:underline">
                  {resp.phone}
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isMatchingDonor && !req.hasResponded && (
            <button
              type="button"
              onClick={handleRespond}
              disabled={busy}
              className="min-h-[40px] px-4 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>I can donate</span>
            </button>
          )}
          {req.hasResponded && (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 px-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>You pledged to donate</span>
            </span>
          )}
          {isRequesterOrAdmin && req.status === 'open' && (
            <button
              type="button"
              onClick={handleFulfill}
              disabled={busy}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              Mark Fulfilled
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`https://wa.me/?text=${whatsappText}`}
            target="_blank"
            rel="noreferrer"
            className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-emerald-500"
          >
            <Share2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Share on WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => setReportOpen(!reportOpen)}
            className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 hover:text-[#D32F2F]"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Report</span>
          </button>
        </div>
      </div>

      {reportOpen && (
        <form onSubmit={submitReport} className="pt-2 flex gap-2">
          <input
            required
            minLength={5}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Reason for flagging (duplicate, suspicious info, fulfilled)..."
            className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
          />
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-xl bg-[#9A0007] text-white text-xs font-semibold"
          >
            Send
          </button>
        </form>
      )}
    </div>
  );
}

export function BloodRequestsPage() {
  const { requests, user, setAuthModalOpen, setEmergencyModalOpen } = useApp();
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'fulfilled'>('open');
  const [postModalOpen, setPostModalOpen] = useState(false);

  const filtered = requests.filter((r) => {
    if (groupFilter !== 'ALL' && r.bloodGroup !== groupFilter) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">Blood Requests</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Sorted automatically by urgency. Matching eligible donors in the same city can respond directly.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (!user) setAuthModalOpen(true);
              else setPostModalOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>New Request</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!user) setAuthModalOpen(true);
              else setEmergencyModalOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Siren className="w-4 h-4" />
            <span>Emergency Request</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {(['open', 'fulfilled', 'all'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-900 text-[#D32F2F] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value="ALL">All Blood Groups</option>
          {BLOOD_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
          No requests match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => (
            <RequestCard key={req.id} req={req} />
          ))}
        </div>
      )}

      <RequestFormModal
        open={postModalOpen}
        onClose={() => setPostModalOpen(false)}
        defaultUrgency="normal"
      />
    </div>
  );
}

export function RequestDetailPage() {
  const { pageParamId, navigate, token } = useApp();
  const [reqItem, setReqItem] = useState<BloodRequest | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pageParamId) return;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    fetch(`/api/requests/${pageParamId}`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setReqItem(data);
        if (data?.patientName) {
          document.title = `${data.bloodGroup} Needed for ${data.patientName} – VitalDrop`;
        }
      })
      .finally(() => setLoading(false));
  }, [pageParamId, token]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!reqItem) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl">Request Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('requests')}
          className="mt-4 min-h-[42px] px-5 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
        >
          View All Requests
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <button
        type="button"
        onClick={() => navigate('requests')}
        className="text-xs font-semibold text-[#D32F2F] hover:underline"
      >
        ← Back to Blood Requests
      </button>
      <RequestCard req={reqItem} />
    </div>
  );
}
