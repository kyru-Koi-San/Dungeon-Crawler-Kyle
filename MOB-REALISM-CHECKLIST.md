# Permanent master list supplement — mob realism

Added December 1, 2026. These ten requirements supplement the existing campaign master list, not replace it. All require visual acceptance on iPhone. Partial implementation is not completion.

| Requirement | Status |
|---|---|
| Realistic anatomy and proportions | In development: dingo, goblin, grub, rat, mire leprechaun, skeleton, spider, armored champion, archer, shaman, wraith, bat, eel, scorpion, beetle and mimic |
| Higher-detail pixel art | In development: dingo, goblin, grub, rat, mire leprechaun, skeleton, spider, armored champion, archer, shaman, wraith, bat, eel, scorpion, beetle and mimic |
| Fur, skin, scales and armor textures | In development: dingo and rat fur, goblin and leprechaun clothing, leprechaun skin, grub cuticle and skeleton bone shading and spider exoskeleton champion armor and archer and shaman clothing, translucent wraith robes and bat wing membranes eel skin and scorpion and beetle exoskeleton, mimic wood and organic tissue |
| Natural walking, running and crawling | In development: dingo and goblin four-phase gait; grub twelve-phase crawl; rat twelve-phase scurry; leprechaun twelve-phase shuffle; skeleton twelve-phase walk; spider twelve-phase gait; champion, archer and shaman twelve-phase walk; wraith twelve-phase drift; bat twelve-phase flight; eel twelve-phase swim; scorpion and beetle twelve-phase gait; mimic twelve-phase jaw cycle |
| Species-specific attacks | In development: archer overworld aiming pose and shaman casting pose and bat diving pose and eel biting pose and scorpion stinger pose and beetle charge pose and mimic reveal |
| Wounds and damage reactions | In development: six overworld injury palettes, impact particles, recoil and three HP-dependent damage levels |
| Death animations and corpses | In development: nine death styles and recognizable sprite-based unlooted remains |
| Species size differences | In development: 35 species dimensions shared across overworld, corpses and turn-based opponents; actual visual acceptance pending |
| Shadows and dynamic lighting | In development: local creature brightness, directional contact shadows, corpse lighting and capped fixture reuse |
| Physical variations within species | In development: seed-stable anatomy and accessories across goblins, mire leprechauns, grubs, rats, dingos, skeletons, armored champions, spiders, beetles, scorpions, and mechanical creatures |

Next: remaining floor-specific species, bats and arthropods; then attack and death frames. Maintain bounded sprite caches and existing save compatibility. Dingo source commit: 56ba1e4a3a7cc46c436c67f7768c5f7ab683ab96. Runtime and deployment are not yet verified.

Goblin source commit: 209e0e82c2c97314b21d81af9db0eba0ef675a9e. Variant selection is based on name and floor, so same-name mobs may still look alike. Runtime visual acceptance remains pending.

Flood grub source commit: 4de46c149d688b3398aa0e4d3e91b8360d785bbd. Twelve cached crawl poses and passive/hostile coloring integrated. Reproduction logic unchanged; runtime and dense-floor performance not yet tested.

Rat source commit: aa86c01358431f077e4ec3d21470a6aab66a0f8a. Twelve cached scurrying poses, segmented tail and floor-three armor integrated. Runtime and visual acceptance pending.

Mire leprechaun source commit: 45b27e37e310d003ed273d8c0fdb975721ea43a9. Twelve cached shuffle poses, three visual variants and ragged clothing integrated. Same-name enemies may share variants. Disease mechanics unchanged; runtime and visual acceptance pending.

Skeleton source commit: fc6246713434bd39d28829dc418600612f9f2321. Twelve cached poses, articulated limbs, rib cage and floor-specific cloth integrated for non-guardian skeleton sprites. Armored champion and archer variants remain separate. Runtime and visual acceptance pending.

Spider source commit: 6954cfdd4104573415d6d7b042cef8f98b57c7c2. Eight articulated legs, twelve cached poses, separate body regions, moving fangs and floor-specific markings integrated for non-guardian spider sprites. Runtime and visual acceptance pending.

Armored champion source commit: 57d00880769d995941ba8b0505828c4d0622846b. Twelve cached poses, layered armor, floor-specific helmets, shield and sword integrated for non-guardian bone-champion sprites. Runtime and visual acceptance pending.

Archer source commit: 82568b327176465371e72095f7c472adf7e3b70f. Twelve cached walking poses, quiver, floor-specific clothing and overworld aiming pose integrated. Turn-based renderer uses the standing sprite; animated bow release and projectile effects are not part of this change. Runtime and visual acceptance pending.

Shaman source commit: 25b19019045525cdd81c9094e3bbddcdd198362f. Twelve cached walking poses, ritual robes, floor-specific magical colors and overworld casting pose integrated. Turn-based animation, runtime and visual acceptance remain pending.

Wraith source commit: e958d7a641b1db845c3f4daff6b35a372061b25e. Twelve cached spectral poses, translucent robes, skeletal hands and floor-specific effects integrated. Continuous idle animation and runtime visual acceptance remain to be tested.

Bat source commit: e165a37eeaea56fe802e879560071a09e0d1f556. Twelve cached flight poses, articulated membranes, floor-specific colors and overworld diving pose integrated. Bat and wraith frames advance by the render clock with reduced-motion support. Runtime and visual acceptance pending.

Eel source commit: b8ce6c7343ed475dcfbda664d0b2e257190decaf. Twelve cached swimming poses, eighteen-point continuous body contour, fins, floor-specific palettes and overworld bite pose integrated. Runtime and visual acceptance pending.

Scorpion source commit: 31c7b1ec3c406a3217167020817f8dcdb8ec0336. Twelve cached crawling poses, eight legs, animated pincers, five tail segments and overworld stinger pose integrated. Runtime and visual acceptance pending.

Beetle source commit: c4ba6e8f1eb3c9f548f92b572e9a3ad20e9be6a8. Twelve cached gait poses, six articulated legs, paired hardened wing covers, floor-specific markings and overworld charging pose integrated. Runtime and visual acceptance pending.

Mimic source commit: 35215068636af02a9b5d7a96262105ccf4d2d2be. Closed and revealed chest sprites, articulated limbs, jaw poses and floor-specific materials integrated. Disguise is visual only; no changes to minimap visibility, targeting, AI or loot interactions. Runtime and visual acceptance pending.

Beast source commit: 34d3716e57742600a14f1cac0c32622aad98d5f3. Mire toad, blackwater toad and rail hound use distinct 96x96 sprites, twelve cached gait poses and overworld attack poses. Remaining floor-specific species still in development; runtime and visual acceptance pending.

Drone source commit: 0b5a0b4f23db010c64d807c7f552f54ca99dbcc1. Signal and Beacon drones use distinct 96x96 chassis, twelve cached hovering poses, animated turbines, thruster exhaust and overworld energy charge poses. Render-clock animation honors reduced motion. Runtime and visual acceptance pending.

Golem source commit: aee84d24689d7cb37434883ed16e52ddb3118722. Copper and Judgment golems use distinct 96x96 armored sprites, twelve cached walking poses, articulated pistons, luminous cores and overworld smash poses. Runtime and visual acceptance pending.

Automaton source commit: e4aa3450e7dddf32d35411d3bfb0f57e1f902274. Ticket and Resonance automatons use distinct 96x96 mechanical skeletons, twelve cached walking poses, exposed rotating gears, articulated joints and overworld energy attack poses. Runtime and visual acceptance pending.

Moth source commit: a95ffb4eb326811a7304b7d0bef798e2f543a809. Prism and Crypt moths use distinct 96x96 sprites, four overlapping wings, twelve cached flight poses, render-clock fluttering with reduced-motion support, and overworld supernatural dust attack poses. New helper syntax checked; full-game runtime and visual acceptance pending.

Shell creature source commit: e1db4c0acc0b6825161b058c07fc0951d7fbac05. Rust mite, sluice crab and salt crawler have distinct 96x96 shells, eight articulated walking legs, twelve cached gait poses and overworld attack poses. New helper syntax checked; full-game runtime and visual acceptance pending. Remaining tracked redesigns: ink ooze, rope stalker, ember salamander, ash jackal.

Predator and ooze source commit: 01d4611c40cb988b84dae0315eebd20409f049d4. Rope stalker, ember salamander, ash jackal and ink ooze have distinct 96x96 sprites, twelve cached poses and overworld attack poses; ooze uses continuous render-clock animation. All 35 previously tracked creature redesigns are now source-implemented (not a comprehensive census of every enemy). Full game.js syntax check passed on committed source. Runtime, visual acceptance and deployment remain unverified. Next: species-specific attack animation and renderer regression testing.

Turn-based attack source commit: 40050ea982606dc72fdc93d70cb1f2b3165127d9. Dedicated attack sprite mappings, staged wind-up/strike/recovery, delayed impact effects and scene/token guards added. Reduced-motion fallback retained. Full committed game.js syntax check passed. Runtime, rapid-turn cancellation, visual acceptance and iPhone performance remain unverified; guardian sprites remain unchanged.

Projectile source commit: 4b4fd58057b38b0b6bcbaecf737e78697d9bb208. Enemy turn-based counterattacks now support arrow, beam, bolt, mist and orb trajectories, with arrival-triggered visual impact, scene/token cancellation and reduced-motion fallback. Full committed game.js syntax check passed. Damage timing unchanged; player projectiles, runtime and iPhone visual testing remain pending.

Crawler weapon animation source commit: 4192f536e294f11d2a9d7c91bd139946a924b169. Fist, knife/default blade, contract blade and hammer have distinct attack timing, reach and motion; turn-based impact effects are synchronized with contact. Full committed game.js syntax check passed. No new weapon types or damage balance changes. Runtime, visual acceptance and deployment remain unverified. Next: crawler ranged and spell projectile presentation.

Crawler projectile source commit: 92362cfc286b481ccf12946292f1205c33347e7b. Player arrow, lightning, vortex and burst effects now use directional travel before impact. Syntax, runtime and visual acceptance outstanding. Next: creature wounds and damage reactions.

Creature injury source commit: 7a70e9745c9dfe24efc3bcd909baf31efe376433. Overworld damage reactions and health-dependent visual accents implemented; turn-based integration, sprite-specific wound placement and runtime visual acceptance outstanding. Next: death animation and persistent corpse artwork.

Creature death source commit: 66f1881ccd37b6a95dc14aa3108832aeab464845. Nine death classifications, distinct collapse motion and recognizable persistent unlooted bodies for non-dissolving creatures. Existing looting unchanged. Runtime, sprite placement, syntax, performance and visual acceptance pending. Next: species size differences.

Creature scale source commit: 7d0c6cabc8d5b28106f2f52dc26d945a220b317e. Species-specific overworld dimensions, matching corpse dimensions and proportional shadows/health bars. Turn-based scale, syntax, clipping, mobile rendering and deployment verification pending. Next: shadows and dynamic lighting.

Creature lighting source commit: fda78e1fc98dfa94eedab01f0b5682ac7b3d6f1d. Full committed source syntax and 2,312 isolated lighting samples plus fixture obstruction and direction checks passed. Browser canvas filter compatibility, mobile visual acceptance and full runtime remain pending. Next: individual creature physical variations.

Individual appearance source commit: 55862c724bbe20881522cf194458c94de28962a0. Syntax and 1,000 isolated appearance stability checks passed, 284 distinct profiles sampled. Actual save/load, co-op synchronization, Safari filters and visual acceptance pending. Next: guardian-specific attack presentation and authored creature details.

Guardian attack presentation commit: 605b83160b48bccc1592038258235ecc51386b54. Six named guardian visual counterattack profiles, 756 mocked animation frames and syntax validation passed. Actual browser rendering, mobile performance and combat integration remain unverified. Next: authored creature details and turn-based scaling.

Individual marking source commit: c1aad1bc55f115a9011b81324399d5e27353b773. Four stable marking patterns and two placements across seven creature families; source syntax and 224 mocked configurations passed. Actual sprite alignment, compositing, cache performance, anatomical variants and runtime acceptance pending. Next: turn-based creature scaling.

Turn-based scale commit: 295e05b8e6f638d2c00c8bd1deb6cb5431aef9d3. Syntax and 6,300 isolated size checks passed; actual responsive layout, attack alignment and iPhone runtime remain unverified. Next: guardian-specific attack sprite frames.

Guardian attack sprite commit: d9301574344cc451e6673fac2a0fe2eae919d493. Six guardian pose sets and timed sprite switching integrated with existing attack effects. Syntax, 96 mocked sprite configurations and phase checks passed. Actual rendering, performance and gameplay testing pending. Next: physical boss arena expansion.

Physical guardian arena expansion: 1f3397dd67683a5cfa8d04f411c0c348f3a5ed0f. Six preferred arena sizes and connected placement with fallback layouts; syntax and 72 synthetic cases passed. Full campaign generation, fallback behavior and mobile visual acceptance pending. Next: physical room architecture.

Guardian architecture commit: 529d3f2463ed4f7fcace6def6a389f525b04b913. Six themed room decorations and entrance orientation, with syntax and 20,832 mocked configurations passed. Actual browser rendering and full runtime acceptance pending. Next: anatomical creature variations and accessories.

Anatomical variation candidate: PR #5, ec57794cb246948b95291dd7fa239086efbd38f6. Goblin ear silhouette variants and accessories, mire leprechaun beard variants and accessories; deterministic appearance seed, variant-aware bounded art cache. Syntax and 432 mock renderer calls passed. Not yet merged; broader species coverage, actual pixel-art inspection and co-op acceptance pending.

0.48.4 combined candidate: [PR #15](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/pull/15) integrated both authored-variation branches and the pack and wounded-enemy behavior. The browser and engine suite cover encounter entry and recovery, guardian HUD isolation, appearance seed persistence, and the conditional Pack Strike warning. Emulated iPhone WebKit spot checks rendered three generated guardian fights. All ten supplement entries still require physical iPhone visual acceptance.

- Follow-up: `155ef8b` adds a raised anterior body and wider mandibles for hostile flood grubs, and raised foreleg/fang attack poses for spiders. Both are connected to turn-based counterattack rendering with separate bounded-cache keys. Passive grub art remains unchanged. `14c8e47` adds 24 frame comparisons and cache/passive checks. Browser visuals and device performance remain unverified.

### 0.49.10 follow-up • 06.01–06.03 • December 15

Three stable appearances per floor-specific creature now cover all 18 species in the newSpecies roster. The six machines retain their individual details in the field and gain more visible fins, armor, gears and lamps. The other twelve use markings, wing shapes, spurs, horns and equipment. Field movement, counterattacks and the corpse renderer use the same existing appearance seed. No new save field or per-enemy canvas cache.

Local iPhone WebKit and Pixel 7 Chromium checks compared three idle and attack variants per species, all twelve field phases against duel artwork, and a serialized enemy after cache eviction. Both profiles passed. These tests do not assess legibility on a physical iPhone, frame rate in dense rooms or every death sequence. Those checks remain open.


## Automated regression evidence — December 29, 2026

These checks improve repeatable source/browser regression coverage. They are not visual sign-off: all ten supplement requirements still require physical iPhone review, and no item is marked complete by these automated runs alone.

- **Species-specific attack presentation profiles:** test-only PR [#288](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/pull/288), exact test head `fbfa191860fd0202218fb3f401246207a23c84f3`, based on public 0.49.10 main `301984e15acd5dce2e1528dd5f868053ffd2fbd2`. Node 22/24 regression suite passed (230 tests); Chromium and iPhone-profile WebKit smoke each passed 120/120, with both save-upgrade jobs passing. [Node run 51786439309](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/51786439309) · [mobile run 51786439312](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/51786439312). Coverage checks 24 representative sprite-name mappings, species/intent overrides (including eel bite, beetle charge, bat swoop, scorpion venom and mimic reveal), plus guardian/unknown fallbacks. This does not establish attack-frame quality, timing or appearance on a physical iPhone.
- **Death styles and corpse settling:** test-only PR [#289](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/pull/289), exact test head `f84dd5b78c0185815f120489efd4384a29470332`, based on public 0.49.10 main `301984e15acd5dce2e1528dd5f868053ffd2fbd2`. Node 22/24 regression suite passed (229 tests); Chromium and iPhone-profile WebKit smoke each passed 120/120, with both save-upgrade jobs passing. [Node run 51794364926](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/51794364926) · [mobile run 51794364921](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/51794364921). Coverage checks ten death-style families, sprite-family classifications, hostile-crawler/boss overrides, bounded deterministic settling and reduced-motion completion. This does not establish corpse readability, animation quality, frame pacing or physical iPhone visual acceptance.
