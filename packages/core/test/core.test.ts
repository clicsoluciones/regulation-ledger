import { describe, expect, it } from 'vitest';

import { CORE_PACKAGE_NAME, corePackage } from '../src/index.js';

describe('core package foundation', () => {
  it('exposes the scoped workspace package name', () => {
    expect(CORE_PACKAGE_NAME).toBe('@regulation-ledger/core');
    expect(corePackage.name).toBe(CORE_PACKAGE_NAME);
  });

  it('freezes the package descriptor and its entry point list', () => {
    expect(Object.isFrozen(corePackage)).toBe(true);
    expect(Object.isFrozen(corePackage.entryPoints)).toBe(true);
  });

  it('advertises exactly the entry points the package exports', async () => {
    const module = await import('../src/index.js');

    expect(Object.keys(module).sort()).toEqual([...corePackage.entryPoints].sort());

    for (const entryPoint of corePackage.entryPoints) {
      expect(module).toHaveProperty(entryPoint);
    }
  });

  it('is reachable through its workspace package name', async () => {
    const module = await import('@regulation-ledger/core');

    expect(module.corePackage).toBe(corePackage);
  });
});
