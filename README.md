# Bunny's Little World

Build a polished, playable browser game called "Bunny's Little World". It is a cute 2D pixel-art puzzle adventure starring a small white bunny with pink ears. Create a complete first playable vertical slice with a title screen and one fully playable level.

VISUAL DIRECTION:
- Cohesive retro pixel-art aesthetic, crisp pixel edges, no blurry scaling.
- Soft pastel palette: warm cream, strawberry pink, sage green, lavender, sky blue.
- Charming forest setting with layered pixel-art trees, mushrooms, flowers, grass, clouds and tiny environmental details.
- Cute expressive bunny sprite with idle/walk/jump animations if feasible; use original CSS/canvas pixel-art sprites or generated/local assets, not external hotlinked assets.
- Pixel-style UI panels, readable typography, delightful subtle animations, polished responsive layout.
- The game should feel like an actual small indie game, not a generic dashboard or landing page.

GAMEPLAY:
- Title screen with game title, short story hook, Play button, and controls help.
- Main level is a side-view 2D puzzle platformer. Bunny moves left/right and jumps using keyboard (A/D or arrows, Space/W/up to jump). Add touch controls for mobile browsers.
- Build a small, coherent level with platforms, safe ground, a locked exit door, a key, collectible stars and carrots, and at least one pressure plate or switch that changes a bridge/platform or opens a gate.
- Puzzle objective: explore, collect the key, activate the switch, and reach the exit. Provide clear visual feedback for collected items and puzzle state.
- Add collision detection, gravity, jumping, platform collision, collectible pickup, switch/door interaction, win state, restart button, pause/mute controls, and a simple HUD (stars, carrots, level).
- Include gentle sound effects using Web Audio API or graceful mute fallback; do not require external audio files.
- Add a short tutorial overlay/instructions and a level-complete screen with replay/continue action (continue can show a coming-soon next level state).
- Keep controls responsive and ensure the game is actually playable, not just a mockup.

IMPLEMENTATION:
- Use the default React + TypeScript + Tailwind stack. Implement the game engine in a clean component using Canvas or DOM-based pixel-art scene; choose the approach that is reliable and maintainable.
- Handle keyboard listeners and animation frame cleanup correctly; prevent arrow/space page scrolling while playing.
- Scale the game scene responsively while preserving its pixel-art aspect ratio.
- Make sure all buttons work, keyboard and touch controls work, and the player can complete the level.
- No backend, login, payments, or database needed.
- Test/fix obvious gameplay issues and ensure the app builds successfully.
Start by implementing the full first playable level and title flow, not merely a design mockup.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/47b1a481-5ffb-4c34-b915-9c03202cb020).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```


## Chapters

- **Level 1 — Whispering Woods:** the original woodland route, key, bridge switch, critters, checkpoint, stars, and carrots.
- **Level 2 — Enchanted Mushroom Grove:** unlocked after completing Level 1. Explore the moonlit grove, collect its key, and awaken two runestones in order to open the grove gate. Each level keeps its own best score.

Level 2 keeps the same keyboard and touch controls, three-heart health, critter stomp/bounce, checkpoint respawn, pause, restart, mute, and fullscreen behavior.
