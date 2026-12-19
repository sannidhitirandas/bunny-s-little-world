# Current work
- [x] Preserve the existing forest, title flow, level geometry, puzzle, collectibles, checkpoint, best scores, audio, and controls.
- [x] Refine two bounded critter patrols, readable pixel art, stomp bounce, three-heart damage, invulnerability, and checkpoint respawn.
- [x] Update the tutorial and expand critter regression tests.
- [x] Verify desktop stomp, damage, and full key/checkpoint/bridge/exit playthrough; check mobile damage, pointer movement, control placement, pause, restart, and mute.
- [x] Pass all 31 tests, lint (zero errors; six existing shared-UI warnings), production build, and platform typecheck.
- Remaining manual checks: physical-phone multi-touch, audible sound quality, and fullscreen across browsers. No gameplay features deferred.


## Next chapter: Enchanted Mushroom Grove
- [x] Add a separate Level 2 game state and ordered two-runestone gate puzzle.
- [x] Add Level 2 collectibles and a moonlit mushroom-grove visual treatment.
- [x] Unlock Level 2 after Level 1 completion and keep per-level best scores separate.
- [x] Add Level 2 puzzle isolation and progression regression tests.
- [x] Pass CI: full test suite, lint, and production build.
- [ ] Manually verify desktop and mobile playthrough before merging.
