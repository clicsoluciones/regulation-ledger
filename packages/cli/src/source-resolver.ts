/**
 * The resolver that lets the executable run the workspace sources directly.
 *
 * The workspace publishes its packages as TypeScript sources, and those
 * sources import each other with the `.js` extension the NodeNext resolution
 * mode requires. A plain Node process strips the types but does not rewrite
 * those specifiers, so the executable installs this resolver before it loads
 * the command: a `.js` specifier that names a TypeScript source of the
 * workspace resolves to that source.
 *
 * The rewrite is deliberately narrow. It applies only to relative specifiers
 * that end in `.js`, only to files inside the packages of the workspace, and
 * only when the TypeScript source exists next to them. Every other specifier
 * is left to the resolution of Node.
 */

import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Directory of the workspace packages the resolver is allowed to rewrite. */
const PACKAGES_ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** Prefix of the file URLs of the workspace packages. */
const PACKAGES_URL_PREFIX = pathToFileURL(PACKAGES_ROOT).href;

/**
 * Installs the resolver of the workspace sources.
 *
 * The resolver is installed once per process; calling it again installs
 * another copy of the same rule, which changes nothing.
 */
export function registerWorkspaceSourceResolver(): void {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      const candidate = resolveWorkspaceSource(specifier, context.parentURL);

      if (candidate === undefined) {
        return nextResolve(specifier, context);
      }

      return { url: candidate, shortCircuit: true };
    },
  });
}

/**
 * Resolves a relative `.js` specifier to the TypeScript source it names.
 *
 * Returns `undefined` when the specifier is not a relative `.js` specifier,
 * when the importer is not a source of the workspace, or when the workspace
 * holds no TypeScript source under that name.
 */
function resolveWorkspaceSource(
  specifier: string,
  parentURL: string | undefined,
): string | undefined {
  if (!specifier.endsWith('.js') || !isRelativeSpecifier(specifier)) {
    return undefined;
  }

  if (parentURL === undefined || !parentURL.startsWith(PACKAGES_URL_PREFIX)) {
    return undefined;
  }

  let candidate: URL;

  try {
    candidate = new URL(`${specifier.slice(0, -'.js'.length)}.ts`, parentURL);
  } catch {
    return undefined;
  }

  if (!candidate.href.startsWith(PACKAGES_URL_PREFIX)) {
    return undefined;
  }

  if (!existsSync(fileURLToPath(candidate))) {
    return undefined;
  }

  return candidate.href;
}

/** Tells whether a specifier is a relative path and not a bare name. */
function isRelativeSpecifier(specifier: string): boolean {
  return specifier.startsWith('./') || specifier.startsWith('../');
}
