import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, link, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const KEEP = 30;

const SQLITE = '/usr/bin/sqlite3';

// a safe copy of a database in use: made by macOS's own sqlite3, or by Node where that is missing
export async function copyDatabase(from: string, to: string, program = SQLITE): Promise<void> {
  if (existsSync(program)) {
    // double quotes: inside single ones sqlite3 cannot read a folder name with an apostrophe
    await run(program, [from, `.backup "${to.replace(/["\\]/g, '\\$&')}"`]);
    return;
  }
  const { DatabaseSync, backup: copy } = await import('node:sqlite');
  const db = new DatabaseSync(from, { readOnly: true });
  try {
    await copy(db, to);
  } finally {
    db.close();
  }
}

export interface BackupResult {
  folder: string;
  files: number;
}

// a complete dated copy; unchanged files are hard links, so only new files take space
export async function backup(
  dbFile: string,
  mediaDir: string,
  root: string,
  reason: string,
): Promise<BackupResult> {
  await mkdir(root, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const folder = path.join(root, `${stamp} ${reason}`);
  const previous = (await readdir(root))
    .filter((n) => !n.startsWith('.'))
    .sort()
    .at(-1);
  await mkdir(path.join(folder, 'media'), { recursive: true });
  if (existsSync(dbFile)) await copyDatabase(dbFile, path.join(folder, 'cms.db'));
  let files = 0;
  if (existsSync(mediaDir)) {
    for (const name of await readdir(mediaDir)) {
      const src = path.join(mediaDir, name);
      const s = await stat(src);
      if (!s.isFile()) continue;
      const dest = path.join(folder, 'media', name);
      const prev = previous ? path.join(root, previous, 'media', name) : '';
      const p = prev && existsSync(prev) ? await stat(prev) : null;
      if (p && p.size === s.size && p.mtimeMs >= s.mtimeMs) await link(prev, dest);
      else await copyFile(src, dest);
      files++;
    }
  }
  const all = (await readdir(root)).filter((n) => !n.startsWith('.')).sort();
  for (const old of all.slice(0, Math.max(0, all.length - KEEP)))
    await rm(path.join(root, old), { recursive: true, force: true });
  return { folder, files };
}
