import { describe, expect, it } from 'vitest';

import { CLI_PACKAGE_NAME, cliPackage } from '../src/index.js';

describe('command line interface package', () => {
  it('exposes the scoped workspace package name', () => {
    expect(CLI_PACKAGE_NAME).toBe('@regulation-ledger/cli');
    expect(cliPackage.name).toBe(CLI_PACKAGE_NAME);
  });

  it('publishes the executable under the name of the project', () => {
    expect(cliPackage.binName).toBe('regulation-ledger');
  });

  it('advertises exactly the entry points the package exports', async () => {
    const module = await import('../src/index.js');

    expect(Object.keys(module).sort()).toEqual([...cliPackage.entryPoints].sort());
  });

  it('resolves the workspace dependencies to the local package sources', async () => {
    const core = await import('@regulation-ledger/core');
    const coreViaSource = await import('../../core/src/index.js');

    expect(core.corePackage).toBe(coreViaSource.corePackage);
  });
});
