import { CheckCircle2, AlertTriangle, ShieldCheck, Siren, Clock } from 'lucide-react';
import { BLOOD_GROUPS, type BloodGroup } from '../types/blood.ts';

export function BloodGroupBadge({
  group,
  size = 'md',
}: {
  group: BloodGroup | string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm'
      ? 'w-9 h-9 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-lg'
        : 'w-11 h-11 text-sm';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#D32F2F] font-display font-bold text-white shadow-sm tabular-nums ${dims}`}
      aria-label={`Blood group ${group}`}
    >
      {group}
    </span>
  );
}

export type StatusKind =
  | 'urgent'
  | 'emergency'
  | 'eligible'
  | 'verified'
  | 'low_stock'
  | 'expiring_soon'
  | 'fulfilled';

export function StatusChip({ kind, label }: { kind: StatusKind; label?: string }) {
  const config: Record<
    StatusKind,
    { text: string; classes: string; Icon: typeof CheckCircle2 }
  > = {
    emergency: {
      text: label || 'Emergency',
      classes:
        'bg-[#FDECEA] text-[#9A0007] border border-[#D32F2F]/40 dark:bg-red-950/60 dark:text-red-200 dark:border-red-700/50',
      Icon: Siren,
    },
    urgent: {
      text: label || 'Urgent',
      classes:
        'bg-amber-50 text-amber-800 border border-amber-300/70 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700/50',
      Icon: AlertTriangle,
    },
    eligible: {
      text: label || 'Eligible',
      classes:
        'bg-emerald-50 text-emerald-800 border border-emerald-300/70 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-700/50',
      Icon: CheckCircle2,
    },
    verified: {
      text: label || 'Verified',
      classes:
        'bg-emerald-50 text-emerald-800 border border-emerald-300/70 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-700/50',
      Icon: ShieldCheck,
    },
    low_stock: {
      text: label || 'Low stock',
      classes:
        'bg-amber-50 text-amber-800 border border-amber-300/70 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700/50',
      Icon: AlertTriangle,
    },
    expiring_soon: {
      text: label || 'Expiring soon',
      classes:
        'bg-amber-50 text-amber-900 border border-amber-400/70 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700/60',
      Icon: Clock,
    },
    fulfilled: {
      text: label || 'Fulfilled',
      classes:
        'bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
      Icon: CheckCircle2,
    },
  };

  const { text, classes, Icon } = config[kind];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{text}</span>
    </span>
  );
}

export function StockGrid({ stockByGroup }: { stockByGroup: Record<BloodGroup, number> }) {
  return (
    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
      {BLOOD_GROUPS.map((g) => {
        const units = stockByGroup[g] ?? 0;
        const level =
          units >= 10
            ? {
                box: 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200',
                bar: 'bg-emerald-600',
                stateLabel: 'OK',
              }
            : units >= 1
              ? {
                  box: 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200',
                  bar: 'bg-amber-500',
                  stateLabel: 'Low',
                }
              : {
                  box: 'border-red-200 bg-[#FDECEA] text-[#9A0007] dark:border-red-800/70 dark:bg-red-950/50 dark:text-red-200',
                  bar: 'bg-[#D32F2F]',
                  stateLabel: '0',
                };
        return (
          <div
            key={g}
            className={`rounded-xl border p-2 text-center transition-colors ${level.box}`}
            title={`${g}: ${units} units (${level.stateLabel})`}
          >
            <div className="text-xs font-bold">{g}</div>
            <div className="text-base font-bold tabular-nums leading-tight mt-0.5">{units}</div>
            <div className="mt-1 h-1 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full ${level.bar}`}
                style={{ width: `${Math.min(100, Math.max(units > 0 ? 15 : 0, units * 4))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
