/* Document categories shown on the dashboard.

   The backend exposes a single corpus ("clinical-ops") and does NOT support a
   docType filter on /api/ask — so categories are an honest, client-side LENS
   over the same real corpus. Each category:
     • maps to one or more real docTypes that exist in the fixtures,
     • carries category-relevant example questions that the mock answerer can
       actually answer (so demo visitors click working ones),
     • is purely a label/scope passed to /ask — we never fabricate answers and
       never change apps/api.

   docTypes present in the corpus: policy, payer_criteria, prior_auth, sop,
   patient_record. */

import type { DocumentMeta } from '../api';

export interface ExampleQuestion {
  text: string;
  /* abstain:true marks a question that the corpus honestly cannot answer —
     surfaced so visitors can see the abstention behaviour on purpose. */
  abstain?: boolean;
}

export interface Category {
  id: string;
  label: string;
  blurb: string;
  /* docTypes (from the real corpus) this category represents */
  docTypes: string[];
  examples: ExampleQuestion[];
}

export const CATEGORIES: Category[] = [
  {
    id: 'guidelines',
    label: 'Clinical Guidelines',
    blurb: 'Imaging policies and evidence-based authorization criteria.',
    docTypes: ['policy', 'prior_auth'],
    examples: [
      { text: 'What are the criteria for authorizing lumbar spine MRI?' },
      { text: 'What is the appeal deadline after a prior authorization denial?' },
    ],
  },
  {
    id: 'payer',
    label: 'Payer Policies & Prior-Auth',
    blurb: 'Payer prior-authorization rules, referrals, and claim timelines.',
    docTypes: ['payer_criteria'],
    examples: [
      { text: 'Does BlueCross Meridian require a PCP referral for out-of-network MRI?' },
      { text: 'What is the timely filing window for BlueCross Meridian claims?' },
    ],
  },
  {
    id: 'sops',
    label: 'SOPs & Care Pathways',
    blurb: 'Standard operating procedures for care coordination.',
    docTypes: ['sop'],
    examples: [
      { text: 'How long does the care coordinator have to notify the ordering provider after a PA denial?' },
      { text: 'What is the appeal deadline after a prior authorization denial?' },
    ],
  },
  {
    id: 'records',
    label: 'Patient Records',
    blurb: 'Synthetic patient records — no real PHI.',
    docTypes: ['patient_record'],
    examples: [
      { text: 'What does HIPAA say about prior authorization timelines?', abstain: true },
    ],
  },
];

export function categoryById(id: string | null | undefined): Category | undefined {
  if (!id) return undefined;
  return CATEGORIES.find((c) => c.id === id);
}

/* Count of real documents in the corpus that belong to a category. */
export function countForCategory(cat: Category, docs: DocumentMeta[]): number {
  return docs.filter((d) => cat.docTypes.includes(d.docType)).length;
}

/* A flat list of working example questions across all categories, plus the
   one honest abstention — used on the dashboard "recent questions" rail. */
export const SAMPLE_QUESTIONS: ExampleQuestion[] = [
  { text: 'What are the criteria for authorizing lumbar spine MRI?' },
  { text: 'Does BlueCross Meridian require a PCP referral for out-of-network MRI?' },
  { text: 'How long does the care coordinator have to notify the ordering provider after a PA denial?' },
  { text: 'What is the timely filing window for BlueCross Meridian claims?' },
  { text: 'What does HIPAA say about prior authorization timelines?', abstain: true },
];
