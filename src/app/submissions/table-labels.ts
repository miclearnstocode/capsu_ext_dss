export const SUBMISSION_TABLE_LABELS = [
  {
    name: "extension_programs",
    label: "List of Extension Program",
    description: "Record program dates, descriptions, and status.",
  },
  {
    name: "trainings",
    label: "Data on Trainings/ Extension",
    description: "Record training details, participants, ratings, and supporting documents.",
  },
  {
    name: "extension_projects",
    label: "Linkages",
    description: "Document extension projects and their partner agencies.",
  },
  {
    name: "advisory_services",
    label: "Advisory",
    description: "Track clients served and advisory service feedback.",
  },
  {
    name: "faculty_involvement",
    label: "Faculty Involvement",
    description: "Log faculty competencies and extension hours.",
  },
  {
    name: "extension_publications",
    label: "IEC Materials",
    description: "Record materials, authors, and publication or use status.",
  },
  {
    name: "seminars_attended",
    label: "Training & Seminars",
    description: "Log sessions attended, participants, and venues.",
  },
  {
    name: "awards_recognitions",
    label: "Awards",
    description: "Record awards, recipients, and awarding organizations.",
  },
  {
    name: "student_involvement",
    label: "Students Involvement",
    description: "Log student skills and hours spent on extension work.",
  },
  {
    name: "adopters_engaged",
    label: "Adopters",
    description: "Track adopters, related training, and enterprise income.",
  },
  {
    name: "viable_demo_projects",
    label: "Viable Demo Project",
    description: "Record demo projects and their rates of return.",
  },
] as const;

export function cellValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "1" : "0";
  return String(value);
}

export function friendlyLabel(column: string) {
  const knownLabels: Record<string, string> = {
    quarter_id: "Quarter",
    decision_status: "Review status",
    is_profitable_enterprise: "Profitable enterprise",
    is_utilized: "Used in extension work",
    is_published: "Published",
    net_income: "Net income",
    num_partner_agencies: "No. of Partner Agencies",
    support_link: "Link to Support",
    irr: "Internal rate of return",
    drive_view_url: "Supporting attachment",
  };
  if (knownLabels[column]) return knownLabels[column];
  return column
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function isExternalAttachment(path: string) {
  return /^https?:\/\//i.test(path);
}
