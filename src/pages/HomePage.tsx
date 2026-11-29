import { useEffect, useState } from 'react';
import {
  Search,
  HeartHandshake,
  Siren,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  MapPin,
  ShieldCheck,
  Quote,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BLOOD_GROUPS, type CampEvent } from '../types/blood.ts';
import { BloodGroupBadge, StatusChip } from '../components/BloodBadge.tsx';

function AnimatedCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const duration = 650;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setDisplay(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className="tabular-nums">{display.toLocaleString()}</span>;
}

const TESTIMONIALS = [
  {
    name: 'Dr. Kavita Rao',
    role: 'Medical Director, City Medical Center Blood Bank',
    quote:
      'Having real-time batch expiry alerts and inter-bank transfers cut our O- emergency turnaround time from 90 minutes to under 22 minutes.',
  },
  {
    name: 'Aarav Sharma',
    role: '11-Time Verified O- Donor, Mumbai',
    quote:
      'Whenever an urgent match appears nearby, I get an immediate alert, confirm my availability in one tap, and download my verified certificate right after.',
  },
  {
    name: 'Priya Nair',
    role: 'Regular Donor & Camp Volunteer, Bengaluru',
    quote:
      'The eligibility countdown and compatibility guide helped me plan my quarterly donations and bring four colleagues to our last tech park camp.',
  },
];

export function HomePage() {
  const {
    t,
    navigate,
    stats,
    requests,
    setSelectedBloodGroupFilter,
    setEmergencyModalOpen,
    user,
    setAuthModalOpen,
  } = useApp();

  const [events, setEvents] = useState<CampEvent[]>([]);
  const [reqIndex, setReqIndex] = useState(0);
  const [testiIndex, setTestiIndex] = useState(0);

  useEffect(() => {
    fetch('/api/events')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setEvents(data);
      })
      .catch(() => {});
  }, []);

  const urgentRequests = requests.filter((r) => r.status === 'open').slice(0, 6);

  return (
    <div className="space-y-16 pb-8">
      {/* Hero Section */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-[#D32F2F] mb-3">
              Verified National Blood Bank & Donor Network
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#222222] dark:text-white leading-tight [text-wrap:balance]">
              {t('heroTitle')}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {t('heroSubtitle')}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('find')}
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#D32F2F] hover:bg-[#9A0007] text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                <span>{t('findBloodCta')}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('donate')}
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-[#D32F2F] text-[#222222] dark:text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <HeartHandshake className="w-4 h-4 text-[#D32F2F]" />
                <span>{t('becomeDonorCta')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setAuthModalOpen(true);
                  } else {
                    setEmergencyModalOpen(true);
                  }
                }}
                className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#FDECEA] dark:bg-red-950/60 border border-[#D32F2F]/50 text-[#9A0007] dark:text-red-200 font-bold text-sm inline-flex items-center gap-2 hover:bg-[#D32F2F] hover:text-white transition-colors whitespace-nowrap animate-pulse"
              >
                <Siren className="w-4 h-4" />
                <span>{t('emergencyCta')}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#FDECEA] dark:bg-slate-800">
              <img
                src="/src/assets/images/hero_blood_donation_1795932355938.jpg"
                alt="Blood donor resting comfortably at a verified VitalDrop donation clinic"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <div className="text-xs font-medium text-white/85">24/7 Cold-Chain Verified</div>
                <div className="font-display font-bold text-base sm:text-lg mt-0.5">
                  Real-time blood group matching across partner hospitals
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Animated Network Counters */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: t('statsDonations'), value: stats?.totalDonations ?? 1168 },
              { label: t('statsFulfilled'), value: stats?.requestsFulfilled ?? 313 },
              { label: t('statsBanks'), value: stats?.activeBanks ?? 5 },
              { label: t('statsUnits'), value: stats?.totalUnitsAvailable ?? 285 },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-[#FAFAFA] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 p-5"
              >
                <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#D32F2F] tabular-nums">
                  <AnimatedCounter value={item.value} />
                </div>
                <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8-Tile Blood Group Quick-Select */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl text-[#222222] dark:text-white">
              {t('quickSelectTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Tap a blood group to view verified banks with available units right now.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('tools')}
            className="text-sm font-semibold text-[#D32F2F] hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
          >
            <span>Compatibility Chart</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {BLOOD_GROUPS.map((bg) => {
            const totalUnits =
              stats?.stockByGroup.find((s) => s.group === bg)?.units ?? 0;
            return (
              <button
                key={bg}
                type="button"
                onClick={() => {
                  setSelectedBloodGroupFilter(bg);
                  navigate('find');
                }}
                className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#D32F2F] p-4 text-center shadow-sm transition-all"
              >
                <div className="flex justify-center">
                  <BloodGroupBadge group={bg} size="md" />
                </div>
                <div className="mt-3 text-sm font-bold text-[#222222] dark:text-white tabular-nums">
                  {totalUnits} units
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 group-hover:text-[#D32F2F] mt-0.5">
                  Search banks
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* How It Works (3 Steps) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="font-display font-bold text-2xl text-[#222222] dark:text-white mb-6">
          {t('howItWorksTitle')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { num: '01', title: t('step1Title'), desc: t('step1Desc') },
            { num: '02', title: t('step2Title'), desc: t('step2Desc') },
            { num: '03', title: t('step3Title'), desc: t('step3Desc') },
          ].map((step) => (
            <div
              key={step.num}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm"
            >
              <div className="font-mono text-sm font-bold text-[#D32F2F]">{step.num}</div>
              <h3 className="font-display font-bold text-lg mt-2 text-[#222222] dark:text-white">
                {step.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Urgent Requests Carousel */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl text-[#222222] dark:text-white">
              {t('urgentRequestsTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Active hospital requests prioritized by clinical urgency.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReqIndex((prev) => Math.max(0, prev - 1))}
              disabled={reqIndex === 0}
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center disabled:opacity-40"
              aria-label="Previous request"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setReqIndex((prev) =>
                  urgentRequests.length > 1 ? (prev + 1) % urgentRequests.length : 0,
                )
              }
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center"
              aria-label="Next request"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('requests')}
              className="min-h-[40px] px-3.5 rounded-xl text-sm font-semibold text-[#D32F2F] hover:bg-[#FDECEA] dark:hover:bg-red-950/30 whitespace-nowrap"
            >
              View All
            </button>
          </div>
        </div>

        {urgentRequests.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
            No open blood requests right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {urgentRequests.slice(reqIndex, reqIndex + 3).map((req) => (
              <div
                key={req.id}
                className={`rounded-2xl border p-5 shadow-sm transition-colors ${
                  req.urgency === 'emergency'
                    ? 'bg-[#FDECEA]/70 border-[#D32F2F]/40 dark:bg-red-950/30 dark:border-red-800/60'
                    : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <BloodGroupBadge group={req.bloodGroup} />
                  <StatusChip kind={req.urgency === 'emergency' ? 'emergency' : 'urgent'} />
                </div>
                <h3 className="font-display font-bold text-lg mt-4 text-[#222222] dark:text-white">
                  {req.patientName}
                </h3>
                <div className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  {req.hospital} · {req.city}
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-[#222222] dark:text-slate-200 tabular-nums">
                    {req.units} unit(s) needed
                  </span>
                  <span className="tabular-nums">{req.responseCount} responder(s)</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('request-detail', req.id)}
                  className="mt-4 w-full min-h-[42px] rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-sm font-semibold transition-colors"
                >
                  View & Respond
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Donation Camps */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl text-[#222222] dark:text-white">
              {t('upcomingEventsTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Walk-in community drives hosted with partner clinics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('events')}
            className="text-sm font-semibold text-[#D32F2F] hover:underline whitespace-nowrap"
          >
            All Events
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {events.slice(0, 3).map((ev) => (
            <div
              key={ev.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col"
            >
              <div className="h-44 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <img
                  src={ev.imageUrl}
                  alt={ev.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <CalendarDays className="w-3.5 h-3.5 text-[#D32F2F]" />
                    <span>{ev.eventDate}</span>
                    <span>·</span>
                    <span>{ev.city}</span>
                  </div>
                  <h3 className="font-display font-bold text-base mt-2 text-[#222222] dark:text-white">
                    {ev.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ev.venue}</span>
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-500 tabular-nums">
                    {ev.rsvpCount} attending
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('events')}
                    className="text-xs font-semibold text-[#D32F2F] hover:underline"
                  >
                    Details & RSVP
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials Slider */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#D32F2F]" />
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#222222] dark:text-white">
                {t('testimonialsTitle')}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {TESTIMONIALS.map((item, idx) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setTestiIndex(idx)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                    testiIndex === idx
                      ? 'bg-[#D32F2F] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  0{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-4">
            <Quote className="w-8 h-8 text-[#D32F2F]/30 shrink-0 hidden sm:block" />
            <div>
              <p className="text-base sm:text-lg text-[#222222] dark:text-slate-100 leading-relaxed">
                “{TESTIMONIALS[testiIndex].quote}”
              </p>
              <div className="mt-4 text-sm font-bold text-[#222222] dark:text-white">
                {TESTIMONIALS[testiIndex].name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {TESTIMONIALS[testiIndex].role}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
