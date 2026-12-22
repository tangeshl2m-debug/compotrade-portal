const SUPABASE_URL = 'https://onrdwefptqcuwyhszqva.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_uQveTGks8IMtiw6s5lcvDg_Zqmeidhw';

async function pingSupabase() {
  const startedAt = Date.now();
  const timestamp = new Date().toISOString();

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/site_content?select=id&limit=1`,
    {
      method: 'GET',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Accept: 'application/json',
      },
    }
  );

  await response.text();

  const result = {
    ok: response.ok,
    status: response.status,
    durationMs: Date.now() - startedAt,
    timestamp,
  };

  console.log(JSON.stringify({ event: 'supabase_keepalive', ...result }));

  if (!response.ok) {
    throw new Error(`Supabase keepalive ping failed with HTTP ${response.status}`);
  }

  return result;
}

export default {
  async scheduled(_controller, _env, ctx) {
    ctx.waitUntil(pingSupabase());
  },

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      try {
        const result = await pingSupabase();
        return Response.json(result, {
          status: 200,
          headers: { 'Cache-Control': 'no-store' },
        });
      } catch (err) {
        return Response.json(
          {
            ok: false,
            error: err instanceof Error ? err.message : 'Keepalive failed',
            timestamp: new Date().toISOString(),
          },
          { status: 502, headers: { 'Cache-Control': 'no-store' } }
        );
      }
    }
    return new Response('Not Found', { status: 404 });
  },
};
