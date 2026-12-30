# Fraud Runners

A two-player heist game for phones, built in one hour on the clock for Vibers League, season 1, episode 2.

**Play it:** https://fraud-runners.pages.dev (made for a phone held upright)

Two crooks, one crew, one AI. You and a partner have 60 seconds to drain the accounts at Fort Nocks and end the round with more loot than the AI.

## How to play

1. One player taps **Start a crew** and gets a three-digit crew number.
2. The other taps **Join a crew** and types it. The round starts three seconds later.
3. No partner? **Practise vs the AI** plays the same round alone.

During the round:

- **Tap an account to drain it.** Chequing pays $60 a second, Savings $100, the Vault $180.
- **Draining raises Suspicion**, and richer accounts raise it faster. At 100 the alarm locks every account for 3.5 seconds.
- **Wait on the Blind spot** to bring Suspicion down three times faster.
- **Hop away from hazards.** A flashing Scanner or a shaking Keypad is about to hit the account you are on.
- **A hit drops a bag** holding a quarter of your loot. Tap it before it gets away; your partner can save one you miss.
- **Double team:** both partners on the same account earn 1.25 times as much each.
- **Tip-off cards** appear now and then. Tap one to jam the AI: it loses $150 and you gain $100.

Every finished round also counts toward a shared goal of $250,000 for the whole room, and the end screen shows a leaderboard. Nobody types a name: names are generated.

## What is in the repository

| Path | Contents |
|---|---|
| `public/` | The game: one page, plain JavaScript on a canvas, no build step and no dependencies |
| `public/js/levels.js` | The rules table. Every tunable number lives here |
| `public/js/story.js` | Every word the player reads |
| `public/js/art.js`, `sound.js`, `audio.js` | Pictures drawn in code and synthesised sound; there are no image or audio files |
| `functions/` | Cloudflare Pages Functions: `join` and `sync` pair two phones, `collect` stores play records, `scores` serves the leaderboard |
| `tests/` | Playwright checks that play the game at phone size |
| `SEED.txt` | The show's seed phrase |

## Running it

Serve the `public` folder with any static file server, or open `public/index.html` in a browser, and use the device toolbar on a desktop. Without the server routes, pairing answers "No signal" and practice against the AI still works.

The live version runs on Cloudflare Pages with a D1 database bound as `REPORTS` (see `wrangler.toml`). Pairing, the leaderboard and the room total need it.

The checks need Node.js and Playwright with Chromium. Each takes a folder or an address:

```
node tests/smoke.js .
node tests/round.js . greedy
node tests/pair.js https://fraud-runners.pages.dev pair
```

`pair.js` needs the live routes, so give it an address. The usage of each check is in the comment at the top of its file.

## Play records

A finished round sends one small anonymous record made only of numbers and short fixed labels. No free text is accepted, and nothing about the sender is stored: no address and no headers.

## About the build

The first commit carries the show's seed phrase, `VBL-48ACDE`, as proof that the build started on the clock. The history runs from 01:17 to 02:11 UTC on 13 December 2026, in 166 commits. The game began as two rivals racing each other; the mid-show twist turned it into a crew of two against the AI.
