import { execFile, spawn } from 'node:child_process';
import path from 'node:path';

export interface BuildOptions {
  webRoot: string;
  contentDir: string;
  outDir: string;
  siteUrl?: string | undefined;
  log: (line: string) => void;
}

function node(
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  log: (l: string) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    const take = (chunk: Buffer) => {
      const s = chunk.toString();
      tail = (tail + s).slice(-6000);
      for (const line of s.split('\n')) {
        // an empty journal or page folder is normal, not worth a note
        if (
          !/error|warn/i.test(line) ||
          /No files found matching|does not exist or is empty|does not exist\./.test(line)
        )
          continue;
        if (line.trim()) log(line.trim());
      }
    };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve(tail) : reject(new Error(tail.trim().split('\n').slice(-12).join('\n'))),
    );
  });
}

// the site's own build (Astro, then the search index), run with node directly
export async function buildSite(o: BuildOptions): Promise<void> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: 'production',
    CONTENT_DIR: o.contentDir,
    OUT_DIR: o.outDir,
    ...(o.siteUrl ? { SITE_URL: o.siteUrl } : {}),
  };
  delete env['PAGE_SIZE'];
  if (!o.siteUrl) delete env['SITE_URL'];
  await node(
    [path.join(o.webRoot, 'node_modules/astro/bin/astro.mjs'), 'build'],
    o.webRoot,
    env,
    o.log,
  );
  await node(
    [
      path.join(o.webRoot, 'node_modules/pagefind/lib/runner/bin.cjs'),
      '--site',
      o.outDir,
      '--quiet',
    ],
    o.webRoot,
    env,
    o.log,
  );
}

const git = (args: string[], cwd: string): Promise<number> =>
  new Promise((resolve) => {
    execFile('git', args, { cwd }, (e) => {
      const code = (e as { code?: number | string } | null)?.code;
      resolve(e ? (typeof code === 'number' ? code : 127) : 0);
    });
  });

// true when the live site was made with code this Mac does not have. Publishing from here would then
// put the older design back online. When nothing certain can be said, publishing goes on as usual
export async function liveCodeIsNewer(
  siteUrl: string,
  root: string,
  call: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const res = await call(new URL('/version.json', siteUrl), {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const { commit } = (await res.json()) as { commit?: unknown };
    if (typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit)) return false;
    // not a git folder, or no git on this Mac
    if ((await git(['rev-parse', 'HEAD'], root)) !== 0) return false;
    return (await git(['merge-base', '--is-ancestor', commit, 'HEAD'], root)) !== 0;
  } catch {
    return false;
  }
}

export interface DeployOptions {
  webRoot: string;
  siteUrl: string;
  log: (line: string) => void;
}

// every address the site answers on; a bare domain also gets its www (forwarded by a Cloudflare rule)
export function siteDomains(siteUrl: string): string[] {
  const host = new URL(siteUrl).hostname;
  return host.split('.').length === 2 ? [host, `www.${host}`] : [host];
}

// uploads apps/web/dist to Cloudflare and points the domains at it; a domain left out is detached
export async function deploySite(o: DeployOptions): Promise<void> {
  await node(
    [
      path.join(o.webRoot, 'node_modules/wrangler/bin/wrangler.js'),
      'deploy',
      ...siteDomains(o.siteUrl).flatMap((d) => ['--domain', d]),
    ],
    o.webRoot,
    { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
    o.log,
  );
}
