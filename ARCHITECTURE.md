# Implementation notes

## Active application

`src/main.tsx` loads `src/V2App.tsx`. The earlier application and engine remain in the source tree as reference and to support retained management components. They are not the active match simulation.

| File | Responsibility |
|---|---|
| `src/v2/model.ts` | World, replay, event, agent, and item contracts; seeded random utilities |
| `src/v2/map.ts` | Frozen legacy geometry and navigation for older replays |
| `src/v2/arenas.ts` | Versioned arena definitions, spatially indexed collision/LOS, grid A* routing, and seeded zone forecasts |
| `src/v2/drawArena.ts` | Cutaway structures, cover, arena styling, and zone overlays |
| `src/v2/match-v201.ts` | Preserved version 2.0.1 simulation for existing saves |
| `src/v2/match.ts` | Pure version 2.5.0 match simulation with squad tactics, sound, and limited extraction |
| `src/v2/perception.ts` | Facing, awareness-driven scanning, forward cover-blocked sight, and radial hearing |
| `src/v2/match-v230.ts` | Frozen version 2.3.0 simulator, with frozen tactics and leadership dependencies |
| `src/v2/match-v210.ts` | Preserved version 2.1.0 simulation for existing saves |
| `src/v2/match-v200.ts` | Preserved version 2.0.0 simulator for earlier replays |
| `src/v2/league.ts` | Scheduling, result application, playoffs, finances, offseason, and history |
| `src/v2/worker.ts` | Background simulation, replay verification, progress, and batch boundary |
| `src/v2/MatchViewer.tsx` | Canvas broadcast, interpolation, cameras, playback, and result ledger |
| `src/v2/storage.ts` | Compressed IndexedDB storage, previous-save backup, and portable export |
| `src/V2App.tsx` | League navigation, management integration, and save orchestration |

## Match contract

`simulate(input, recordFrames)` never mutates its input. Its random stream depends on the match seed. Simulation advances in fixed half-second steps; the viewer interpolates stored positions between those steps. Enabling or disabling frame collection does not alter outcomes.

A match has explicit active, downed, dead, and extracted player states. Terminal players stop acting. A previously downed enemy can still bleed out after an attacker's departure and award delayed elimination credit. Damage, kills, extractions, and objectives produce both events and player statistics; team scores are derived from those statistics.

Equipment has stable IDs and explicit ground/carried/secured/lost states. Permits become consumed. Final vault contents are derived from actual item carriers. Returned equipment cannot be owned by two teams. Standardized playoff equipment is isolated from regular-season vaults.

## League and history

Result application is idempotent by match ID. The archive stores historical inputs and results, not rendered frames or lengthy combat logs. Replays regenerate those details through their original simulator and verify the checksum before display. Never modify an already released simulator or its map/random behavior without preserving that version for historical replay.

Each long-running job receives a cloned world in a web worker. The main application replaces its current world only when the entire requested job succeeds. Cancellation terminates the worker. A failed playoff safety limit aborts the job instead of inventing a champion.

Save requests run in order. Compression happens before opening the database write transaction; the prior save and new save are written in one transaction. The loader also accepts earlier uncompressed version-2 saves. Export uses ordinary JSON for portability.

Offseason archives per-team player stints before clearing seasonal statistics. Retired players remain in the player registry. Missing roster positions are filled from affordable free agents or generated rookies. Career statistics are never reset.

## Verification entry points

- `tests/engine.test.ts`: simulation/render parity, scoring reconciliation, permits, physical cover, ownership, standardized playoffs, idempotence, schedule coverage, and retirement replacement.
- `tests/storage.test.ts`: compressed save round trip, earlier save compatibility, and replay reconstruction after decompression.
- `scripts/season-check.ts`: complete multi-season execution with career totals independently summed from all archived matches after every season.
- `scripts/balance-check.ts`: twenty-seed sampling of the current limited-seat extraction rules. The initial roster generator is random, so retain the starting world when comparing results between balance revisions.

The legacy management components expose some fields not yet consumed by the new simulator. These are listed in README.md rather than presented as completed mechanics.

Version 2.1.0 stores map IDs in both historical inputs and match records. Regular-season selection is seeded by world, season, split, and week. All royale matches use the dedicated map, with a separate seeded final destination. The full public zone forecast is included in each royale frame. Geometry changes require new map IDs and preserved old definitions when released replays depend on them.

## Tactical squads (2.2.0)

leadership.ts derives stable athlete tendencies and quality-scaled team profiles. tactics.ts owns shared sighting memory, strategic plans, assignments, threat-aware destinations, and cover selection. match.ts executes those orders inside the existing fixed-step movement/combat loop; there is no separate watched-match AI. Match snapshots store initial profiles and frame-level squad calls. replay.ts dispatches by historical engine version and verifies the checksum; match-v210.ts preserves the pre-tactical engine. LeadershipPanel exposes captain/style controls through the existing game-state update and save flow.

## Tactical execution and original visual themes (2.3.0)

The director records engagement anchors and separate firing positions. Controllers stage before initiating, Opportunists wait for observable damage or isolation, Pathfinders can bypass contact, and Protectors screen carriers on their way out. Committed squads pursue moved contacts at their preferred range. Staging has a bounded wait; incoming fire and point-blank defense can interrupt it. Weak coordination staggers opening permission, while forward players in organized squads wait for support during long transits. Medics can heal outside combat. All of these choices run in match.ts and appear in its actual frame positions and shot events.

The released 2.2.0 engine and both of its behavior dependencies are frozen as match-v220.ts, tactics-v220.ts, and leadership-v220.ts. A fixture captured before editing verifies its original f0288559 checksum. Future behavior changes must preserve the full dependency chain, not just the outer match function.

V2App still owns the active layout. theme.ts reads the original TERMINAL_THEMES catalog, provides readable foreground/link colors, and applies variables at the document root so dialogs inherit the selection. theme.css restores the original bordered, monospaced styling. selectedThemeIndex is saved with the existing game state. The canvas arena and team palettes are independent of the interface theme.

## Perception and fullscreen (2.4.0)

perception.ts is shared by the director and combat executor. Scanning changes actual facing; senses update contact reports only when a teammate perceives the opponent. Reports preserve last-known information and expire. Third-party tracking compares observed health/status against an observed baseline, with a committed phase so joining the fight does not invalidate its own plan. Solo hiding searches reachable cover against all reported nearby threats; quiet recovery and rescue use sensory absence and recent-damage timers.

Frames record facing, vision/hearing ranges, and perceived IDs without changing simulation state or random draws. MatchViewer interpolates facing around the shortest angular arc. Its optional sensory overlay clips a sight polygon against arena geometry and draws hearing independently. The Fullscreen API is used when available, with a fixed-viewport fallback; Escape, leaving the viewer, and fullscreenchange keep viewer state synchronized. Fullscreen CSS allocates remaining height to the map and gives the sidebar its own scroll area.

The 2.3.0 match, tactics, and leadership modules are frozen together. tests/perception.test.ts covers perception isolation, scan cadence, close encounters, third-party follow-through, solo choices, physical separation, frame/fast parity, and an archived 2.3.0 checksum fixture.

## Sound and limited extraction (2.5.0)

extraction.ts owns the mutable site ledger, atomic three-seat completion, seeded reachable final-pad selection, and nearest-main-site region geometry. The same region function determines alarm recipients and viewer boundaries. The final location uses an independent seeded stream, so generating it cannot consume combat randomness. match.ts records site snapshots and regional alarms, binds each channel to its site, and ends immediately when the final third seat is consumed. Unsecured items become lost before the terminal snapshot.

perception.ts now hears only recent physical movement or gunshots. Gunshots use vision distance with no cone/LOS restriction; footsteps use the shorter hearing distance. tactics.ts receives extraction alarms as location-only reports, never live enemy contacts. Capacity changes interrupt the next tactical call; closed exits are excluded and insufficient room increases route cost.

New match inputs use the limited rule; validation migrates the future league rule without changing archived inputs. The old comparison UI is removed. Frozen match-v240, tactics-v240, perception-v240 and leadership-v240 preserve earlier behavior, verified by replay-v240-fixture.json.

## Shields, health and healing (2.6.0)

health.ts owns maximum shield by armour tier, heal capacity and starting kits by backpack tier, heal priorities, heal application and the per-weapon shield/health multiplier hook (`weaponProfile`, neutral for every current weapon until typed weapons arrive). match.ts applies damage to shields first with overflow to health, emits a `crack` event when a shield breaks, removes passive regeneration, runs timed heal uses that are spent on completion, drops unused heals as `supply` items on elimination, and places medical supplies beside each cache. A cracked athlete with shield heals takes a short fallback to the nearest cover hidden from the threats that can see them (`director.coverFrom`). tactics.ts favours cracked opponents as focus targets, treats them as an opportunity, restocks from nearby supplies when the squad is short, and enters solo recovery only with a usable heal. Frames record maximum shield, heal counts and the heal in progress.

match-v250, tactics-v250, perception-v250, leadership-v250 and extraction-v250 freeze the complete 2.5.0 chain; replay-v250-fixture.json verifies its checksum (f9d4f788).

## Strategy layer, ALGS-style ring and fight movement (2.7.0)

zone.ts builds the seeded royale ring plan: eight rings (whole map to a final close) with hold and close windows, escalating damage, nested centres biased toward playable ground, and eight survey beacons. `zoneAtV27` is the broadcast view. `teamZone` strips the forecast to what squads may know. arenas.ts `zoneAt` is unchanged and still serves 2.1.0–2.6.0 replays.

tactics.ts adds `strongholds` (structures plus dense cover clusters) and a royale macro layer. It drafts landing spots, then picks a task by calling style: zone squads claim strongholds with a capacity of one (a perceived occupant makes a spot "taken"), edge squads sweep the ring's edge, and Recon squads scan beacons via `revealRing`. `fightAssessment` now assumes unseen trio members exist. Survival caution raises the bar for starting fights early in a royale and while carrying or banking in extraction (`survivalCaution: false` isolates pure style logic in unit tests). Engagements gain a push state, triggered by knocks, two cracked shields, a style threshold or forcing pressure; pushes keep weak-coordination stagger, and a failed push returns to trading. Extraction standoffs reroute to a free exit or force the fight as patience, seats and time run out.

match.ts runs fight micro-movement (peek and duck positions scored on exposure, cover adjacency and angle, refreshed every 1.3–2.2 s; strafing sprint lines on pushes), range-scaled fire rate, hit chance and damage, beacon scanning, and `callout` events that are throttled for pushes. MatchViewer shows callouts in the feed, as a banner and to the director camera, and drawArena draws the full ring forecast for viewers.

match-v260, tactics-v260, perception-v260, leadership-v260, extraction-v260 and health-v260 freeze the complete 2.6.0 chain. replay-v260-fixture.json holds an extraction and a royale fixture (checksums 301263c7 and bef1d46d).
