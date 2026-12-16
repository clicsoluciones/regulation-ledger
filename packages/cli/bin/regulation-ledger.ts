#!/usr/bin/env node
/**
 * The executable of the regulation-ledger command line interface.
 *
 * The workspace publishes its packages as TypeScript sources, so the
 * executable installs the resolver of the workspace sources before it loads
 * the command. The command itself is loaded afterwards, and it returns what it
 * would have written: the executable is the only part that touches the
 * process streams and the exit code.
 */

import { registerWorkspaceSourceResolver } from '../src/source-resolver.ts';

registerWorkspaceSourceResolver();

const { runCli } = await import('../src/cli.js');
const result = runCli(process.argv.slice(2));

process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exitCode;
