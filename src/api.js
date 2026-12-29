import { createClient } from '@supabase/supabase-js'
import { stickerById } from './stickers.js'

// Both values are public. The database rules and the private function do the protecting.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY
export const supabase = createClient(url, key)
const pictures = supabase.storage.from('pictures')

// Must match emailFor in supabase/functions/api/index.ts.
async function emailFor(name) {
  const plain = name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(plain))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40) + '@someday-board.invalid'
}

export class Refused extends Error {
  constructor(code) { super(code); this.code = code }
}

// Calls the private function. Throws Refused with a short code such as "friends" or "taken".
export async function ask(action, body = {}) {
  const { data, error } = await supabase.functions.invoke('api', { body: { action, ...body } })
  if (!error) return data
  const answer = await error.context?.json?.().catch(() => null)
  throw new Refused(answer?.error ?? 'offline')
}

export async function signIn(name, password) {
  const { error } = await supabase.auth.signInWithPassword({ email: await emailFor(name), password })
  if (!error) return
  if (error.code === 'invalid_credentials') throw new Refused('wrong')
  throw new Refused(error.status === 429 ? 'slow' : 'offline')
}

export async function signUp(name, password, friends) {
  await ask('signup', { name, password, friends })
  await signIn(name, password)
}

export const signOut = () => supabase.auth.signOut({ scope: 'local' })

// The signed-in friend, or null. An account Mai removed counts as signed out.
export async function whoAmI() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return null
  const { data, error } = await supabase.from('profiles').select('id, name, is_admin').eq('id', session.user.id).maybeSingle()
  if (error) throw new Refused('offline')
  if (!data) await signOut()
  return data
}

// Pictures are private, so they are downloaded once and shown from memory.
const shown = new Map()
function show(path) {
  if (!shown.has(path)) {
    shown.set(path, pictures.download(path).then(({ data, error }) => {
      if (error) { shown.delete(path); throw error }
      return URL.createObjectURL(data)
    }))
  }
  return shown.get(path)
}

// A cut-out remembers the picture it came from, so the background can come back.
export const wholePicture = async (item) => (item.whole.path ? show(item.whole.path) : fromUnsplash(item.photo))

export async function uploadPicture(userId, blob) {
  const path = `${userId}/${crypto.randomUUID()}.${blob.type.split('/')[1]}`
  const { error } = await pictures.upload(path, blob, { contentType: blob.type })
  if (error) throw new Refused('offline')
  shown.set(path, Promise.resolve(URL.createObjectURL(blob)))
  return { path, src: await show(path) }
}

// Only ever show photos that really come from Unsplash.
export const fromUnsplash = (photo) => (photo?.src?.startsWith('https://images.unsplash.com/') ? photo.src : null)

const referral = '?utm_source=someday_board&utm_medium=referral'
export const unsplashHome = 'https://unsplash.com/' + referral
export const photographer = (photo) => `https://unsplash.com/@${encodeURIComponent(photo.user)}${referral}`

// The database keeps a sticker's id, a picture's path or an Unsplash address, never the picture itself.
const pack = (list) => list.map(({ src, ...rest }) => rest)
const unpack = (list) =>
  Promise.all(list.map(async (x) => {
    if (x.type === 'text') return x
    if (x.sticker) return { ...x, src: stickerById[x.sticker]?.src }
    if (x.photo && !x.path) return { ...x, src: fromUnsplash(x.photo) }
    return { ...x, src: await show(x.path).catch(() => null) }
  }))

export async function loadBoard(userId) {
  const { data, error } = await supabase.from('boards').select('items, uploads').eq('user_id', userId).maybeSingle()
  if (error) throw new Refused('offline')
  if (!data) return null
  tidy(userId, [...data.items, ...data.uploads]).catch(() => {})
  return { items: await unpack(data.items), uploads: await unpack(data.uploads) }
}

export async function saveBoard(userId, { items, uploads }) {
  const { error } = await supabase.from('boards').upsert({ user_id: userId, items: pack(items), uploads: pack(uploads), updated_at: new Date().toISOString() })
  if (error) throw new Refused('offline')
}

// Deletes pictures no longer used anywhere. Skips the last day so undo and other open tabs stay safe.
async function tidy(userId, used) {
  const { data } = await pictures.list(userId, { limit: 1000 })
  const keep = new Set(used.flatMap((x) => [x.path, x.whole?.path]))
  const old = (data ?? []).filter((f) => Date.parse(f.created_at) < Date.now() - 86400_000).map((f) => `${userId}/${f.name}`)
  const unused = old.filter((p) => !keep.has(p))
  if (unused.length) await pictures.remove(unused)
}
