/**
 * The versioned Colombian registry release.
 *
 * The release is data: it states what each published schema declares about
 * itself. It never asserts on its own that a schema is legally required, and
 * the applicability criteria it carries are the ones the repository and the
 * S4 specification name for the small PyME audience this release serves.
 */

import { ANY_SECTOR, createSchemaRegistry, type SchemaRegistry } from '@regulation-ledger/core';

import {
  DATA_PROTECTION_SCHEMA_ID,
  DATA_PROTECTION_SCHEMA_VERSION,
  dataProtectionJsonSchema,
} from './schemas/data-protection.js';
import {
  LABOUR_COMPLIANCE_SCHEMA_ID,
  LABOUR_COMPLIANCE_SCHEMA_VERSION,
  labourComplianceJsonSchema,
} from './schemas/labour-compliance.js';

/** Identifier of the Colombian registry. */
export const COLOMBIA_REGISTRY_ID = 'co.normativa';

/** Version of the Colombian registry release, without the `v` prefix. */
export const COLOMBIA_REGISTRY_VERSION = '1.0.0';

/**
 * The published release, declared as `v1.0.0`.
 *
 * The scope follows the repository: the employee band of the S4 specification
 * (a PyME of 5 to 20 employees), the risk band of the small-enterprise
 * templates of `docs/en/SPEC.md` section 2.3, the Colombian jurisdiction and
 * no sector restriction, because the base templates of that section apply to
 * every sector and the sector templates are additive.
 */
export const colombiaRegistry: SchemaRegistry = createSchemaRegistry({
  id: COLOMBIA_REGISTRY_ID,
  version: 'v1.0.0',
  schemas: [
    {
      id: LABOUR_COMPLIANCE_SCHEMA_ID,
      version: LABOUR_COMPLIANCE_SCHEMA_VERSION,
      title: 'Minimum labour compliance checklist (SG-SST)',
      applicability: {
        jurisdiction: 'CO',
        riskClasses: ['I', 'II', 'III'],
        sectors: [ANY_SECTOR],
        minEmployees: 5,
        maxEmployees: 20,
      },
      jsonSchema: labourComplianceJsonSchema,
    },
    {
      id: DATA_PROTECTION_SCHEMA_ID,
      version: DATA_PROTECTION_SCHEMA_VERSION,
      title: 'Personal data handling record (Colombian Law 1581, Habeas Data)',
      applicability: {
        jurisdiction: 'CO',
        riskClasses: ['I', 'II', 'III', 'IV', 'V'],
        sectors: [ANY_SECTOR],
        minEmployees: 5,
        maxEmployees: 20,
      },
      jsonSchema: dataProtectionJsonSchema,
    },
  ],
});
