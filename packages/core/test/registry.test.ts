import { describe, expect, it } from 'vitest';

import {
  ANY_SECTOR,
  CORE_PACKAGE_NAME,
  InvalidProfileError,
  InvalidRegistryError,
  RISK_CLASSES,
  corePackage,
  createPymeProfile,
  createSchemaRegistry,
  filterApplicableSchemas,
  getRegisteredSchema,
  isSchemaApplicable,
} from '../src/index.js';
import type { PymeProfile, RiskClass, SchemaDefinition, SchemaRegistry } from '../src/index.js';

const labourCompliance: SchemaDefinition = {
  id: 'co.sst.labour-compliance',
  version: '1.0.0',
  title: 'Minimum labour compliance checklist',
  applicability: {
    jurisdiction: 'CO',
    riskClasses: ['I', 'II'],
    sectors: ['4711'],
    minEmployees: 5,
    maxEmployees: 20,
  },
  jsonSchema: {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    properties: { checklist: { type: 'array', items: { type: 'string' } } },
  },
};

const dataProtection: SchemaDefinition = {
  id: 'co.data-protection.ley-1581',
  version: '1.0.0',
  title: 'Personal data protection obligations',
  applicability: {
    jurisdiction: 'CO',
    riskClasses: ['I', 'II', 'III', 'IV'],
    sectors: [ANY_SECTOR],
    minEmployees: 5,
    maxEmployees: 20,
  },
  jsonSchema: {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
  },
};

const roadSafety: SchemaDefinition = {
  id: 'co.sst.road-safety',
  version: '1.0.0',
  title: 'Road safety plan',
  applicability: {
    jurisdiction: 'CO',
    riskClasses: ['III'],
    sectors: ['4711'],
    minEmployees: 5,
  },
  jsonSchema: {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
  },
};

const mexicanLabourCompliance: SchemaDefinition = {
  id: 'mx.sst.labour-compliance',
  version: '1.0.0',
  title: 'Minimum labour compliance checklist',
  applicability: {
    jurisdiction: 'MX',
    riskClasses: ['I', 'II'],
    sectors: ['4711'],
    minEmployees: 5,
    maxEmployees: 20,
  },
  jsonSchema: {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
  },
};

const heavyIndustry: SchemaDefinition = {
  id: 'co.sst.heavy-industry',
  version: '1.0.0',
  title: 'Heavy industry obligations',
  applicability: {
    jurisdiction: 'CO',
    riskClasses: ['IV', 'V'],
    sectors: ['1010'],
    minEmployees: 50,
  },
  jsonSchema: {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
  },
};

/**
 * Runs `run`, asserts that it threw an instance of `expected`, and returns the
 * error so the caller can inspect the validation issues it carries.
 */
function expectRejected(
  run: () => unknown,
  expected: abstract new (...args: never[]) => Error,
): Error {
  let thrown: unknown;
  let didThrow = false;

  try {
    run();
  } catch (error) {
    didThrow = true;
    thrown = error;
  }

  expect(didThrow).toBe(true);
  expect(thrown).toBeInstanceOf(expected);

  return thrown as Error;
}

const registryFixture: SchemaRegistry = {
  id: 'sst-colombia',
  version: 'v1.0.0',
  schemas: [labourCompliance, dataProtection, roadSafety, mexicanLabourCompliance, heavyIndustry],
};

const smeProfile: PymeProfile = {
  sector: '4711',
  numEmployees: 10,
  riskClass: 'II',
  jurisdiction: 'CO',
};

describe('versioned schema registry', () => {
  it('keeps the declared registry version without the v prefix', () => {
    const registry = createSchemaRegistry(registryFixture);

    expect(registry.id).toBe('sst-colombia');
    expect(registry.version).toBe('1.0.0');
  });

  it('rejects a registry version that is not a semantic version', () => {
    const error = expectRejected(
      () => createSchemaRegistry({ ...registryFixture, version: '1.0' }),
      InvalidRegistryError,
    );

    expect((error as InvalidRegistryError).issues.join(' ')).toContain('registry.version');
  });

  it('rejects a registry that declares the same schema identifier twice', () => {
    const error = expectRejected(
      () =>
        createSchemaRegistry({ ...registryFixture, schemas: [labourCompliance, labourCompliance] }),
      InvalidRegistryError,
    );

    expect((error as InvalidRegistryError).issues.join(' ')).toContain('co.sst.labour-compliance');
  });

  it('rejects a schema that declares an unsupported risk class', () => {
    const invalid: SchemaDefinition = {
      ...labourCompliance,
      applicability: {
        ...labourCompliance.applicability,
        riskClasses: ['VI' as unknown as RiskClass],
      },
    };

    const error = expectRejected(
      () => createSchemaRegistry({ ...registryFixture, schemas: [invalid] }),
      InvalidRegistryError,
    );

    expect((error as InvalidRegistryError).issues.join(' ')).toContain('riskClasses');
  });

  it('rejects a schema whose employee range ends below where it starts', () => {
    const invalid: SchemaDefinition = {
      ...labourCompliance,
      applicability: { ...labourCompliance.applicability, minEmployees: 20, maxEmployees: 5 },
    };

    const error = expectRejected(
      () => createSchemaRegistry({ ...registryFixture, schemas: [invalid] }),
      InvalidRegistryError,
    );

    expect((error as InvalidRegistryError).issues.join(' ')).toContain('maxEmployees');
  });

  it('rejects a schema that carries no JSON Schema document', () => {
    const invalid = {
      ...labourCompliance,
      jsonSchema: {},
    } as unknown as SchemaDefinition;

    const error = expectRejected(
      () => createSchemaRegistry({ ...registryFixture, schemas: [invalid] }),
      InvalidRegistryError,
    );

    expect((error as InvalidRegistryError).issues.join(' ')).toContain('jsonSchema');
  });

  it('freezes the registry and every schema it holds', () => {
    const registry = createSchemaRegistry(registryFixture);

    expect(Object.isFrozen(registry)).toBe(true);
    expect(Object.isFrozen(registry.schemas)).toBe(true);
    expect(Object.isFrozen(registry.schemas[0])).toBe(true);
    expect(Object.isFrozen(registry.schemas[0]?.applicability)).toBe(true);
  });

  it('looks a schema up by its identifier', () => {
    const registry = createSchemaRegistry(registryFixture);

    expect(getRegisteredSchema(registry, 'co.sst.labour-compliance')).toEqual(labourCompliance);
    expect(getRegisteredSchema(registry, 'co.sst.labour-compliance')).toBe(registry.schemas[0]);
    expect(getRegisteredSchema(registry, 'co.sst.unknown')).toBeUndefined();
  });
});

describe('minimal PyME profile', () => {
  it('accepts the minimal profile and normalizes its codes', () => {
    const profile = createPymeProfile({
      sector: ' 4711 ',
      numEmployees: 10,
      riskClass: 'II',
      jurisdiction: 'co',
    });

    expect(profile).toEqual({
      sector: '4711',
      numEmployees: 10,
      riskClass: 'II',
      jurisdiction: 'CO',
    });
  });

  it('exposes the supported risk classes', () => {
    expect(RISK_CLASSES).toEqual(['I', 'II', 'III', 'IV', 'V']);
    expect(Object.isFrozen(RISK_CLASSES)).toBe(true);
  });

  it('rejects a profile that declares an unsupported risk class', () => {
    const error = expectRejected(
      () => createPymeProfile({ ...smeProfile, riskClass: 'VI' as unknown as RiskClass }),
      InvalidProfileError,
    );

    expect((error as InvalidProfileError).issues.join(' ')).toContain('riskClass');
  });

  it('rejects a profile that declares a negative employee count', () => {
    const error = expectRejected(
      () => createPymeProfile({ ...smeProfile, numEmployees: -1 }),
      InvalidProfileError,
    );

    expect((error as InvalidProfileError).issues.join(' ')).toContain('numEmployees');
  });

  it('rejects a profile that declares a blank sector', () => {
    const error = expectRejected(
      () => createPymeProfile({ ...smeProfile, sector: '   ' }),
      InvalidProfileError,
    );

    expect((error as InvalidProfileError).issues.join(' ')).toContain('sector');
  });
});

describe('applicability engine', () => {
  it('returns only the schemas that share the profile jurisdiction', () => {
    const registry = createSchemaRegistry(registryFixture);

    const applicable = filterApplicableSchemas(registry, smeProfile);
    const mexican = filterApplicableSchemas(registry, { ...smeProfile, jurisdiction: 'MX' });

    expect(applicable.map((schema) => schema.id)).not.toContain('mx.sst.labour-compliance');
    expect(mexican.map((schema) => schema.id)).toEqual(['mx.sst.labour-compliance']);
  });

  it('returns only the schemas that list the profile risk class', () => {
    const registry = createSchemaRegistry(registryFixture);

    const applicable = filterApplicableSchemas(registry, { ...smeProfile, riskClass: 'III' });

    expect(applicable.map((schema) => schema.id)).toEqual([
      'co.data-protection.ley-1581',
      'co.sst.road-safety',
    ]);
  });

  it('returns only the schemas that list the profile sector or every sector', () => {
    const registry = createSchemaRegistry(registryFixture);

    const applicable = filterApplicableSchemas(registry, { ...smeProfile, sector: '1010' });

    expect(applicable.map((schema) => schema.id)).toEqual(['co.data-protection.ley-1581']);
  });

  it('applies the employee range inclusively on both bounds', () => {
    const registry = createSchemaRegistry(registryFixture);

    const atLowerBound = filterApplicableSchemas(registry, { ...smeProfile, numEmployees: 5 });
    const atUpperBound = filterApplicableSchemas(registry, { ...smeProfile, numEmployees: 20 });

    expect(atLowerBound.map((schema) => schema.id)).toEqual([
      'co.sst.labour-compliance',
      'co.data-protection.ley-1581',
    ]);
    expect(atUpperBound.map((schema) => schema.id)).toEqual([
      'co.sst.labour-compliance',
      'co.data-protection.ley-1581',
    ]);
  });

  it('excludes a profile that falls outside the employee range', () => {
    const registry = createSchemaRegistry(registryFixture);

    const belowRange = filterApplicableSchemas(registry, { ...smeProfile, numEmployees: 4 });
    const aboveRange = filterApplicableSchemas(registry, { ...smeProfile, numEmployees: 21 });

    expect(belowRange).toEqual([]);
    expect(aboveRange).toEqual([]);
  });

  it('applies a schema without an upper employee bound to every larger company', () => {
    const registry = createSchemaRegistry(registryFixture);

    const applicable = filterApplicableSchemas(registry, {
      sector: '1010',
      numEmployees: 200,
      riskClass: 'V',
      jurisdiction: 'CO',
    });

    expect(applicable.map((schema) => schema.id)).toEqual(['co.sst.heavy-industry']);
  });

  it('preserves the registry order of the applicable schemas', () => {
    const registry = createSchemaRegistry(registryFixture);

    const applicable = filterApplicableSchemas(registry, { ...smeProfile, riskClass: 'III' });

    expect(applicable.map((schema) => schema.id)).toEqual([
      'co.data-protection.ley-1581',
      'co.sst.road-safety',
    ]);
  });

  it('returns an empty list when no schema applies to the profile', () => {
    const registry = createSchemaRegistry(registryFixture);

    const applicable = filterApplicableSchemas(registry, {
      sector: '9999',
      numEmployees: 3,
      riskClass: 'V',
      jurisdiction: 'XX',
    });

    expect(applicable).toEqual([]);
  });

  it('answers the applicability of a single schema', () => {
    const registry = createSchemaRegistry(registryFixture);

    const labour = registry.schemas.find((schema) => schema.id === 'co.sst.labour-compliance');
    const heavy = registry.schemas.find((schema) => schema.id === 'co.sst.heavy-industry');

    expect(isSchemaApplicable(labour!, smeProfile)).toBe(true);
    expect(isSchemaApplicable(heavy!, smeProfile)).toBe(false);
  });

  it('rejects a profile that the engine cannot evaluate', () => {
    const registry = createSchemaRegistry(registryFixture);

    const error = expectRejected(
      () => filterApplicableSchemas(registry, { ...smeProfile, numEmployees: 1.5 }),
      InvalidProfileError,
    );

    expect((error as InvalidProfileError).issues.join(' ')).toContain('numEmployees');
  });
});

describe('core package public surface', () => {
  it('keeps the package descriptor exported with its original name', () => {
    expect(CORE_PACKAGE_NAME).toBe('@regulation-ledger/core');
    expect(corePackage.name).toBe(CORE_PACKAGE_NAME);
  });

  it('keeps advertising the entry points the package exported before the registry landed', () => {
    expect(corePackage.entryPoints).toContain('CORE_PACKAGE_NAME');
    expect(corePackage.entryPoints).toContain('corePackage');
  });
});
