import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { copyDatabase } from '../src/publish/backup.ts';
import { liveCodeIsNewer, siteDomains } from '../src/publish/build.ts';

describe('site domains', () => {
  it('keeps www on a bare domain, so it is never detached by a deploy', () => {
    expect(siteDomains('https://crochetsimplified.com')).toEqual([
      'crochetsimplified.com',
      'www.crochetsimplified.com',
    ]);
  });

  it('adds nothing to a subdomain', () => {
    expect(siteDomains('https://crochet.example.dev/')).toEqual(['crochet.example.dev']);
  });
});

describe('publishing never puts older code online', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'code-'));
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], {
      cwd: folder,
      encoding: 'utf8',
    }).trim();
  git('init', '-q');
  const commit = (name: string) => {
    git('commit', '-q', '--allow-empty', '--no-gpg-sign', '-m', name);
    return git('rev-parse', 'HEAD');
  };
  const old = commit('old design');
  const fresh = commit('new design');
  const live = (body: unknown, status = 200) =>
    (() => Promise.resolve(Response.json(body, { status }))) as unknown as typeof fetch;
  const newer = (body: unknown, root = folder, status = 200) =>
    liveCodeIsNewer('https://example.com', root, live(body, status));

  it('goes on when this Mac has the live code, or something newer', async () => {
    expect(await newer({ commit: old })).toBe(false);
    expect(await newer({ commit: fresh })).toBe(false);
  });

  it('stops when the live code is missing here', async () => {
    expect(await newer({ commit: 'f'.repeat(40) })).toBe(true);
    git('checkout', '-q', old);
    expect(await newer({ commit: fresh })).toBe(true);
  });

  it('goes on when nothing certain can be said', async () => {
    expect(await newer({}, folder, 404)).toBe(false);
    expect(await newer({ commit: 'main' })).toBe(false);
    expect(await newer({ commit: fresh }, tmpdir())).toBe(false);
    const offline = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect(await liveCodeIsNewer('https://example.com', folder, offline)).toBe(false);
  });
});

describe('the database copy', () => {
  it('is complete with and without the sqlite3 program', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "it's a copy "));
    const from = path.join(dir, 'cms.db');
    const db = new DatabaseSync(from);
    db.exec("create table patterns (title text); insert into patterns values ('Baby Bat')");
    for (const [name, program] of [
      ['a.db', undefined],
      ['b.db', '/no/such/program'],
    ] as const) {
      await copyDatabase(from, path.join(dir, name), program);
      const copy = new DatabaseSync(path.join(dir, name), { readOnly: true });
      expect(copy.prepare('select title from patterns').all()).toEqual([{ title: 'Baby Bat' }]);
      copy.close();
    }
    db.close();
  });
});
