# Someday Board

A private little vision board game for Mai's friends.

Drag pictures and stickers onto your board, turn them into goals, and stamp them when they come true.

## Stages

1. Opening screens and the board (runs locally)
2. Accounts, saving and uploads with Supabase
3. Photo search with Pexels
4. Create stickers with Claude
5. Cut-out stickers
6. Publish to GitHub Pages

## Secrets

The Claude key, Pexels key and friends password are stored only in Supabase secrets.
They must never be added to this repo or to any `VITE_` variable, because those end up in the public site.

## Run it on your computer

Install [Node.js](https://nodejs.org), then in this folder:

```
npm install
npm run dev
```

Open the address it prints. For now the board is saved only in that browser, and sign-up accepts anything.
