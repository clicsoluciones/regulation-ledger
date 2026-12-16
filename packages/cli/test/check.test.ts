import { describe, expect, it } from 'vitest';

import {
  applicableProfile,
  createTemporaryDirectory,
  removeTemporaryDirectory,
  runCliProcess,
  writeDocument,
} from './helpers.js';

describe('check command', () => {
  it('reports the published schemas that apply to the profile', async () => {
    const directory = await createTemporaryDirectory();

    try {
      const profile = await writeDocument(
        directory,
        'profile.json',
        JSON.stringify(applicableProfile),
      );

      const result = runCliProcess(['check', '--profile', profile]);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain(
        'profile: sector=7410 employees=12 riskClass=II jurisdiction=CO',
      );
      expect(result.stdout).toContain('registry: co.normativa v1.0.0');
      expect(result.stdout).toContain('applicable: 2');
      expect(result.stdout).toContain(
        '- co.sst.labour-compliance v1.0.0: Minimum labour compliance checklist (SG-SST)',
      );
      expect(result.stdout).toContain(
        '- co.data-protection.ley-1581 v1.0.0: Personal data handling record (Colombian Law 1581, Habeas Data)',
      );
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('reports the same result on every run', async () => {
    const directory = await createTemporaryDirectory();

    try {
      const profile = await writeDocument(
        directory,
        'profile.json',
        JSON.stringify(applicableProfile),
      );

      const first = runCliProcess(['check', '--profile', profile]);
      const second = runCliProcess(['check', '--profile', profile]);

      expect(first.stdout).toBe(second.stdout);
      expect(first.status).toBe(second.status);
      expect(first.stdout).toContain('applicable: 2');
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('reports that no published schema applies to the profile', async () => {
    const directory = await createTemporaryDirectory();

    try {
      const profile = await writeDocument(
        directory,
        'profile.json',
        JSON.stringify({ ...applicableProfile, jurisdiction: 'MX' }),
      );

      const result = runCliProcess(['check', '--profile', profile]);

      expect(result.status).toBe(1);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('applicable: 0');
      expect(result.stdout).toContain('no published schema applies to this profile');
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('reports a profile file that cannot be read', async () => {
    const directory = await createTemporaryDirectory();

    try {
      const result = runCliProcess(['check', '--profile', `${directory}/absent.json`]);

      expect(result.status).toBe(3);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('regulation-ledger: the profile file could not be read');
      expect(result.stderr).toContain('absent.json');
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('reports a profile file that is not valid JSON', async () => {
    const directory = await createTemporaryDirectory();

    try {
      const profile = await writeDocument(directory, 'profile.json', '{ "sector": ');

      const result = runCliProcess(['check', '--profile', profile]);

      expect(result.status).toBe(3);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('regulation-ledger: the profile file is not valid JSON');
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('reports every issue of a profile that is not usable', async () => {
    const directory = await createTemporaryDirectory();

    try {
      const profile = await writeDocument(
        directory,
        'profile.json',
        JSON.stringify({ sector: '', numEmployees: -1, riskClass: 'Z', jurisdiction: '' }),
      );

      const result = runCliProcess(['check', '--profile', profile]);

      expect(result.status).toBe(3);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('regulation-ledger: the profile is not usable');
      expect(result.stderr).toContain('  - profile.sector must be a non-empty CIIU code');
      expect(result.stderr).toContain('  - profile.numEmployees must be a non-negative integer');
      expect(result.stderr).toContain('  - profile.riskClass must be one of I, II, III, IV, V');
      expect(result.stderr).toContain(
        '  - profile.jurisdiction must be a non-empty jurisdiction code',
      );
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('requires the profile option', () => {
    const result = runCliProcess(['check']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(
      'regulation-ledger: the "check" command needs the "--profile" option',
    );
  });

  it('reports an unknown option of the check command as a usage error', () => {
    const result = runCliProcess(['check', '--registry', 'co.normativa']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('regulation-ledger: unknown option "--registry"');
  });
});
