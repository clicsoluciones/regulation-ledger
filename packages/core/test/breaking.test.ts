import { describe, expect, it } from 'vitest';

import { InvalidRegistryError, createSchemaRegistry, detectBreakingChanges } from '../src/index.js';
import type { SchemaDefinition, SchemaRegistry } from '../src/index.js';

/**
 * Baseline schema used by the comparison tests. It is registered through the
 * core factory so the fixtures carry the same normalization a real release
 * carries.
 */
const baseline: SchemaDefinition = {
  id: 'co.sst.labour-compliance',
  version: '1.0.0',
  title: 'Minimum labour compliance checklist',
  applicability: {
    jurisdiction: 'CO',
    riskClasses: ['I', 'II', 'III'],
    sectors: ['all'],
    minEmployees: 5,
    maxEmployees: 20,
  },
  jsonSchema: {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    required: ['company', 'checklist'],
    properties: {
      company: { type: 'object' },
      checklist: { type: 'array' },
    },
  },
};

const second: SchemaDefinition = {
  id: 'co.data-protection.ley-1581',
  version: '1.0.0',
  title: 'Personal data handling record',
  applicability: {
    jurisdiction: 'CO',
    riskClasses: ['I', 'II', 'III', 'IV', 'V'],
    sectors: ['all'],
    minEmployees: 5,
    maxEmployees: 20,
  },
  jsonSchema: {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    required: ['controller'],
    properties: {
      controller: { type: 'object' },
    },
  },
};

function registryOf(schemas: SchemaDefinition[], version = '1.0.0'): SchemaRegistry {
  return createSchemaRegistry({ id: 'co.test', version, schemas });
}

const baselineRegistry = registryOf([baseline, second]);

/** Returns the report of comparing the baseline release with `next`. */
function compareWith(next: SchemaRegistry) {
  return detectBreakingChanges(baselineRegistry, next);
}

describe('breaking change detection', () => {
  it('reports no breaking change when a release is compared with itself', () => {
    const report = detectBreakingChanges(baselineRegistry, baselineRegistry);

    expect(report.isBreaking).toBe(false);
    expect(report.breakingChanges).toEqual([]);
    expect(report.affectedSchemas).toEqual([]);
  });

  it('reports a removed schema as a breaking change', () => {
    const report = compareWith(registryOf([baseline]));

    expect(report.isBreaking).toBe(true);
    expect(report.affectedSchemas).toEqual(['co.data-protection.ley-1581']);
    expect(report.breakingChanges).toContain(
      'schema "co.data-protection.ley-1581" was removed from the registry',
    );
  });

  it('reports a newly required property as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      jsonSchema: {
        ...baseline.jsonSchema,
        required: ['company', 'checklist', 'legalMatrix'],
      },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" now requires the property "legalMatrix"',
    );
  });

  it('does not report a property that stopped being required as a breaking change', () => {
    const relaxed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      jsonSchema: {
        ...baseline.jsonSchema,
        required: ['company'],
      },
    };

    const report = compareWith(registryOf([relaxed, second]));

    expect(report.isBreaking).toBe(false);
    expect(report.breakingChanges).toEqual([]);
    expect(report.affectedSchemas).toEqual(['co.sst.labour-compliance']);
  });

  it('reports a removed property as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      jsonSchema: {
        ...baseline.jsonSchema,
        properties: { company: { type: 'object' } },
      },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" removed the property "checklist"',
    );
  });

  it('reports a changed property type as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      jsonSchema: {
        ...baseline.jsonSchema,
        properties: {
          company: { type: 'array' },
          checklist: { type: 'array' },
        },
      },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" changed the type of the property "company" from "object" to "array"',
    );
  });

  it('reports a changed document type as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      jsonSchema: {
        ...baseline.jsonSchema,
        type: 'array',
      },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" changed its type from "object" to "array"',
    );
  });

  it('reports a narrowed employee range as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      applicability: { ...baseline.applicability, minEmployees: 10 },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" narrowed its applicability: minimum employees raised from 5 to 10',
    );
  });

  it('reports a capped employee range as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      applicability: { ...baseline.applicability, maxEmployees: 10 },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" narrowed its applicability: maximum employees lowered from 20 to 10',
    );
  });

  it('reports a removed risk class as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      applicability: { ...baseline.applicability, riskClasses: ['I', 'II'] },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" narrowed its applicability: removed the risk class "III"',
    );
  });

  it('reports a changed jurisdiction as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      applicability: { ...baseline.applicability, jurisdiction: 'MX' },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" changed its jurisdiction from "CO" to "MX"',
    );
  });

  it('does not report a broadened applicability as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      version: '1.1.0',
      applicability: { ...baseline.applicability, minEmployees: 1, maxEmployees: 50 },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(false);
    expect(report.breakingChanges).toEqual([]);
    expect(report.affectedSchemas).toEqual(['co.sst.labour-compliance']);
  });

  it('does not report an added schema as a breaking change', () => {
    const added: SchemaDefinition = {
      ...second,
      id: 'co.sst.road-safety',
      title: 'Road safety plan',
    };

    const report = compareWith(registryOf([baseline, second, added]));

    expect(report.isBreaking).toBe(false);
    expect(report.breakingChanges).toEqual([]);
    expect(report.affectedSchemas).toEqual(['co.sst.road-safety']);
  });

  it('reports a shape change that carries no version bump as a breaking change', () => {
    const changed: SchemaDefinition = {
      ...baseline,
      jsonSchema: {
        ...baseline.jsonSchema,
        required: ['company', 'checklist', 'legalMatrix'],
      },
    };

    const report = compareWith(registryOf([changed, second]));

    expect(report.isBreaking).toBe(true);
    expect(report.breakingChanges).toContain(
      'schema "co.sst.labour-compliance" changed its shape without a version bump',
    );
  });

  it('rejects a release it cannot compare', () => {
    let thrown: unknown;
    let didThrow = false;

    try {
      detectBreakingChanges(undefined as unknown as SchemaRegistry, baselineRegistry);
    } catch (error) {
      didThrow = true;
      thrown = error;
    }

    expect(didThrow).toBe(true);
    expect(thrown).toBeInstanceOf(InvalidRegistryError);
  });
});
