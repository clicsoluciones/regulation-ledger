/**
 * Breaking-change detection bound to the Colombian release.
 *
 * The comparison itself lives in the core package, which owns the registry
 * engine. This module only binds it to the release published here, so a
 * consumer of the Colombian package can compare any earlier release with the
 * current one without importing the core engine directly.
 */

import {
  detectBreakingChanges,
  type BreakingChangeReport,
  type SchemaRegistry,
} from '@regulation-ledger/core';

import { colombiaRegistry } from './registry.js';

/**
 * Compares an earlier release with the published Colombian release.
 *
 * The report lists the schemas that changed and the changes that break the
 * consumers of the earlier release.
 */
export function detectColombiaBreakingChanges(previous: SchemaRegistry): BreakingChangeReport {
  return detectBreakingChanges(previous, colombiaRegistry);
}
