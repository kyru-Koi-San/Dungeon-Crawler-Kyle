# Timed defense — next release

Keep 0.49.10 frozen. Prototype solo encounters first; retain existing Guard and reduced-motion options.

## Proposed mechanics (tuning subject to playtest)
- Enemy wind-up exposes one defensive response per incoming damaging attack. No prompt for defensive stance.
- Dodge: 300 ms window, successful response avoids direct damage. Parry: 150 ms window, successful response avoids direct damage and grants one counterattack. Failed responses resolve ordinary damage. Existing status and resource rules remain authoritative until explicitly integrated.
- Use a monotonic clock; ignore repeated taps, stale encounter tokens and inputs after resolution. Pause/cancel on backgrounding, menu exit, death, target changes and save restoration; never apply damage twice.
- Touch controls must remain reachable in portrait and landscape; offer untimed Guard without penalty to existing behavior. Reduced motion uses a static cue.
- Co-op retains existing combat until host-authoritative timing and latency behavior are verified.

## Acceptance gates
- Early, boundary, successful, late, duplicate and stale inputs; exactly one resolution per attack.
- No free counterattack on failure or non-damaging moves. No extra turn, XP, loot or companion reaction.
- Test background/resume, modal closure, death, save/load, enemy switching and low frame rate.
- Verify mobile touch targets, accessible labels, reduced motion, all attack families and guardian fights.
- No save schema change for transient timing state. No public deployment until combined regression and mobile checks pass.
