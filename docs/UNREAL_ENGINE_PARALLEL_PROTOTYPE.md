# Dungeon Crawler Kyle — Unreal Engine parallel prototype

**Track:** Route 2 — parallel development, approved December 27, 2026  
**Status:** Architecture and scope definition; no Unreal project binary or playable UE build exists yet.  
**Relationship to current game:** Independent prototype. The existing browser/iOS/Android game remains the active playable version and is not being migrated, replaced, or modified by this track.

## Goal
Prove whether Unreal Engine can deliver the deeper 3D presentation, stronger environmental depth, animation and tactile exploration desired for Dungeon Crawler Kyle without putting the current game at risk. Build one high-quality, mobile-oriented Floor 1 vertical slice before making a full-migration decision.

## First playable milestone: Floor 1 vertical slice

1. **Safe room:** One explorable physical room, a personalized guide character, readable interact prompts and a clear exit.
2. **Dungeon exploration:** A compact but polished 3D dungeon route with broad/tall corridors, a three-quarter follow camera, wall occlusion, solid props, ground contact shadows, lighting and readable navigation.
3. **Crawler controls:** Touch-first virtual joystick, camera follow, collision, walk/run and jump; responsive contextual action controls. Keep the control layout adaptable for phones and controllers.
4. **Enemies:** Three distinct Floor 1 enemy archetypes with readable silhouettes, idle/move/attack/hit/defeat animation states and simple pursuit/encounter behavior.
5. **Combat:** Turn-based encounter flow with target selection, attack/move list, Strength and mana costs, weakness/critical feedback, enemy intent and clear victory/defeat states. Do not add a dodge or strike button that conflicts with the established design.
6. **Guardian:** One boss encounter with a readable entrance, health display, distinct moves and a reward/progression handoff.
7. **Persistence:** Save/load the prototype's character, current location, encounter completion and reward state. Test reload before and after the boss.
8. **Mobile validation:** Capture performance and usability evidence on mobile-class hardware, then perform a real iPhone acceptance pass when a signed iOS build pipeline/device build is available.

## Technical direction

- **Engine:** Unreal Engine 5, with the exact minor version pinned only after checking the selected workstation/toolchain and target-device support.
- **Gameplay architecture:** Prefer a data-driven design. Keep crawler stats, enemy definitions, move costs, weaknesses, loot tables, guide identity and floor definitions in data assets/tables rather than hard-coding them into level scripts.
- **Blueprint/C++ split:** Use Blueprints for rapid level assembly, animation/state wiring and UI iteration. Introduce small C++ foundation types only where they materially improve reusable systems, deterministic rules, save compatibility or performance. Avoid building a large framework before the slice proves itself.
- **Camera/art:** Third-person three-quarter follow camera with a controlled perspective and deliberate framing. Use actual 3D geometry and lighting for depth; retain the detailed, dark modern-pixel-art visual language through materials, textures, silhouettes and restrained effects. Walls must occlude the player appropriately; physical props must block movement where intended.
- **Combat boundary:** Keep exploration real-time and combat turn-based, with an explicit encounter state transition. Keep UI/input actions separated from combat rules so the same rules can later be tested without UI.
- **Save boundary:** Prototype saves are isolated from current-game browser saves. Do not attempt a one-way or destructive conversion. Document any shared data schema only after the vertical slice stabilizes.
- **Networking:** Keep the first milestone single-player. Preserve future private co-op as an architectural constraint, but do not let multiplayer infrastructure delay proving the core camera, movement, combat and mobile performance.

## Workstation and build constraints

Unreal development requires a suitable desktop-class development environment; an iPhone alone is not a practical Unreal Editor workstation. Android packaging can be developed from a supported desktop toolchain. iOS packaging/signing has Apple toolchain requirements and will need access to a compatible Mac/Xcode environment or an appropriate remote build service. The prototype can be developed and reviewed before that pipeline is arranged, but iPhone acceptance cannot be claimed until a real signed build is installed and tested.

## Milestones and acceptance

| Milestone | Deliverable | Acceptance evidence |
|---|---|---|
| A — Project foundation | Empty UE project, source control, pinned engine/toolchain notes, target configuration | Project opens and builds on the selected workstation |
| B — Visual exploration | Safe room, one dungeon route, camera, wall occlusion, solid props | Recorded walkthrough; collision and visibility checks |
| C — Playable encounter | Touch-oriented movement, three enemies, encounter transition and turn-based combat | Repeatable playthrough with combat rule tests |
| D — Boss and persistence | Guardian, reward handoff, save/load | Reload tests before and after guardian victory |
| E — Mobile proof | Optimized mobile build and performance report | Real-device controls, frame pacing, memory and thermal review |
| F — Decision gate | Side-by-side comparison with current game | Explicit continue/revise/stop decision; no automatic migration |

## Non-goals for this first prototype

- Rebuilding all 18 floors or all existing campaign systems.
- Replacing or disabling the current playable browser game.
- Migrating current saves before a tested compatibility strategy exists.
- Shipping public multiplayer, accounts, monetization or store builds.
- Claiming iPhone compatibility based only on editor or desktop testing.

## Master checklist

The permanent checklist tracks this work under UE.01–UE.10. Preserve those IDs and update status only with commit-linked evidence. See MASTER_CHECKLIST.md for the full cross-project backlog and existing release gates.


## Confirmed development hardware — ROG Ally

The user has an ASUS ROG Ally. Treat it as the candidate local Unreal workstation and first controller-playtest device, subject to identifying the exact model (Z1 or Z1 Extreme) and checking free SSD space. The original Ally family uses Windows 11 and 16 GB onboard shared memory; this is below Epic's current 32 GB recommended development memory. Therefore:

- Start with a small Blueprint-first project and a compact test map; avoid heavy editor workloads and large source builds.
- Begin with scalable rendering settings and disable Lumen/Nanite unless a measured test shows they are viable; use baked/simple lighting and optimized meshes/materials.
- Keep the prototype's target runtime quality separate from editor quality. The Ally can help prove controller gameplay and a constrained mobile-style scene, but it is not a substitute for testing on the target iPhone.
- Prefer external monitor, keyboard/mouse and powered USB-C dock if available for editor usability; the Ally's built-in controls remain useful for gamepad testing.
- Reassess feasibility after the exact model, SSD capacity/free space and a small project-open/build test are known. Do not promise comfortable full-scale UE5 development on this device.
