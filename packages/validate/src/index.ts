import { corePackage } from '@regulation-ledger/core';
import type { CorePackageDescriptor } from '@regulation-ledger/core';

/**
 * Public entry point of the validate package.
 *
 * The validate package owns the compliance rule evaluation. This foundation
 * release exposes only the package descriptor and the workspace dependency it
 * builds on; the rules engine lands in a later sprint.
 */

/** Scoped name of the validate package inside the workspace. */
export const VALIDATE_PACKAGE_NAME = '@regulation-ledger/validate';

/** Immutable descriptor of the validate package public surface. */
export interface ValidatePackageDescriptor {
  /** Scoped package name. */
  readonly name: string;
  /** Entry points the package advertises to its consumers. */
  readonly entryPoints: readonly string[];
  /** Workspace packages this package depends on. */
  readonly dependsOn: readonly CorePackageDescriptor[];
}

/** Descriptor of the validate package, frozen to prevent accidental mutation. */
export const validatePackage: ValidatePackageDescriptor = Object.freeze({
  name: VALIDATE_PACKAGE_NAME,
  entryPoints: Object.freeze(['VALIDATE_PACKAGE_NAME', 'validatePackage']),
  dependsOn: Object.freeze([corePackage]),
});
