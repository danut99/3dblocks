import { createServer } from 'vite'

const host = '127.0.0.1'
const port = 5289
const origin = `http://${host}:${port}`
const mockCode = 'blokvale-local-code'
const mockRefreshToken = 'blokvale-local-refresh'
const allowedRoutes = new Set(['/', '/arena', '/atelier', '/challenges', '/meadow'])
const user = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'explorer@example.test',
  is_anonymous: false,
  app_metadata: { provider: 'google', providers: ['google'] },
  user_metadata: { name: 'Local Explorer' },
  created_at: '2026-01-01T00:00:00.000Z',
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  response.end(body === undefined ? undefined : JSON.stringify(body))
}

function mockSession() {
  const expiresIn = 3600
  const expiresAt = Math.floor(Date.now() / 1000) + expiresIn
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  // Give the browser SDK a session-shaped fixture with a deliberately fake signature.
  const header = encode({ alg: 'HS256', typ: 'JWT' })
  const payload = encode({ sub: user.id, exp: expiresAt, role: user.role, is_anonymous: false })
  return {
    access_token: `${header}.${payload}.mock`,
    token_type: 'bearer',
    refresh_token: mockRefreshToken,
    expires_in: expiresIn,
    expires_at: expiresAt,
    user,
  }
}

async function handleAuth(request, response, url) {
  const query = url.searchParams
  if (request.method === 'GET' && url.pathname === '/auth/v1/authorize') {
    const redirect = new URL(query.get('redirect_to') || '/', origin)
    if (query.get('provider') !== 'google' || redirect.origin !== origin || !allowedRoutes.has(redirect.pathname)) {
      return sendJson(response, 400, { message: 'Unexpected mock Google sign-in request' })
    }
    redirect.searchParams.set('code', mockCode)
    response.writeHead(302, { Location: redirect.href, 'Cache-Control': 'no-store' })
    return response.end()
  }

  if (request.method === 'POST' && url.pathname === '/auth/v1/token') {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString())
    const grant = query.get('grant_type')
    const exchange = grant === 'pkce' && body.auth_code === mockCode && body.code_verifier
    const refresh = grant === 'refresh_token' && body.refresh_token === mockRefreshToken
    return exchange || refresh
      ? sendJson(response, 200, mockSession())
      : sendJson(response, 400, { message: 'Unexpected mock token request' })
  }

  if (request.method === 'POST' && url.pathname === '/auth/v1/logout') return sendJson(response, 204)
  if (request.method === 'GET' && url.pathname === '/auth/v1/user') return sendJson(response, 200, user)
  return sendJson(response, 404, { message: 'Endpoint unavailable in mock auth mode' })
}

export const server = await createServer({
  cacheDir: 'node_modules/.vite-mock-auth',
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(origin),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_mock'),
  },
  server: { host, port, strictPort: true },
  plugins: [{
    name: 'blokvale-mock-auth',
    configureServer(vite) {
      vite.middlewares.use((request, response, next) => {
        const url = new URL(request.url, origin)
        if (url.pathname.startsWith('/auth/v1/')) {
          void handleAuth(request, response, url).catch(() => {
            sendJson(response, 400, { message: 'Invalid mock auth request' })
          })
          return
        }
        if (url.pathname.startsWith('/rest/v1/')) {
          if (request.method === 'GET') return sendJson(response, 200, [])
          return sendJson(response, 501, { message: 'Cloud writes are unavailable in mock auth mode' })
        }
        next()
      })
    },
  }],
})

await server.listen()
console.log(`Blokvale mock Google sign-in is ready at ${origin}`)
