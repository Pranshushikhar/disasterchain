/**
 * Cloudflare Pages Function: DisasterChain Edge API Gateway
 *
 * Catches all requests directed to /api/* and proxies them to the
 * DisasterChain backend service (Express on Render) with:
 * - CORS preflight handling at edge
 * - Bidirectional header forwarding (forwarding client IP, proto, host)
 * - Safe streaming of request and response bodies
 * - Edge-level error handling with structured JSON responses
 */

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // Fast CORS preflight handling at Cloudflare edge
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-disasterchain-cached',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  // Derive target backend origin:
  // 1. env.BACKEND_URL (Cloudflare Pages dashboard environment variable)
  // 2. env.REACT_APP_API_URL stripped of /api
  // 3. Fallback to production Render service
  const backendOrigin = (
    env.BACKEND_URL ||
    (env.REACT_APP_API_URL ? env.REACT_APP_API_URL.replace(/\/api\/?$/, '') : '') ||
    'https://disasterrchain-backend.onrender.com'
  ).replace(/\/+$/, '');

  // Target backend endpoint preserving exact pathname and query parameters
  const targetUrl = new URL(url.pathname + url.search, backendOrigin);

  // Clone and forward request headers
  const forwardHeaders = new Headers(request.headers);
  forwardHeaders.set('X-Forwarded-Host', url.host);
  forwardHeaders.set('X-Forwarded-Proto', url.protocol.replace(':', ''));
  const clientIp = request.headers.get('cf-connecting-ip');
  if (clientIp) {
    forwardHeaders.set('X-Real-IP', clientIp);
  }

  const requestInit = {
    method: request.method,
    headers: forwardHeaders,
    redirect: 'follow',
  };

  // Forward body for mutation methods
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    requestInit.body = request.body;
  }

  try {
    const backendResponse = await fetch(targetUrl.toString(), requestInit);

    // Clone response headers and enforce CORS
    const responseHeaders = new Headers(backendResponse.headers);
    responseHeaders.set('Access-Control-Allow-Origin', '*');
    responseHeaders.set('Access-Control-Allow-Credentials', 'true');

    return new Response(backendResponse.body, {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: 'EdgeGatewayError',
        message: 'Cloudflare Pages edge function failed to reach DisasterChain backend service.',
        details: error.message || 'Unknown network error',
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }
}
