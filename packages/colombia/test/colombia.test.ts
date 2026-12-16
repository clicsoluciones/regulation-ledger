import { describe, expect, it } from 'vitest';

import {
  CORE_PACKAGE_NAME,
  corePackage,
  createSchemaRegistry,
  filterApplicableSchemas,
} from '@regulation-ledger/core';
import type {
  JsonSchema,
  PymeProfile,
  SchemaDefinition,
  SchemaRegistry,
} from '@regulation-ledger/core';
import * as coreViaSource from '../../core/src/index.js';

import {
  COLOMBIA_PACKAGE_NAME,
  COLOMBIA_REGISTRY_ID,
  COLOMBIA_REGISTRY_VERSION,
  colombiaPackage,
  colombiaRegistry,
  detectColombiaBreakingChanges,
} from '../src/index.js';

/** One documented entry of the labour compliance catalogue. */
interface CatalogueEntry {
  documentId: string;
  legalBasis: readonly string[];
  periodicity: readonly string[];
}

/**
 * Narrows an unknown value to a plain object, so the schema document can be
 * read without casting.
 */
function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Reads the string entries of an unknown array value. */
function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];
}

/** Reads the catalogue the labour compliance schema publishes. */
function readCatalogue(schema: JsonSchema): CatalogueEntry[] {
  const items = asRecord(asRecord(schema.properties?.['checklist'])['items']);
  const branches = Array.isArray(items['oneOf']) ? items['oneOf'] : [];

  return branches.map((branch) => {
    const properties = asRecord(asRecord(branch)['properties']);

    return {
      documentId: String(asRecord(properties['documentId'])['const'] ?? ''),
      legalBasis: asStringArray(asRecord(properties['legalBasis'])['const']),
      periodicity: asStringArray(asRecord(properties['periodicity'])['enum']),
    };
  });
}

/** Reads the document identifiers the labour compliance schema accepts. */
function readDocumentIdEnum(schema: JsonSchema): string[] {
  const items = asRecord(asRecord(schema.properties?.['checklist'])['items']);
  const properties = asRecord(asRecord(items['properties'])['documentId']);

  return asStringArray(properties['enum']);
}

/** Returns the published schema under `id`, failing the test when it is gone. */
function publishedSchema(id: string): SchemaDefinition {
  const schema = colombiaRegistry.schemas.find((entry) => entry.id === id);

  if (schema === undefined) {
    throw new Error(`the release does not publish "${id}"`);
  }

  return schema;
}

const labourSchema = publishedSchema('co.sst.labour-compliance');
const dataProtectionSchema = publishedSchema('co.data-protection.ley-1581');

/**
 * The catalogue the repository itself records: the documents listed in the
 * periodicity and legal framework table of `docs/en/SPEC.md` section 1.3.
 */
const expectedCatalogue: CatalogueEntry[] = [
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

const pymeProfile: PymeProfile = {
  sector: '4711',
  numEmployees: 10,
  riskClass: 'II',
  jurisdiction: 'CO',
};

describe('colombia package foundation', () => {
  it('exposes the scoped workspace package name', () => {
    expect(COLOMBIA_PACKAGE_NAME).toBe('@regulation-ledger/colombia');
    expect(colombiaPackage.name).toBe(COLOMBIA_PACKAGE_NAME);
  });

  it('depends on the core workspace package', () => {
    expect(colombiaPackage.dependsOn.map((dependency) => dependency.name)).toEqual([
      CORE_PACKAGE_NAME,
    ]);
    expect(colombiaPackage.dependsOn[0]).toBe(corePackage);
    expect(corePackage).toBe(coreViaSource.corePackage);
  });

  it('freezes the package descriptor and its entry point list', () => {
    expect(Object.isFrozen(colombiaPackage)).toBe(true);
    expect(Object.isFrozen(colombiaPackage.entryPoints)).toBe(true);
  });

  it('advertises exactly the entry points the package exports', async () => {
    const module = await import('../src/index.js');

    expect(Object.keys(module).sort()).toEqual([...colombiaPackage.entryPoints].sort());

    for (const entryPoint of colombiaPackage.entryPoints) {
      expect(module).toHaveProperty(entryPoint);
    }
  });
});

describe('colombia registry release', () => {
  it('publishes the release under the v1.0.0 version', () => {
    expect(COLOMBIA_REGISTRY_VERSION).toBe('1.0.0');
    expect(colombiaRegistry.version).toBe('1.0.0');
    expect(colombiaRegistry.id).toBe(COLOMBIA_REGISTRY_ID);
  });

  it('publishes the two example schemas of the release', () => {
    expect(colombiaRegistry.schemas.map((schema) => schema.id)).toEqual([
      'co.sst.labour-compliance',
      'co.data-protection.ley-1581',
    ]);
  });

  it('freezes the release and every schema it holds', () => {
    expect(Object.isFrozen(colombiaRegistry)).toBe(true);
    expect(Object.isFrozen(colombiaRegistry.schemas)).toBe(true);
    expect(Object.isFrozen(colombiaRegistry.schemas[0])).toBe(true);
    expect(Object.isFrozen(colombiaRegistry.schemas[0]?.applicability)).toBe(true);
  });

  it('scopes both schemas to Colombia and to the small PyME band', () => {
    for (const schema of colombiaRegistry.schemas) {
      expect(schema.applicability.jurisdiction).toBe('CO');
      expect(schema.applicability.minEmployees).toBe(5);
      expect(schema.applicability.maxEmployees).toBe(20);
      expect(schema.applicability.sectors).toEqual(['ALL']);
    }
  });

  it('publishes the labour compliance catalogue the repository records', () => {
    expect(readCatalogue(labourSchema.jsonSchema)).toEqual(expectedCatalogue);
  });

  it('accepts exactly the catalogued documents on the checklist', () => {
    expect(readDocumentIdEnum(labourSchema.jsonSchema)).toEqual(
      expectedCatalogue.map((entry) => entry.documentId),
    );
  });

  it('cites no article the repository does not record', () => {
    const articleCitations = new Set<string>();

    for (const entry of readCatalogue(labourSchema.jsonSchema)) {
      for (const citation of entry.legalBasis) {
        if (/Art\.\s*\d/.test(citation)) {
          articleCitations.add(citation);
        }
      }
    }

    expect([...articleCitations].sort()).toEqual([
      'Res. 0312/2019 Art. 26',
      'Res. 0312/2019 Art. 4',
    ]);
    expect(JSON.stringify(dataProtectionSchema.jsonSchema)).not.toMatch(/Art\.\s*\d/);
    expect(JSON.stringify(dataProtectionSchema.jsonSchema)).toContain('Ley 1581');
  });

  it('records the personal data declarations without stating legal duties', () => {
    const processing = asRecord(
      asRecord(dataProtectionSchema.jsonSchema.properties?.['processingActivities'])['items'],
    );

    expect(asStringArray(processing['required'])).toEqual([
      'activityId',
      'domain',
      'purpose',
      'dataSubjectCategories',
      'personalDataCategories',
      'processingLocation',
      'legalBasis',
      'controls',
    ]);
  });
});

describe('colombia applicability', () => {
  it('serves both schemas to a small PyME in Colombia', () => {
    const applicable = filterApplicableSchemas(colombiaRegistry, pymeProfile);

    expect(applicable.map((schema) => schema.id)).toEqual([
      'co.sst.labour-compliance',
      'co.data-protection.ley-1581',
    ]);
  });

  it('serves no schema outside the declared employee band', () => {
    const below = filterApplicableSchemas(colombiaRegistry, { ...pymeProfile, numEmployees: 4 });
    const above = filterApplicableSchemas(colombiaRegistry, { ...pymeProfile, numEmployees: 21 });

    expect(below).toEqual([]);
    expect(above).toEqual([]);
  });

  it('serves no schema to a company outside Colombia', () => {
    const applicable = filterApplicableSchemas(colombiaRegistry, {
      ...pymeProfile,
      jurisdiction: 'MX',
    });

    expect(applicable).toEqual([]);
  });
});

describe('colombia breaking change detection', () => {
  it('reports no breaking change when the release is compared with itself', () => {
    const report = detectColombiaBreakingChanges(colombiaRegistry);

    expect(report.isBreaking).toBe(false);
    expect(report.breakingChanges).toEqual([]);
  });

  it('reports what a previous release would break', () => {
    const previousRelease: SchemaRegistry = createSchemaRegistry({
      id: COLOMBIA_REGISTRY_ID,
      version: '0.9.0',
      schemas: [
        {
          ...labourSchema,
          version: '0.9.0',
          jsonSchema: {
            ...labourSchema.jsonSchema,
            required: ['company'],
          },
        },
      ],
    });

    const report = detectColombiaBreakingChanges(previousRelease);

    expect(report.isBreaking).toBe(true);
    expect(report.affectedSchemas).toEqual([
      'co.sst.labour-compliance',
      'co.data-protection.ley-1581',
    ]);
    expect(report.breakingChanges).toEqual([
      'schema "co.sst.labour-compliance" now requires the property "checklist"',
    ]);
  });

  it('does not report the schema added by the release as a breaking change', () => {
    const previousRelease: SchemaRegistry = createSchemaRegistry({
      id: COLOMBIA_REGISTRY_ID,
      version: '0.9.0',
      schemas: [
        {
          ...labourSchema,
          version: '0.9.0',
          jsonSchema: {
            ...labourSchema.jsonSchema,
            required: ['company', 'checklist'],
          },
        },
      ],
    });

    const report = detectColombiaBreakingChanges(previousRelease);

    expect(report.isBreaking).toBe(false);
    expect(report.breakingChanges).toEqual([]);
    expect(report.affectedSchemas).toEqual(['co.data-protection.ley-1581']);
  });
});
