# Someday Board

A private little vision board game for Mai's friends.

Drag pictures and stickers onto your board, turn them into goals, and stamp them when they come true.

## Stages

1. Opening screens and the board (runs locally)
2. Accounts, saving and uploads with Supabase
3. Photo search with Unsplash
4. Create stickers with FLUX on Cloudflare
5. Cut-out photos, made in the browser with the free [ormbg](https://huggingface.co/onnx-community/ormbg-ONNX) model (Apache 2.0)
6. Publish to GitHub Pages

## Secrets

The Cloudflare key, Unsplash key and friends password are stored only in Supabase secrets.
They must never be added to this repo or to any `VITE_` variable, because those end up in the public site.

## Run it on your computer

Install [Node.js](https://nodejs.org), then in this folder:

```
npm install
npm run dev
```

Copy `.env.example` to `.env.local`, fill in the two public Supabase values, and open the address it prints.

## The server part

Everything private lives in Supabase:

- `supabase/migrations` holds the tables and the rules about who can see what. Run it in the SQL Editor of a new project.
- `supabase/functions/api` is the private function for sign-up and the friends page. Deploy it as `api`.
- **Allow new users to sign up** must stay off, so the friends password is the only way in.
- `FRIENDS_PASSWORD`, `UNSPLASH_KEY`, `CLOUDFLARE_ACCOUNT` and `CLOUDFLARE_KEY` are set in Edge Function secrets.

To make someone an admin, set `is_admin` to true on their row in `profiles`.

## Publishing

Every push to `main` builds the game and updates GitHub Pages (`.github/workflows/publish.yml`).
The two public Supabase values are stored as repository variables with the same names as in `.env.example`.
