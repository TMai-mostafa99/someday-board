// Someday Board's private server. Every request is a POST with an "action".
// Keys and the friends password are read from Supabase secrets, never from this file.
import { createClient } from 'npm:@supabase/supabase-js@2'

const env = (name: string) => Deno.env.get(name) ?? ''
const keys = env('SUPABASE_SECRET_KEYS')
const secret = (keys && JSON.parse(keys).default) || env('SUPABASE_SERVICE_ROLE_KEY')

// Full access to the project. Only ever used here on the server.
const db = createClient(env('SUPABASE_URL'), secret, { auth: { persistSession: false, autoRefreshToken: false } })

type Body = Record<string, unknown>
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

function check<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message)
  return data
}

async function sha256(text: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Supabase accounts need an email, so each name gets a made-up one that can never receive mail.
// src/api.js does the same thing for signing in. Keep the two in step.
const nameKey = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
const emailFor = async (name: string) => (await sha256(nameKey(name))).slice(0, 40) + '@someday-board.invalid'

async function signup(body: Body, req: Request) {
  const name = String(body.name ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ')
  const password = String(body.password ?? '')
  if (!name || name.length > 30) return reply({ error: 'name' }, 400)
  if (password.length < 8 || password.length > 72) return reply({ error: 'password' }, 400)
  const expected = env('FRIENDS_PASSWORD')
  if (!expected) throw new Error('FRIENDS_PASSWORD is not set')

  // Count this try before checking it, so a burst of guesses can't slip through together.
  const who = await sha256(req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown')
  check(await db.from('signup_attempts').delete().lt('at', new Date(Date.now() - 3600_000).toISOString()))
  const attempt = check(await db.from('signup_attempts').insert({ who }).select('id').single())
  const recent = check(await db.from('signup_attempts').select('who')) ?? []
  if (recent.length > 60 || recent.filter((r) => r.who === who).length > 8) return reply({ error: 'slow' }, 429)

  // Comparing hashes keeps the timing the same however close a guess is.
  if ((await sha256(String(body.friends ?? ''))) !== (await sha256(expected))) return reply({ error: 'friends' }, 403)
  check(await db.from('signup_attempts').delete().eq('id', attempt!.id))

  const key = nameKey(name)
  if (check(await db.from('profiles').select('id').eq('name_key', key).maybeSingle())) return reply({ error: 'taken' }, 409)
  const { data, error } = await db.auth.admin.createUser({ email: await emailFor(name), password, email_confirm: true })
  if (error?.code === 'email_exists') return reply({ error: 'taken' }, 409)
  if (error?.code === 'weak_password') return reply({ error: 'password' }, 400)
  if (error) throw error
  const { error: failed } = await db.from('profiles').insert({ id: data.user!.id, name, name_key: key })
  if (failed) {
    await db.auth.admin.deleteUser(data.user!.id)
    throw new Error(failed.message)
  }
  return reply({ ok: true })
}

// Everything here is for Mai only.
async function admin(body: Body, userId: string) {
  const me = check(await db.from('profiles').select('is_admin').eq('id', userId).maybeSingle())
  if (!me?.is_admin) return reply({ error: 'forbidden' }, 403)

  if (body.action === 'friends') {
    const columns = 'id, name, is_admin, stickers_made, created_at'
    return reply({ friends: check(await db.from('profiles').select(columns).order('created_at')) })
  }

  const id = String(body.id ?? '')
  const friend = check(await db.from('profiles').select('id, is_admin').eq('id', id).maybeSingle())
  if (!friend) return reply({ error: 'missing' }, 404)
  if (friend.is_admin) return reply({ error: 'admin' }, 400)

  if (body.action === 'reset') {
    const password = String(body.password ?? '')
    if (password.length < 8 || password.length > 72) return reply({ error: 'password' }, 400)
    const { error } = await db.auth.admin.updateUserById(id, { password })
    if (error?.code === 'weak_password') return reply({ error: 'password' }, 400)
    if (error) throw error
    return reply({ ok: true })
  }

  // remove: pictures first, then the account, which takes the profile and board with it.
  for (;;) {
    const files = check(await db.storage.from('pictures').list(id, { limit: 100 })) ?? []
    if (!files.length) break
    check(await db.storage.from('pictures').remove(files.map((f) => id + '/' + f.name)))
  }
  check(await db.auth.admin.deleteUser(id))
  return reply({ ok: true })
}

// Repeated searches are remembered for a while, because all friends share one hourly Unsplash limit.
const searches = new Map<string, { at: number; result: unknown }>()
const unsplash = (url: string | URL, key: string) =>
  fetch(url, { headers: { Authorization: 'Client-ID ' + key, 'Accept-Version': 'v1' } })

async function photos(body: Body) {
  const query = String(body.query ?? '').trim().toLowerCase().slice(0, 80)
  const page = Math.min(20, Math.max(1, Math.floor(Number(body.page)) || 1))
  if (!query) return reply({ error: 'query' }, 400)
  const key = env('UNSPLASH_KEY').trim()
  if (!key) return reply({ error: 'nokey' }, 503)

  const id = page + ' ' + query
  const known = searches.get(id)
  if (known && Date.now() - known.at < 6 * 3600_000) return reply(known.result)

  const search = new URLSearchParams({ query, page: String(page), per_page: '24', content_filter: 'high' })
  const res = await unsplash('https://api.unsplash.com/search/photos?' + search, key)
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) return reply({ error: 'busy' }, 429)
  if (res.status === 401) return reply({ error: 'badkey' }, 503)
  if (!res.ok) throw new Error('Unsplash answered ' + res.status)
  const data = await res.json()
  const result = {
    more: page < Math.min(20, data.total_pages),
    // deno-lint-ignore no-explicit-any
    photos: data.results.filter((p: any) => p.urls.regular.startsWith('https://images.unsplash.com/')).map((p: any) => ({
      id: p.id, src: p.urls.regular, thumb: p.urls.small, alt: p.alt_description || 'Photo',
      by: p.user.name, user: p.user.username, use: p.links.download_location,
    })),
  }
  if (searches.size > 300) searches.clear()
  searches.set(id, { at: Date.now(), result })
  return reply(result)
}

// Unsplash asks to be told when a photo is used, so its photographer gets counted.
async function photoUsed(body: Body) {
  const url = URL.parse(String(body.use ?? ''))
  if (url?.origin !== 'https://api.unsplash.com' || !/^\/photos\/[\w-]+\/download$/.test(url.pathname)) return reply({ error: 'photo' }, 400)
  const res = await unsplash(url, env('UNSPLASH_KEY').trim())
  await res.body?.cancel()
  return reply({ ok: res.ok })
}

// Draws two versions of a wish with FLUX on Cloudflare, so there is a spare when one comes out odd.
async function create(body: Body, userId: string) {
  const wish = String(body.wish ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)
  if (!wish) return reply({ error: 'wish' }, 400)
  const account = env('CLOUDFLARE_ACCOUNT').trim()
  const key = env('CLOUDFLARE_KEY').trim()
  if (!account || !key) return reply({ error: 'nokey' }, 503)

  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/@cf/black-forest-labs/flux-1-schnell`
  const prompt = (view: string) => `cute sticker of ${wish}, ${view}, bright cheerful colors, fully colored flat vector illustration, bold simple shapes, clean outline, single centered subject, isolated on a plain solid white background, no shadow`
  const draw = async (view: string) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt(view), steps: 4 }),
      signal: AbortSignal.timeout(60_000),
    })
    const data = await res.json().catch(() => null)
    const image = data?.result?.image
    if (res.ok && typeof image === 'string' && image) return { image }
    const code = data?.errors?.[0]?.code
    console.error('Cloudflare answered', res.status, code, data?.errors?.[0]?.message)
    if (code === 3036) return { error: 'empty' }
    if (res.status === 429 || res.status === 408) return { error: 'busy' }
    if ([401, 403, 404].includes(res.status)) return { error: 'badkey' }
    if (code === 3030 || /nsfw|flagged/i.test(data?.errors?.[0]?.message ?? '')) return { error: 'refused' }
    return { error: 'again' }
  }
  const tries = await Promise.all([draw('front view'), draw('three-quarter view')].map((d) => d.catch((e) => {
    console.error('Cloudflare', e instanceof Error ? e.message : e)
    return { error: 'again' }
  })))
  const images = tries.flatMap((t) => ('image' in t ? [t.image] : []))
  if (!images.length) return reply(tries[0], 503)

  const { stickers_made } = check(await db.from('profiles').select('stickers_made').eq('id', userId).single())!
  check(await db.from('profiles').update({ stickers_made: stickers_made + images.length }).eq('id', userId))
  return reply({ images })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'method' }, 405)
  try {
    const body: Body = await req.json()
    if (body.action === 'signup') return await signup(body, req)

    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? ''
    const { data } = await db.auth.getUser(token)
    if (!data?.user) return reply({ error: 'signin' }, 401)
    if (body.action === 'photos') return await photos(body)
    if (body.action === 'photo-used') return await photoUsed(body)
    if (body.action === 'create') return await create(body, data.user.id)
    if (['friends', 'reset', 'remove'].includes(String(body.action))) return await admin(body, data.user.id)
    return reply({ error: 'action' }, 400)
  } catch (e) {
    // Details go to the private log, not to the browser.
    console.error(e instanceof Error ? e.message : e)
    return reply({ error: 'server' }, 500)
  }
})
