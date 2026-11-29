import { useState } from 'react';
import { CheckCircle2, AlertTriangle, ArrowRightLeft, ClipboardCheck } from 'lucide-react';
import { BLOOD_GROUPS, type BloodGroup } from '../types/blood.ts';
import { COMPATIBILITY_MAP } from '../utils/bloodUtils.ts';
import { BloodGroupBadge } from '../components/BloodBadge.tsx';
import { useApp } from '../context/AppContext.tsx';

export function SmartToolsPage() {
  const { navigate } = useApp();
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup>('O-');

  // 6-question eligibility quiz state
  const [ageOk, setAgeOk] = useState<'yes' | 'no'>('yes');
  const [weightOk, setWeightOk] = useState<'yes' | 'no'>('yes');
  const [illnessRecent, setIllnessRecent] = useState<'no' | 'yes'>('no');
  const [tattooRecent, setTattooRecent] = useState<'no' | 'yes'>('no');
  const [travelRecent, setTravelRecent] = useState<'no' | 'yes'>('no');
  const [medicationActive, setMedicationActive] = useState<'no' | 'yes'>('no');
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const compat = COMPATIBILITY_MAP[selectedGroup];

  const deferReasons: string[] = [];
  if (ageOk === 'no') deferReasons.push('Donors must be between 18 and 65 years old.');
  if (weightOk === 'no') deferReasons.push('Minimum donor body weight is 50 kg (110 lbs).');
  if (illnessRecent === 'yes')
    deferReasons.push('Wait until at least 14 days after full recovery from fever, flu, or infection.');
  if (tattooRecent === 'yes')
    deferReasons.push('A 6-month deferral applies after a new tattoo or piercing for safety screening.');
  if (travelRecent === 'yes')
    deferReasons.push('Recent travel to malaria-endemic zones may require a 3–12 month deferral.');
  if (medicationActive === 'yes')
    deferReasons.push('Active antibiotics or certain prescription courses require waiting until completion.');

  const isQuizEligible = deferReasons.length === 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl">Smart Compatibility & Eligibility Tools</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Verify red blood cell compatibility across all 8 groups and check your readiness in under a minute.
        </p>
      </div>

      {/* Tool 1: Interactive Blood Compatibility Chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <ArrowRightLeft className="w-5 h-5 text-[#D32F2F]" />
          <h2 className="font-display font-bold text-xl">Interactive Blood Compatibility Chart</h2>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          Select a blood group to inspect who they can donate red cells to and receive from:
        </p>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 mb-6">
          {BLOOD_GROUPS.map((bg) => (
            <button
              key={bg}
              type="button"
              onClick={() => setSelectedGroup(bg)}
              className={`min-h-[48px] rounded-xl border font-display font-bold text-sm transition-all ${
                selectedGroup === bg
                  ? 'bg-[#D32F2F] text-white border-[#D32F2F] shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-[#D32F2F]'
              }`}
            >
              {bg}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-4 rounded-2xl bg-[#FDECEA]/60 dark:bg-red-950/30 border border-[#D32F2F]/25 p-5">
            <div className="flex items-center gap-3">
              <BloodGroupBadge group={selectedGroup} size="lg" />
              <div>
                <div className="text-xs font-semibold text-[#9A0007] dark:text-red-300">
                  Selected Blood Group
                </div>
                <div className="font-display font-bold text-xl">{selectedGroup}</div>
              </div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-4 leading-relaxed">
              {compat.summary}
            </p>
          </div>

          <div className="md:col-span-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-5">
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-3">
              Can Donate To ({compat.donateTo.length} groups)
            </div>
            <div className="flex flex-wrap gap-2">
              {compat.donateTo.map((g) => (
                <BloodGroupBadge key={g} group={g} size="sm" />
              ))}
            </div>
          </div>

          <div className="md:col-span-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3">
              Can Receive From ({compat.receiveFrom.length} groups)
            </div>
            <div className="flex flex-wrap gap-2">
              {compat.receiveFrom.map((g) => (
                <BloodGroupBadge key={g} group={g} size="sm" />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tool 2: 6-Question Eligibility Quiz */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <ClipboardCheck className="w-5 h-5 text-[#D32F2F]" />
          <h2 className="font-display font-bold text-xl">6-Question Donor Eligibility Quiz</h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
          Quick self-screening before visiting a clinic. Final screening is always performed by clinic staff.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              q: '1. Are you between 18 and 65 years old?',
              val: ageOk,
              setVal: setAgeOk,
              optA: ['yes', 'Yes (18–65)'],
              optB: ['no', 'No'],
            },
            {
              q: '2. Do you weigh at least 50 kg (110 lbs)?',
              val: weightOk,
              setVal: setWeightOk,
              optA: ['yes', 'Yes (50 kg+)'],
              optB: ['no', 'Under 50 kg'],
            },
            {
              q: '3. Have you had a fever, cold, or infection in the last 14 days?',
              val: illnessRecent,
              setVal: setIllnessRecent,
              optA: ['no', 'No, feeling healthy'],
              optB: ['yes', 'Yes, recently ill'],
            },
            {
              q: '4. Did you get a tattoo or body piercing in the last 6 months?',
              val: tattooRecent,
              setVal: setTattooRecent,
              optA: ['no', 'No'],
              optB: ['yes', 'Yes'],
            },
            {
              q: '5. Have you recently traveled to a malaria-endemic region?',
              val: travelRecent,
              setVal: setTravelRecent,
              optA: ['no', 'No'],
              optB: ['yes', 'Yes'],
            },
            {
              q: '6. Are you currently taking antibiotics or blood thinners?',
              val: medicationActive,
              setVal: setMedicationActive,
              optA: ['no', 'No'],
              optB: ['yes', 'Yes'],
            },
          ].map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
            >
              <div className="text-sm font-semibold">{item.q}</div>
              <div className="flex gap-2">
                {[item.optA, item.optB].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      item.setVal(val as any);
                      setQuizSubmitted(false);
                    }}
                    className={`flex-1 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                      item.val === val
                        ? 'bg-[#D32F2F] text-white border-[#D32F2F]'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setQuizSubmitted(true)}
            className="min-h-[44px] px-6 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white font-semibold text-sm transition-colors"
          >
            Check My Eligibility
          </button>
        </div>

        {quizSubmitted && (
          <div
            className={`mt-6 rounded-2xl border p-5 ${
              isQuizEligible
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-100'
                : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-100'
            }`}
          >
            <div className="flex items-start gap-3">
              {isQuizEligible ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-2">
                <h3 className="font-display font-bold text-lg">
                  {isQuizEligible
                    ? 'You appear eligible to donate!'
                    : 'Temporary deferral may apply'}
                </h3>
                {isQuizEligible ? (
                  <>
                    <p className="text-sm">
                      Tips before your visit: Hydrate well (500ml water), eat an iron-rich balanced meal 2 hours prior, and bring a valid photo ID.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('donate')}
                      className="mt-2 min-h-[40px] px-4 rounded-xl bg-[#D32F2F] text-white text-xs font-semibold"
                    >
                      Register as a Donor
                    </button>
                  </>
                ) : (
                  <ul className="list-disc pl-5 text-sm space-y-1">
                    {deferReasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
