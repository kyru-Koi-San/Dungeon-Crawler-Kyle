# Dungeon Crawler Kyle — Permanent master checklist

Baseline: repository build 0.44.3, 2026-11-29. Consolidated from recovered chat requirements, prior status reports, current graphics commits and repository README. Not an exhaustive audit of every historical message or current source. Prior implementation claims are provisional until current acceptance tests pass. No feature is marked verified merely because code exists.

## Tracker rules
- ⚪ Pending / not confirmed; 🟡 In development; 🔵 Implemented; 🟠 Testing required; 🟢 Tested and verified; 🔴 Bug or blocker.
- Keep stable IDs and all requirements in every update; append new requests, never silently remove or merge away a requirement. Attach a summary of all 25 categories in each development update; link the full master list.
- Check a box only with current test evidence; record commit, test and result. Preserve earlier evidence separately; regressions reopen items.
- Prioritize the seven P0 user requests added December 2, 2026 before routine graphics and animation work. Suggested implementation order: 06.11, 05.08, 17.08, 10.07, 16.06, 01.07, 09.07. Preserve all existing requirements. Keep solo plus private co-op, mobile-first iPhone accessibility, detailed modern pixel art, eventual commercial release. Do not distribute incremental release builds as final; release after acceptance.
- This is a public repository: do not record personal or secret information.

## Build roadmap and ownership

The integration lead maintains this roadmap and the candidate branch. Feature owners use focused branches and record the checklist IDs and test evidence with their PRs. Coordinate edits to shared runtime files through the integration lead.

| Build | Gameplay owner | World and presentation owner | iPhone playtest |
| --- | --- | --- | --- |
| **0.48.7: Exploration and safe rooms** | Run, jump, stamina, noise-driven pursuit, sanctuary protection and resident arrival timing (04.03–04.04, 04.08, 06.12, 10.06, 10.08). | Expandable map, readable explored paths, wall occlusion and Wallglass, sanctuary rooms and visuals (09.07–09.09, 10.03, 23.02). | From a floor-one test save, open and close the map, revisit an explored path, run and jump, watch stamina drain and recover, lead a pursuer to a sanctuary, then reload and check discovery and room state. |
| **Seattle opening and audio** | Surface-to-stair transition, save continuity and mobile audio controls. | Seattle landmarks and collapse presentation, destruction sound, stair-descent music and captioned game-show commentary (01, 03, 14, 21, 23). | Start a fresh run and walk from the Seattle street to Rowan’s guild. Check sound, mute and captions. |
| **Survival and enemy variety** | Early difficulty, weapon and unarmed moves, loot and inventory ambushes, enemies and guardian encounters (05–07, 16–17). | Distinct creature silhouettes, attack animations, effects and readable guardian warnings (03, 06–07). | Earn first gear, try a conditional item and use a supplied checkpoint to fight the Floor 3 guardian. |
| **Campaign chapters** | Guild choices, objectives, floor progression, crafting, vehicles, companions, and economy (08, 11–13, 15, 18–20, 22). | Floor identity, cities, recap presentation and dialogue (08–09, 12–14, 22). | Use a chapter checkpoint to verify objectives, rewards, recap timing, descent gates and reload. Ship chapters as Floors 4–6, 7–12, and 13–18. |
| **Private co-op and release readiness** | Hosted party flow, shared combat and loot, reconnect, save handling and load testing (24–25). | Mobile party UX and performance review on hardware (23–25). | Invite a friend, clear a fight, reconnect and verify shared progress. Check Home Screen and offline launch. |

For each build, the integration lead records the exact candidate commit, runs Node and mobile-browser tests, checks an upgrade from the prior save, and checks the version at a separate preview URL before handing over a short iPhone route. The latest accepted URL stays available while the next preview is tested. Track physical-device feedback and hosted co-op acceptance explicitly. Number later builds when their candidates are cut.

## Candidate counts (0.49.1 development)
- 🔵 Implemented — verification outstanding: 83
- 🟡 In development: 29
- ⚪ Pending / not confirmed: 6
- 🟠 Testing required: 22
- Verified with recorded evidence: 30
- 🔴 Bug or blocker: 1
- Total tracked requirements: 171

## 01. Seattle introduction and opening cinematic

- [ ] 01.01 🔵 Implemented — verification outstanding — Midnight smoke outing, earthquake, building collapse and worldwide entrances
- [ ] 01.02 🔵 Implemented — verification outstanding — Seattle starting location, expanded streets and waterfront
- [ ] 01.03 🔵 Implemented — verification outstanding — Space Needle, Pike Place, Great Wheel, Elliott Bay and ferry terminal
- [ ] 01.04 🟡 In development — Destroyed buildings and vehicles
- [ ] 01.05 🔵 Implemented — verification outstanding — Animated building collapse, smoke, debris, fires and emergency lighting
- [ ] 01.06 🟡 In development — Opening cinematic and surface atmosphere
- [x] 01.07 🟢 Tested and verified — P0 — Physical playable Seattle-to-dungeon stairwell: player-controlled descent, collision, camera follow, stair-step animation and seamless arrival; not merely a cutscene.
- [ ] 01.08 🔵 Implemented — verification outstanding — Seattle destruction audio: layered structural crashes, debris, distant alarms and ground rumble with effects toggle.
- [ ] 01.09 🔵 Implemented — verification outstanding — Original mysterious stair-descent music, seamless transition to the dungeon and music toggle.

## 02. Character creation and customization

- [x] 02.01 🟢 Tested and verified — Customize gender, skin, hair, shirt, pants, shoes and colors
- [x] 02.02 🟢 Tested and verified — Underwear and pixelated nudity options
- [x] 02.03 🟢 Tested and verified — Enter with no dungeon equipment
- [x] 02.04 🟢 Tested and verified — Surface NPC portraits display civilian clothes, no weapons or armor
- [x] 02.05 🟢 Tested and verified — Verify wardrobe and portrait continuity through descent
- [ ] 02.06 🟡 In development — Animated pre-collapse phone notification and optional fictional survey (hobbies, fitness, interests, scenario and combat preference); bounded starting stats, solo favored attack/weapon bonus, skipped defaults and reload protection. Browser, balance, visual and co-op affinity review pending.

## 03. Graphics and pixel-art quality

- [ ] 03.01 🔵 Implemented — verification outstanding — Character sprite shading and detailed clothing textures
- [ ] 03.02 🟡 In development — Higher-resolution reference-inspired modern dark pixel art
- [ ] 03.03 🔵 Implemented — verification outstanding — Dynamic lighting, shadows and weather
- [ ] 03.04 🔵 Implemented — verification outstanding — Unique detailed equipment artwork
- [ ] 03.05 ⚪ Pending / not confirmed — Match reference images in actual gameplay
- [ ] 03.06 🟡 In development — More three-dimensional modern pixel art (2.5D/HD-2D): Pokémon-style elevated three-quarter camera, visible wall tops and shaded faces, believable height and depth on scenery, layered foreground occlusion, directional contact shadows, torch lighting and depth in stairs, Seattle streets, sanctuaries, cities and encounters. Prototype one floor first; preserve pixel sprites, touch controls, collision, fog/minimap rules, saved coordinates, co-op world state and mobile performance. Compare before/after on iPhone and Android; defer full 3D engine replacement unless specifically approved. Initial Floor 1 relief prototype adds lit cap, bevel, recessed masonry courses and directional side faces entirely within discovered wall tiles. Additional environments, scenery and visual performance acceptance pending.

## 04. Character movement and animation

- [ ] 04.01 🔵 Implemented — verification outstanding — Virtual joystick and camera follow
- [ ] 04.02 🟡 In development — Natural Pokémon-style walking, directional movement and collision
- [ ] 04.03 🔵 Implemented — verification outstanding — Running and idle animations, planted feet and dust
- [ ] 04.04 🔵 Implemented — verification outstanding — Jump animation and mechanics; fix jumping while walking or sprinting with simultaneous independent joystick, run and jump touch contacts. Preserve direction, stamina, wall collision, and keyboard controls. Verify actual mobile multitouch.
- [ ] 04.05 🔵 Implemented — verification outstanding — Unique equipment animations
- [x] 04.06 🟢 Tested and verified — Joystick synchronization, reversal and indoor movement

- [ ] 04.07 🔵 Implemented — verification outstanding — Classic Pokémon-inspired fixed north-up three-quarter exploration camera, direct smooth tile movement tracking, readable mobile framing, actor foot-depth ordering and foreground wall overlap. Retain original dark pixel art, field visibility rules, collision, minimap geometry and dedicated battle/sanctuary views; verify portrait and landscape, transitions, joystick and co-op.
- [ ] 04.08 🔵 Implemented — verification outstanding — Running stamina: visible meter, drain only while running, recovery while resting/walking, exhaustion prevents sprinting, save compatibility.

## 05. Combat mechanics

- [ ] 05.01 🔵 Implemented — verification outstanding — Turn-based encounters, punch/swing, guard, retreat, spells
- [ ] 05.02 🟡 In development — 360-degree attack, dodge and impact effects
- [ ] 05.03 🔵 Implemented — verification outstanding — Damage screen effects and enemy health bars
- [ ] 05.04 🟡 In development — Weapon-specific animations
- [ ] 05.05 🟡 In development — Expedition 33-style presentation and expanded spell effects
- [x] 05.06 🟢 Tested and verified — Regular retreat allowed, guardian retreat prohibited
- [ ] 05.07 🟠 Testing required — Combat buttons, rewards and save recovery
- [ ] 05.08 🔵 Implemented — verification outstanding — P0 — Weapon-specific selectable attacks: unarmed crawlers choose punch, kick or stomp; equipped weapons expose their own appropriate attack moves, animations, damage and costs. Kick-only item bonuses apply only to kick actions, not punches or stomps. Validate combat UI, equipment swaps, save and co-op synchronization.

## 06. Enemy design and artificial intelligence

- [ ] 06.01 🟡 In development — Floor-specific mob sprites and species
- [ ] 06.02 🟡 In development — Enemy attack animations
- [ ] 06.03 🟡 In development — More frightening creatures and unique death sequences
- [ ] 06.04 🔵 Implemented — verification outstanding — Increased mob difficulty and survival tension
- [ ] 06.05 🔵 Implemented — verification outstanding — Floor 1 pack llamas with tradeable contraband
- [x] 06.06 🟢 Tested and verified — Floor 2 grubs spawn three per corpse, no duplicate spawn, cap 500 living grubs
- [ ] 06.07 🔵 Implemented — verification outstanding — Disease-spreading leprechauns
- [ ] 06.08 🔵 Implemented — verification outstanding — Floor 3 dingos
- [ ] 06.09 🟡 In development — Mobs interact and fight each other
- [ ] 06.10 🟠 Testing required — Dense-floor ecology and balance
- [x] 06.11 🟢 Tested and verified — P0 — Rebalance floor 1 for an unequipped human: threatening ordinary mobs, meaningful unarmed combat and survival decisions; preserve a viable route to first equipment and sanctuary.
- [ ] 06.12 🔵 Implemented — verification outstanding — Running noise alerts nearby mobs with distance and wall-aware hearing; no noise pursuit inside sanctuaries.

## 07. Boss encounters and guardians

- [x] 07.01 🟢 Tested and verified — Six guardians on floors 3, 6, 9, 12, 15, 18
- [ ] 07.02 🔵 Implemented — verification outstanding — Multiple boss types, hidden bosses and dedicated chambers
- [ ] 07.03 🟡 In development — Unique boss room environments, identities, abilities and dialogue
- [x] 07.04 🟢 Tested and verified — Flashing red Get Ready To Battle warning
- [x] 07.05 🟢 Tested and verified — Boss bar only in fight room
- [ ] 07.06 🔵 Implemented — verification outstanding — Higher-value boss loot
- [ ] 07.07 🔵 Implemented — verification outstanding — Cinematic boss entrances
- [ ] 07.08 🟠 Testing required — Guardian combat and progression

## 08. All 18 dungeon floors

- [ ] 08.01 🔵 Implemented — verification outstanding — 18 progressively smaller and harder floors
- [ ] 08.02 🔵 Implemented — verification outstanding — Expanded floor footprint (requested 4x then 2x)
- [ ] 08.03 🟡 In development — Distinct themes and species per floor
- [ ] 08.04 🔵 Implemented — verification outstanding — Greater room and corridor variation
- [x] 08.05 🟢 Tested and verified — All stairs and required objectives reachable
- [ ] 08.06 🟠 Testing required — Full 18-floor campaign

## 09. Environmental diversity and exploration

- [ ] 09.01 🟡 In development — Distinct biomes, room layouts and terrain
- [ ] 09.02 🔵 Implemented — verification outstanding — Exploration minimap with fog reveal and white/red mob dots
- [ ] 09.03 🔵 Implemented — verification outstanding — Discoveries, hazards, secrets and shortcuts
- [ ] 09.04 🔵 Implemented — verification outstanding — Environmental storytelling and meaningful exploration, including abandoned crawler camps and belongings
- [ ] 09.05 🔵 Implemented — verification outstanding — Inventory torches and field lighting
- [ ] 09.06 🟠 Testing required — Map indicators and discovery persistence

- [ ] 09.07 🔵 Implemented — verification outstanding — P0 — Wider hallways, taller defined masonry, wall-blocked ordinary/torch field vision and live minimap markers, special item permitting limited wall sight without wall traversal, attacks or field looting. Preserve existing saves and verify all-floor connectivity and co-op geometry.
- [ ] 09.08 🔵 Implemented — verification outstanding — Discovered terrain stays readable after leaving live sight; selective darker zones, no new fog reveal or hidden live enemies.
- [ ] 09.09 🔵 Implemented — verification outstanding — Tap either minimap to expand to a near-full-screen map with close control, current position and existing discovery/visibility rules.
- [ ] 09.10 🟡 In development — Expanded map markers for visited sanctuaries and cities, other crawlers, discovered mob groups and unlooted bodies; respect current sight, remembered terrain and co-op visibility. Initial expanded-map overlay: remembered visited landmarks, currently visible crawler/body markers and live hostile group counts; no stale enemy tracking. Browser visuals, older city visit history, guest visit ownership and physical mobile review pending.

## 10. Safe rooms and sanctuaries

- [ ] 10.01 🔵 Implemented — verification outstanding — Random physical safe rooms with entry and exit
- [ ] 10.02 🔵 Implemented — verification outstanding — Protection from attacks
- [ ] 10.03 🔵 Implemented — verification outstanding — Expanded multiroom safe rooms with beds, lockers, lounge, kitchen and washroom. Distinct walkable layouts remain open.
- [ ] 10.04 🔵 Implemented — verification outstanding — Animated safe-room residents
- [ ] 10.05 🔵 Implemented — verification outstanding — Guild Master Rowan and services
- [ ] 10.06 🟠 Testing required — Safe-room protection and persistence
- [ ] 10.07 🔵 Implemented — verification outstanding — P0 — Allow crawler clothing changes at physical safe rooms; preserve appearance and clothing-dependent item effects across saves.
- [ ] 10.08 🔵 Implemented — verification outstanding — Revamp sanctuary design; initial safe rooms empty of ordinary crawlers, except required guild master; later arrivals paced by progression and persisted.

## 11. Collapse timers and dungeon rules

- [x] 11.01 🟢 Tested and verified — Countdown and floor collapse
- [x] 11.02 🟢 Tested and verified — Stairs unavailable until final five minutes
- [x] 11.03 🟢 Tested and verified — No return to previous floor after descent
- [ ] 11.04 🔵 Implemented — verification outstanding — No NPC foreknowledge of later floors
- [x] 11.05 🟢 Tested and verified — Evacuation gates, death, victory and timer behavior

## 12. Television recaps and broadcasts

- [x] 12.01 🟢 Tested and verified — Physical safe-room television
- [x] 12.02 🟢 Tested and verified — Recap begins five minutes before collapse and alerts crawler
- [x] 12.03 🟢 Tested and verified — Crawler must be in safe room to watch
- [x] 12.04 🟢 Tested and verified — Broadcast timing, access and persistence

## 13. Campaign and story progression

- [ ] 13.01 🟡 In development — Long campaign with objectives, rewards and cutscenes
- [ ] 13.02 🔵 Implemented — verification outstanding — Branching decisions, factions and lasting consequences
- [ ] 13.03 🔵 Implemented — verification outstanding — Crawler internal monologue above head
- [ ] 13.04 🟡 In development — Story continuity, global entrances and lore
- [ ] 13.05 🟠 Testing required — Campaign balancing and full narrative playthrough

## 14. NPC dialogue and personalities

- [ ] 14.01 🔵 Implemented — verification outstanding — Interactive attention-grabbing dialogue for NPCs and bosses
- [ ] 14.02 🔵 Implemented — verification outstanding — Distinct crawlers with unique clothing and equipment
- [ ] 14.03 🔵 Implemented — verification outstanding — Friendly, wary, hostile and deceptive crawlers
- [ ] 14.04 🟡 In development — Betrayal and relationship consequences
- [ ] 14.05 🟠 Testing required — No future-floor knowledge or early equipment
- [ ] 14.06 🔵 Implemented — verification outstanding — Guild Master Rowan backstory

## 15. Race, class and skill progression

- [x] 15.01 🟢 Tested and verified — Floor 4 guild tutorial before race/class selection
- [ ] 15.02 🔵 Implemented — verification outstanding — Eight races, six classes, twelve subclasses reported in README
- [ ] 15.03 🔵 Implemented — verification outstanding — Expanding branching skill tree
- [ ] 15.04 🔵 Implemented — verification outstanding — Prepared spells and ability menus
- [ ] 15.05 🟠 Testing required — Race/class registration, skill prerequisites and respec behavior

## 16. Weapons, armor and enchantments

- [ ] 16.01 🔵 Implemented — verification outstanding — Equipment slots and visible gear
- [ ] 16.02 🔵 Implemented — verification outstanding — Ranked loot, rarity, modifiers, durability and special abilities
- [ ] 16.03 🟡 In development — Enchantment and signature rewards
- [ ] 16.04 🔵 Implemented — verification outstanding — Scarcer weapons and armor, limited supplies
- [ ] 16.05 🟠 Testing required — Equipment progression and balance
- [x] 16.06 🟢 Tested and verified — P0 — Increase loot-box frequency of odd, apparently useless situational items with later-game utility; include underwear granting a temporary shield only while dressed in underwear, and toe rings granting strength only to kick attacks; expose activation conditions and test conditional effects.
- [ ] 16.07 🔵 Implemented — verification outstanding — Explicit equip and unequip for toe ring and button accessories, independent slots, saved quantities, no passive ring effect while merely carried, barefoot unarmed kick bonus only. Button purpose remains unknown. Check legacy save migration, loot, sale, storage, co-op and mobile UI.

## 17. Inventory, looting and equipment management

- [ ] 17.01 🔵 Implemented — verification outstanding — Accessible backpack and quick inventory
- [x] 17.02 🟢 Tested and verified — Body looting, dropped bags and recovery
- [x] 17.03 🟢 Tested and verified — Separate for-sale inventory and loot-box section
- [ ] 17.04 🔵 Implemented — verification outstanding — Item, weapon and armor comparison
- [ ] 17.05 🔵 Implemented — verification outstanding — Potions, torches, supplies and gold
- [ ] 17.06 🔵 Implemented — verification outstanding — Ability to collect unusual items including mobs as requested
- [ ] 17.07 🟠 Testing required — Loot-box opening, transfer, comparison and refresh persistence
- [x] 17.08 🟢 Tested and verified — P0 — Backpack inspection outside a safe room does not suspend enemy simulation or prevent attacks; interrupt inventory safely on encounter, preserve items and keep sanctuary protection.
- [ ] 17.09 🟠 Testing required — P0 — Shared incoming loot comparison for opened reward boxes, bodies and chests: directly show equipped same-slot item versus found gear, art, rank, stats and abilities; no dropdown. Add to bag, Equip now for box rewards when valid, leave unclaimed field loot in place, and rename inventory/reward drop to “Leave your shit in the dungeon”. Verify solo and guest loot delivery, refresh, existing equipped item, mobile layouts and saves.
- [ ] 17.10 🔵 Implemented — verification outstanding — One-tap backpack organization: reversible A–Z sorting by name, higher rank first for ties, separate general/box/sale sections, persistent preference and unchanged ownership/equipment. Validate mobile UI, sorting before pagination and reload.
- [ ] 17.11 🔵 Implemented — verification outstanding — Assign or replace the Hot List (X) shortcut directly from owned eligible item inspection; current assignment indicator, saved selection, depleted-item chooser and no consumption on assignment. Initially limited to direct-use healing, mana and visibility consumables; exclude gear, crafting materials, loot boxes and items requiring a target. Browser and physical mobile verification pending.

## 18. Crafting and resource gathering

- [ ] 18.01 🔵 Implemented — verification outstanding — Crafting tables after Floor 2
- [ ] 18.02 🟡 In development — Grub communities with supplies and crafting materials
- [ ] 18.03 🔵 Implemented — verification outstanding — Gathering, recipes and dismantling
- [ ] 18.04 🟠 Testing required — Crafting costs and progression

## 19. Vehicles and transportation

- [ ] 19.01 🔵 Implemented — verification outstanding — Motorized bikes and goblin-crafted unreliable vehicles
- [ ] 19.02 🔵 Implemented — verification outstanding — Durability and breakdown behavior
- [ ] 19.03 🟡 In development — Vehicle artwork and movement
- [ ] 19.04 🟠 Testing required — Mount, dismount, repair and persistence

## 20. Companions and pets

- [ ] 20.01 🔵 Implemented — verification outstanding — Recruitable crawlers, companion management menu and equipment
- [ ] 20.02 🔵 Implemented — verification outstanding — Loyalty and personality
- [ ] 20.03 🟡 In development — Betrayal and rescue events
- [ ] 20.04 🔵 Implemented — verification outstanding — Animal companions and pet gear
- [ ] 20.05 🟠 Testing required — Companion behavior, combat and save recovery

## 21. Achievements and dungeon AI commentary

- [ ] 21.01 🔵 Implemented — verification outstanding — Random original snarky AI commentary
- [ ] 21.02 🔵 Implemented — verification outstanding — Achievement announcements, descriptions and associated loot-box rewards
- [ ] 21.03 🔵 Implemented — verification outstanding — Broadcast animation and skip
- [ ] 21.04 🟠 Testing required — Unique rewards, duplicate prevention and persistence
- [ ] 21.05 ⚪ Pending / not confirmed — Original robotic game-show AI spoken commentary, opt-in voice controls, captions, interruption and browser fallback.
- [ ] 21.06 ⚪ Pending / not confirmed — Action-specific sound effects: loot box open/latch and rarity reveal, body looting/item pickup, punch/kick/stomp, weapon swings and hit/miss/block, spell cast/impact by element, guard/dodge, movement/jump/landing, equipment/clothing, doors/stairs, level-up and achievement rewards. Original audio, independent effects volume/mute, no repeated effects on replay/load, reduced clutter alongside music and announcer, Safari activation and local/hosted co-op validation. Future enhancement; does not gate current survey/graphics release.

## 22. Cities, merchants, factions and economy

- [ ] 22.01 🟡 In development — Detailed cities, settlements and unique interiors
- [ ] 22.02 🔵 Implemented — verification outstanding — Merchants, sale inventory and city exchanges
- [ ] 22.03 🔵 Implemented — verification outstanding — Faction reputation, quests and unique rewards
- [ ] 22.04 🟡 In development — Faction territories and betrayal events
- [ ] 22.05 🟠 Testing required — Economy, trade and reward balance

## 23. User interface, controls and audio

- [ ] 23.01 🔵 Implemented — verification outstanding — Mobile joystick, HP/MP/XP, gold and bottom menus
- [ ] 23.02 🔵 Implemented — verification outstanding — Journal, map, backpack, skills and companion screens
- [ ] 23.03 🔵 Implemented — verification outstanding — Loot and interaction controls
- [ ] 23.04 🟡 In development — Combat menu styling and dialogue presentation
- [ ] 23.05 🔵 Implemented — verification outstanding — Music, sound effects and settings
- [ ] 23.06 🟠 Testing required — Touch targets, landscape/portrait and accessibility
- [ ] 23.07 🔴 Bug or blocker — P0 — Fix the menu Exit/Close/Back button and reliable return to gameplay. Reproduce on mobile; audit backpack, equipment inspection, skills, companion, journal, expanded map, settings and campaign-save menus. Ensure nested dialogs dismiss in order, overlay and input locks clear, joystick and timer resume correctly, and no accidental campaign reset or bypass of mandatory tutorial/guardian rules. Add portrait/landscape WebKit and Chromium regression coverage; physical iPhone acceptance required. User-reported, reproduction and root cause not yet established.

## 24. Private multiplayer and save management

- [ ] 24.01 🔵 Implemented — verification outstanding — Solo and private co-op target
- [ ] 24.02 🔵 Implemented — verification outstanding — Private parties up to four, host-synchronized world/combat, trading, shared loot and reconnect foundation (README)
- [ ] 24.03 ⚪ Pending / not confirmed — Hosted secure relay and real remote device verification
- [ ] 24.04 🔵 Implemented — verification outstanding — Autosave, manual save slots, load and restart
- [ ] 24.05 🔵 Implemented — verification outstanding — Offline shell and compatible save keys
- [ ] 24.06 ⚪ Pending / not confirmed — Cloud saves and accounts
- [ ] 24.07 🟠 Testing required — Disconnect, recovery, duplicate receipts and mobile suspension
- [ ] 24.08 🟡 In development — Optional restart from last entered safe house on combat death, restoring full solo same-floor snapshot (world, inventory, rewards, stats and position); preserve manual slots, prevent recursive snapshots, disable during co-op and clear on floor descent. Collapse remains terminal. Test rollback, reload, co-op restriction, storage failure and mobile UI.

## 25. Performance, testing and commercial release readiness

- [x] 25.01 🟢 Tested and verified — Mobile cache version 0.48.5 (browser offline reload; physical iPhone remains under 25.05)
- [ ] 25.02 🟡 In development — Frame-rate and dense-floor optimization
- [x] 25.03 🟢 Tested and verified — Latest syntax, automated regression and WebSocket tests
- [ ] 25.04 🟠 Testing required — Mobile WebKit/Chromium visual regression
- [ ] 25.05 🟠 Testing required — Physical iPhone Safari/Home Screen/offline testing
- [ ] 25.06 🟠 Testing required — Full campaign and co-op acceptance
- [x] 25.07 🟢 Tested and verified — Latest Pages deployment and asset validation
- [ ] 25.08 ⚪ Pending / not confirmed — Android and iOS store packaging, commercial security, privacy, original IP review and release compliance

## Evidence and change log

- 05.06 (December 2, 2026): [build 0.48.3 source](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/commit/3182502d3b6d56f120ee426a53404cc72f7bf049). Four Playwright cases passed across iPhone 13 WebKit and Pixel 7 Chromium profiles. An ordinary encounter offers Run away, preserves both health totals, and stays closed after reload. The Floor 3 guardian offers no retreat and can still be defeated and looted. The served Pages game script matched main byte for byte. Physical iPhone acceptance remains under 25.05.
- 0.40.0: earlier README reports Node 22/24, WebSocket and Pages tests passed; not evidence for 0.44.3.
- 0.41.0: README describes single-player candidate and host-trusted co-op; live relay and physical iPhone not verified.
- 0.44.1: 581cabf4870d552b7f698cf5cd0000d3a016a4c9 — motion, enemy lunges, impact and health bars.
- 0.44.2: 397625319c173a95f775d9f1f0db26dddaca9524 — crawler shading, clothing, stride and surface portrait gear suppression.
- 0.44.3: af49f987701c2de65e0ff1055d29c4638029a49e — running, idle and indoor movement; cache release 19f7032ff1e1f990be128a8560477d6c5c5abb7d.
- At the 0.44.3 baseline, runtime, Pages, physical iPhone, full campaign and hosted relay acceptance were outstanding.

- 0.44.4: 77e0b2ffa10719841e6fe3da95c5d6c0bdf5861c — creature-specific idle, attack motion and death effects; cache release 68a5ffd32aa6e75db387fc2901013143684a70be. 06.03 moved to in development; frightening artwork and runtime verification remain outstanding. 06.02 improved, remains in development.

- 0.44.5: 5bd7619e574a26ee51c098a1863a4fbd2d86bd19 — six ecology creature sprites redrawn at 64×64, with more distinct anatomy and animated appendages; mobile cache c77ffbca65fa8a9cf483ad7717a0970c676890e6. Items 06.01 and 06.03 remain in development: other species and visual/runtime acceptance still outstanding. No balance changes.

- 0.44.6: e08837c0052c0f7e27e4db3573e672b28dd2308b — all 18 additional floor-native species redrawn at 64×64 with family and species details; directional facing for predatory beasts and extended death-style classification. JavaScript parse passed before commit. Cache release 7694576ffae1efa5655297c142e19dc9219d9aa8. Items 06.01/06.03 remain in development pending legacy species artwork and visual acceptance; no gameplay balance changes.

- 0.44.7: df55bb861bd393411d74a1c0ced674a3412c127a — one-time first-turn cinematic boss reveals, themed title cards, reduced-motion fallback, nonblocking presentation. JavaScript parse passed; runtime and visual acceptance outstanding. 07.07 moved to implemented. Cache release 14dcd4c17e8ba39a1f98adb95ce062f0ff2fe966.

- 0.44.8: 765bd1a4c34bdceb27632d3d193c669dcfdabf02 — differentiated hammer and blade motion, layered trails, enhanced lightning, vortex, healing and impact effects. JavaScript parse passed; runtime and visual acceptance outstanding. 05.04 remains in development; 05.05 moved to in development. Cache release 5d22f2324d2b8a7bd6925d4d0da803cf1a5dadff. No combat-stat changes.

- 0.44.9: 44e8fc97ee54158e7249a9f2fc312244bffff5bf — expanded Seattle ruins, street wrecks, debris, animated fire/smoke and emergency lighting. JavaScript parse passed. 01.05 moved to in development; building-collapse animation and visual acceptance outstanding. 01.04/01.06 remain in development. Cache release 339c61fa1a3ca1fc95b960ca776d659008851f97. No map collision changes.

- 0.45.0: d5c6bbf9176f7c2fdf5ba020d1f39c99148d318b — staged roof collapse, falling fragments, damaged facades, progressive window darkening and dust clouds in Seattle prologue; fire lighting. JavaScript parse passed. 01.05 moved to implemented, pending visual acceptance; 01.06 remains in development. Cache release d44d14cd79f319c267bcc86da7e1328cf4deb059.

- 0.45.1: 2679601f1066882aa53a7a07c38c1653c61b89ac — geometry-aware passage, junction, dead-end and chamber details across existing dungeon tiles; region and sanctuary art preserved. JavaScript parse passed. 08.04 moved to in development; actual geometry changes and visual acceptance outstanding. Cache release f55f3a94271ff38d9e28ff67de2cf3cccac8bc2b.

- 0.45.2: 4f7518b26656ab3dabfdbdb0885fa3f2343c4b3e — five additional connected chamber footprints for newly generated floors, layout version 3. JavaScript parse and 5,000 isolated footprint connectivity tests passed; complete generated-floor reachability, saved-game compatibility and visual acceptance outstanding. 08.04 moved to implemented. Cache release 35bb4b70b8a7a6fda024c7627ff11a433cecb62b.

- 0.45.3: a08359c84dfd33d793aebec98a61beb07f85d4a3 — six deterministic environmental storytelling categories with floor-specific variants, noninteractive scenery and preserved arena/sanctuary art. JavaScript parse and 86,400 coordinate samples passed; runtime and visual acceptance outstanding. 09.04 moved to implemented for initial storytelling pass. Cache release 50ae01dc64258ae6e6e5a9e7f305a3d66e7d03d8.

- 0.45.4: e05aea622bec215f47f5cb16905d567945ba61c3 — increased post-floor-one health, attack, patrol density and Dread frequency; reduced Bronze/Silver/Gold equipment odds. Syntax and 529 difficulty/cap checks passed; full campaign balance, multiplayer reward parity and runtime acceptance outstanding. 06.04 and 16.04 moved to implemented for initial balance pass. Cache release 211ec85fc98abfa0dee52bba5b58b5a0f00df266.

- 0.45.5: 50cdfbfa4fdcc7a331f604bdbca7c35492c1f4c7 — crawler sprites upgraded to 48×64 with native half-unit detailing, adjusted injury overlays and source crops for idle and strike animations. JavaScript parse passed. 03.02 moved to in development; reference-art match, rendering and mobile performance require acceptance. Cache release 2c3f2d020b2d93609ba18a4c9a83b8309cba6bb4.

- 0.45.6: c30afbda8b66d0de8bee4af6361232ad7c9f2bcc — twelve equipment appearance families receive detailed armor, weapon and accessory art in the 48×64 sprite renderer. Syntax validation passed; visual/runtime acceptance outstanding. 03.04 moved to implemented for initial artwork pass; equipment animation remains pending. Cache release 581ff5b3bd944543550cf3e89b3f140937c503ad.

- 0.45.7: cbac255bc243f9d15638a3dbb87961fabb8c461d — stride-driven coat hems, weapon weight and pendant sway; syntax passed. 04.05 implemented, visual/runtime acceptance outstanding. Version and cache synchronization completed following interrupted connection.

- 0.45.8: 5f6c59c1071074a7ccd3e1c378ebfd6b6dfc6729 — local jump arc, tucked pose, shadow, landing particles, cooldown, Q key and mobile button. Syntax and 901 isolated arc samples passed. 04.04 implemented for collision-preserving local jumping; no obstacle vaulting or remote jump replication. Physical touch and runtime acceptance outstanding. Cache release 655f7172405ea146e67a9d07cef40e83cd990067.

- 0.45.9: 537b30f834463a5be6f7c213801fe5a6d5490735 — local floor illumination from visible wall fixtures, capped at 12 sources, obstruction checks and bounded atmospheric shading. Syntax and 2,662 isolated shade checks passed. 03.03 remains in development because weather, visual fidelity and runtime performance need further work. Cache release 560087001de0c7059f3676d131531818d1d892b4.

- 0.46.0: fc7d4f325e6b33ad2953dd226b6a94b173db0b67 — sanctuary resident routing around furniture, expanded walking frames, breathing and room-specific activity poses. Syntax and 62 simulated obstruction route tests passed; actual sanctuary navigation, animation, recap and multiplayer acceptance outstanding. 10.04 moved to implemented for initial resident animation pass. Cache release 937c73002d802666b45adccfda201bd02a061b2a.

- 0.46.1: db622aa930c3874e3b0675e9164c8a1e2a053276 — room-specific furniture and flooring art across five existing sanctuary wings, preserving collision and dimensions. Syntax and 2,648 mock drawing operations passed; actual visual and mobile acceptance outstanding. 10.03 moved to implemented for initial expanded interior pass. Cache release dbadab5c6cf406d3ba29d0560b80db7ed2391d34.

- 0.46.2: d109ec3be940583082a4ff00e8d6d03be2d74700 — cosmetic Seattle rain and floor-specific dust, drips, sparks, mist and embers; respects explored tile boundaries and reduced-motion preferences. Syntax and 19,000 particle parameter checks passed. 03.03 moved to implemented for initial lighting, shadow and weather coverage; live rendering and performance acceptance outstanding. Cache release 04dadbe7544cf8d8320eac71394d33f432503b4b.

- 0.46.3: 0ca01d9d0a59529cd5122399028a6dbaf02cf7b3 — refined crawler torso and limb contours, facial shading, clothing seams and footwear textures. Syntax and 768 mocked sprite configurations across eight races, three directions, sixteen frames and two genders passed, with 109,248 rectangle calls validated. 03.02 remains in development pending reference-art visual acceptance and real-device rendering.

- 0.46.4: 329cd3262ac0bc904de35235a7b6ad4c36eef7a8 — six creature specimen collectible families, 12% eligible standard and 35% eligible Dread odds, one persisted roll per corpse, integrated with existing supplies and loot registry. Syntax and 54 isolated checks passed. 17.06 remains in development: whole-creature collection, merchant pricing and runtime/co-op testing outstanding. Cache release 885325385890e51a013dee40cd8ab61f13852fcf.

- 0.46.5: 803502294429ef9225b0346d0bed28ec09b0b5cd — 28 whole defeated creature collectible types, registered as inert inventory supplies with one-time corpse offers and dedicated city exchange pricing. Syntax and 756 isolated eligibility and pricing checks passed. 17.06 implemented for defeated creature collection; live capture is not included, runtime inventory, persistence, balance and co-op acceptance outstanding.

- 0.46.6: 7a2bf0c04c311a7895bc8565fc65fb561363204a — redraw five early-floor enemy families (drain rat, tunnel goblin, pack llama, flood grub, mire leprechaun) as 64×64 sprites with four animation frames. Syntax and 20 mock sprite configurations (492 drawing operations) passed. Existing floor-three and guardian art retained; 06.01–06.03 remain in development pending remaining legacy creature redesigns and visual/runtime acceptance. No enemy stat or loot changes.

- 0.46.7: c4a70f97d69f1df549e12723e04eb3ffa79a543c — seven deep-floor legacy enemy families redesigned in 64×64 sprites, four frames, distinct anatomy and equipment, floor-specific accents. Syntax and 420 mocked sprite configurations across floors 4–18 passed (14,764 drawing operations). 06.01–06.03 remain in development pending further guardian, attack animation and visual/runtime acceptance. Existing stats and loot unchanged.

- 0.46.8: 992e73db3f703c803008f9ab5539481c29b8e915 — differentiated seven encounter counterattack motion profiles with anticipation, recoil, recovery, species-specific ranged/magical/organic/heavy effects and existing reduced-motion handling. Syntax and 308 isolated species/intent/viewport keyframe checks passed. 06.01–06.03 remain in development pending guardian artwork and visual/runtime acceptance. Combat timing and damage unchanged.

- 0.46.9: 9fb40a509ee3c729cfaf2c97d7df875a762aab35 — six main guardian sprite designs at 96×96 with four frames, signature silhouettes and equipment. Syntax and 24 mocked sprite configurations (844 drawing operations) passed. 07.03 remains in development pending boss environment and ability presentation, and visual/runtime acceptance. Boss statistics and rewards unchanged.

- 0.47.0: eed625607165a313bad5df56d35e1ddbefe2c873 — six guardian combat backdrops expanded with signature architecture, scenery, floor markings and cached accent illumination. Syntax and 213 mock drawing operations across six arenas passed. 07.03 remains in development: overworld arena geometry, guardian-specific ability presentation and visual/runtime acceptance outstanding. Combat statistics and rewards unchanged.

- 0.47.1: 92362cfc286b481ccf12946292f1205c33347e7b — crawler ranged and spell projectile travel for arrow, beam, orb and bolt effects, followed by impact; existing reduced-motion and encounter guards retained. 05.04/05.05 remain in development. Syntax, runtime, deployment and visual acceptance not verified in this session. No combat balance changes.

- 0.47.2: 7a70e9745c9dfe24efc3bcd909baf31efe376433 — overworld creature damage reactions, six injury palettes, transient impact particles and three HP-dependent cosmetic damage levels; reduced-motion support. 06.03 remains in development pending sprite-specific injury art, turn-based injury integration and runtime/visual acceptance. No balance or save changes. Syntax and deployment not verified in this session.

- 0.47.3: 66f1881ccd37b6a95dc14aa3108832aeab464845 — expanded death classification to nine styles, distinct mechanical, winged and shell collapses, recognizable sprite-based persistent unlooted bodies, shadows and reduced-motion fallback. 06.03 remains in development; runtime, sprite positioning, performance, syntax and deployment verification outstanding. No loot, combat or save changes.

- 0.47.4: 7d0c6cabc8d5b28106f2f52dc26d945a220b317e — 33 species-specific visual dimensions, guardian scale, early-floor size adjustment, proportional health bars and shadows, shared living/corpse dimensions. 06.03 remains in development; turn-based scale, clipping, syntax, runtime and deployment verification outstanding. No collision, combat, loot or save changes.

- 0.47.5: fda78e1fc98dfa94eedab01f0b5682ac7b3d6f1d — creature sprite brightness and local directional shadows using existing capped fixture list and player torch; corpse sprite lighting, reduced-motion support. Committed game.js syntax and 2,312 isolated lighting samples plus fixture obstruction/direction assertions passed. 06.03 remains in development; browser canvas filter compatibility, visual positioning, performance, full runtime and deployment verification outstanding. No balance or save changes.

- 0.47.6: 55862c724bbe20881522cf194458c94de28962a0 — persistent individual creature appearance seeds, bounded size and color variations in overworld, encounter and sprite-based corpse rendering; preserves guardian and hostile crawler designs, fixes hostile crawler encounter sprite override. Full source syntax and 1,000 isolated movement/JSON roundtrip appearance checks passed; 284 distinct profiles sampled. 06.03 remains in development: authored anatomical variations, scars and accessories, actual saved campaign and co-op persistence, visual/runtime and deployment testing outstanding. No combat or loot balance changes.

- 0.47.7: 605b83160b48bccc1592038258235ecc51386b54 — six named guardian counterattack presentation profiles, unique chain/web/mirror/ember/verdict/bellwave visual effects, different motion and durations, reduced-motion fallback and encounter cancellation. Full source syntax and 756 mocked frames (30,696 drawing operations) passed; runtime animation timing, mobile rendering, full combat and deployment verification pending. Existing combat intent rules, damage and balance unchanged.

- 0.47.8: c1aad1bc55f115a9011b81324399d5e27353b773 — seven family-specific creature marking palettes, four stable marking patterns with two placements, alpha-composited detail on animated source sprites, encounter sprites and recognizable corpses; bounded 96-entry detail cache. Source syntax, 224 isolated configurations and 1,120 mocked fill operations passed. 06.03 remains in development: authored anatomical changes, accessories, actual pixel alignment, browser compositing, performance and runtime acceptance outstanding. No balance changes.

- 0.47.9: 295e05b8e6f638d2c00c8bd1deb6cb5431aef9d3 — shared species-based dimensions for primary and additional turn-based opponents, stable center alignment, bounded group sizing and no double application of individual scale. Source syntax and 6,300 isolated dimension cases across 35 species passed, along with guardian/crawler checks. Existing combat mechanics unchanged. Actual CSS layout, attack alignment, mobile clipping, performance, runtime and deployment acceptance outstanding. Next: guardian-specific attack sprite frames.

- 0.48.0: d9301574344cc451e6673fac2a0fe2eae919d493 — six guardian-specific attack sprite pose sets, articulated limbs and weapon motion, staged idle/wind-up/strike/recovery animation integrated with existing counterattack presentation and cancellation guards. Full source syntax, 96 mocked sprite configurations, 12,240 drawing calls and phase sequence checks passed. Combat mechanics unchanged; browser visual alignment, actual rendering, deployment and iPhone gameplay acceptance outstanding. Next: physical boss arenas.

- 0.48.1: 1f3397dd67683a5cfa8d04f411c0c348f3a5ed0f — six floor-specific preferred guardian footprints, constant-time clear footprint checks, connected placement and smaller fallback layouts; arena floor art visible prior to combat. Source syntax and 72 synthetic layout cases passed, including original walkable tile preservation and entrance/center connectivity. Full seeded campaign generation, fallback edge cases, region interactions, existing save compatibility, mobile runtime and deployment acceptance outstanding. Next: physical guardian-specific architecture.

- 0.48.2: 529d3f2463ed4f7fcace6def6a389f525b04b913 — six guardian-themed architecture palettes, central dais, entrance-aligned aisle, decorated perimeter walls and fixtures, oriented gate art with open/closed indicators. Syntax and 20,832 mocked architecture configurations (64,398 drawing calls) passed. Decorative only; no collision or map migration changes. Actual rendering, gate-state integration, save compatibility and full mobile acceptance pending. Next: anatomical creature variations and accessories.

## Cross-chat coordination

Reconciled December 1, 2026 (Pacific time), build 0.48.2. The master has 145 stable IDs; the [mob realism supplement](MOB-REALISM-CHECKLIST.md) tracks 10 additional overlapping acceptance requirements. Report both counts (155 tracker entries, not 155 distinct features); do not combine progress percentages without a fresh audit. Check the current default branch and open pull requests before starting changes to avoid duplicate implementation. As of reconciliation, PR #2 (campaign regression coverage) and PR #3 (turn-based accumulated creature injuries) remain open and are not counted as merged. Next priorities: reconcile and verify those branches against main; inspect any separately reported arena obstacle work before duplicating it; finish anatomical variations, environment diversity, mob interaction, performance and full mobile/co-op acceptance. Do not mark a requirement verified solely on mocked drawing or isolated logic tests.

- Cross-chat integration follow-up, build 0.48.2: PR #2 Node 22/24 CI passed; browser run 46828715156 failed 8 of 10 smoke cases on WebKit/Chromium. PR #3 Node failure log identifies missing supplies initialization in isolated balance harness and descent timing mismatch; no merge performed. Browser test maintenance committed to PR #2 branch at dd8f7999774e1d979d81a753f03e764ab2999af9: exercises mandatory prologue skip, entrance confirmation and hallway, Rowan introduction and induction, and installs guardian fixture after unload autosave. Test source syntax passed; rerun outcomes and browser runtime remain unverified. 25.03–25.06 remain open. Main game version unchanged; do not merge failing PRs blindly.

- Cross-chat integration follow-up, build 0.48.2: regression PR #2 browser run 46834304105 improved to 8/10 passed (creation/save, joystick, surface/guild, offline reload in iPhone WebKit and Android Chromium). Both remaining tests fail at initial guardian HUD visibility; later combat/loot assertions were not reached. PR #2 commit e598ff9b96a991a6a777832070d36413ca1b66b0 factors HUD sync and calls it immediately on encounter start; syntax and six mocked HUD cases passed, new browser results pending. PR #3 commit 3a5b97e542b31eda1ba56e6e5f477d6527493289 extends accumulated injury rendering to guardian attack frames and hostile crawler sprites; syntax and 432 isolated rendering configurations (1,944 mocked fill operations) passed. Both branches remain unmerged; 06.03, 07.05 and 25.03–25.06 remain open. No main game version or counts changed.

- Cross-chat integration follow-up, build 0.48.2: PR #3 now contains a non-force integration merge commit 2d2abc4a89522a6fbcc5e31e4adcef0d889a5235, combining PR #2 regression/HUD fixes and PR #3 injury rendering with current main at 629e002a2893ba8997a145647d76bd48669a68bd. Preserved latest arena generation/architecture, main checklist and version files, both branch histories and injury preview. Re-fetched committed source and syntax validation passed. PR #2 Node 22/24 CI passed; browser still running at check time. Combined CI runs 46835262927 (Node) and 46835263727 (browser) started; outcomes not yet verified. PR #3 is the combined review branch, do not independently duplicate changes from PR #2. Neither PR merged to main; 06.03, 07.05, 25.03–25.06 remain open. After green combined tests, review version/cache synchronization before promotion. No status counts changed.

- Integration follow-up, build 0.48.2: combined branch 2d2abc4a89522a6fbcc5e31e4adcef0d889a5235 passed Node 22/24 CI (run 46835262927), browser run 46835263727 passed 8/10; both guardian cases passed initial HUD visibility but remained on turn 1 after attack. Source inspection identified single-element selector iteration rather than collection iteration in combat and six faction/city menus. PR #3 commit 56e38cd144ee0903109b1d0f275e5712cc5249a4 corrects seven bindings and adds permanent selector regression and arena entrance assertions. Re-fetched source syntax and selector regression passed using an isolated harness. Actual full engine generation and BFS using previous combined head verified all six guardian floors' gates, boss centers and exits reachable (3:12x9, 6:14x12, 9:13x13, 12:15x10, 15:14x12, 18:9x15 fallback; all layoutVersion 2). New CI/browser acceptance and physical iPhone testing pending; no main merge or status-count changes. 07.05, 07.08, 22, 25 remain open.

- Integration acceptance milestone, main build 0.48.2: combined review commit 56e38cd144ee0903109b1d0f275e5712cc5249a4 passed all 10 mobile browser smoke tests (run 46835807642, WebKit and Chromium), with successful Node 22 and Node 24 jobs (runs 46835816644 and 46835807640). This verifies the tested guardian combat/victory/corpse-loot flow as well as creator, movement, guild and offline-reload smoke scenarios; it does not establish full campaign, all merchant/faction UI, co-op, graphical or physical-device acceptance. Prepared candidate 0.48.3 on PR #3 in commit 07b1a0faabf8588a419a573b5035dc9395663300: synchronized HTML asset query versions, service-worker cache key and version filter; syntax and four asset-reference consistency checks passed. Candidate-specific CI and merge to main remain pending; keep counts unchanged until promotion and requirement-level audit. PR #3 includes PR #2's fixes; avoid duplicate merging.

- 0.48.3 promotion: all five CI jobs for candidate 07b1a0faabf8588a419a573b5035dc9395663300 passed (Node 22/24 run 46836274448; 21 tests, no failures in Node 22 log; browser run 46836274353, 10/10). GitHub merged PR #3 at f659646857de5e8d207c41b18a835493acf6f834; PR #2 is also closed/merged. Main source and cache version were re-fetched and syntax checked. 07.01 checked against the 18-floor guardian-placement regression; 25.01 checked against synchronized asset versions and browser offline reload on the candidate. Other checks remain open where evidence is partial: 06.06 direct corpse hatch/cap tests pass but all death paths still need audit; 07.05/07.08 browser evidence covers the floor 3 fixture only; 08.05 exit/arena reachability passes but required objectives still need a broader audit. Next priority: audit all floor 2 death paths, then anatomical creature variations and accessories. Main post-merge CI, Pages deployment, physical iPhone, full campaign gameplay and co-op acceptance are not yet confirmed.

- Floor 2 death-path audit (main build 0.48.3): PR #4 commit 777bd5ffcbf4bb829a3ea4a33cfec62686fd9574 consolidates authoritative enemy deaths from bossTurn, ecology, attack and party paths; registers simultaneous corpses before reproduction, rejects guest/non-enemy/living hatch attempts, synchronizes corpseHatched in party world snapshots and removes unreachable living-enemy budding branch. Syntax and nine isolated population-cap cases passed; the new generated-floor simultaneous-death, duplicate and save/reload regression passed using the committed engine harness in an isolated JS runtime. Full GitHub CI, co-op synchronization and browser acceptance pending; 06.06 remains implemented with verification outstanding, 06.09 and 06.10 remain open. No main merge or count changes. Next: anatomical creature variation/accessories after regression review.

- Floor 2 audit promotion: PR #4 candidate 777bd5ffcbf4bb829a3ea4a33cfec62686fd9574 passed all five CI jobs (Node 22/24 and browser runs 46837370929, 46837370917, 46837391579); merged at c869ac7325d200753429160d4b5349391fe92166. Current version remains 0.48.3 pending cache update. Full live co-op and all death-path gameplay acceptance outstanding, no checklist count change. PR #5 candidate ec57794cb246948b95291dd7fa239086efbd38f6 introduces seed-based goblin ear silhouettes/earrings/eye patches and mire leprechaun beard silhouettes/hat feathers/belt pouches, with variant-aware bounded art caching and synchronized 0.48.4 cache version. Syntax and 432 mocked renderer calls passed; browser rendering, actual art quality, cache performance and co-op persistence remain open. Next: more species-specific anatomical details and mob intelligence.

- Cross-chat reconciliation (2026-12-02): recovered project conversations rechecked against the 145 master and 10 mob-realism entries. Preserve Seattle opening, clothing-only starting inventory, irreversible descent, no future-floor knowledge, five-minute recap/evacuation, physical safe rooms, floor-specific ecology, guardian room-only HUD, Floor 4 guild registration, sale inventory, loot-box rewards, and solo/private co-op. Explicit acceptance details to retain under existing IDs: 16.03 gemstone socketing, elemental engraving, weaknesses/resistances and status effects; 16.02 durability/repair; 18.03 advanced materials; 10.05 safe-room quests/exchanges; 20.03 companion storylines and abilities; 05.05 player-selected prepared spell menu. Prior reports of solo-only implementations do not establish co-op parity. This is a recovered-chat reconciliation, not exhaustive historical or source acceptance. No status promotion. Continue PR #5 review and broader anatomy, intelligence and ecology work.

- 11.01 / 11.05 (December 2, 2026): PR #7 candidate `3f2ff72368a87cc54ef454b2879cb567a1276689` passed all six focused browser cases (three each on iPhone 13 WebKit and Pixel 7 Chromium). The floor timer reaches zero and the collapse screen survives reload with no revive action. Starting a new run from that screen reaches character creation. A lethal combat turn still allows revival after reload on the same floor and clears the saved encounter. Floor 18 stairs block completion while the guardian lives, then show the victory screen after the fight. The all-clear, stopped clock and defeated guardian survive reload. Node 24.22.3 passed all 22 automated tests against the same gameplay source. Keep the checklist boxes open for merge and live verification. Physical iPhone and hosted co-op acceptance remain tracked in 25.05 and 25.06.

## 0.48.4 combined acceptance

[The combined candidate](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/pull/15) integrates PR #5 through PR #14 and gives coordinated enemy attacks a distinct Pack Strike warning. It preserves the existing campaign save key.

- 05.06, 07.05, 17.02 and 17.03 passed in iPhone 13 WebKit and Pixel 7 Chromium. Ordinary retreat cleared the encounter without damage and remained cleared after reload. The Floor 3 guardian had no retreat option. Its health bar appeared inside the arena and hid outside it, including for a simulated guest stepping across the boundary. The solo browser case also looted the defeated guardian, moved the loot-box stack to the For Sale section, reloaded, returned the stack and recovered it once from a dropped bag.
- 06.06 passed focused engine checks for three hatchlings per eligible corpse, credited non-grub kills, no hatches on Floors 1 and 3, simultaneous deaths, the 500-living-grub cap and no duplicate hatches after reload.
- 08.05 and 15.01 passed the generated campaign route audit for 18 stair exits, all six guardian fight approaches and the Floor 4 guild. Both browser profiles registered an Elf Ranger with Rowan in the generated Floor 4 guild, exited from the expected door and retained the identity after reload.
- 11.01–11.03 and 11.05 passed the exact 5:00 evacuation boundary in the engine and the browser evacuation, collapse, combat revival and victory scenarios. A delayed party update could not rewind the guest. Terminal collapse survived reload and allowed a new run. Combat death offered revival on the same floor. Final stairs blocked victory until the guardian fell, and the all-clear persisted after reload.
- 12.01–12.04 passed both browser profiles. The television stayed on standby until the alert, lounge playback became available on time, other wings indicated the route back to the television, replay did not award the episode twice, and television controls were absent outside the sanctuary.
- 24.07 gained evidence from an actual two-client local WebSocket test on both browser profiles. A guest saved loot and damage, reloaded before acknowledgement, resumed the same party identity, and received the queued messages without applying their effects twice. Remote devices, hosted TLS relay and physical phone suspension are open.
- 07.05 and 25.02: the first hosted browser run found that repeated party renders appended duplicate encounter controls. The renderer now replaces the previous party controls and pending-drop notice. The regression sends three identical snapshots, checks one visible notice and clears the encounter to check that the notice goes away.
- 25.03 passed the 26-test Node suite, including the distinct Pack Strike warning and the local WebSocket cases. [Candidate Node CI](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/46919568729) passed on Node 22 and 24.
- 25.01 passed precache manifest consistency and offline campaign reload in the two browser profiles. The 26 existing browser smoke cases and the two new local relay cases passed across the two profiles.
- A reduced-motion iPhone WebKit spot check rendered the Seattle start and generated arenas on Floors 3, 9 and 18 without page exceptions. The opening street still needs less repetitive wreckage and more recognizable Seattle at walking scale. The spot check did not substitute for full visual acceptance.
- Full continuous campaign play, hosted co-op, visual comparison on a physical iPhone, dense-floor performance on hardware, and store and commercial acceptance remain open. No items in the mob realism supplement have passed its physical iPhone visual acceptance.

### Prior evidence from the integrated branches

- 06.06 (December 2, 2026): [build 0.48.3 source](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/commit/3182502d3b6d56f120ee426a53404cc72f7bf049). Five focused Node tests passed for three hatchlings per eligible corpse, credited non-grub kills, no hatches on Floors 1 and 3, simultaneous deaths, the 500-living-grub cap, and save/reload without duplicate hatches. The live Pages game script matched this commit byte for byte. Dense-floor balance remains under 06.10.

- 07.05 (December 2, 2026): A party guest on build 0.48.3 could see the guardian health bar outside the host's fight room. A browser regression reproduced the issue on main at 3182502d3b6d56f120ee426a53404cc72f7bf049. The fix uses the local arena boundary, with the existing party-combat distance as a fallback on saves without arena geometry. Four focused Playwright cases passed on the candidate across iPhone 13 WebKit and Pixel 7 Chromium, covering the Floor 3 solo encounter and a guest stepping in and back out during a simulated host encounter. Hosted co-op and the release are pending.

- 11.02 and 11.03 (December 2, 2026): [build 0.48.3 source](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/commit/3182502d3b6d56f120ee426a53404cc72f7bf049). The engine rejects a descent just above five minutes and at or below zero, accepts exactly 5:00, and persists Floor 2 with a fresh timer. The smoke test passed on the iPhone 13 WebKit and Pixel 7 Chromium profiles: the stair control opens when the recap starts, a reload stays on Floor 2, and a simulated delayed Floor 1 party update cannot rewind the guest. The live Pages game script matched the tested source byte for byte. Collapse, death and victory acceptance remain under 11.05.

- 12.01–12.04 (December 2, 2026): A mobile browser test reproduced the live recap prompt pointing to the upper right while the lounge television sits on the north wall. The candidate now gives room-specific directions for the main hall, lounge, and other sanctuary wings. The same test passed in iPhone 13 WebKit and Pixel 7 Chromium. It covers standby before the final five minutes, the alert, playback at the lounge TV, persistence of the episode after reload, and unavailable TV controls outside the sanctuary. The guidance fix awaits merge and live verification.

- 08.05 (December 2, 2026): [build 0.48.3 source](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/commit/3182502d3b6d56f120ee426a53404cc72f7bf049). The generated-map route audit passed all 18 stair exits, six guardian encounter positions, and the Floor 4 identity guild approach and return. Routes cannot cross sanctuary doors as outdoor shortcuts or walk onto the guardian’s occupied tile. The Floor 4 browser smoke test passed on iPhone 13 WebKit and Pixel 7 Chromium. It registers an Elf Ranger via Rowan, exits at the expected doorway and retains the choice after reload. The served GitHub Pages game script matched the tested commit byte for byte. Full campaign playthrough remains under 08.06.

- 0.48.3 verification (December 2, 2026): [main commit 3182502](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/commit/3182502d3b6d56f120ee426a53404cc72f7bf049). **25.03** passed `npm test` on Node 24.22.3 (22/22), including JavaScript syntax, campaign engine regressions, the offline release shell and local WebSocket integration. **25.07** passed a live GitHub Pages check against the same commit. The 0.48.3 entry page, every service-worker precache URL and the worker script returned successfully and matched repository bytes (30/30). Physical iPhone, hosted relay and full campaign gameplay acceptance remain open.

- 0.44.3 baseline blockers: no verified current-build runtime suite, live Pages version, physical iPhone acceptance, full campaign or hosted relay acceptance. README version is stale relative to index/cache.

### 0.48.5 Seattle street-art candidate

- 01.04 and 03.02 gained an authored wall collapse spanning several tiles, overturned wrecks set back from the first path, and continuous fault lines in two streets. The three static artwork canvases are reused across frames. A reduced-motion iPhone 13 WebKit spot check showed the storefront at spawn, the overturned vehicle to the west and an uninterrupted fault line after walking south. No page exceptions occurred. Physical iPhone art acceptance remains open.

- 02.01–02.05 passed four focused checks across iPhone 13 WebKit and Pixel 7 Chromium. The creator preview changed between underwear and the pixelated wardrobe option. Gender, skin, hair, shirt, pants, shoes and colors persisted through the transition from Seattle to the descent, including after reload. The rendered player portrait stayed identical across both transitions. The crawler had zero gold and empty inventory and equipment during those stages. Eli's rendered surface-dialogue portrait showed civilian clothing with empty hands in both profiles.

- 25.01, 25.03 and 25.07 passed for 0.48.5 on December 2, 2026. The [26-test Node suite](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/46921489121) passed on Node 22 and 24. The [browser suite](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/46921489130) passed all 28 WebKit and Chromium cases, including offline reload. The live entry pages, precached assets and service worker matched the [merged source](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/commit/ec82857e3da720230b72f8a6011b89bbd8904129) byte for byte for all 30 requested URLs. The earlier 0.48.4 deployment also matched all 30.


### Work chat handoff — December 2, 2026

Prioritize 06.11, 05.08, 17.08, 10.07, 16.06 and 01.07. Review draft PR #18 (enhancement/priority-survival-combat) before editing: commits c3e9296 and 64a7920 implement preliminary floor-one stats and weapon-specific menu/damage. Continue unique attack animations, action identity for kick-only bonuses, co-op validation, backpack combat interruption, safe-room wardrobe, conditional loot and playable staircase. Test before merging; do not treat preliminary commits as verified. Reconcile with latest main and other open PRs. Total scope: 151 master plus 10 mob-realism requirements.
- Priority combat follow-up (December 2, 2026): commit c483c6954b3648c19d91421d034948afaceba45a shares physicalStrikeDamage between solo and guest action resolution; f5f967d0db775cad6624e8c58c08e2c0c11d319d adds permanent tests for kick-only toe bonuses, invalid weapon moves and small/large stomp damage. A local Node check of the isolated resolver passed 46 assertions. Full repository checkout was unavailable in this session, so integrated Node, browser, actual co-op and iPhone acceptance are not confirmed. Draft PR #18 remains unmerged; 05.08 and 16.06 remain open. No verified-count change.

- P0 survival follow-up (December 2, 2026): dcae88ae1e5ca3bf44f64a7d31044cae9fd46198 removes the field item-inspection pause, closes nested inspection and cancels stale inventory callbacks when an encounter starts, applies interruption to nearby guest encounters, and prevents fully absorbed hits from triggering rat sickness or venom through registerHit. a9081a24aa4bc5ffca5fb65ca037a3c501df0e93 shares the once-per-encounter underwear shield resolver between solo and party guest damage. f697f2ef5022f8114c87c1761e005e9be7ce36dd adds actual campaign save/load and mocked interruption regression cases. Local Node execution of copied source helpers passed 60 isolated assertions (mocked UI and JSON serialization only); the committed full engine tests, browser behavior, full save/load, party synchronization and physical iPhone acceptance remain unverified. 17.08 and 16.06 remain open; draft PR #18 unmerged; no verified count or deployed version change. Next: run integrated CI and add real mobile ambush tests; check first-floor survival and stair animation.

- P0 animation follow-up (December 2, 2026): 916c190532656b92eaf4a418a7598ad5db824c8b adds tread-synchronized crawler walking, numbered landings, controlled descent pace, disables jumping on the entrance stairs, separates kick and stomp poses and defines individual strike contact timing. 03fce9bb7f3bdfa720a00a9dba8b8754669cbb6e aligns weapon pose contacts with impact effects. 8a0b77f5f9d06cda7c964486081308abb3675394 adds permanent stair motion and timing regressions. Copied helper functions executed locally in Node: 474 isolated assertions passed. These are math/timing checks, not browser visual, joystick, collision, actual save/reload or complete campaign acceptance. 01.07, 04.02, 05.04 and 05.08 remain open; no release or verified-count change. Next: full mobile acceptance, first-floor survival route and combat art refinement. Draft PR #18 remains the integration branch.

- P0 early survival and loot follow-up (December 2, 2026): 47380e635d30211f636e17954997be09adc69c72 gives ordinary Floor 1 rats 23 HP/8 attack, goblins 34/11, llamas 30/10, beetles 27/9 and rust mites 20/7; adds one earned rank-one dock knife and health tonic on the first eligible credited corpse; raises unusual loot probability to Bronze 40%, Silver 35%, Gold 25%, with unowned odd items favored and premium odds preserved. fcba2f10bef7e4d10e29c51bc41e5f5c7c843b47 allows recovery after a nonstandard first fight. a14dc9fb4ad3881b2ede9a5409fc1b60872561a8 adds three permanent regression cases. Local Node 22.16.0 executed copied source helpers with 34 isolated assertions passing; direct GitHub checkout failed DNS resolution. Full engine, generated-floor route, corpse transfer, party allocation, balance and mobile acceptance are unverified. Existing saved mobs retain their saved stats until regenerated; no migration added. Starter cache is shared world loot in co-op, not one grant per guest. 06.11 and 16.06 remain open, no verified count or release change. Draft PR #18 remains unmerged.

- P0 enemy combat follow-up (December 2, 2026): ba55234d408695fb25e442f9d5ff1c7f68bc938a adds distinct repeating three-turn attack patterns for ordinary Floor 1 rats, goblins, llamas, beetles and mites, with named bite, scratch, swing, charge, spit and defensive moves linked to counter visuals. Defensive stance reduces enemy counterattack multiplier to 0.5 on all floors; other existing intent multipliers retained. db5179ec28f315568d2f9430aff423a159868992 resolves guest damage from the host's announced move, retaining existing co-op damage scaling. b88b14b08459866e07532766be6df662de6022ee adds permanent intent regression tests. A local Node 22.16.0 execution of the copied intent helpers passed 99 isolated assertions; full engine tests, actual sprite rendering, balance, guest synchronization and mobile acceptance are unverified. 06.02, 06.11, 05.08 remain open. Draft PR #18 unmerged; no release or verified-count change. Next: browser acceptance and additional mob art.

- P0 wardrobe follow-up (December 2, 2026): f6bd506ca5f7a86ab702688139ca58f103cb55ea exposes clothing changes through the sanctuary locker and backpack, preserves identity fields, validates clothing selections and previews odd-item eligibility without changing the character. 7517a87370bebf9531f12d79d6b11aac9bd8f08a permits sanctuary guest wardrobe access even when the host fights elsewhere and keeps equipment selection vulnerable to field ambushes. 6f0f4b48fa1beeaf815b6cba51e196e5fc552776 adds two permanent regression cases. Local Node v22.16.0 executed copied wardrobe and equipment-flag helpers with 24 assertions passing. Full browser UI, save/reload, physical iPhone, and co-op acceptance remain unverified. 10.07, 16.06, 17.08 remain open; no release or verified count change. Draft PR #18 remains unmerged.

- P0 co-op combat follow-up (December 2, 2026): 3c8c88ebebbc5ec522c8ae105c25851b6d71440b replaces free guest field damage with host-managed encounter initiation, displays the incoming enemy move in guest controls, normalizes legacy strike to the first valid weapon move, and uses the shared resolvedStrike defense calculation. 8428f5c8c0ef1becbe60ffd909b1fb2a7435e472 excludes sanctuary guests from round participation and damage; c958458bf1814b2d4f812b3601ecef2759206b34 rejects armed toe-ring activation at the relay. ba2ec586f0b99ccebec9b06095df6ac3caf38a4c adds two regression cases. Executed exact copied partyCanStartEncounter and resolvedStrike helpers using Node v22.16.0: 19 isolated assertions passed; direct git ls-remote failed DNS resolution. Full engine and hosted multiplayer verification remain outstanding. Design limitation: initiating shared combat currently requires the host within 3 tiles and the guest within 2.15 tiles of the enemy; independent guest battles are not implemented. 05.08, 10.07, 16.06 and 24 remain open; no verified count or deployed build change. Next: verify integration, guest-only encounters and mobile interaction. Draft PR #18 unmerged.

- P0 creature art follow-up (December 2, 2026): 8fe93411e8c9af6da132c3508b81978ab1dea57c adds a detailed 96px llama sprite with twelve gait frames and raised-hoof attack, rat open-jaw counter pose and goblin raised-club pose matching Floor 1 combat; registers all three for counter animation. 3aef81785d0b06d3384cdcb29a332e9c7977c275 separates club and blade sprite cache entries; 5de0d485c37fb5e39c37928589b0d8a5e622e461 adds a permanent canvas-cache regression. Exact current source functions executed in JavaScript with a mock canvas: 147 assertions passed, 11,644 drawing calls, 57 cached canvases. Full game.js, relay.js and priority-survival.test.js parsed successfully using the JavaScript Function constructor; no full repository suite or visual browser test performed. 03, 05 and 06 remain open. Draft PR #18 unmerged; no verified-count or deployed-version change. Next: check actual pixel art in browser, pursuit behavior and mobile performance.

- P0 tracking follow-up (December 2, 2026): de276c8820df47bbaa06397c76df9eb79151f4aa adds wall-aware sight, last-seen tracking with six seconds for hunters, two for guards and three for other ordinary creatures, safe-room memory reset, bounded pathfinding around blocked terrain, water and sanctuary doors. 2ae6e1f356d4e19482f20e53cb0104886cc2ae68 seeds a retreat trail and terminates pursuit when tracking expires. c58ef763dc5a7ed82beb043857a7ebcb8c23d822 adds tracking regressions; a subsequent test covers pursuit detours. Exact fetched source helpers executed in JavaScript: 31 sight/memory and five route assertions passed, full game.js syntax parsed. Integrated field simulation, generated dungeon connectivity, performance with hundreds of mobs and physical iPhone/co-op acceptance remain unverified. Timings are provisional balance choices, not user-specified. Sections 06 and 09 remain open; no verified count or deployment change. Draft PR #18 remains unmerged.

- Creature injury/death follow-up (December 2, 2026): f6dc1334f80febf46b2ec4c059b35a06abce9b35 adds health-dependent visual limping, shell/ooze compression, machine jolts and spectral drift; uses local weakly held death animation clocks rather than persisted performance timestamps, triggers guest death animations on observed alive-to-dead transitions, and separates species death durations. Reduced-motion users retain static injury indicators and settled corpses. 553df2065f7424b4c75d882cd5d4783575e97bb0 adds permanent regression cases. Exact fetched helper source executed in JavaScript: 446 isolated assertions passed, full game.js syntax parsed. These are mathematical and serialization checks, not actual browser render, frame rate, network or integrated save/reload acceptance. Motion amplitudes and timing are provisional design choices. 03, 05 and 06 remain open; no verified count or deployed version change. Draft PR #18 remains unmerged. Next: dungeon and stair lighting, integrated testing.

- NEW P0 user requirement (December 2, 2026) — 09.07 Wider hallways, tall masonry and wall-occluded player visibility, with special-item exception. **Implemented on branch; integrated acceptance pending.** 3bab054903d4592098f14879688a3aa6c56ed682 adds 3/4-tile generated corridor bands and nearest connected room routing, raised masonry faces, ordinary/torch line-of-sight, field fog and live minimap marker filtering, and consumable Cracked Wallglass Lens (6% chance in Silver/Gold/Legendary boxes; eight-tile sight for 24 steps, not wall attacks). bfd2d529a1114b98215ed7d780580062f4da4c15 adds item art. 64a2ca9dd40309485f33dfca0ff36c3c63736abb preserves layout v3 generation for legacy co-op floors, announces layout version, strengthens wall shadows, checks co-op attack sight. b98b82241f931923df0a2463ee2a8e6675bc50f5 adds HUD countdown and nearby interaction sight. Executed 188 assertions on exact fetched sight, band and room-generation source in JavaScript: every room center reachable on all 18 base floor maps and outer boundaries intact; game.js parsed. This is pre-feature-carving geometry, not complete campaign/guardian/sanctuary connectivity, actual wall art, browser fog behavior, existing-save migration or co-op verification. Existing floor geometry is retained in saves; new layouts apply to newly generated floors. All timings, widths and odds are provisional implementation choices. No deployment or verified-count change; draft PR #18 remains unmerged. Now tracked as 09.07; duplicate PR #19 must not be merged independently of this integration branch.

- 09.07 reconciliation: `3f6c16a2a24a2e30e2dd4c7857cab6fde472f4b1` prevents diagonal sight around a single blocking wall, filters ordinary combat reinforcements behind walls, and validates field sight bounds before caching. Twelve isolated assertions on exact fetched source passed; permanent tests added. Prefer the existing integration branch layout v4 and consumable Wallglass over the competing generator in PR #19; retain PR #19 for review only. No integrated test or deployment confirmation.

- 04.07 (December 2, 2026): `52c875cbb536e90db8c78e227c20635b85b669aa` adds a fixed north-up overhead field camera with 0.84 vertical projection, pixel-aligned interpolated player tracking, 54% vertical anchor, modest mobile zoom adjustment, north-to-south actor depth ordering and a raised foreground wall lip. Lighting, weather, fog and viewport bounds use the same projection. 28 isolated camera/depth assertions and whole-source JS syntax parsing passed; permanent tests added. Browser visual quality, collision alignment, directional input, actual iPhone performance and co-op remain unverified. Interior and combat views retain their existing rendering; companions are drawn with the hero. Projection and zoom are provisional design choices. No deployment or verified-count change.

- 04.02 / 04.07 / 20.05 follow-up: `f7e41eb5849283df6989c7f80b20d0f1fa26ff7a` makes recruited followers use continuous cardinal path interpolation, independent foot-depth ordering for companions and pets, trail resets at sanctuary transitions, rejects invalid move vectors and gives an engaged joystick priority over keyboard input. Thirteen isolated exact-source assertions and game.js syntax parsing passed; permanent tests added. Visual browser acceptance, party motion, pet behavior at corners and full simulation remain unverified. No verified count or deployment change. The first companion trails one tile behind, or two when a pet occupies the first position.

- 04.07 follow-up: `fc65261789d06eea3ede7f08f4528284ff1a7967` adds step-linked sanctuary door-leaf animation, a 240 ms fade-in across field/sanctuary/wing/city scene boundaries with reduced-motion bypass, and scenery sorted with character foot-depth. Sanctuary footprint rendering now respects live field sight. State transitions remain immediate; no gameplay timer is paused for visual effects. Twenty-four isolated exact-source assertions and game.js syntax parsing passed; permanent tests added. Full rendering, input, interaction, iPhone and co-op acceptance remain outstanding; no verified count or deployment change. Fade timing and door appearance are provisional design choices.

- 04.07 / 05.04 follow-up: `21f229d4ba7eebdf54219ff44a03300783f81122` adds a once-per-encounter entrance and responsive fighter-relative effect/projectile targeting; `ec35e873cd39ca60c4818b38d08e10b63f3e52fe` adds diagonal ordinary-battle framing and a 380 ms reveal animation with reduced-motion bypass. Existing boss, miniboss, city-pit and group formations remain unchanged; weapon actions and damage mechanics are preserved. Thirteen isolated exact-source assertions and game.js syntax parsing passed; permanent tests added. Actual battle animations, CSS layout, mobile input and co-op remain unverified. No deployment or verified-count change.

- 04.07 / 05.04 follow-up: `de278196398a4df9991ffc6938aba5b61e34b93f` adds original architectural motifs for all 18 ordinary field battle backdrops, fighter-relative resolved damage labels and enemy hit reaction; `2d3046b8a798c6f5a61418b964d9ec47c5a0ca81` adds nonblocking ordinary/miniboss/local boss victory feedback with base XP and remains prompt. Existing guardian arenas and reward processing retained. Exact-source mocked canvas produced 18 distinct nonempty drawing signatures with positive rectangle sizes; four victory checks and game.js syntax parsing passed. Permanent tests added; browser rendering, animation timing and integrated mobile/co-op verification outstanding. No verified count or deployed version change.

- 04.07 / 06 creature presentation follow-up: `709ae36ea66155052977b757c68c2a41f94ba41e` sorts living enemies by interpolated foot position before painting, prevents diagonal interpolation or interpolation across blocked/hidden cells, clears motion cache when an enemy is out of sight, connects rat/goblin/llama attack poses to field lunges and removes duplicate facing flip in fallback grub/llama animation. Seven isolated exact-source path assertions and game.js syntax parsing passed; permanent regression added. Rapid corner changes snap to the authoritative tile rather than cutting through walls. Full visual/browser, mobile performance and co-op verification remain outstanding. No deployment or verified count change.

- 04.07 / 09.07 visual follow-up: `7bad336a9c3dd729f234cb974bbb9c43657e42cf` adds five biome-specific raised wall crown families across all eighteen floors, filters fixtures and floor illumination by live visibility, blocks fixture light through corners, and separates physical torch illumination from Wallglass vision. Creature light sampling follows the same physical restrictions. Forty-one isolated exact-source assertions including mocked wall-crown drawing checks passed; game.js syntax parsed; permanent tests added. Art, mobile performance, fog/torch interactions and multiplayer remain unverified in a real browser. No deployment or verified count change.

- 03 / 04.07 / equipment visual follow-up: `b2c7f4c7d75f5509f92f353013418b4b681e196d` distinguishes knife, sword, hammer, contract blade, bow and staff silhouettes in shared crawler art; adds directional fabric shading and safe skin fallback for elf ears. Existing clothing, armor and charm drawing preserved. Exact-source mocked canvas yielded six distinct weapon signatures and 42 positive rectangle checks; whole game.js syntax parsed. Permanent regression added for six types across three stride samples and two side orientations. Bow/staff rendering supports existing attack categories but does not add new obtainable loot. Browser visual quality, equipment swapping, sprite clipping and mobile/co-op verification remain outstanding. No deployment or verified-count change.

- 04.07 / 10 sanctuary interiors follow-up: `7fce3bafee8878eaee6eb1be2c93174d7bb81b53` depth-sorts furniture, sanctuary residents, player and remote crawlers in the five sanctuary wings; depth-sorts city furniture, patrons and player; adds animated main-hall wing door art driven by existing movement. Existing collision tiles, interior layouts and safe-room rules are unchanged. Forty-nine isolated mock drawing/depth checks passed, including five decreasing door leaf widths; game.js syntax parsed. Permanent regression added. Main hall backdrop remains cached; actual browser occlusion, mobile and co-op acceptance remain unverified. No deployment or verified count change.

- Sanctuary visual / resident follow-up: `915837fa789bd604c969ba19eafcd2691261d5c0` applies six deterministic guild themes to all five sanctuary wings with wall panels and flat rug motifs; initializes residents on free walkable tiles rather than furniture or occupied cells. Existing saved residents, interaction stations and collision layouts unchanged. 254 isolated exact-source assertions (mostly positive mocked drawing dimensions, six distinct signatures and five additional theme/spawn checks) passed; game.js syntax parsed; permanent regression added. Layout variety is decorative rather than new navigable geometry. Browser/mobile and co-op acceptance outstanding; no deployment or verified count change.

- Sanctuary resident follow-up: `4395a8ae85f0e13bdcc195fafae99fbf85a59967` adds five distinct resident personalities, fifteen room-specific conversation lines, ten optional history/advice topics with saved visited markers, acknowledgments for previous conversation/ration/request completion, and staggered 90-second routine phases. Existing trust rewards, requests, barter, recruitment and five-minute recap/two-minute evacuation cutoffs retained. Sixty-eight isolated exact-source assertions passed; game.js syntax parsed; permanent regression added. Topic text and stagger interval are provisional; full dialogue UI, persistence, mobile and co-op verification outstanding. No deployment or verified-count change.
- 04.06 (December 2, 2026): [PR #17](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/pull/17) adds a native-touch regression for mid-step joystick reversal, release reset, continuous surface movement and movement inside a sanctuary lounge. The focused case passed on iPhone 13 WebKit and Pixel 7 Chromium in [browser run 46932157524](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/46932157524); 29/30 browser cases passed in that attempt, with only the unrelated existing Android guardian-combat timing case failing. [Node CI run 46932157520](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/46932157520) passed on Node 22 and 24, and the local Node 24 suite passed 26/26. The browser workflow rerun is queued, so this remains awaiting merge and is not yet live.


### 0.48.6 cross-chat integration candidate

- Reconciled the accessible project chat history with the permanent tracker and the open gameplay branches. Integrated PR #18 and PR #17 and retained the layout v4 and consumable Wallglass already in PR #18. PR #19 is an overlapping alternative.
- All seven December 2 priority items now have candidate implementations. The camera and depth ordering, survivor routines, creature behavior and art, and battle presentation changes are included in the same candidate. The focused survival and exploration engine suite passed 46 checks locally.
- Updated the browser scenarios to walk the staircase, assert that its start survives reload, and use the new physical moves. Added a scenario where an enemy interrupts the open field backpack and the crawler can retreat.
- Reduced sanctuary placement work during floor generation using a summed-area table. Candidate order still uses nearest distance, row-major tie breaking and the same approach priority. The tile map and save key remain compatible with preexisting saves.

### Guardian and safe-room browser verification

- 07.08 / 05.07: The Android smoke test now waits for the enabled attack button or the victory screen in one locator. Checking the two states separately could start waiting on a removed attack button after victory. The updated guardian battle, reload, victory, and corpse-loot scenario passed in local Android Chromium.
- 10.07 / 16.06 / 17.08: Local Android Chromium passed the safe-room wardrobe scenario, including appearance and identity after reload and the active shield and kick bonus readouts. The field backpack ambush and retreat scenario also passed. All 46 focused survival, art, and exploration engine checks passed. Full mobile CI and physical-device verification remain outstanding for this follow-up.

### Priority survival acceptance follow-up

- 06.11: The Floor 1 generation check found both a sanctuary entrance and an ordinary fight reachable from a fresh landing without crossing occupied enemy tiles. Local Android Chromium started an unequipped crawler against a standard-stat Drain rat, verified actual incoming damage, and confirmed the recovery knife and tonic appeared on the corpse only after victory. Looting and reload preserved the earned items.
- 01.07: Local Android Chromium verified the physical sidewall, continued stair travel after a mid-flight reload, and entry into Rowan's guild at the bottom landing. Test coverage for tread timing and camera anchoring remains in the focused engine suite.
- 17.08 / 10.06: Local Android Chromium verified a pursuing rat interrupted nested field item inspection without consuming the inspected tonic. A separate physical-sanctuary case verified the pursuer stopped outside, the sanctuary and HP survived reload, and the crawler could fight again after leaving.
- 16.06 / 17.07: Local Android Chromium opened three Bronze boxes with controlled reward rolls, checked all three distinct odd-reward reveals and artwork, and verified the spent boxes and rewards after reload. A controlled draw establishes the reward flow. Tier odds and duplicate prevention are covered by the focused engine suite.
- 07.04: The local Android guardian smoke case verified the warning appeared on arena entry with the battle text and accessible alert role. Flashing and reduced-motion presentation still need visual verification.

### 0.48.6 integration CI checkpoint — December 2, 2026

- [PR #20 head `e86338f`](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/commit/e86338ff264a1b7ac60cd038edfa1721917eb7db): [Node CI](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/46977567174) passed 73/73 on both Node 22 and 24. [Mobile browser CI](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/46977551296) passed 38/38 across iPhone 13 WebKit and Pixel 7 Chromium emulation.
- 06.11 verified for the solo Floor 1 requirement: generated route to sanctuary and reachable first fight; unarmed encounter against a normal-stat Drain rat incurs damage; winning and looting earns the knife and tonic, and reload preserves both. The evidence combines the generated-floor engine test and the browser combat fixture on both mobile browser profiles.
- 01.07 / 09.07 / 10.06 / 10.07 / 16.06 / 17.08: CI covers stair collision, mid-stair save/reload and the guild arrival; generated corridor and exit connectivity; solo sanctuary protection and wardrobe persistence; odd loot reveals and modifier rules; and interruption of field item inspection. This evidence is scoped to these scenarios and the checked build. Physical iPhone, hosted co-op, full campaign playthrough, and release acceptance remain open.
- 07.04: Added focused browser regressions that sample the red warning animation at its keyframes, verify a static banner under reduced motion, and check that it clears. Both new cases and the existing guardian battle/reload/loot case passed locally in Pixel 7 Chromium emulation. The local WebKit runner could not launch because `libgtk-4-1` and `libgraphene-1.0-0` are missing. Await browser CI for those new cases on WebKit before closing the item.
- 09.07 independent Pixel 7 Chromium probe on `e86338f`: an authentic Floor 4 save from 0.48.5 `2aa506a` loaded and re-saved with every layout-v3 tile, gold amount and inventory entry preserved. A layout-v4 fixture verified one Wallglass is consumed, reveals behind a wall within eight tiles, and cannot be used to walk, attack or loot through that wall. A blocked move spends no charge, an open step ticks 24 to 23, and charge and inventory survive reload. Hosted co-op geometry and visual/minimap acceptance remain open.
- 07.04 verified on PR #20 commit `43f1554`: [mobile browser CI run 47022245289](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47022245289) passed 42/42 across iPhone 13 WebKit and Pixel 7 Chromium. The focused checks sample the warning's dark-red, bright-red and dark-red keyframes, verify the static reduced-motion presentation, verify its accessible alert text and confirm removal after the warning interval. This verifies the browser presentation on both emulated mobile profiles; physical iPhone acceptance remains tracked under 25.05.

### Wall visibility and map performance follow-up

- 09.07 / 09.06: `969d4b7` adds a permanent browser scenario for Wallglass activation, live minimap marker visibility, wall collision, attack/loot restrictions, save/reload and 24-step expiry. [Node CI 47024828146](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47024828146) passed; the new browser scenario has not yet been confirmed passing.
- 09.07 / 23.03: `ad1306f` restricts animal, scenery and party engagement prompts to physically unobstructed paths and respects guardian arena boundaries. `bc5653b` adds exact-source regressions. [Node CI 47025159873](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47025159873) was in progress at inspection.
- 09.06 / 25.02: `a61228e` skips terrain discovery rays for already remembered tiles and batches new discovery writes after the visibility scan to avoid invalidating the sight cache mid-scan. Live entity visibility is unchanged. `883b9b4` adds a regression covering ordinary vision, remembered tiles, Wallglass radius and expired effects. [Node CI 47025468253](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47025468253) was queued at inspection. No physical-device frame-rate measurement, browser acceptance, deployment or verified-count change.

- 09.06 / 10.03 / 23.02 follow-up: `5349c87` replaces the generic sanctuary minimap with room-specific geometry, service stations, exits, furniture, residents, Rowan and same-wing party markers. The redraw key now includes the wing. Existing room collision, save data and safe-room protection are unchanged. `4155878` adds mocked-canvas tests for main hall and lounge geometry, three map sizes and marker colors/bounds. Browser and physical iPhone visual acceptance remain outstanding. This does not add new walkable room layouts.
- CI evidence update: [47025159873](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47025159873) and [47025468253](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47025468253) both passed for interaction restrictions and batched discovery respectively; [47025521243](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47025521243) also passed on the subsequent documentation checkpoint. These are Node results, not mobile browser acceptance.

- 10.03 / 10.04 / 09.06: `52c2aa8` adds three physical partition patterns to newly generated sanctuaries, deterministically selected by floor and sanctuary index, and persists the selection in each sanctuary record. Legacy saves without the field retain their layout. Movement collision, resident routing, depth-sorted partition art and minimaps share the expanded furniture footprint. Host snapshots carry the layout selection; a guest standing on a newly blocked tile is moved to the clear entry and affected resident positions are reconciled. `721027e` adds permanent connectivity, service-access and draw-bound tests for all five wing types and four layout variants. Independent footprint connectivity calculation passed 20/20; [Node CI 47027323121](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47027323121) was in progress at inspection. [Previous sanctuary minimap Node CI 47026920415](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47026920415) passed. Partition positions and styles are provisional design choices. Mobile visual, save migration and actual party synchronization acceptance remain open; no verified-count or deployment change.
- 10.03 / 09.06 / 25.04: `d380d90` adds two permanent Playwright scenarios using the legacy and partitioned lounge layouts. The scenarios check minimap pixel color, blocked movement versus the legacy walkable tile, a valid detour, persisted layout and position after reload, and the exit to the main guild. Browser execution is not yet confirmed; no change to runtime code, deployment or verified requirement counts.

- 04.02 / 04.06 / 25.02: `6267f77` shares an in-flight reversal helper between joystick and keyboard, preserves the interpolated position when reversing, prevents keyboard steering during a held neutral joystick, keeps movement cardinal, and suppresses hero walking frames under reduced-motion preferences. `fd28c6b` adds 48 direction/speed/progress reversal combinations plus neutral-input tests. Prior sanctuary layout [Node CI 47027323121](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47027323121) passed. New movement CI and browser acceptance still outstanding; no verified-count or deployment change.

- 20.04 / 20.05 / 04.02: `98785f2` replaces lagged pet position blending with cardinal-path interpolation, allows lateral passing only along two unobstructed adjacent cells, validates saved trail tiles against collision, and includes chapter and sanctuary wing in the trail identity. Old pet trails without the scene key are safely reselected from adjacent walkable tiles. `5161ebb` adds exact-source tests for turns, narrow corridors, blocked side paths and room transitions. [Movement Node CI 47027879061](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47027879061) and [integrated Node CI 47027907709](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47027907709) passed. New pet tests, browser visual acceptance and actual save recovery remain outstanding. No verified-count change or deployment.

- 06.01 / 05.04: `155ef8b` adds species-specific flood grub and spider attack sprite poses, with `14c8e47` adding exact-source frame and passive behavior tests. The previous pet [Node CI 47038184607](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47038184607) and integrated [Node CI 47038216825](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47038216825) passed. Creature pose choices are provisional; new CI, actual battle visuals and iPhone acceptance remain outstanding. No deployment or verified-count change.

### 0.48.6 playable preview release checkpoint
- Exact candidate `b49bc6f555e7ae38473892c7d2f421de8dd925ea`: Node 22/24 [PR CI](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47039312220), [push CI](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47039304813) and [mobile WebKit/Chromium smoke tests](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47039304888) all passed. PR #20 merged as `ba5640a55ada3ce0707e7d1ec5f8747a9362d5c5`. GitHub [Pages build and deployment](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47040482652) completed successfully, including deploy and report-build-status jobs. Main HTML and service-worker cache identify 0.48.6. Public HTTP verification was blocked by network access/DNS in this run; do not claim direct live asset byte parity or physical device acceptance. Post-merge Node/mobile runs were in progress at inspection. Existing save key preserved. Keep further development on this separate branch and do not change production until the next tested preview. No verified-count promotion based solely on deployment.

- 06.11 / 05.07 / 25.04 (post-release QA): [first main mobile run](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47040484578) and [main Node run](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47040484428) passed on release merge `ba5640a`. A repeat [mobile run 47040747222](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47040747222) failed one Android recovery-loot assertion: expected one tonic, received two. The guaranteed knife and tonic were present. `7e3bb33` replaces fixed tonic quantity with exact inventory-before plus saved corpse contents after opening, checks one knife, at least one tonic, and preserves reload equality checks. This addresses suspected test flakiness without changing gameplay. New CI pending; duplicate-item defect not established and cannot be ruled out until rerun. Production 0.48.6 unchanged; no counts promoted.

### Additional user priorities (December 2, 2026)
- Added 01.08–09, 04.08, 06.12, 09.08–09, 10.08, 21.05. Reprioritize these before routine art. Existing run/jump buttons and mechanics (04.03–04.04) remain open for acceptance; running noise/stamina are new. Early sanctuary redesign retains Rowan induction, but not ordinary residents. Initial lighting choices (floors 2, 10, 13, 16 darker) are provisional. Expanded map displays the existing map at larger scale, not new undiscovered terrain. Timer and enemy simulation continue while viewing; combat closes the overlay. Physical mobile acceptance pending. No production change.

- 04.08 / 06.12: `fd968c5` adds persisted sprint stamina (100 maximum, 18/sec drain during active sprint, 12/sec recovery, restart threshold 25), meter and exhaustion notification, and bounded 13-tile path-based sound propagation. Host/solo mobs investigate a reachable noise location; passive grubs, guardians, sanctuary interiors and sealed paths are excluded. Guest-origin noise synchronization remains unimplemented. `1ad9a1b` adds stamina and path/hearing tests; `abcb155` styles meter. Values are provisional. Prior map Node CI [47051702899](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47051702899) passed; [mobile run 47051702831](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47051702831) failed two WebKit scenarios (unexpected extra tonic and Wallglass step timing), so no status promotion or deployment. Investigate these failures before next preview. New stamina/noise CI and mobile acceptance pending.

### 0.48.6 live verification and development QA — December 2, 2026

- 25.07: The [public solo preview](https://kyru-koi-san.github.io/Dungeon-Crawler-Kyle/) served `BUILD 0.48.6`. The published HTML, service worker, CSS, and game, music and multiplayer JavaScript matched the Git blob hashes at release merge `ba5640a`. A Chromium browser with a seeded `dck-shell-v485` cache loaded the public worker, which took control, removed the old cache and populated `dck-shell-v486` with 29 entries. Offline reload showed 0.48.6 with `dck-final-save-v1` still present. A same-origin Chromium upgrade using the actual 0.48.5 worker and 0.48.6 release assets also preserved the character, chapter, floor, position and inventory across online and offline reloads. Physical iPhone and hosted co-op acceptance remain open.
- 16.06 / 17.08 verified for solo play. On `aad7b69`, [mobile CI](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47059449193) passed 48/48 on iPhone WebKit and Pixel 7 Chromium. The browser cases cover odd reward reveal, clothing-dependent activation and reload, a field ambush that closes item inspection without consuming the tonic, and protection inside a physical sanctuary. Four focused Node tests passed for reward odds, kick-only damage, one-use shield absorption and preservation through reload, and cancellation of stale inventory actions. Hosted co-op is tracked separately.
- 06.11 / 09.07 browser test reliability: The Floor 1 fixture now guarantees a second nearby tonic source and verifies that Take all transfers the exact contents of every opened container, including any additional randomized cache. The Wallglass expiry test sends each discrete keydown and keyup within one browser task so slow input dispatch cannot hold a direction over a second movement frame. It still checks every charge, reload persistence and wall restrictions. Both scenarios passed twice on each mobile profile (8/8 locally). These test changes apply to the development branch only. Hosted co-op geometry for 09.07 remains open.
- 01.07 verified on development commit `94c100d`: [mobile browser CI](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47060830382) passed 48/48 across iPhone WebKit and Pixel 7 Chromium. The surface-to-guild scenario checks player-controlled entry, the stairwell's blocking sidewall, travel across all three flights, an exact mid-flight save and reload, the bottom landing and seamless entry into Rowan's guild. The focused `descent tread animation is bounded and landings use ordinary movement` Node case passed independently and covers stair-step lift, planted landings and bounded interpolation. This evidence verifies the automated mobile-browser scope; physical iPhone acceptance remains under 25.05.

- 10.08: `bb11181` stages new resident arrivals after induction, beginning at 180 elapsed floor seconds on floor 1, 90 on subsequent floors, then staggered by roster index and sanctuary index. No arrivals in the entrance tutorial or final two minutes. Saved resident relationships and recruitment retained; spawn avoids furniture, crawler and pending step; arrival state persisted. Added warm sconces, timber trim, and entry mat to sanctuary wings without collision changes. `1367097` adds exact-source tests for timing, occupied tiles, repeat/reload and legacy relationship preservation. Timing and decorative choices provisional; new CI, actual visual/mobile acceptance and shared guest arrival behavior pending. Previous `aad7b69` Node and mobile 48/48 passed. No production deployment.

- 25.04 / 25.07: The 0.48.7 development candidate now advertises 0.48.7 in both build labels and uses asset query version 0487 and shell cache `dck-shell-v487`. The mobile workflow now runs on pull requests as well as pushes. Prior draft head `57631ee` passed [Node PR](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47065718859), [Node push](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47065683754), and [mobile WebKit and Chromium push](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47065683883). A Chromium same-origin upgrade from the actual 0.48.6 release changed the active cache from `dck-shell-v486` to `dck-shell-v487`, matched the cached game asset to the candidate SHA-256, and preserved character, chapter, floor, position and inventory under `dck-final-save-v1` through online and offline reloads. This used a fresh surface save. Exact-head CI, a separately hosted playtest, broader save fixtures and physical-device acceptance remain open. The 0.48.6 Pages deployment is unchanged.

### 0.48.7 playtest and browser coverage — December 3, 2026

- 25.04 / 25.07: Candidate `eb58c86` passed Node 22 and 24 on [pull request](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47069001465) and [push](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47068993720), plus mobile WebKit and Chromium on [pull request](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47069001522) and [push](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47068993810). An owner-private playtest deployed the candidate’s unmodified static game files. The host confirmed publication and the browser reached its owner sign-in gate. Gameplay at that URL requires a signed-in owner session. The playtest has a separate browser origin with separate save storage. The public Pages URL continued serving 0.48.6.
- 09.08 / 09.09 / 10.08: Added browser regressions for both map launchers, remembered terrain, hidden fog and enemy markers, and staged sanctuary arrivals across reloads with resident trust preserved. Both passed independently on iPhone 13 WebKit and Pixel 7 Chromium against `eb58c86`. Physical iPhone and shared party behavior remain open. Item counts require no adjustment at this checkpoint.
- 04.03 / 04.04 / 04.08 / 06.12 / 10.06: Added a mobile browser regression covering the touch jump pose and wall collision, stamina drain and recovery, pursuit on a reachable path, a sealed enemy that stays unaware, and stopping pursuit on sanctuary entry and reload. The regression passed on iPhone 13 WebKit and Pixel 7 Chromium against `eb58c86`. Node covers exhaustion and recovery thresholds. Guest sprint noise synchronization, physical-device behavior and broader animation review remain open.

- 09.07 / 25.04: At draft PR #21 head `09130e9`, Node [push](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47118440830) and [PR](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47118453377) passed, and [mobile push](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47118440755) passed. [Mobile PR](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47118453022) passed 53/54; WebKit Wallglass test expected 7 charges but stayed at 8. Source inspection identifies a plausible nondeterministic interruption: the random walking achievement pauses simulation and keyboard input until dismissed. `cc1b860` initializes steps to zero and seeds only that achievement in the Wallglass fixture, checks for open award/game modals before each discrete tap, and retains exact charge, collision, inventory and reload assertions. This is a test isolation change, not a confirmed gameplay defect fix; root cause not proven from logs. Exact-head rerun required. Keep public 0.48.6 unchanged until the candidate passes. No verified-count change.

### 0.48.7 release and 0.48.8 audio development — December 3, 2026
- PR #21 exact head `918bfd5` passed all four required workflows, including [mobile PR 54/54](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47146516301). Runtime files match prior private playtest. Merged as `4f82e3a93ab0d22984d9dda35fcfa80a0554ffd1`; [Pages deployment](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47150458108), [post-merge Node](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47150461034) and [post-merge mobile](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47150460864) passed. Direct public HTTP verification and physical-device/co-op acceptance remain open. No requirement promotion solely on release.
- 01.08 / 01.09: `f46c72b` adds original synthesized multi-layer collapse/aftershock effects (rumble, crash, glass, debris, siren), bounded stereo-independent Web Audio scheduling and distinct six-pulse descent score with delayed bell echoes. `7c6f87f` hooks collapse film, walking aftershocks and stair footsteps, cancels scene effects on cinematic continue/skip, and retains the existing independent effects/music switches. `6d760ec` tests audio plan bounds and score repetition. Listening quality, Safari audio activation, cancellation and runtime browser tests remain open. No external audio samples; original composition. The 0.48.8 branch is not deployed and the build label/cache remain 0.48.7 until candidate versioning. 21.05 spoken announcer is next.

- 17.09: `658c6ed` replaces the loot box inspection dropdown with a direct equipped-slot comparison (images, rank, power/armor/spell modifier deltas, empty-slot labels), explicit Equip now and Add to bag, and field-only Leave your shit in the dungeon. Rewards are credited once when rolled, so dismissal and reload preserve items; dropping a reward transfers only the new quantity to a recoverable bag, not the equipped copy or prior stack. Pet boxes share the reveal. Normal backpack inspection retains its optional peer selector; inventory drop label updated. `c34b6c9` adds mobile comparison styling; `3dfcb31` updates prior reward/drop tests and adds keep/equip/discard quantity and reload coverage. Automated results and physical-device visual acceptance pending; no deployment.

- 17.09 (December 3, 2026): `b9d2bc8` implements shared equipped-slot comparison for reward reveals and field inspection, canonical ranked gear metadata, explicit Add to bag, and renamed field leave/drop controls. Opened boxes retain the existing immediate saved award; Add to bag acknowledges it, not a second transfer. Field leave keeps the source untouched. `33de9ce` adds corpse comparison/leave/pickup/reload browser coverage and updates existing button selectors. New CI, box gear comparison, co-op and physical iPhone validation pending; separate branch, no deployment. No existing verified status changed.

- 17.09 QA follow-up (December 3, 2026): initial `89ec9d2` passed Node push [47174384071](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47174384071) and PR [47174412859](https://github.com/kyru-Koi-San/Dungeon-Crawler-Kyle/actions/runs/47174412859); mobile jobs were still running when checked. `afc6ca0` closes stale guest field inspection on session changes; `98f1566` adds deterministic equipment reward and guest comparison tests plus ranked-gear replay coverage over the local two-client relay; `9fcff06` styles both comparison contexts for narrow screens; `b70c7e1` asserts the guest pickup intent carries the current session and does not optimistically grant gear. Exact-head CI, actual hosted co-op, physical iPhone acceptance, and release integration remain pending. No verified-count promotion or deployment.

- Integration candidate combines audio head `9fb2151` and loot head `406a289`: retain audio, box equip/discard and images; use common stat comparison for box and corpse loot; retain guest session checks and both browser test suites. Exact integrated CI and release verification pending.


### December 4 — moving jump and visual backlog
- 03.06 added at user request. Proposed 2.5D presentation rather than an engine rewrite; no implementation or acceptance claimed.
- 04.04: jump now handles touchstart independently of movement owners and retains click/keyboard fallback. Added walking and sprinting concurrent-touch browser regressions. CI and physical iPhone tests pending; do not mark verified or release before integration.


### 0.48.9 QA and inventory follow-up — December 4, 2026
- PR #32 integrated verified Node and mobile regression coverage from #29–31 at `99cb964`; hosted relay and physical device acceptance remain open. No runtime change in that merge.
- 17.10: reversible A–Z view ordering, ranked ties, independent general/box/sale views, persisted UI preference outside the campaign save. Browser regression added; CI pending. No release or verified-count change.

- Inventory candidate `c2d209a` passed Node push/PR (47397801648, 47397813384) and mobile push/PR (47397801817, 47397813271). Combined candidate still requires regression, actual save/cache migration and preview acceptance.
- 16.07: accessory candidate `f715651` passed Node push/PR (47398528627, 47398548235); mobile pending at integration start. 04.04: moving jump candidate `76e669e` Node push passed (47399079630); other checks pending. No item promoted to verified.
- Combined 0.48.9 candidate integrates #33, #34 and #35 from exact common base `99cb964`; synced build labels, asset version 0489 and service worker v489. No production deployment claimed.

- 0.48.9 stabilization (December 4): #33 and #34 exact heads passed all four individual Node/mobile workflows. #35 and original combined `40c6f17` passed Node but failed both mobile suites; combined push had 76 failed / 6 passed. Source review found single-element selector incorrectly used as an iterable in `bindMovementControls`, aborting startup. `f58ec1b` replaces it with document.querySelectorAll. `bbd939b` gates the full mobile suite on existing WebKit/Chromium startup tests. Corrected integrated head requires fresh CI, moving-jump acceptance, prior-version save/cache migration and preview. No production merge or verified-count promotion.

- 0.48.9 retest: corrected `e9dd6c9` passed both startup preflights (2/2 each) and both Node workflows. Mobile push 47410546605 and PR 47410554304 each passed 80/82; both failures were the sorting fixture comparing legacy button metadata before save against canonical accessory metadata after reload. `3489a4b` uses canonical sorting fixtures and strengthens independent legacy migration assertions. `75d659e` and `57e0124` add same-origin upgrade testing from the exact 0.48.8 base checkout on WebKit and Chromium, checking character, coordinates, stats, inventory quantities, equipment, legacy accessory metadata, replacement service-worker cache and offline relaunch. Fresh combined CI and upgrade evidence required; no runtime changes, production merge, or verified-count promotion in this follow-up.

- 09.10 initial overlay: separate branch from frozen 0.48.9 candidate. Visited sanctuaries reuse visitedGuild; city visits record per floor on entry/service interaction; live annotations require seen terrain and field sight; groups use 3×3 buckets and count visible hostile mobs only. Unlooted fallen crawlers have a distinct glyph. No cache/version change or release claim. Node and browser validation pending.

- 24.08 initial implementation: snapshot on sanctuary entry; root-level checkpoint stored atomically with campaign/manual slots, no recursive copies. Restore replaces autosave and reloads with full pre-death world. Same-floor solo combat death only; clear on descent/party join, block pending party transactions; collapse terminal. Existing entrance revive retained. New browser regression uses physical sanctuary entry and a simulated death/save fixture to verify rollback. CI, quota and co-op edge cases remain open. 0.48.9 deployment succeeded (47445010462); this stacked branch is not part of it.

- 0.49.0 integrated candidate: 0.48.9 merge `30c4627` Pages deployment and post-merge Node/mobile passed (47445010462, 47445011515, 47445011366). Map #37 and checkpoint #38 exact-head four workflows passed; checkpoint mobile PR 84/84 + startup 2/2 + previous upgrade 2/2 (47445334244). Candidate includes both stacked branches; adds actual expanded canvas marker check and advances HTML/cache versions to 0.49.0 / 0490 / v490. Migration test now targets the deployed 0.48.9 merge. No new verification promotion or deployment until combined tests pass. Physical mobile review and hosted co-op remain open.

- 17.11 user request: inventory inspection now assigns eligible owned consumables to X without using them. Supports torch, ration, potion, mana shard, Wallglass, trauma kit and mana cell. Retains existing use restrictions; exhausted/removed items open an owned-item chooser. Assignment writes campaign and rolls back on storage failure. Browser coverage for swapping, exclusions, persistence, use and depletion added; separate branch from frozen 0.49.0, no deployment.

- 17.11 stabilization: initial Node workflows passed but mobile startup preflights failed on both engines. `f1e2657` corrects two single-element DOM selectors used as collections in Hot List rendering and picker binding; source scan finds no remaining such for-of selector pattern. Startup smoke now asserts page errors before waiting for the creator. Fresh Hot List CI required. 0.49.0 exact candidate `d9666d5` passed all four workflows, 86/86 mobile + startup 2/2 + upgrade 2/2; merged `02101b0f003a8a0eef699a8f74c6c4728e47c06a`. Deployment confirmation pending; Hot List excluded.

- 0.49.1 candidate: 0.49.0 merge `02101b0` passed Pages deployment 47454277371 and post-merge mobile/Node 47454278880/47454278676. Corrected Hot List exact head `9eb113d` passed all four workflows; PR mobile 47454321286 logged startup 2/2, full suite 88/88, prior upgrade 2/2. Versioned HTML/cache 0.49.1 / 0491 / v491; migration source now exact deployed 0.49.0 merge. Fresh exact-head CI required; physical device/hosted acceptance and direct public verification outstanding. No requirement count promotion.

- 02.06 initial survey: pre-collapse smoking/phone pixel animation, optional five-question local fictional survey, deterministic dominant trait (+8 HP OR +1 power OR +1 armor) and +1 matching physical attack/weapon in solo combat. No answers stored, only profile; skip retains defaults and existing saves unchanged. Pending survey resumes after reload; applies once. Existing skip-prologue shortcut remains. Co-op affinity deliberately excluded pending protocol review. Tests added; separate branch from frozen 0.49.1, no deployment.

- 03.06 first-floor HD-2D prototype: directional wall edge relief with a lit top, bevel, shadowed brick courses and darker right face; strictly within 32px wall tile, only discovered neighboring walkable surfaces qualify. No new collision, world geometry, fog, camera, save, or co-op changes. Pure geometry and canvas regression added. Floor 1 only; visual/device performance comparison and other environments outstanding. Survey voice helper now navigates optional survey (202f757); new survey tests passed initial mobile run but four older voice/caption tests timed out before this fix. 0.49.1 merged 799c8e7; publishing pending at inspection.

- 21.06 added at user request as future work; action-specific sound effects with distinct loot rarity, combat, spell and traversal cues. No runtime audio changes in this commit. 0.49.1 Pages deployment 47492854812 succeeded; post-merge Node 47492855679 passed; mobile 47492855691 in progress at inspection. No verification promotion.

- 23.07 added as explicit P0 from user follow-up about menu exit button. Existing 23.02/23.06 broad UI entries retained. Combat retreat is a separate rule under 05.06/05.07; do not bypass guardian lock. Reproduction, fix, test and deployment pending. No other checklist statuses changed.
