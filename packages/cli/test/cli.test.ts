import { describe, expect, it } from 'vitest';

import { runCliProcess } from './helpers.js';

describe('command line of the interface', () => {
  it('prints the help of the interface and exits with zero', () => {
    const result = runCliProcess(['--help']);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('regulation-ledger <command> [options]');
    expect(result.stdout).toContain(
      'check    Report the published schemas that apply to a company profile',
    );
    expect(result.stdout).toContain(
      'verify   Verify the integrity of an evidence ledger directory',
    );
  });

  it('prints the same help on every run', () => {
    const first = runCliProcess(['--help']);
    const second = runCliProcess(['--help']);

    expect(first.stdout).toBe(second.stdout);
    expect(first.status).toBe(second.status);
    expect(first.stdout).toContain('regulation-ledger <command> [options]');
  });

  it('prints the version of the interface', () => {
    const result = runCliProcess(['--version']);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toBe('0.0.1\n');
  });

  it('reports a missing command as a usage error', () => {
    const result = runCliProcess([]);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('regulation-ledger: a command is required');
  });

  it('reports an unknown command as a usage error', () => {
    const result = runCliProcess(['frobnicate']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('regulation-ledger: unknown command "frobnicate"');
  });

  it('prints the help of the check command', () => {
    const result = runCliProcess(['check', '--help']);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('regulation-ledger check --profile <profile.json>');
    expect(result.stdout).toContain('--profile <file>   Path of the JSON profile to check');
  });

  it('prints the help of the verify command', () => {
    const result = runCliProcess(['verify', '--help']);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('regulation-ledger verify [--ledger <directory>]');
    expect(result.stdout).toContain('--ledger <directory>   Directory that holds the ledger');
  });

  it('reports an unknown option as a usage error', () => {
    const result = runCliProcess(['verify', '--bogus', 'value']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('regulation-ledger: unknown option "--bogus"');
  });

  it('reports an option without a value as a usage error', () => {
    const result = runCliProcess(['check', '--profile']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('regulation-ledger: option "--profile" needs a value');
  });

  it('reports an option given twice as a usage error', () => {
    const result = runCliProcess(['verify', '--ledger', 'one', '--ledger', 'two']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('regulation-ledger: option "--ledger" is given more than once');
  });
});
