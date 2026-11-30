---
'@backstage/repo-tools': patch
---

OpenAPI generation no longer fails on duplicate or unused imports in generated server and client code. Generated files now have their imports organized with TypeScript instead of being fixed by ESLint.
