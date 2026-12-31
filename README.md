# Alien Rows

**Status: Finished (v1.0, December 2026).** Playable on desktop and phones, installable, plays offline.

Hungry aliens come down in rows over a mushroom moon. Some carry a glowing spore. Pop a carrier and its spore falls: let it land and it grows into a mushroom that blocks shots, or catch it for a burst of triple shots.

**Play:** https://zach-shirley.github.io/alien-rows/

![Alien Rows: a gardener's hover cart shoots at pink and teal aliens above a glowing mushroom](docs/screenshot.png)

## How to play

- Move with the arrow keys or A/D and hold Space to shoot. On a phone, hold anywhere to shoot and slide to move.
- Pop every alien before the rows reach the ground. If they land you lose a life and they're pushed back up.
- Every falling spore is a choice: catch it for a power now, or let it land and grow a mushroom that helps for longer. New colours arrive in waves 2 and 3.

| Spore | Catch it | Let it land |
| --- | --- | --- |
| Gold | triple shots for 6 seconds | a mushroom that shoots, faster as it grows |
| Pink | a shield that takes one hit | wide cover that takes several |
| Blue | slows every alien for 4 seconds | a mist that halves the speed of shots and divers |

- Mushrooms stop shots and dives, wearing down each time. Land more spores in the same spot to grow one, up to three sizes.
- Six formations: a march, a sway, two halves crossing, spinning rings, a long train, and Big Gulp, a boss every fifth wave. Beating Big Gulp gives an extra life.
- Easy, Normal and Hard change how fast the aliens move, how often they shoot and dive, how fast their shots fall, and (on Easy) give one more life.
- P or Esc pauses, M mutes. Every fifth wave is a checkpoint. Checkpoints and best scores are saved on this device for each difficulty.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5531
npm test
npm run build      # relative paths, so the build works at any address
```

## How it works

Vite and TypeScript with no runtime dependencies, drawn on a 2D canvas. `src/engine.ts` holds the rules apart from the drawing: each formation is a function that says where every alien belongs at a given moment, and divers leave that spot and fly back to it. `src/art.ts` draws everything; `src/audio.ts` synthesises the music and sounds with Web Audio, and the music speeds up as a wave thins out. `build/pwa-plugin.ts` writes a service worker that only touches this game's own cache. GitHub Pages publishes the site from `.github/workflows/pages.yml` after the tests pass.

## Verification

`npm test` checks that every formation stays on screen across 20 waves, that landing costs a life and pushes the rows back, spores, mushrooms, triple shots, lives, what each spore colour does caught or grown, and that a simple bot gets further on Easy than on Hard.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, art, synthesised audio and tests. Zach Shirley asked for an original alien-rows shooter for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.
