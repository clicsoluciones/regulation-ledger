/**
 * Public entry point of the core package.
 *
 * The core package owns the versioned schema registry and the small-business
 * (PyME) profile model. This foundation release exposes only the package
 * descriptor; the registry engine lands in a later sprint.
 */

/** Scoped name of the core package inside the workspace. */
export const CORE_PACKAGE_NAME = '@regulation-ledger/core';

/** Immutable descriptor of the core package public surface. */
export interface CorePackageDescriptor {
  /** Scoped package name. */
  readonly name: string;
  /** Entry points the package advertises to its consumers. */
  readonly entryPoints: readonly string[];
}

/** Descriptor of the core package, frozen to prevent accidental mutation. */
export const corePackage: CorePackageDescriptor = Object.freeze({
  name: CORE_PACKAGE_NAME,
  entryPoints: Object.freeze(['CORE_PACKAGE_NAME', 'corePackage']),
});
