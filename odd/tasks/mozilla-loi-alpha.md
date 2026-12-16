Objective: Deliver the authorized regulation-ledger sprint through the v0.1.0-alpha closure gate.
Branch: main. Delivery strategy: ask-on-risk; push/release only under explicit maintainer authorization and repository policy.
Test runner: npm, Vitest, TypeScript, ESLint; exact commands recorded as implemented.

## Specs

1. **S1 — Maintainer-authorized policy/contact prelude.** The user authorized: “AUTORIZADO actualizar la política de los README (inglés y español) para permitir trabajo asistido por IA en este sprint, con divulgación explícita y honesta en la documentación (sección de asistencia de IA: qué agentes, revisión humana). No la edites tú directo: entra como primer commit del sprint vía worker.” Also: “AUTORIZADO reemplazar el correo personal en package.json y SECURITY.md por un contacto de proyecto: usa el canal ya documentado en docs/ (issues/Security advisories del repo de GitHub); si no existe contacto documentado, usa el canal de GitHub y deja nota en LOI-METRICAS.md para que el owner decida el correo definitivo.”
2. **S2 — Foundation.** “Estructura core + validate: `package.json` + `tsconfig.json` + linter + vitest en `core` y `validate`. Monorepo simple (npm workspaces o por paquete).”
3. **S3 — Core registry/profile.** “Registro JSON Schema + Perfil PyME (core): motor que recibe un perfil mínimo de pyme (sector CIIU, número de empleados, clase de riesgo, jurisdicción) y filtra los esquemas aplicables desde un registro JSON Schema versionado.”
4. **S4 — Colombia package.** “Primer paquete normativo Colombia: 2-3 esquemas JSON reales de ejemplo (checklist mínimo de cumplimiento laboral y Ley 1581 Habeas Data para pyme de 5-20 empleados). Registro versionado `v1.0.0` con detección básica de `breaking_changes`.”
5. **S5 — Snapshot chain.** “Snapshot + cadena de hashes (snapshot): snapshot JSON inmutable de la norma aplicada; registro de evidencia append-only con hash SHA-256 encadenado al registro anterior; script verificador de integridad.”
6. **S6 — CLI and CI.** “CLI + pruebas: CLI ejecutable (`npx regulation-ledger check` / `verify`); mínimo 8-12 pruebas unitarias/de integración en verde; GitHub Actions CI configurado y badge en verde.”
7. **S7 — README/release.** “README + Release: README actualizado con guía de 3 pasos para probar en local y salida real del CLI; tag `v0.1.0-alpha` publicado en GitHub Releases.”
8. **S8 — LOI metrics.** “Resumen de métricas para la LOI (NO envíes la LOI): lista de métricas reales logradas (commits, tests, esquemas publicados, tag/release, badge) en un archivo `LOI-METRICAS.md` en la raíz del repo.”
9. **S9 — Constraints and close gate.** “No publicar en npm. No incrustar secretos ni correos personales en el código o docs.” “Commits pequeños y descriptivos; push a `origin main` permitido con tests en verde.” “Máximo 5 iteraciones. Reporta avance parcial honesto si el tiempo no alcanza: mejor un release alpha con menos esquemas que nada.” Gate: “`npm test` (o vitest) en verde, CLI corre end-to-end, tag `v0.1.0-alpha` publicado, `LOI-METRICAS.md` con métricas reales.”

## Tasks

- T1 — S1 — delegated (worker required by maintainer) — pending — first sprint commit.
- T2 — S1 — inline — pending.
- T3 — S2 — inline — pending.
- T4 — S3 — inline — pending.
- T5 — S4 — inline — pending.
- T6 — S5 — inline — pending.
- T7 — S6 — inline — pending.
- T8 — S7-S9 — inline — pending; remote release gate awaits authorized credential/session.
- T9 — S8-S9 — inline — pending.

## Log

- L1: El mantenedor autorizó la decisión pendiente. Lee el brief completo en /tmp/sprint-regulation-ledger-brief.md, incluida la sección final 'DECISIÓN DEL MANTENEDOR': la política de IA se actualiza con divulgación, el contacto personal se reemplaza por el canal del repo, y el push y el release están autorizados. Continúa el sprint en orden desde el día 1 hasta el gate de cierre.
- L2: Leído completo el brief. Exploración de solo lectura completada; confirmó scaffold sin código, workspace npm existente, policy/contact pendientes y riesgos de toolchain. Skill registry del repo no existe.
- L3: La exploración reportó consultas remotas de solo lectura; no se harán más operaciones remotas hasta contar con autorización explícita también para el destino, operación y credential/session a usar.
