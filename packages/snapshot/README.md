# `@regulation-ledger/snapshot`

The immutable snapshot of the norm that was applied, and the append-only
evidence ledger that chains every record to the one before it with a SHA-256
hash.

The package implements the two layers `docs/en/architecture.md` names as
`evidence-core` and `regulation-snapshot`: the data model of the immutable
record and the versioned registry of the norm the record is held to.

## The rules the ledger rests on

### Canonical form

Every hash is taken over the _canonical form_ of a document: the JSON text of
an object or an array, with the keys of every object sorted by code unit,
without any blank, and with the entries of an array kept in order. Two
documents that carry the same content always produce the same bytes, whatever
the order their keys were written in.

The values JSON cannot carry without loss are refused: `undefined`, the
numbers that are not finite, and everything that is not a plain object, an
array, a string, a finite number, a boolean or `null`.

### Hashes

| Hash          | Covers                                                                                                               |
| ------------- | -------------------------------------------------------------------------------------------------------------------- |
| Snapshot hash | The canonical form of the identifier, the capture time, the norm reference and the payload of the snapshot.          |
| Record hash   | The canonical form of every field of the record but its own hash, including the hash of the record that precedes it. |
| Genesis hash  | The hash the first record links to: 64 zeroes.                                                                       |

The digest is the SHA-256 of those bytes, in lowercase hexadecimal
(`node:crypto`, `createHash('sha256')`, `hash.update(...)`, `hash.digest('hex')`).

### Immutability and append-only

- A snapshot is written once. A later write of the same identifier with a
  different content is refused with `ImmutableSnapshotError`, and the stored
  bytes are never rewritten. A repeated write of the same content writes
  nothing.
- The ledger is append-only: a record is added at the end of the file and
  links to the hash of the record before it.
- The persisted state is read as untrusted. A snapshot that no longer matches
  its hash, a ledger that no longer chains, or a file that no longer parses
  is reported and **never repaired**: the operation that found it is refused
  and nothing is written.

## The layout on disk

```
<ledger-directory>/
  snapshots/
    co.sst.labour-compliance%401.0.0.json   # one immutable snapshot
  evidence/
    chain.jsonl                             # one canonical JSON line per record
```

The snapshot file holds the snapshot and its hash. The ledger file holds one
record per line, in the order the records were appended.

## The public surface

```ts
import {
  createLedgerStore,
  createNormSnapshot,
  createSnapshotFromSchema,
} from '@regulation-ledger/snapshot';

const store = createLedgerStore('./ledger');
const snapshot = createNormSnapshot({
  id: 'co.sst.labour-compliance@1.0.0',
  capturedAt: '2026-12-16T00:00:00.000Z',
  norm: {
    registryId: 'co.normativa',
    registryVersion: '1.0.0',
    schemaId: 'co.sst.labour-compliance',
    schemaVersion: '1.0.0',
    jurisdiction: 'CO',
    title: 'Minimum labour compliance checklist (SG-SST)',
  },
  payload: schema.jsonSchema,
});

store.writeSnapshot(snapshot);
store.appendEvidence({
  id: 'evidence-1',
  timestamp: '2026-12-16T00:00:00.000Z',
  domain: 'sst.colombia',
  snapshotId: snapshot.id,
  snapshotHash: snapshot.hash,
  payload: { checklist: ['sst-policy'] },
});

store.verify(); // { valid: true, recordCount: 1, brokenAt: undefined, issues: [] }
```

`createSnapshotFromSchema(schema, { registryId, registryVersion })` builds the
same snapshot from a schema published by the core registry.

## The integrity verifier

`scripts/verify-ledger.ts` verifies a stored directory and reports what it
finds. It never writes and never repairs.

```
node packages/snapshot/scripts/verify-ledger.ts <ledger-directory>
```

The exit code is `0` when the ledger holds no broken rule, `1` when it does,
and `2` when the directory is missing from the arguments.

```
ledger: /path/to/ledger/evidence/chain.jsonl
records: 2
status: VALID
```

The script loads the integrity core of the package directly, so it needs a
Node version that runs TypeScript without a build step (Node 22.18 or newer).
The library itself is plain TypeScript and follows the toolchain of the
workspace.

## The integrity core

`src/integrity.ts` holds the canonical form, the hashes, the chain rules, the
verification and the typed errors of the package. It depends on Node built-ins
only and imports nothing from the rest of the package, so the verifier script
can load it in a plain Node process. `src/snapshot.ts` builds the snapshots,
`src/store.ts` owns the persisted state and `src/index.ts` is the public
entry point.
