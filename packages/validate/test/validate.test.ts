import { describe, expect, it } from 'vitest';

import { CORE_PACKAGE_NAME, corePackage } from '@regulation-ledger/core';
import * as coreViaSource from '../../core/src/index.js';

import { VALIDATE_PACKAGE_NAME, validatePackage } from '../src/index.js';

describe('validate package foundation', () => {
  it('exposes the scoped workspace package name', () => {
    expect(VALIDATE_PACKAGE_NAME).toBe('@regulation-ledger/validate');
    expect(validatePackage.name).toBe(VALIDATE_PACKAGE_NAME);
  });

  it('depends on the core workspace package', () => {
    expect(validatePackage.dependsOn.map((dependency) => dependency.name)).toEqual([
      CORE_PACKAGE_NAME,
    ]);
  });

  it('resolves the core dependency to a single workspace instance', () => {
    expect(validatePackage.dependsOn[0]).toBe(corePackage);
  });

  it('resolves the workspace dependency to the local package source', () => {
    expect(corePackage).toBe(coreViaSource.corePackage);
  });

  it('advertises exactly the entry points the package exports', async () => {
    const module = await import('../src/index.js');

    expect(Object.keys(module).sort()).toEqual([...validatePackage.entryPoints].sort());
  });
});
