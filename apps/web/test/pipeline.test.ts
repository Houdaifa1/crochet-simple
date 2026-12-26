import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../../..');
const pipeline = readFileSync(resolve(root, '.github/workflows/check.yml'), 'utf8');

describe('the pipeline', () => {
  it('tests in the browsers this version of Playwright was made for', () => {
    const { devDependencies } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
      devDependencies: Record<string, string>;
    };
    expect(pipeline).toContain(
      `mcr.microsoft.com/playwright:v${devDependencies['@playwright/test']}-noble`,
    );
  });

  it('runs only exact versions of the actions it borrows', () => {
    const used = [...pipeline.matchAll(/uses: (\S+)/g)].map((m) => m[1]!);
    expect(used.length).toBeGreaterThan(10);
    for (const action of used) expect(action).toMatch(/^[\w-]+\/[\w-]+(?:\/[\w-]+)?@[0-9a-f]{40}$/);
  });

  it('shows the Cloudflare key only to the steps that need it', () => {
    const lines = pipeline.split('\n').filter((l) => l.includes('secrets.CLOUDFLARE_API_TOKEN'));
    // ten spaces: inside one step, never a whole job
    for (const line of lines) expect(line).toMatch(/^ {10}CLOUDFLARE_API_TOKEN/);
  });
});
