export type Quarter = { id: number; year: number; quarter: number };
export type QuarterOption = Quarter | { id: number; label: string };

export function quarterOptionLabel(option: Omit<Quarter, "id"> | { label: string }) {
  return "label" in option ? option.label : `Q${option.quarter} ${option.year}`;
}

export type SurveySummary = {
  counts: number[];
  responses: number;
  average: number | null;
  good_or_better: number;
  good_or_better_percent: number | null;
};

export type ReportTotals = {
  submitted: number;
  pending: number;
  hold: number;
  approved: number;
  rejected: number;
  supporting_documents: number;
  training_days: number;
  trainees: number;
  weighted_trainees: number;
  surveyed: number;
  quality: SurveySummary;
  timeliness: SurveySummary;
};

export type ReportActivity = {
  form_id: number;
  campus: string;
  training: string;
  venue: string | null;
  date_from: string | null;
  date_to: string | null;
  duration: number | null;
  duration_weight: number | null;
  num_persons_trained: number | null;
  num_trainees_surveyed: number | null;
  weighted_trainees: number | null;
  support_file_path: string | null;
  attachment_available?: boolean;
} & Record<`${"quality" | "timeliness"}_${1 | 2 | 3 | 4 | 5}`, number | null>;

export type CampusMonitoring = {
  campus_id?: number;
  campus: string;
  reported_campuses?: number;
} & Record<string, string | number | null>;

export type TrainingReport = {
  quarter: QuarterOption | null;
  scope: string;
  totals: ReportTotals;
  campuses: ({ id: number; campus: string } & ReportTotals)[];
  activities: ReportActivity[];
  monitoring: CampusMonitoring[];
  university_monitoring: CampusMonitoring | null;
  history: ((Omit<Quarter, "id"> | { id: number; label: string }) & { approved: number })[];
};

export type CesoBarQuarter = {
  quarter_number: 1 | 2 | 3 | 4;
  label: string;
  has_partnerships: boolean;
  has_trainees: boolean;
  active_partnerships: number | null;
  weighted_trainees: number | null;
};

export type CesoBarExtensionProgram = {
  submission_id: number;
  program_name: string;
  quarter_id: number;
  quarter_number: 1 | 2 | 3 | 4 | null;
  status: string | null;
  campus_id: number;
  campus: string;
};

export type CesoBarReport = {
  year: number;
  scope: string;
  quarters: CesoBarQuarter[];
  extension_programs: CesoBarExtensionProgram[];
};
