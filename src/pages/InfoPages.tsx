import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  MapPin,
  Share2,
  Award,
  ChevronDown,
  ShieldCheck,
  Mail,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { BloodGroup, CampEvent } from '../types/blood.ts';
import { BloodGroupBadge, StatusChip } from '../components/BloodBadge.tsx';

export function EventsPage() {
  const { addToast } = useApp();
  const [events, setEvents] = useState<CampEvent[]>([]);
  const [city, setCity] = useState('ALL');
  const [rsvped, setRsvped] = useState<number[]>([]);

  useEffect(() => {
    fetch('/api/events')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setEvents(d);
      });
  }, []);

  const cities = Array.from(new Set(events.map((e) => e.city)));
  const filtered = events.filter((e) => city === 'ALL' || e.city === city);

  const handleRsvp = async (id: number) => {
    if (rsvped.includes(id)) return;
    try {
      const res = await fetch(`/api/events/${id}/rsvp`, { method: 'POST' });
      const data = await res.json();
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, rsvpCount: data.rsvpCount } : e)));
      setRsvped((prev) => [...prev, id]);
      addToast('success', 'RSVP confirmed! Bring a valid photo ID to the camp.');
    } catch {
      addToast('error', 'Unable to RSVP right now.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">Donation Camps & Events</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Community blood drives organized with verified regional blood banks.
          </p>
        </div>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="ALL">All Cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {filtered.map((ev) => {
          const shareUrl = `${window.location.origin}${window.location.pathname}?page=events`;
          const waText = encodeURIComponent(
            `Join the ${ev.title} on ${ev.eventDate} (${ev.timeRange}) at ${ev.venue}, ${ev.city}. Details: ${shareUrl}`,
          );
          return (
            <div
              key={ev.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col"
            >
              <div className="h-48 bg-slate-100 dark:bg-slate-800">
                <img
                  src={ev.imageUrl}
                  alt={ev.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#D32F2F] flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>{ev.eventDate} · {ev.timeRange}</span>
                  </div>
                  <h2 className="font-display font-bold text-lg mt-2">{ev.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">By {ev.organizer}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                    <span>{ev.venue}, {ev.city}</span>
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-3">{ev.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleRsvp(ev.id)}
                    disabled={rsvped.includes(ev.id)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {rsvped.includes(ev.id)
                      ? `Registered (${ev.rsvpCount})`
                      : `RSVP (${ev.rsvpCount})`}
                  </button>
                  <a
                    href={`https://wa.me/?text=${waText}`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Share</span>
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LeaderboardPage() {
  const [rows, setRows] = useState<
    { rank: number; firstName: string; city: string; bloodGroup: BloodGroup; donationsCount: number; verified: boolean }[]
  >([]);

  useEffect(() => {
    fetch('/api/leaderboard')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setRows(d);
      });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Award className="w-7 h-7 text-[#D32F2F]" />
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">Top Donors Leaderboard</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Opt-in community recognition displaying first name and city only for privacy.
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm divide-y divide-slate-100 dark:divide-slate-800">
        {rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No opt-in donors listed yet.</div>
        ) : (
          rows.map((r) => (
            <div key={`${r.rank}-${r.firstName}`} className="p-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="font-mono font-bold text-lg text-[#D32F2F] w-7 tabular-nums">
                  #{r.rank}
                </span>
                <BloodGroupBadge group={r.bloodGroup} size="sm" />
                <div>
                  <div className="font-display font-bold text-base">{r.firstName}</div>
                  <div className="text-xs text-slate-500">{r.city}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {r.verified && <StatusChip kind="verified" />}
                <div className="text-right">
                  <div className="font-display font-bold text-lg tabular-nums">{r.donationsCount}</div>
                  <div className="text-[11px] text-slate-500">Donations</div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const FAQS = [
  {
    q: 'Myth vs Fact: Does donating blood make me weak for weeks?',
    a: 'Fact: Your body replaces donated plasma fluid within 24–48 hours and red blood cells within 4–6 weeks. Most donors return to normal daily routines the same afternoon after hydrating.',
  },
  {
    q: 'Myth vs Fact: Can I catch an infection from donating blood?',
    a: 'Fact: Every verified clinic uses a brand-new, sterile, single-use needle and sealed collection bag that is safely discarded immediately after one donation.',
  },
  {
    q: 'How long should I wait between whole blood donations?',
    a: 'Standard guidelines require at least 90 days (3 months) between whole blood donations so iron stores replenish safely.',
  },
  {
    q: 'What should I bring to my appointment?',
    a: 'Bring a valid government photo ID, eat an iron-rich meal 2–3 hours prior, and drink 500 ml of water before arriving.',
  },
];

export function GuideAndFaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7">
          <h1 className="font-display font-bold text-2xl sm:text-3xl">
            Blood Donation Process Guide
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            A calm, 45-minute clinical visit from check-in to refreshments. Here is what to expect before, during, and after donating.
          </p>
        </div>
        <div className="lg:col-span-5 h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
          <img
            src="/src/assets/images/process_screening_lab_1795932356694.jpg"
            alt="Clinical blood screening and cold-chain storage unit"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            stage: 'Before Donation',
            points: [
              'Get 7–8 hours of sleep the night before.',
              'Eat a balanced, low-fat meal 2–3 hours prior.',
              'Drink 500 ml of water before your appointment.',
              'Carry a valid government photo ID.',
            ],
          },
          {
            stage: 'During Donation',
            points: [
              'Mini health check: temperature, pulse, blood pressure, hemoglobin.',
              'Sterile single-use needle; actual draw takes 8–10 minutes.',
              'Supervised comfortably by trained phlebotomy staff.',
            ],
          },
          {
            stage: 'After Donation',
            points: [
              'Rest 10–15 minutes in the refreshment lounge with juice and snacks.',
              'Avoid heavy lifting or strenuous exercise for 24 hours.',
              'Keep the bandage dry for 4–5 hours and hydrate generously.',
            ],
          },
        ].map((card) => (
          <div
            key={card.stage}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm"
          >
            <h2 className="font-display font-bold text-lg text-[#D32F2F] mb-3">{card.stage}</h2>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-4">
              {card.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-display font-bold text-2xl">FAQ & Myths vs Facts</h2>
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-5 py-4 text-left font-display font-semibold text-sm sm:text-base flex items-center justify-between gap-4"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex items-center gap-2 text-[#D32F2F]">
        <ShieldCheck className="w-6 h-6" />
        <span className="font-semibold text-sm">About VitalDrop Network</span>
      </div>
      <h1 className="font-display font-bold text-3xl">Connecting Verified Blood Supply When Minutes Matter</h1>
      <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
        VitalDrop coordinates regional blood banks, hospital trauma units, and voluntary donors on a single transparent platform. Every listed bank undergoes license review, tracks batch-level expiry dates so expired units are automatically excluded, and supports atomic inter-bank stock transfers.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="font-display font-bold text-base">Zero-Waste Cold Chain</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
            Automatic 5-day expiry alerts help blood banks prioritize near-expiry units or rebalance reserves across partner clinics.
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="font-display font-bold text-base">Privacy-First Donor Matching</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
            Donor contact information is shared only when an eligible donor explicitly responds to a verified blood request.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { addToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
      });
      if (!res.ok) throw new Error('Failed to send message.');
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
      addToast('success', 'Message received by our coordination team.');
    } catch {
      addToast('error', 'Unable to send message right now.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex items-center gap-2 text-[#D32F2F]">
        <Mail className="w-5 h-5" />
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#222222] dark:text-white">
          Contact Support & Hospital Partnerships
        </h1>
      </div>
      {sent ? (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-6 flex items-center gap-3 text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <span className="text-sm font-medium">
            Thank you for reaching out. Our regional coordinator will follow up shortly.
          </span>
        </div>
      ) : (
        <form
          onSubmit={submit}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name / Hospital"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can we help?"
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <button
            type="submit"
            className="min-h-[44px] px-6 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-sm font-semibold"
          >
            Send Message
          </button>
        </form>
      )}
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#222222] dark:text-white">
        Privacy Policy
      </h1>
      <p>
        VitalDrop collects only the minimum health-readiness and contact details necessary to coordinate voluntary blood donations and verified hospital requests.
      </p>
      <p>
        Donor phone numbers are never publicly broadcast. They are revealed solely to the verified requester after an eligible donor actively responds to a specific blood request, or to the clinic where the donor books an appointment.
      </p>
      <p>
        Opt-in leaderboard entries display only your first name, city, blood group, and donation count. You may toggle availability or update your profile preferences at any time from your Donor Dashboard.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#222222] dark:text-white">
        Terms of Service
      </h1>
      <p>
        All blood donations through VitalDrop are strictly voluntary and non-remunerated. Commercial solicitation, paid donor brokering, or duplicate spam requests are strictly prohibited and subject to immediate suspension.
      </p>
      <p>
        Smart compatibility charts, eligibility quizzes, and AI assistant responses are informational tools and do not constitute clinical diagnosis or medical advice. Final donor eligibility is determined exclusively by licensed blood bank staff prior to collection.
      </p>
    </div>
  );
}

export function NotFoundPage() {
  const { navigate } = useApp();
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <div className="font-mono text-4xl font-bold text-[#D32F2F]">404</div>
      <h1 className="font-display font-bold text-2xl">Page Not Found</h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        The requested Blood Bank Network page could not be found.
      </p>
      <button
        type="button"
        onClick={() => navigate('home')}
        className="min-h-[44px] px-6 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
      >
        Return Home
      </button>
    </div>
  );
}
