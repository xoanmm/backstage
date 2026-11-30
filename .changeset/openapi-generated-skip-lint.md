---
'@backstage/repo-tools': patch
---

OpenAPI generation no longer fails on duplicate or unused imports in generated server and client code. Generated files are now cleaned up directly instead of by running ESLint on them.
