import { jsPDF } from 'jspdf';
import type { BloodGroup } from '../types/blood.ts';

export const COMPATIBILITY_MAP: Record<
  BloodGroup,
  { donateTo: BloodGroup[]; receiveFrom: BloodGroup[]; summary: string }
> = {
  'O-': {
    donateTo: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-'],
    summary: 'Universal red cell donor. Safe for emergency transfusions across all blood types.',
  },
  'O+': {
    donateTo: ['O+', 'A+', 'B+', 'AB+'],
    receiveFrom: ['O-', 'O+'],
    summary: 'Most common positive blood type. Compatible with all Rh-positive recipients.',
  },
  'A-': {
    donateTo: ['A-', 'A+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'A-'],
    summary: 'Needed for A and AB patients and valuable for platelet donations.',
  },
  'A+': {
    donateTo: ['A+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+'],
    summary: 'Second most common blood group; high everyday hospital demand.',
  },
  'B-': {
    donateTo: ['B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'B-'],
    summary: 'Rare Rh-negative type crucial for B-negative and B-positive patients.',
  },
  'B+': {
    donateTo: ['B+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'B-', 'B+'],
    summary: 'Supports B-positive and AB-positive trauma and surgical transfusions.',
  },
  'AB-': {
    donateTo: ['AB-', 'AB+'],
    receiveFrom: ['O-', 'A-', 'B-', 'AB-'],
    summary: 'Rarest blood group; universal plasma donor for all blood types.',
  },
  'AB+': {
    donateTo: ['AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    summary: 'Universal red cell recipient and universal plasma donor.',
  },
};

export interface EligibilityResult {
  eligible: boolean;
  daysSinceLast: number | null;
  daysUntilEligible: number;
  nextEligibleDate: string | null;
  reasons: string[];
}

export function calculateEligibility(
  age: number,
  weight: number,
  lastDonationDate: string | null | undefined,
): EligibilityResult {
  const reasons: string[] = [];
  if (age < 18 || age > 65) {
    reasons.push('Age must be between 18 and 65 years.');
  }
  if (weight < 50) {
    reasons.push('Weight must be at least 50 kg.');
  }

  let daysSinceLast: number | null = null;
  let daysUntilEligible = 0;
  let nextEligibleDate: string | null = null;

  if (lastDonationDate && lastDonationDate.trim().length > 0) {
    const parsed = new Date(lastDonationDate);
    if (!Number.isNaN(parsed.getTime())) {
      const now = new Date();
      const diffMs = now.getTime() - parsed.getTime();
      daysSinceLast = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (daysSinceLast < 90) {
        daysUntilEligible = 90 - daysSinceLast;
        const nextDate = new Date(parsed.getTime() + 90 * 24 * 60 * 60 * 1000);
        nextEligibleDate = nextDate.toISOString().slice(0, 10);
        reasons.push(`Wait ${daysUntilEligible} more day(s) to complete the 90-day recovery window.`);
      }
    }
  }

  return {
    eligible: reasons.length === 0,
    daysSinceLast,
    daysUntilEligible,
    nextEligibleDate,
    reasons,
  };
}

export interface DonorBadge {
  id: string;
  label: string;
  description: string;
  unlocked: boolean;
  threshold: number;
}

export function computeDonorBadges(donationsCount: number): DonorBadge[] {
  return [
    {
      id: 'first_drop',
      label: 'First Drop',
      description: 'Completed 1st verified blood donation',
      unlocked: donationsCount >= 1,
      threshold: 1,
    },
    {
      id: 'three_donations',
      label: '3 Donations',
      description: 'Consistent contributor with 3 donations',
      unlocked: donationsCount >= 3,
      threshold: 3,
    },
    {
      id: 'five_donations',
      label: '5 Donations',
      description: 'Dedicated community donor (5 units)',
      unlocked: donationsCount >= 5,
      threshold: 5,
    },
    {
      id: 'ten_donations',
      label: '10 Donations',
      description: 'Milestone champion with 10 donations',
      unlocked: donationsCount >= 10,
      threshold: 10,
    },
    {
      id: 'life_saver',
      label: 'Life Saver',
      description: 'Impacted 15+ lives through donations',
      unlocked: donationsCount >= 5,
      threshold: 5,
    },
  ];
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function generateDonationCertificatePDF(params: {
  donorName: string;
  bloodGroup: BloodGroup;
  bankName: string;
  donatedAt: string;
  units: number;
  certificateCode: string;
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  // Subtle ivory backdrop and blood-red clinical border
  doc.setFillColor(253, 251, 251);
  doc.rect(0, 0, w, h, 'F');
  doc.setDrawColor(211, 47, 47);
  doc.setLineWidth(6);
  doc.rect(28, 28, w - 56, h - 56);
  doc.setDrawColor(154, 0, 7);
  doc.setLineWidth(1.5);
  doc.rect(40, 40, w - 80, h - 80);

  // Header
  doc.setTextColor(211, 47, 47);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('VITALDROP BLOOD BANK NETWORK', w / 2, 92, { align: 'center' });

  doc.setTextColor(34, 34, 34);
  doc.setFontSize(34);
  doc.text('Certificate of Blood Donation', w / 2, 145, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(15);
  doc.setTextColor(80, 80, 80);
  doc.text('With gratitude, this certificate recognizes the selfless contribution of', w / 2, 195, {
    align: 'center',
  });

  doc.setTextColor(154, 0, 7);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.text(params.donorName, w / 2, 245, { align: 'center' });

  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(1);
  doc.line(w / 2 - 180, 260, w / 2 + 180, 260);

  doc.setTextColor(45, 45, 45);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(15);
  doc.text(
    `For voluntarily donating ${params.units} unit(s) of ${params.bloodGroup} blood at ${params.bankName}`,
    w / 2,
    302,
    { align: 'center' },
  );
  doc.text(`Donation Date: ${params.donatedAt}`, w / 2, 330, { align: 'center' });

  // Blood group medallion
  doc.setFillColor(211, 47, 47);
  doc.circle(w / 2, 400, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(params.bloodGroup, w / 2, 408, { align: 'center' });

  // Footer
  doc.setTextColor(100, 100, 100);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Verification Code: ${params.certificateCode}`, 72, h - 76);
  doc.text('Every Drop Saves a Life — Verified Network Record', w - 72, h - 76, {
    align: 'right',
  });

  doc.save(`VitalDrop-Certificate-${params.certificateCode}.pdf`);
}
