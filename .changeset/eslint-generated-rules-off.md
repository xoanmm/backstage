---
'@backstage/cli': patch
---

The shared ESLint configuration now turns off unused import, duplicate declaration, license header and import spacing rules for generated files under `src/**/generated`, instead of enforcing them.
