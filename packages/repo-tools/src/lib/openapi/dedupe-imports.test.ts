/*
 * Copyright 2026 The Backstage Authors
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

import { createMockDirectory } from '@backstage/backend-test-utils';
import fs from 'node:fs';
import {
  deduplicateImports,
  deduplicateImportsInDirectory,
  removeUnusedImports,
} from './dedupe-imports';

describe('dedupe-imports', () => {
  const mockDir = createMockDirectory();

  const duplicated = `import { A } from './A';
import {
  B,
  C,
} from './B';
import { A } from './A';
import {
  B,
  C,
} from './B';
export const x: [A, B, C] | undefined = undefined;
`;

  it('removes repeated single and multi-line imports', () => {
    mockDir.setContent({ 'file.ts': duplicated });

    deduplicateImports(mockDir.resolve('file.ts'));

    expect(fs.readFileSync(mockDir.resolve('file.ts'), 'utf8')).toBe(
      `import { A } from './A';
import {
  B,
  C,
} from './B';
export const x: [A, B, C] | undefined = undefined;
`,
    );
  });

  it('deduplicates files in nested directories and ignores other files', () => {
    mockDir.setContent({
      'index.ts': duplicated,
      'apis/Api.server.ts': duplicated,
      'apis/deep/Other.ts': duplicated,
      'notes.md': duplicated,
    });

    deduplicateImportsInDirectory(mockDir.path);

    const imports = (file: string) =>
      fs.readFileSync(mockDir.resolve(file), 'utf8').split("from './A'")
        .length - 1;
    expect(imports('index.ts')).toBe(1);
    expect(imports('apis/Api.server.ts')).toBe(1);
    expect(imports('apis/deep/Other.ts')).toBe(1);
    expect(imports('notes.md')).toBe(2);
  });

  it('removes unused named imports and keeps used ones', () => {
    mockDir.setContent({
      'file.ts': `import { A, B as Renamed, C } from './models';
import { Unused } from './unused';
import Default from './default';
import {
  D,
  E,
} from './multi';

export type X = A | Renamed | D;
export const d = Default;
`,
    });

    removeUnusedImports(mockDir.resolve('file.ts'));

    expect(fs.readFileSync(mockDir.resolve('file.ts'), 'utf8')).toBe(
      `import { A, B as Renamed } from './models';
import Default from './default';
import { D } from './multi';

export type X = A | Renamed | D;
export const d = Default;
`,
    );
  });
});
