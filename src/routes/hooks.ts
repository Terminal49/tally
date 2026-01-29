import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { MOLTBOT_PORT } from '../config';
import { ensureMoltbotGateway } from '../gateway';

/**
 * Webhook routes - NO Cloudflare Access authentication required
 *
 * These routes are mounted BEFORE the CF Access auth middleware so that
 * external services can POST webhooks without a CF Access JWT.
 * The clawdbot gateway handles its own hook token authentication.
 */
const hooks = new Hono<AppEnv>();

// ALL /hooks/* - Proxy webhook requests to the gateway
hooks.all('/hooks/*', async (c) => {
  const sandbox = c.get('sandbox');

  // Ensure moltbot is running
  try {
    await ensureMoltbotGateway(sandbox, c.env);
  } catch (error) {
    console.error('[HOOKS] Failed to start gateway:', error);
    return c.json({ error: 'Gateway not available' }, 503);
  }

  // Proxy the full request to the gateway
  const request = c.req.raw;
  const url = new URL(request.url);

  console.log('[HOOKS] Proxying:', c.req.method, url.pathname + url.search);

  const response = await sandbox.containerFetch(request, MOLTBOT_PORT);

  console.log('[HOOKS] Response status:', response.status);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
});

export { hooks };
