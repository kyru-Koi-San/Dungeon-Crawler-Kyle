# Mobile-first graphics feasibility — Dungeon Crawler Kyle

**Decision constraint:** The game must remain playable on iPhone and Android. Do not require the user to buy a powerful PC. Do not replace the current playable game or discard its campaign systems.

**Current baseline inspected:** On the active feature branch `feature/combat-strength-mob-reactions-solid-props` at `1103ba35485d260bfcc6d614bb52b7815f7d30de`, `index.html` hosts a single `<canvas id="game">` with touch controls and a surrounding HTML UI. `game.js` is approximately 916 KB, uses Canvas 2D drawing and contains the current exploration, combat and campaign logic. There are no Three.js/WebGL imports in that runtime file. Existing collision, depth sorting, raised scenery and lighting effects form a 2.5D presentation layer. This is a valuable playable base, not a blank project.

## Recommendation

**Keep the current web/mobile game and evaluate Babylon.js as an optional 3D scene renderer for the exploration viewport.** Keep the existing HTML interface, campaign state, combat rules, save format, touch controls and multiplayer logic authoritative. Initially render one isolated visual test scene; do not migrate gameplay systems or replace the current canvas until an on-device comparison proves a clear win.

Why Babylon.js first: it is a complete web 3D engine with scene graph, cameras, lights, materials, meshes, animation, audio, actions, picking and collision/physics integrations. It supports WebGL and WebGPU, and its documentation describes WebGL fallback. For broad mobile-browser compatibility, the prototype must explicitly target WebGL2 (and avoid depending on WebGPU). See:
- https://www.babylonjs.com/specifications/
- https://doc.babylonjs.com/setup/support/webGL2/
- https://doc.babylonjs.com/setup/support/webGPU/

Three.js remains a credible alternative if the desired scene is mostly custom rendering and the project wants a smaller, more hands-on rendering layer. Its current WebGLRenderer uses WebGL2 (not WebGL1), and WebGPURenderer is still described as experimental with a WebGL2 fallback. It is a rendering library rather than a complete game framework, so more scene/input/physics/gameplay plumbing would be ours to maintain:
- https://threejs.org/docs/pages/WebGLRenderer
- https://threejs.org/manual/pages/fundamentals.html
- https://threejs.org/manual/pages/webgpurenderer

Godot is a valid native mobile engine and can export to iOS, Android and web. Its editor has modest published minimum/recommended requirements and should be testable on the ROG Ally, but moving the existing game would still mean rebuilding or porting a large amount of gameplay/UI/save/network logic. Godot's iOS export produces an Xcode project and the official iOS workflow requires macOS with Xcode, so it does not remove the iOS build-service requirement:
- https://docs.godotengine.org/en/latest/about/system_requirements.html
- https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html
- https://docs.godotengine.org/en/3.6/tutorials/export/exporting_for_ios.html
- https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html

Unity is not shortlisted for this low-cost experiment: it is capable on mobile, but would introduce a full-engine migration and a heavier authoring workflow without solving a need that the existing web stack and a browser 3D layer cannot first test.

## Options compared

| Option | Mobile delivery | Reuse current game | Visual ceiling | Work / risk | Decision |
|---|---|---|---|---|---|
| Improve existing Canvas 2D / 2.5D | Existing mobile browser/PWA route | Highest | Strong stylized 2.5D; not full free 3D geometry | Lowest | Keep as baseline and fallback |
| Babylon.js WebGL2 scene inside existing app | Mobile Safari/Chrome browser route; verify iPhone + Android | High if limited to render viewport and shared game state | Full 3D geometry, camera, lighting, animation, occlusion | Medium; mobile GPU and integration risk | **Prototype first** |
| Three.js WebGL2 scene inside existing app | Mobile browser route; verify devices | High if isolated to render viewport | Full 3D rendering; more custom systems required | Medium–high implementation ownership | Backup candidate |
| Godot native mobile app | iOS + Android exports; iOS packaging uses Xcode/macOS | Low–medium; most gameplay/UI/save/network needs porting | Strong native 2D/3D | High migration and release-pipeline risk | Do not migrate now |
| Unity native mobile app | iOS + Android | Low; major port | Strong native 3D | Highest cost/complexity for current need | Not shortlisted |

## Proposed proof-of-value slice

Create a disposable, isolated Floor 1 visual test that is launched from a separate development route or feature flag. It must not alter production saves or the active release URL.

1. **Scene:** one safe-room doorway and one short dungeon corridor with three-quarter camera, tall wall sections, one foreground wall that fades/cuts away to reveal the crawler, three solid props, floor decals and two lighting sources.
2. **Look:** preserve the game's detailed dark modern-pixel-art direction. Test textured 3D geometry with pixel-art materials, restrained shadows and fog; do not chase photorealism.
3. **Movement:** use a dummy crawler driven by the existing virtual joystick/input adapter. Do not duplicate or replace the campaign movement state yet.
4. **Interaction:** test camera follow, wall occlusion, prop collision, walk-around routes and a simple enemy idle/walk animation.
5. **Fallback:** if WebGL is unavailable, context creation fails, memory is constrained or frame pacing is poor, show the existing Canvas 2D view with no save loss.
6. **Evidence:** capture matching portrait and landscape scenes; record startup/load time, frame pacing, memory where available, thermal behavior after a sustained session, battery impact, touch response and browser stability.

## Hard acceptance gates

- **Mobile-only:** the proof must run in current iPhone Safari and at least one representative Android Chrome device. The ROG Ally is a development/playtest aid only, not the release acceptance target.
- **Performance:** target stable 30 FPS minimum on the agreed supported mobile baseline, with 60 FPS as a stretch goal; no sustained thermal throttling, runaway memory or touch lag. Measure on devices; do not infer from desktop/Ally.
- **Compatibility:** WebGL2 is the baseline. Do not require WebGPU, desktop-only extensions, keyboard/mouse, gamepad or a high-end GPU.
- **Gameplay integrity:** no changes to combat, progression, inventory, saves, co-op, map/collision rules or release branch as part of the rendering spike.
- **Visual value:** side-by-side review must show a meaningful improvement in depth, wall occlusion, prop solidity and camera composition, not merely a 3D demo that looks different.
- **Rollback:** feature flag can switch immediately back to the existing canvas renderer.
- **Cost:** no new PC purchase, paid engine license or full-engine migration. Any external Mac build service cost must be identified before native iOS packaging work.

## Work sequence

- **M0 — baseline:** capture current Canvas 2D Floor 1 scene and record current browser/device performance.
- **M1 — renderer spike:** add Babylon.js in a separate prototype module/route, WebGL2 only; render static geometry and lighting.
- **M2 — interaction proof:** add camera follow, wall occlusion, solid props, one animated enemy and touch joystick input adapter.
- **M3 — mobile acceptance:** test on real iPhone Safari and Android Chrome; record performance, stability, touch and thermal results.
- **M4 — decision:** keep Babylon renderer, refine existing Canvas 2D, or stop. No automatic migration. If the slice does not meet all hard gates, delete/disable the spike and continue the existing game.

## Explicitly paused

The Unreal Engine route-2 planning PR #306 is paused and remains unmerged. No Unreal project implementation is authorized under the mobile-only/no-new-PC constraint. No Godot/Unity migration is authorized by this evaluation. Current game remains the active playable product.

## Status

Research and codebase inspection complete. An isolated Babylon.js graybox visual/movement test now exists at `prototype/mobile-floor1/` on the separate prototype branch. It includes a safe room, corridor, follow camera, WebGL2-only startup gate, wall fade, collision props and touch controls. It is not integrated with campaign state and is not a production renderer. No real-device performance test has been completed. Desktop browser behavior, iPhone Safari, Android Chrome, frame pacing, memory, thermal behavior and touch response remain unverified. Do not mark graphics requirements verified based on this prototype.
