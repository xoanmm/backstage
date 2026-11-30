/*
 * Copyright 2025 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import fs from 'node:fs';
import { join } from 'node:path';

/**
 * Removes duplicate import and export statements from TypeScript/JavaScript files.
 * Preserves different import syntaxes, multi-line imports, and code structure.
 *
 * @param filePath - Absolute path to the file to deduplicate
 */
export function deduplicateImports(filePath: string): void {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const seen = new Set<string>();
  const result: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Handle import/export statements
    if (trimmed.startsWith('import ') || trimmed.startsWith('export ')) {
      let fullStatement = line;
      let endIndex = i;

      // Check if multi-line (has { but no })
      if (trimmed.includes('{') && !trimmed.includes('}')) {
        // Collect full multi-line statement
        while (endIndex < lines.length && !lines[endIndex].includes('}')) {
          endIndex++;
        }
        if (endIndex < lines.length) {
          fullStatement = lines.slice(i, endIndex + 1).join('\n');
        }
      }

      // Normalize for comparison (remove comments, extra spaces)
      const normalized = fullStatement
        .replace(/\/\/.*$/gm, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (!seen.has(normalized)) {
        seen.add(normalized);
        // Add all lines of the statement
        for (let j = i; j <= endIndex; j++) {
          result.push(lines[j]);
        }
      }

      i = endIndex + 1;
    } else {
      result.push(line);
      i++;
    }
  }

  fs.writeFileSync(filePath, result.join('\n'));
}

const NAMED_IMPORT =
  /^import\s*\{([^}]*)\}\s*from\s*(['"][^'"]+['"]);?[ \t]*\n?/gm;

/**
 * Removes named imports that are never referenced in the rest of the file,
 * and drops import statements that end up empty. Default and namespace
 * imports are left untouched.
 *
 * @param filePath - Absolute path to the file to clean up
 */
export function removeUnusedImports(filePath: string): void {
  const content = fs.readFileSync(filePath, 'utf8');
  const body = content.replace(NAMED_IMPORT, '');

  const result = content.replace(NAMED_IMPORT, (statement, names, source) => {
    const used = (names as string)
      .split(',')
      .map(name => name.trim())
      .filter(Boolean)
      .filter(name => {
        const local = name
          .split(/\s+as\s+/)
          .pop()!
          .trim();
        return new RegExp(
          `(^|[^\\w$])${local.replace(/\$/g, '\\$')}($|[^\\w$])`,
        ).test(body);
      });
    if (used.length === 0) {
      return '';
    }
    if (
      used.length === (names as string).split(',').filter(n => n.trim()).length
    ) {
      return statement;
    }
    return `import { ${used.join(', ')} } from ${source};\n`;
  });

  if (result !== content) {
    fs.writeFileSync(filePath, result);
  }
}

/**
 * Removes duplicate and unused imports from every TypeScript file in a
 * directory, including files in nested directories such as `apis/`.
 *
 * @param directory - Absolute path to the directory to process
 */
export function deduplicateImportsInDirectory(directory: string): void {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      deduplicateImportsInDirectory(entryPath);
    } else if (entry.name.endsWith('.ts')) {
      deduplicateImports(entryPath);
      removeUnusedImports(entryPath);
    }
  }
}
