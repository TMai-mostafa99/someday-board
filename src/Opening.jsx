import { useEffect, useRef, useState } from 'react'
import { changePassword, signIn, signUp } from './api.js'
import { stickerById } from './stickers.js'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const scattered = [
  ['suitcase', 9, 14, 170, -10],
  ['house', 80, 62, 190, 7],
  ['plane', 78, 12, 180, 9],
  ['star', 12, 66, 150, -12],
  ['heart', 36, 85, 100, 8],
  ['camera', 31, 6, 110, 10],
  ['plant', 64, 80, 120, -6],
  ['rainbow', 58, 4, 120, -5],
]

function Scatter() {
  const box = useRef(null)

  // Stickers shy away from the mouse.
  useEffect(() => {
    if (calm()) return
    const onMove = (e) => {
      for (const el of box.current.children) {
        const r = el.getBoundingClientRect()
        const dx = r.left + r.width / 2 - e.clientX
        const dy = r.top + r.height / 2 - e.clientY
        const dist = Math.hypot(dx, dy) || 1
        const push = Math.max(0, 200 - dist) / 3
        el.style.translate = `${(dx / dist) * push}px ${(dy / dist) * push}px`
      }
    }
    addEventListener('pointermove', onMove)
    return () => removeEventListener('pointermove', onMove)
  }, [])

  return (
    <div className="scatter" ref={box} aria-hidden="true">
      {scattered.map(([id, left, top, size, tilt], i) => (
        <div key={id} style={{ left: `${left}%`, top: `${top}%`, width: `min(${size}px, 22vw)`, rotate: `${tilt}deg` }}>
          <img src={stickerById[id].src} alt="" style={{ animationDelay: `${-i * 0.8}s` }} />
        </div>
      ))}
    </div>
  )
}

function Ask({ go }) {
  const [dodge, setDodge] = useState(0) // 0: waiting, 1: dodged once
  const onEnter = (e) => {
    if (dodge === 0 && e.pointerType === 'mouse' && !calm()) setDodge(1)
  }
  return (
    <section className="ask">
      <h1>Wait… are you Mai’s friend?</h1>
      <div className="choices">
        <button className="primary" onClick={() => go('signup')}>Yes, obviously</button>
        <button className={dodge ? 'dodged' : ''} onPointerEnter={onEnter} onClick={() => go('no')}>No…</button>
      </div>
      <p>
        Already have a board? <button className="link" onClick={() => go('signin')}>Sign in</button>
      </p>
    </section>
  )
}

function Field({ label, hint, error, ...input }) {
  return (
    <label className="field">
      <span>{label}{hint && <small> {hint}</small>}</span>
      <input aria-invalid={!!error} {...input} />
      <em role="alert">{error}</em>
    </label>
  )
}

const troubles = {
  name: ['name', 'Use a name of 1 to 30 letters.'],
  taken: ['name', 'Someone already has that name. Try adding an initial.'],
  password: ['password', 'Use 8 to 72 characters, and nothing too easy to guess.'],
  same: ['password', 'Pick a password that’s different from the temporary one.'],
  friends: ['friends', 'Hmm. A real friend would know this. Go ask Mai and try again.'],
  wrong: ['password', 'That name and password don’t match.'],
  slow: ['form', 'Too many tries. Take a break and come back in an hour.'],
}

// Runs a form: checks the fields, waits for the server, and puts each problem next to its field.
function useForm(validate, send, done) {
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const f = Object.fromEntries(new FormData(e.currentTarget))
    const found = validate(f)
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await send(f)
      await done()
    } catch (err) {
      const [field, text] = troubles[err.code] ?? ['form', 'Something went wrong. Check your internet and try again.']
      setErrors({ [field]: text })
      setBusy(false)
    }
  }
  return { errors, busy, submit }
}

const FormError = ({ children }) => <p className="trouble" role="alert">{children}</p>

function SignUp({ go, onEnter }) {
  const { errors, busy, submit } = useForm((f) => ({
    ...(!f.name.trim() && { name: 'What should we call you?' }),
    ...(f.password.length < 8 && { password: 'Use at least 8 characters.' }),
    ...(!f.friends && { friends: 'You’ll need this one. Mai has it.' }),
  }), (f) => signUp(f.name, f.password, f.friends), onEnter)
  return (
    <form className="card" onSubmit={submit} noValidate>
      <h1>I knew it. Let’s make your board.</h1>
      <Field label="Your name" name="name" maxLength={30} autoComplete="username" autoFocus error={errors.name} />
      <Field label="Create a password" name="password" type="password" autoComplete="new-password" error={errors.password} />
      <Field label="The secret friends password" hint="(ask Mai)" name="friends" type="password" autoComplete="off" error={errors.friends} />
      <FormError>{errors.form}</FormError>
      <button className="primary wide">{busy ? 'Checking…' : 'Let me in'}</button>
      <button type="button" className="link" onClick={() => go('ask')}>Back</button>
    </form>
  )
}

function SignIn({ go, onEnter }) {
  const [forgot, setForgot] = useState(false)
  const { errors, busy, submit } = useForm((f) => ({
    ...(!f.name.trim() && { name: 'Type the name you signed up with.' }),
    ...(!f.password && { password: 'Type your password.' }),
  }), (f) => signIn(f.name, f.password), onEnter)
  return (
    <form className="card" onSubmit={submit} noValidate>
      <h1>Welcome back</h1>
      <Field label="Your name" name="name" maxLength={30} autoComplete="username" autoFocus error={errors.name} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} />
      <FormError>{errors.form}</FormError>
      <button className="primary wide">{busy ? 'Signing in…' : 'Sign in'}</button>
      <button type="button" className="link" onClick={() => setForgot(true)}>Forgot password?</button>
      <p className="power" role="status">{forgot && 'Message Mai. She has the power.'}</p>
      <button type="button" className="link" onClick={() => go('ask')}>Back</button>
    </form>
  )
}

// Shown after Mai hands out a temporary password.
export function NewPassword({ me, onDone, onLeave }) {
  const { errors, busy, submit } = useForm((f) => ({
    ...(f.password.length < 8 && { password: 'Use at least 8 characters.' }),
    ...(f.password !== f.again && { again: 'These two don’t match.' }),
  }), (f) => changePassword(f.password), onDone)
  return (
    <main className="opening">
      <Scatter />
      <form className="card" onSubmit={submit} noValidate>
        <h1>Pick a new password, {me.name}</h1>
        <Field label="New password" name="password" type="password" autoComplete="new-password" autoFocus error={errors.password} />
        <Field label="Type it again" name="again" type="password" autoComplete="new-password" error={errors.again} />
        <FormError>{errors.form}</FormError>
        <button className="primary wide">{busy ? 'Saving…' : 'Save and open my board'}</button>
        <button type="button" className="link" onClick={onLeave}>Sign out</button>
      </form>
    </main>
  )
}

function CryingHeart() {
  return (
    <svg className="crying" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 88C4 58 10 16 35 16q11 0 15 13 4-13 15-13c25 0 31 42-15 72z" fill="#d4537e" stroke="#fff" strokeWidth="4" />
      <circle cx="37" cy="43" r="3.5" fill="#4b1528" />
      <circle cx="63" cy="43" r="3.5" fill="#4b1528" />
      <path d="M41 62q9-9 18 0" fill="none" stroke="#4b1528" strokeWidth="3.5" strokeLinecap="round" />
      <path className="tear" d="M65 49q-6 10 0 11 6-1 0-11" fill="#85b7eb" />
    </svg>
  )
}

function No({ go }) {
  const [applied, setApplied] = useState(false)
  return (
    <section className="ask">
      <CryingHeart />
      {applied ? (
        <>
          <h1>Application received.</h1>
          <p>Applications are reviewed by Mai personally. Snacks improve your chances.</p>
          <button autoFocus onClick={() => go('ask')}>Back to the start</button>
        </>
      ) : (
        <>
          <h1>Well, this is awkward.</h1>
          <p>This game is for Mai’s friends only. Your dreams are valid, they just can’t be pinned here.</p>
          <button autoFocus onClick={() => setApplied(true)}>Okay, I want to be Mai’s friend</button>
        </>
      )}
    </section>
  )
}

export default function Opening({ onEnter }) {
  const [screen, go] = useState('ask')
  return (
    <main className={`opening ${screen === 'no' ? 'dark' : ''}`}>
      {screen !== 'no' && <Scatter />}
      {screen === 'ask' && <Ask go={go} />}
      {screen === 'signup' && <SignUp go={go} onEnter={onEnter} />}
      {screen === 'signin' && <SignIn go={go} onEnter={onEnter} />}
      {screen === 'no' && <No go={go} />}
    </main>
  )
}
