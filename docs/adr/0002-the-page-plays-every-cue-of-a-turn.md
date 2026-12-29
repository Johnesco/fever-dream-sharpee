# 0002 — The page plays every cue of a turn

**Status:** Proposed — 2026-12-29
**Context:** [#9](https://github.com/Johnesco/fever-dream-sharpee/issues/9)

The engine's `sound` and `transition` channels carry one value a turn, the last one. Turn the valve left as the first act in the Cistern and the spray hits on that same turn, so the valve's screech and drain never reached the page.

## Decision

Fix it on the page, not in the story. `src/cues.ts` registers one more channel, `cues`, which lists every sound and transition of the turn in the order the story gave them, and plays the list in moments. A moment is one sound and one transition, in either order (the fungus sends its transition first); a second sound or transition starts the next moment, which waits for the transition before it to end. The water drains for its two seconds, then the pipes hiss and the spray hits. If the player enters another command first, whatever is still waiting plays at once.

The standard `sound` and `transition` renderers are silenced, so nothing plays twice.

## Rejected

- Hold the spray back a turn when the valve is turned first. It changes the story's text and timing to suit a limit of the page, and the player could be in the Depths before the spray.
- Drop the spray's cues on that turn. The spray's glitch is what starts the corruption palettes (ADR 0001).

## Consequences

- No story, test or walkthrough change.
- `src/browser-entry.ts` has a second difference from the devkit template: the import and the `playEveryCue(client)` call after `client.connectEngine()`.
- When the engine sends every cue of a turn itself, delete `src/cues.ts`, unless the wait between transitions is still wanted.
