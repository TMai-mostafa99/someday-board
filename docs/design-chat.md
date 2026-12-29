# Design chat

A condensed record of the planning chat between Mai and Claude. It is not word for word.
Private details are left out because this repo will be public.

## How the idea changed

| Mai asked for | What we settled on |
|---|---|
| A Three.js vision board game | A 2D creation game, so Konva replaced Three.js |
| Saved progress | Supabase accounts and autosave, one board per person |
| Many images, or your own | Pexels search, uploads, a drawn sticker pack, and stickers made with Claude |
| Drag an image, click it to add text or mark it done | Dragging moves it. A double-click opens the goal pop-up |
| White border like a sticker, customizable | Photo border by default, with color and thickness, plus an optional cut-out |
| Text and color on the board | Text can be typed directly on the board |
| Download as a picture | PNG download |
| Claude inside the game | A Create tab that calls Claude through a private Supabase function |
| Keep the API key off GitHub | Keys live only in Supabase secrets |
| A password to use Claude | One friends password, asked for at sign-up |
| No limit on making images | No daily limit. Prepaid credit with auto-reload off is the only cap |
| Only Mai can reset passwords | An admin page that only Mai's account can use |

## Opening script

**Wait… are you Mai's friend?** Yes, obviously / No…
Already have a board? Sign in

**Yes:** I knew it. Let's make your board.
Name, a password, and the secret friends password (ask Mai). Button: Let me in

**Wrong friends password:** Hmm. A real friend would know this. Go ask Mai and try again.

**No:** Well, this is awkward. This game is for Mai's friends only. Your dreams are valid, they just can't be pinned here.
Button: Okay, I want to be Mai's friend

**After that button:** Applications are reviewed by Mai personally. Snacks improve your chances.

**Forgot password:** Message Mai. She has the power.

**Claude credit runs out:** Claude is out of glitter. Tell Mai to top it up.

## Look

Pink, playful entrance. Calm off-white board. Berry pink accent (#993556).
Done goals get a gold "Achieved" stamp, confetti and a counter.

## Rules for the build

- The yes/no question is a joke. The friends password, checked on the server, is the real lock.
- Names are unique, and accounts do not use email.
- The board is landscape. Computer first, phones later.
- "Someday Board" is a working name.

**Changed later:** photo search uses Unsplash, and the Create tab uses the free FLUX model on Cloudflare instead of Claude. When the daily allowance runs out it says: We’re out of glitter for today. Try again tomorrow.
