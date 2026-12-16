/**
 * The personal data handling record published by the Colombian package.
 *
 * The repository names Colombian Law 1581 as the norm that makes the
 * occupational-safety compliance data sensitive (`docs/en/SPEC.md` section
 * 5.4) and models the records that hold it (`docs/en/architecture.md`:
 * `EvidenceRecord` and `LegalConstant`). It holds no enumeration of the
 * duties the norm sets.
 *
 * This schema therefore records what a company declares about the personal
 * data it processes: the data domains the repository uses, the purposes, the
 * data subject and data categories the company declares, where the data lives
 * and the norm the company relies on. It states no statutory duty, no
 * deadline and no article-level requirement, because the repository contains
 * none to copy. The norm itself remains the only source of legal duty.
 */

import type { JsonSchema } from '@regulation-ledger/core';

/** Identifier of the personal data handling schema in the registry. */
export const DATA_PROTECTION_SCHEMA_ID = 'co.data-protection.ley-1581';

/** Version of the personal data handling schema document. */
export const DATA_PROTECTION_SCHEMA_VERSION = '1.0.0';

/**
 * The JSON Schema document of the personal data handling record.
 *
 * The record is what a company keeps about the personal data it processes.
 * The data domains are the ones the repository uses for its records and the
 * processing location is the distinction the repository draws between data
 * kept on the customer's host and data handed to a provider.
 */
export const dataProtectionJsonSchema: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://regulation-ledger.dev/schemas/co/data-protection/ley-1581/1.0.0',
  title: 'Personal data handling record (Colombian Law 1581, Habeas Data)',
  description:
    'Record of the declarations a company makes about the personal data it processes under Colombian Law 1581 (Habeas Data). The schema describes the record the company keeps, not the duties the norm sets: it reproduces no statutory duty, deadline or article-level requirement, because the repository holds no enumeration of them. The norm remains the only source of legal duty.',
  'x-regulatory-source': 'docs/en/SPEC.md section 5.4 and docs/en/architecture.md',
  type: 'object',
  additionalProperties: false,
  required: ['controller', 'processingActivities'],
  properties: {
    controller: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'jurisdiction'],
      properties: {
        name: { type: 'string', minLength: 1 },
        nit: { type: 'string', minLength: 1 },
        jurisdiction: { const: 'CO' },
      },
    },
    processingActivities: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'activityId',
          'domain',
          'purpose',
          'dataSubjectCategories',
          'personalDataCategories',
          'processingLocation',
          'legalBasis',
          'controls',
        ],
        properties: {
          activityId: { type: 'string', minLength: 1 },
          domain: { type: 'string', enum: ['sst.colombia', 'tax.colombia'] },
          purpose: { type: 'string', minLength: 1 },
          dataSubjectCategories: {
            type: 'array',
            minItems: 1,
            items: { type: 'string', minLength: 1 },
          },
          personalDataCategories: {
            type: 'array',
            minItems: 1,
            items: { type: 'string', minLength: 1 },
          },
          processingLocation: { type: 'string', enum: ['on-premise', 'cloud'] },
          legalBasis: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['normTitle'],
              properties: {
                normTitle: { const: 'Ley 1581' },
                article: { type: 'string' },
                sourceUrl: { type: 'string', format: 'uri' },
              },
            },
          },
          controls: {
            type: 'array',
            minItems: 1,
            items: { type: 'string', minLength: 1 },
          },
          recordedAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
};
