# `@regulation-ledger/colombia`

First normative package of `regulation-ledger`. It publishes the Colombian
registry release `v1.0.0`: two example JSON Schemas and the breaking-change
detection that compares the release with an earlier one.

## What the release publishes

| Schema                        | Title                                                           | Scope                                              |
| ----------------------------- | --------------------------------------------------------------- | -------------------------------------------------- |
| `co.sst.labour-compliance`    | Minimum labour compliance checklist (SG-SST)                    | CO, risk I–III, every sector, 5–20 employees       |
| `co.data-protection.ley-1581` | Personal data handling record (Colombian Law 1581, Habeas Data) | CO, every risk class, every sector, 5–20 employees |

```ts
import { createPymeProfile, filterApplicableSchemas } from '@regulation-ledger/core';
import { colombiaRegistry } from '@regulation-ledger/colombia';

const profile = createPymeProfile({
  sector: '4711',
  numEmployees: 10,
  riskClass: 'II',
  jurisdiction: 'CO',
});

filterApplicableSchemas(colombiaRegistry, profile).map((schema) => schema.id);
// ['co.sst.labour-compliance', 'co.data-protection.ley-1581']
```

## Where every citation comes from

The schemas state no legal duty this repository cannot source. Each citation
below is copied from a table the repository already keeps.

**`co.sst.labour-compliance`** transcribes the periodicity and legal framework
table of `docs/en/SPEC.md` section 1.3. The catalogue holds the thirteen
documents that table itemizes, with the periodicity and the framework the
table gives for each one:

| Document                          | Periodicity            | Legal framework        |
| --------------------------------- | ---------------------- | ---------------------- |
| SST Policy                        | annual                 | Res. 0312/2019 Art. 4  |
| Annual work plan                  | annual                 | Res. 0312/2019 Art. 26 |
| Minimum standards self-assessment | annual                 | Res. 0312/2019 Art. 26 |
| Legal matrix                      | continuous             | Decreto 1072/2015      |
| GTC 45 Risk matrix                | on-change              | GTC 45:2012            |
| Occupational medical evaluation   | annual                 | Decreto 1072/2015      |
| Safety inspections                | by-risk-level          | Res. 0312/2019         |
| Fire extinguisher checks          | quarterly / semiannual | NFPA                   |
| Internal SG-SST audit             | annual                 | Res. 0312/2019         |
| Training sessions                 | annual                 | Res. 0312/2019         |
| COPASST conformation              | annual                 | Res. 1918/2009         |
| Accident reports (FURAT)          | eventual               | Res. 1401/2007         |
| Emergency plan                    | annual                 | Decreto 1072/2015      |

The remaining forms of the roughly thirty of section 1.2 are not itemized
anywhere in the repository, so the release does not publish them. The
periodicity vocabulary of section 2.2 is completed with `continuous`,
`on-change` and `by-risk-level`, the three values the section 1.3 table uses
and that vocabulary does not list.

**`co.data-protection.ley-1581`** records what a company declares about the
personal data it processes: the data domains of `docs/en/architecture.md`, the
purposes, the data subject and data categories the company declares, where
the data lives and the norm the company relies on. The repository names
Colombian Law 1581 as the norm that makes occupational-safety compliance data
sensitive (`docs/en/SPEC.md` section 5.4) and holds no enumeration of the
duties that norm sets, so this schema reproduces no statutory duty, no
deadline and no article-level requirement. The norm itself remains the only
source of legal duty.

## Scope of the release

The employee band of 5 to 20 employees is the audience the S4 specification
names. The risk band follows the small-enterprise templates of
`docs/en/SPEC.md` section 2.3, and no sector is excluded because the base
templates of that section apply to every sector while the sector templates are
additive. The personal data record excludes no risk class, because the
repository does not tie personal data protection to the risk classification of
the PHVA cycle.

## Breaking-change detection

The comparison lives in the core package, which owns the registry engine. The
package binds it to the published release:

```ts
import { detectColombiaBreakingChanges } from '@regulation-ledger/colombia';

const report = detectColombiaBreakingChanges(earlierRelease);
report.affectedSchemas; // schemas that changed
report.breakingChanges; // changes that break the consumers of the earlier release
report.isBreaking;
```

A change is breaking when it removes something a consumer relied on: a
schema, a property, a type, or the applicability that told the consumer the
schema applied to it. A change that only adds something is reported as
affected but is not breaking.
