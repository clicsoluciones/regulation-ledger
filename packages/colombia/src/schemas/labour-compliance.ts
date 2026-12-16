/**
 * The minimum labour compliance checklist published by the Colombian package.
 *
 * The checklist is a transcription of the regulatory table this repository
 * maintains in `docs/en/SPEC.md` section 1.3: the occupational-safety
 * documents the table records, the periodicity each one follows and the legal
 * framework each one belongs to. Every citation below is copied from that
 * table; the schema adds no requirement of its own and states no duty the
 * table does not state.
 */

import type { JsonSchema } from '@regulation-ledger/core';

/** Identifier of the labour compliance schema in the registry. */
export const LABOUR_COMPLIANCE_SCHEMA_ID = 'co.sst.labour-compliance';

/** Version of the labour compliance schema document. */
export const LABOUR_COMPLIANCE_SCHEMA_VERSION = '1.0.0';

/** One documented entry of the checklist catalogue. */
interface CatalogueEntry {
  /** Stable identifier of the document. */
  readonly documentId: string;
  /** Legal framework the document belongs to. */
  readonly legalBasis: readonly string[];
  /** Periodicity the document follows. */
  readonly periodicity: readonly string[];
}

/**
 * The documents the repository records, with the periodicity and the legal
 * framework the table of `docs/en/SPEC.md` section 1.3 gives for each one.
 */
const CATALOGUE: readonly CatalogueEntry[] = [
  {
    documentId: 'sst-policy',
    legalBasis: ['Res. 0312/2019 Art. 4'],
    periodicity: ['annual'],
  },
  {
    documentId: 'annual-work-plan',
    legalBasis: ['Res. 0312/2019 Art. 26'],
    periodicity: ['annual'],
  },
  {
    documentId: 'minimum-standards-self-assessment',
    legalBasis: ['Res. 0312/2019 Art. 26'],
    periodicity: ['annual'],
  },
  {
    documentId: 'legal-matrix',
    legalBasis: ['Decreto 1072/2015'],
    periodicity: ['continuous'],
  },
  {
    documentId: 'gtc-45-risk-matrix',
    legalBasis: ['GTC 45:2012'],
    periodicity: ['on-change'],
  },
  {
    documentId: 'occupational-medical-evaluation',
    legalBasis: ['Decreto 1072/2015'],
    periodicity: ['annual'],
  },
  {
    documentId: 'safety-inspections',
    legalBasis: ['Res. 0312/2019'],
    periodicity: ['by-risk-level'],
  },
  {
    documentId: 'fire-extinguisher-checks',
    legalBasis: ['NFPA'],
    periodicity: ['quarterly', 'semiannual'],
  },
  {
    documentId: 'internal-sg-sst-audit',
    legalBasis: ['Res. 0312/2019'],
    periodicity: ['annual'],
  },
  {
    documentId: 'training-sessions',
    legalBasis: ['Res. 0312/2019'],
    periodicity: ['annual'],
  },
  {
    documentId: 'copasst-conformation',
    legalBasis: ['Res. 1918/2009'],
    periodicity: ['annual'],
  },
  {
    documentId: 'accident-reports-furat',
    legalBasis: ['Res. 1401/2007'],
    periodicity: ['eventual'],
  },
  {
    documentId: 'emergency-plan',
    legalBasis: ['Decreto 1072/2015'],
    periodicity: ['annual'],
  },
];

/**
 * The periodicity vocabulary of the repository, taken from the form model of
 * `docs/en/SPEC.md` section 2.2 and completed with the three values the
 * periodicity table of section 1.3 uses and that vocabulary does not list.
 */
const PERIODICITIES = [
  'annual',
  'semiannual',
  'quarterly',
  'monthly',
  'eventual',
  'continuous',
  'on-change',
  'by-risk-level',
] as const;

/** One branch per catalogued document, pinning the legal basis of the document. */
const CATALOGUE_BRANCHES = CATALOGUE.map((entry) => ({
  properties: {
    documentId: { const: entry.documentId },
    legalBasis: { const: entry.legalBasis },
    periodicity: { enum: [...entry.periodicity] },
  },
  required: ['documentId', 'legalBasis', 'periodicity'],
}));

/**
 * The JSON Schema document of the labour compliance checklist.
 *
 * A checklist entry states which documented document the company holds, the
 * legal framework it belongs to and the evidence of it. The catalogue is
 * enforced: an entry that names a document the repository does not record
 * does not validate.
 */
export const labourComplianceJsonSchema: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://regulation-ledger.dev/schemas/co/sst/labour-compliance/1.0.0',
  title: 'Minimum labour compliance checklist (SG-SST)',
  description:
    'Checklist of the occupational-safety documents a company holds, with the periodicity and the legal framework the repository records for each one in docs/en/SPEC.md section 1.3. The catalogue is a transcription of that table and states no duty the table does not state.',
  'x-regulatory-source': 'docs/en/SPEC.md sections 1.2 and 1.3',
  type: 'object',
  required: ['company', 'checklist'],
  properties: {
    company: {
      type: 'object',
      additionalProperties: false,
      required: ['nit', 'sector', 'numEmployees', 'riskClass', 'jurisdiction'],
      properties: {
        nit: { type: 'string', minLength: 1 },
        sector: { type: 'string', minLength: 1 },
        numEmployees: { type: 'integer', minimum: 0 },
        riskClass: { type: 'string', enum: ['I', 'II', 'III', 'IV', 'V'] },
        jurisdiction: { const: 'CO' },
      },
    },
    checklist: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        required: ['documentId', 'title', 'periodicity', 'legalBasis', 'evidence'],
        properties: {
          documentId: {
            type: 'string',
            enum: CATALOGUE.map((entry) => entry.documentId),
          },
          title: { type: 'string', minLength: 1 },
          periodicity: { type: 'string', enum: [...PERIODICITIES] },
          legalBasis: {
            type: 'array',
            minItems: 1,
            items: { type: 'string', minLength: 1 },
          },
          evidence: {
            type: 'object',
            additionalProperties: false,
            required: ['reference', 'issuedOn'],
            properties: {
              reference: { type: 'string', minLength: 1 },
              issuedOn: { type: 'string', format: 'date' },
              expiresOn: { type: 'string', format: 'date' },
            },
          },
          notes: { type: 'string' },
        },
        oneOf: CATALOGUE_BRANCHES,
        unevaluatedProperties: false,
      },
    },
    recordedAt: { type: 'string', format: 'date-time' },
  },
  unevaluatedProperties: false,
};
