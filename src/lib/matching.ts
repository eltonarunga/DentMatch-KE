export interface MatchableDentist {
  id: string;
  specialty: string;
  location: string;
  isVerified: boolean;
  isVisible: boolean;
  status: string;
  locumDailyRate: number;
  permanentMonthlyRate: number;
  equipment: string[];
  rating: number;
}

export interface MatchableJob {
  specialty: string;
  location: string;
  positionType: 'locum' | 'permanent';
  salaryMin: number;
  salaryMax: number;
  equipment: string[];
}

export interface RankedMatch {
  dentistId: string;
  score: number;
  rank: number;
  rationale: string;
}

function overlapCount(left: string[], right: string[]): number {
  const rightSet = new Set(right.map((item) => item.toLowerCase()));
  return left.filter((item) => rightSet.has(item.toLowerCase())).length;
}

export function scoreDentistForJob(dentist: MatchableDentist, job: MatchableJob): RankedMatch {
  let score = 0;
  const reasons: string[] = [];

  if (dentist.specialty.toLowerCase() === job.specialty.toLowerCase()) {
    score += 0.35;
    reasons.push('specialty match');
  } else if (dentist.specialty.toLowerCase().includes(job.specialty.toLowerCase())) {
    score += 0.15;
    reasons.push('related specialty');
  }

  if (dentist.location.toLowerCase().includes(job.location.toLowerCase()) ||
      job.location.toLowerCase().includes(dentist.location.toLowerCase())) {
    score += 0.25;
    reasons.push('county match');
  }

  if (dentist.isVerified) {
    score += 0.15;
    reasons.push('KMPDC verified');
  }

  if (dentist.status === 'Available') {
    score += 0.1;
    reasons.push('available');
  }

  const rate = job.positionType === 'locum' ? dentist.locumDailyRate : dentist.permanentMonthlyRate;
  if (rate >= job.salaryMin && rate <= job.salaryMax) {
    score += 0.1;
    reasons.push('rate within budget');
  }

  const equipmentHits = overlapCount(dentist.equipment, job.equipment);
  if (job.equipment.length > 0 && equipmentHits > 0) {
    score += Math.min(0.1, equipmentHits * 0.04);
    reasons.push('equipment overlap');
  }

  score += Math.min(0.05, Math.max(0, dentist.rating - 4) * 0.05);

  return {
    dentistId: dentist.id,
    score: Number(Math.min(1, score).toFixed(4)),
    rank: 0,
    rationale: reasons.join(', ') || 'partial profile overlap',
  };
}

export function rankDentistsForJob(dentists: MatchableDentist[], job: MatchableJob): RankedMatch[] {
  return dentists
    .filter((dentist) => dentist.isVisible)
    .map((dentist) => scoreDentistForJob(dentist, job))
    .sort((a, b) => b.score - a.score || a.dentistId.localeCompare(b.dentistId))
    .map((match, index) => ({ ...match, rank: index + 1 }));
}
