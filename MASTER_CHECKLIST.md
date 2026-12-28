## December 27, 2026 • Mobile graphics prototype implementation

- **Babylon.js Floor 1 isolated visual test created:** `prototype/mobile-floor1/` on branch `prototype/mobile-babylon-floor1`.
- Includes a responsive standalone page, safe-room graybox, open doorway, dungeon corridor, tall walls, three-quarter follow camera, wall-occlusion fade, solid collision props, placeholder guide/enemy, keyboard controls and touch joystick/run/interact controls.
- The page is isolated from the campaign runtime and never reads or writes campaign saves. The current game is reachable through its back link.
- Babylon.js is loaded from its official CDN for this initial experiment; no dependency was added to the production package. WebGL2/mobile device performance has not yet been verified.
- Added a dedicated Playwright acceptance suite (`browser/mobile-babylon.spec.js`) and separate Chromium/iPhone-WebKit CI matrix. On the preceding prototype revision, the Babylon scene startup and corridor movement tests passed in both Chromium and WebKit; the interaction assertion was corrected to match the guide's intended response. The latest shadow-receiver fix is committed and its exact-head CI run is still in progress.
- The main floor now explicitly receives the shadow map, with a focused static regression assertion. This is not yet a browser visual proof that shadows look correct.
- These automated browser checks are synthetic and do **not** constitute physical iPhone/Android acceptance, device FPS, memory, thermal or sustained-touch results.
- **Next acceptance work:** confirm exact-head CI, inspect the scene in real iPhone Safari and Android Chrome, and verify camera feel, wall fade, collision, touch response, FPS, startup, memory and sustained thermal behavior. Keep current Canvas renderer as the production baseline until all gates pass.
