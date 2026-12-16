/**
 * The `check` command: which published schemas apply to a company profile.
 *
 * The command reads a profile, hands it to the applicability engine of the
 * core package and filters the published Colombian registry release with it.
 * The command reports what the registry declares and nothing else: it states
 * no obligation of its own.
 */

import { readFileSync } from 'node:fs';

import {
  InvalidProfileError,
  createPymeProfile,
  filterApplicableSchemas,
} from '@regulation-ledger/core';
import type { PymeProfile } from '@regulation-ledger/core';
import { colombiaRegistry } from '@regulation-ledger/colombia';

import { EXIT_INPUT, EXIT_NEGATIVE_RESULT, EXIT_OK, type CliResult } from './result.js';
import { CLI_NAME } from './usage.js';

/**
 * Checks a company profile against the published registry release.
 *
 * The profile file is read as untrusted: a file that is missing, unreadable or
 * malformed is reported, and nothing is checked.
 */
export function runCheck(profilePath: string): CliResult {
  const profile = readProfile(profilePath);

  if ('error' in profile) {
    return { exitCode: EXIT_INPUT, stdout: '', stderr: profile.error };
  }

  let checked: PymeProfile;

  try {
    checked = createPymeProfile(profile.value as PymeProfile);
  } catch (error) {
    if (!(error instanceof InvalidProfileError)) {
      throw error;
    }

    const issues = error.issues.map((issue) => `  - ${issue}`).join('\n');

    return {
      exitCode: EXIT_INPUT,
      stdout: '',
      stderr: `${CLI_NAME}: the profile is not usable\n${issues}\n`,
    };
  }

  const applicable = filterApplicableSchemas(colombiaRegistry, checked);
  const lines = [
    `profile: sector=${checked.sector} employees=${checked.numEmployees} riskClass=${checked.riskClass} jurisdiction=${checked.jurisdiction}`,
    `registry: ${colombiaRegistry.id} v${colombiaRegistry.version}`,
    `applicable: ${applicable.length}`,
  ];

  for (const schema of applicable) {
    lines.push(`- ${schema.id} v${schema.version}: ${schema.title}`);
  }

  if (applicable.length === 0) {
    lines.push('no published schema applies to this profile');

    return { exitCode: EXIT_NEGATIVE_RESULT, stdout: `${lines.join('\n')}\n`, stderr: '' };
  }

  return { exitCode: EXIT_OK, stdout: `${lines.join('\n')}\n`, stderr: '' };
}

/** Reads a profile file and returns its content or the reason it cannot be used. */
function readProfile(path: string): { readonly value: unknown } | { readonly error: string } {
  let text: string;

  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return {
      error: `${CLI_NAME}: the profile file could not be read (${path})\n`,
    };
  }

  try {
    return { value: JSON.parse(text) as unknown };
  } catch {
    return {
      error: `${CLI_NAME}: the profile file is not valid JSON (${path})\n`,
    };
  }
}
