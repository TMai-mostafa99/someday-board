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

const words = 'apple berry cloud daisy ember fern grape honey island jelly kite lemon maple nectar ocean peach quartz river sunny tulip umbra velvet willow yarrow zebra amber breeze coral dune echo frost glow'.split(' ')

function temporaryPassword() {
  const n = [...crypto.getRandomValues(new Uint32Array(6))]
  return n.slice(0, 5).map((x) => words[x % words.length]).join('-') + '-' + (100 + (n[5] % 900))
}

// Everything here is for Mai only.
async function admin(body: Body, userId: string) {
  const me = check(await db.from('profiles').select('is_admin').eq('id', userId).maybeSingle())
  if (!me?.is_admin) return reply({ error: 'forbidden' }, 403)

  if (body.action === 'friends') {
    const columns = 'id, name, is_admin, must_change_password, stickers_made, created_at'
    return reply({ friends: check(await db.from('profiles').select(columns).order('created_at')) })
  }

  const id = String(body.id ?? '')
  const friend = check(await db.from('profiles').select('id, is_admin').eq('id', id).maybeSingle())
  if (!friend) return reply({ error: 'missing' }, 404)
  if (friend.is_admin) return reply({ error: 'admin' }, 400)

  if (body.action === 'reset') {
    const password = temporaryPassword()
    check(await db.from('profiles').update({ must_change_password: true }).eq('id', id))
    check(await db.auth.admin.updateUserById(id, { password }))
    return reply({ password })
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'method' }, 405)
  try {
    const body: Body = await req.json()
    if (body.action === 'signup') return await signup(body, req)

    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? ''
    const { data } = await db.auth.getUser(token)
    if (!data?.user) return reply({ error: 'signin' }, 401)
    if (['friends', 'reset', 'remove'].includes(String(body.action))) return await admin(body, data.user.id)
    return reply({ error: 'action' }, 400)
  } catch (e) {
    // Details go to the private log, not to the browser.
    console.error(e instanceof Error ? e.message : e)
    return reply({ error: 'server' }, 500)
  }
})
