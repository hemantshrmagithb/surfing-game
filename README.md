# Krabi Surf

**A 90-second arcade surfing game set beneath the limestone cliffs of Railay Beach, Thailand.** Build speed on the wave face, spin above the lip, then tuck into a barrel to keep your combo alive.

[**Download the standalone game**](https://github.com/hemantshrmagithb/surfing-game/raw/refs/heads/main/Krabi%20Surf.html) · [Controls](#controls) · [Scoring](#scoring) · [Run from source](#run-from-source)

![Krabi Surf title screen with a surfer carving a turquoise wave beside the cliffs of Railay Beach](docs/images/title.jpg)

## Play in your browser

Save **Krabi Surf.html**, open it in a desktop browser with graphics acceleration enabled, and select **Start Ride**. The file includes the game, artwork, fonts, and sound effects. You can play offline.

Krabi Surf uses Three.js with WebGPU and a WebGL 2 fallback. The game supports a keyboard or a standard gamepad and saves your best score in the browser.

| Carve | Barrel | Monsoon Rush |
|:---:|:---:|:---:|
| ![Riding the wave face along the beach](docs/images/ride.jpg) | ![Tucking under the curling lip](docs/images/barrel.jpg) | ![Inverted above the wave during Monsoon Rush](docs/images/monsoon.jpg) |

## Controls

| Move | Keyboard | Gamepad |
| --- | --- | --- |
| Steer | A / D or ← / → | Left stick or D-pad |
| Pump for speed | Hold W or ↑ | Hold RT |
| Launch | Space | A |
| Melon grab | Hold E in the air | Hold X in the air |
| Spin | Q / R in the air | LB / RB in the air |
| Tuck into a barrel | Hold S or ↓ | Hold LT |
| Monsoon Rush | Shift with a full meter | Y with a full meter |
| Pause or resume | Esc or P | Menu |
| Navigate menus | ↑ / ↓ and Enter | D-pad and A |

**Try this on your first ride.** Hold W and steer right to climb the steeper part of the wave. Press Space, then hold E and tap Q before landing. When the lip curls overhead, steer back toward the middle and hold S. Release the tuck as you leave the barrel.

## Scoring

Distance earns points throughout the run. Land tricks or stay tucked inside the barrel to charge **Monsoon Rush**, a spinning aerial with a three-second speed boost.

| Move | Base points |
| --- | ---: |
| Land an aerial | 60 |
| Each full spin | +180 |
| Add a melon grab | +160 |
| Stay tucked in the barrel | 110 every 0.65 seconds |
| Land Monsoon Rush | 1,200 |

Chain scoring moves within four seconds to raise your multiplier up to **5×**. A 360° with a grab earns 400 points at 1× and 2,000 at 5×.

## Run from source

Use Node.js 22.12 or newer and npm.

```sh
git clone https://github.com/hemantshrmagithb/surfing-game.git
cd surfing-game
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `http://127.0.0.1:5173/?webgl` on the default port to test the WebGL 2 fallback.

| Command | Purpose |
| --- | --- |
| `npm test` | Check wave contact, launch physics, scoring, barrels, and the ride timer |
| `npm run build` | Build the static site in `dist/` |
| `npm run pack` | Rebuild the self-contained `Krabi Surf.html` file |

### How the wave works

The board and ocean mesh sample the same moving surface. The board follows the local water height, tilts with the slope, and gains speed as it descends. Launching from a steeper section adds vertical impulse. The wake follows the board’s previous positions, so each turn leaves a curved trail.

- [Ride simulation](src/ride.js) defines the wave profile, board motion, tricks, and scoring.
- [Ocean rendering](src/water.js) builds the curling lip, reflections, foam, and spray.
- [Coastline](src/coast.js), [surfer](src/surfer.js), and [camera](src/scene.js) create the 3D scene and animate the ride.
- [Game loop](src/main.js) handles input, menus, sound, and local records.

### Browser checks

With Google Chrome installed, run the [Playwright checks](checks/) from the project directory.

```sh
node checks/play.mjs --file
node checks/play.mjs --file --webgl
```

With Vite running at `http://127.0.0.1:5173`, run `node checks/course.mjs` for a simulated gamepad ride and `node checks/menu.mjs` for replay, pause, and saved-score checks.

## Credits

Built with [Three.js](https://threejs.org/) and [Vite](https://vite.dev/). Typography uses Barlow and Barlow Condensed. The title illustration and lettering were generated with ImageGen, and the ocean and action effects were generated with Sound. The standalone file includes the Three.js and font license notices.
