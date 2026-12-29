// The built-in sticker pack. Each drawing lives in a 100 x 100 box.
// White borders are not drawn here: the board adds them so they can be customized.

import { vibes } from './vibes.js'

const art = {
  suitcase: ['Suitcase', 'travel', `<path d="M37 28V15h26v13" fill="none" stroke="#72243e" stroke-width="6" stroke-linejoin="round"/><rect x="14" y="27" width="72" height="58" rx="9" fill="#ed93b1"/><path d="M29 27v58M71 27v58" stroke="#d4537e" stroke-width="6"/><circle cx="50" cy="48" r="10" fill="#fac775"/><path d="M42 74l8-12 8 12z" fill="#fff"/><path d="M24 85v6M76 85v6" stroke="#72243e" stroke-width="7" stroke-linecap="round"/>`],
  plane: ['Plane', 'travel', `<path d="M10 52l28 1 18 30h11l-9-30h21l9 11h8l-5-15 5-15h-8l-9 11H58l9-30H56L38 45l-28 1q-6 3 0 6z" fill="#378add"/><path d="M12 49h76" stroke="#b5d4f4" stroke-width="3" stroke-dasharray="4 6"/>`],
  camera: ['Camera', 'travel', `<path d="M33 27l6-10h22l6 10z" fill="#444"/><rect x="8" y="26" width="84" height="54" rx="10" fill="#5e5e5e"/><rect x="8" y="41" width="84" height="20" fill="#f0997b"/><circle cx="50" cy="53" r="21" fill="#fff"/><circle cx="50" cy="53" r="15" fill="#0c447c"/><circle cx="44" cy="47" r="5" fill="#85b7eb"/><circle cx="80" cy="34" r="4" fill="#fac775"/>`],
  sun: ['Sun', 'travel', `<g stroke="#ef9f27" stroke-width="7" stroke-linecap="round"><path d="M50 8v10M50 82v10M8 50h10M82 50h10M20 20l7 7M73 73l7 7M80 20l-7 7M27 73l-7 7"/></g><circle cx="50" cy="50" r="25" fill="#fac775"/><circle cx="42" cy="47" r="3" fill="#633806"/><circle cx="58" cy="47" r="3" fill="#633806"/><path d="M42 57q8 8 16 0" fill="none" stroke="#633806" stroke-width="3" stroke-linecap="round"/>`],
  house: ['House', 'home', `<path d="M68 17h10v20H68z" fill="#712b13"/><rect x="20" y="44" width="60" height="43" fill="#faeeda"/><path d="M8 49L50 12l42 37z" fill="#d85a30"/><path d="M42 87V65q8-10 16 0v22z" fill="#0f6e56"/><rect x="26" y="55" width="12" height="13" fill="#85b7eb"/><rect x="62" y="55" width="12" height="13" fill="#85b7eb"/><path d="M12 87h76" stroke="#639922" stroke-width="7" stroke-linecap="round"/>`],
  plant: ['Plant', 'home', `<path d="M50 62Q16 58 17 26q28 3 33 36z" fill="#1d9e75"/><path d="M50 62q34-6 33-40-29 5-33 40z" fill="#0f6e56"/><path d="M50 62Q36 34 50 8q14 26 0 54z" fill="#5dcaa5"/><path d="M27 60h46l-7 31H34z" fill="#f0997b"/><path d="M24 57h52v10H24z" fill="#d85a30"/>`],
  coffee: ['Coffee', 'home', `<path d="M36 26q-7-8 0-15M50 26q-7-8 0-15M64 26q-7-8 0-15" fill="none" stroke="#b3b3b3" stroke-width="5" stroke-linecap="round"/><path d="M74 45h6q12 0 12 11t-14 12h-6" fill="none" stroke="#534ab7" stroke-width="7"/><path d="M18 36h60v26q0 24-24 24H42q-24 0-24-24z" fill="#7f77dd"/><path d="M48 70c-15-10-9-20-3-18l3 4 3-4c6-2 12 8-3 18z" fill="#fff"/>`],
  car: ['Car', 'home', `<path d="M10 66V52l14-5 11-19h31l14 19 11 5v14z" fill="#5dcaa5"/><path d="M34 47l7-12h9v12zM56 35h7l9 12H56z" fill="#e6f1fb"/><circle cx="28" cy="68" r="12" fill="#2c2c2c"/><circle cx="73" cy="68" r="12" fill="#2c2c2c"/><circle cx="28" cy="68" r="5" fill="#d1d1d1"/><circle cx="73" cy="68" r="5" fill="#d1d1d1"/><circle cx="87" cy="55" r="3" fill="#fac775"/>`],
  laptop: ['Laptop', 'career', `<rect x="18" y="20" width="64" height="45" rx="6" fill="#444"/><rect x="24" y="26" width="52" height="33" fill="#e1f5ee"/><path d="M31 51l11-10 8 6 16-14" fill="none" stroke="#d4537e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 69h86l-7 11H14z" fill="#b3b3b3"/><path d="M41 69h18v4H41z" fill="#878787"/>`],
  trophy: ['Trophy', 'career', `<path d="M27 23H11q0 26 23 27M73 23h16q0 26-23 27" fill="none" stroke="#ba7517" stroke-width="7"/><path d="M26 12h48v24q0 24-24 24T26 36z" fill="#fac775"/><path d="M45 57h10v17H45z" fill="#ef9f27"/><path d="M29 73h42v15H29z" fill="#712b13"/><path d="M50 21l4 9 10 1-7 6 2 10-9-5-9 5 2-10-7-6 10-1z" fill="#fff"/>`],
  piggy: ['Piggy bank', 'money', `<path d="M29 72h12v16H29zM61 72h12v16H61z" fill="#d4537e"/><path d="M29 34L25 19l18 9z" fill="#d4537e"/><ellipse cx="51" cy="55" rx="34" ry="27" fill="#f4c0d1"/><rect x="8" y="48" width="18" height="18" rx="6" fill="#ed93b1"/><circle cx="33" cy="47" r="3.5" fill="#4b1528"/><path d="M46 34h17" stroke="#993556" stroke-width="5" stroke-linecap="round"/><path d="M84 52q10-2 7-11" fill="none" stroke="#d4537e" stroke-width="5" stroke-linecap="round"/><circle cx="55" cy="17" r="10" fill="#fac775" stroke="#ba7517" stroke-width="3"/>`],
  dumbbell: ['Dumbbell', 'health', `<g transform="rotate(-25 50 50)"><path d="M24 50h52" stroke="#878787" stroke-width="9"/><rect x="17" y="28" width="15" height="44" rx="5" fill="#534ab7"/><rect x="68" y="28" width="15" height="44" rx="5" fill="#534ab7"/><rect x="7" y="36" width="11" height="28" rx="4" fill="#afa9ec"/><rect x="82" y="36" width="11" height="28" rx="4" fill="#afa9ec"/></g>`],
  heart: ['Heart', 'love', `<path d="M50 88C4 58 10 16 35 16q11 0 15 13 4-13 15-13c25 0 31 42-15 72z" fill="#d4537e"/><path d="M24 41q0-12 10-14" fill="none" stroke="#f4c0d1" stroke-width="6" stroke-linecap="round"/>`],
  ring: ['Ring', 'love', `<circle cx="50" cy="63" r="25" fill="none" stroke="#ef9f27" stroke-width="8"/><path d="M34 14h32l11 12-27 25-27-25z" fill="#b5d4f4"/><path d="M34 14l7 12 9 25 9-25 7-12M23 26h54" fill="none" stroke="#378add" stroke-width="3" stroke-linejoin="round"/>`],
  books: ['Books', 'study', `<rect x="12" y="66" width="76" height="19" rx="3" fill="#534ab7"/><rect x="20" y="47" width="66" height="19" rx="3" fill="#f0997b"/><rect x="15" y="28" width="62" height="19" rx="3" fill="#1d9e75"/><path d="M24 28v19M30 47v19M22 66v19" stroke="#fff" stroke-width="4"/><path d="M58 28V12h11v16l-5-5z" fill="#d4537e"/>`],
  gradcap: ['Graduation cap', 'study', `<path d="M27 47v22q23 16 46 0V47z" fill="#26215c"/><path d="M50 20l44 20-44 20L6 40z" fill="#3c3489"/><path d="M50 40l33 8v22" fill="none" stroke="#fac775" stroke-width="4"/><path d="M79 68h8l3 17H76z" fill="#fac775"/>`],
  star: ['Star', 'fun', `<path d="M50 8l13 27 29 4-21 21 5 30-26-14-26 14 5-30L8 39l29-4z" fill="#fac775" stroke="#fac775" stroke-width="5" stroke-linejoin="round"/><circle cx="42" cy="48" r="3.5" fill="#633806"/><circle cx="58" cy="48" r="3.5" fill="#633806"/><path d="M43 57q7 7 14 0" fill="none" stroke="#633806" stroke-width="3" stroke-linecap="round"/>`],
  rainbow: ['Rainbow', 'fun', `<g fill="none" stroke-width="9"><path d="M13 72a37 37 0 0174 0" stroke="#d4537e"/><path d="M22 72a28 28 0 0156 0" stroke="#fac775"/><path d="M31 72a19 19 0 0138 0" stroke="#5dcaa5"/></g><g fill="#e6f1fb"><circle cx="15" cy="74" r="10"/><circle cx="29" cy="75" r="11"/><circle cx="71" cy="75" r="11"/><circle cx="85" cy="74" r="10"/></g>`],
}

export const stickers = Object.entries({ ...art, ...vibes }).map(([id, [name, theme, body]]) => ({
  id,
  name,
  theme,
  src:
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 100 100">${body}</svg>`,
    ),
}))

export const stickerById = Object.fromEntries(stickers.map((s) => [s.id, s]))
