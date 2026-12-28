# Floor 1 mobile 3D visual test

This is an isolated Babylon.js/WebGL2 graphics experiment. It is not wired into the campaign runtime and does not read, write, migrate or reset campaign saves.

## Run locally

Serve the repository over HTTP (do not open the HTML as a `file://` URL), then open:

`prototype/mobile-floor1/index.html`

For example, with Node 20 installed:

```sh
npx http-server . -p 8080
```

Open `http://localhost:8080/prototype/mobile-floor1/` in a browser. The Babylon.js engine is loaded from the official Babylon CDN, so the first run needs internet access. No engine package is added to the main game's dependencies.

## Controls

- Desktop: WASD / arrow keys to move, Shift to run, E to interact.
- Touch: left virtual joystick to move, hold Run to run, Interact button for nearby guide/door prompts.
- Walk toward the open arch to enter the corridor. The current game is available via the back link.

## Current scope

- Compact safe room and dungeon corridor with tall walls and an open doorway.
- Three-quarter follow camera and a simple wall-occlusion fade.
- Solid crate, altar, pillar and rubble collision obstacles.
- Placeholder guide and enemy silhouettes.
- Mobile-friendly low-power renderer configuration and on-screen controls.

## Known limitations / next tests

- Visuals are graybox placeholders, not final art assets.
- This is a visual/movement test, not a complete game feature or production renderer.
- The CDN script means the test needs network access; bundle and pin the engine only after dependency/security review.
- WebGL2 availability, frame pacing, memory, thermal behavior and touch response must be measured on real iPhone Safari and Android Chrome devices.
- The ROG Ally is not mobile acceptance evidence.
- Validate wall fade and collision on real devices; tune camera and obstacle boundaries from playtesting.
- If WebGL cannot initialize, return to the existing game. No fallback integration is needed because this page is separate from the campaign.

