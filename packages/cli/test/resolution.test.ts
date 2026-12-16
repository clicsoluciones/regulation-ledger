import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { localBinDirectory, repositoryRoot, runCliProcess } from './helpers.js';

describe('local resolution of the executable', () => {
  it('publishes the executable in the local bin directory of the repository', () => {
    expect(existsSync(join(localBinDirectory, 'regulation-ledger'))).toBe(true);
  });

  it('runs the executable through the local bin directory', () => {
    const result = spawnSync(join(localBinDirectory, 'regulation-ledger'), ['--version'], {
      encoding: 'utf8',
      cwd: repositoryRoot,
    });

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toBe('0.0.1\n');
  });

  it('resolves the executable with npx without reaching the npm registry', () => {
    const result = spawnSync('npx', ['--no-install', 'regulation-ledger', '--version'], {
      encoding: 'utf8',
      cwd: repositoryRoot,
      env: {
        ...process.env,
        npm_config_offline: 'true',
        npm_config_registry: 'http://127.0.0.1:9/',
      },
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('0.0.1');
  });

  it('publishes the version the package declares', () => {
    const manifest = JSON.parse(
      readFileSync(join(repositoryRoot, 'packages', 'cli', 'package.json'), 'utf8'),
    ) as { version: string };
    const result = runCliProcess(['--version']);

    expect(result.stdout).toBe(`${manifest.version}\n`);
  });
});
