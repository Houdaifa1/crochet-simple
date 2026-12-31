import type { APIRoute } from 'astro';
import { stitchChart } from '../../lib/stitch-pdf';

export const GET: APIRoute = async ({ site }) =>
  new Response(Buffer.from(await stitchChart((site ?? new URL('https://example.com')).href)), {
    headers: { 'content-type': 'application/pdf' },
  });
