# Delivery validation — 2 November 2026

Initial delivery engine: **2.0.1**. Later updates are recorded below. This records checks performed on the delivery, rather than claiming exhaustive verification of every retained management feature.

## Automated checks

- TypeScript check: passed.
- Nine automated tests: passed. They cover watched/fast simulation parity, input immutability, scoring reconciliation, scarce permit capacity, item identity and ownership, terminal actors, pathfinding around cover, idempotent commits, historical rosters, weekly schedule coverage, retirement replacement, battle royale placements and standardized equipment, and compressed save/replay recovery.
- Production build and standalone HTML packaging: passed. Vite reports a bundle-size advisory because the portable application includes the management interface and embedded simulation worker; this does not prevent the build.
- Ten complete seasons: **7,804 archived matches**, **695 total player records**, **10 recorded world champions**, approximately **12 minutes 16 seconds** on this machine under concurrent development work. After every season, the check independently summed all archived player outcomes and compared them with career totals, validated rosters, checked archive retention, and reconstructed the first archived match. All assertions passed.

The original ten-season results are preserved in `season-check-v201-decade.json`. Runtime varies with hardware, browser, world state, and other applications.

## Browser checks

The self-contained file opened successfully in Chrome and ran its embedded worker without a web server. Checked the overview, match center, paired extraction comparison, tactical playback, pause control, and persistence of an existing four-week league after reload. The comparison displayed different outcomes for the two rules from the same starting input. The new viewer displayed the match clock, live field standings, map action, and extraction scoring explanations.

Browser testing also identified and prompted fixes for paused camera redraw, map-edge framing, label clutter, the original management screen's disconnected survival statistics, and excessive decimal precision in prestige displays. These fixes are included in the final build; not every retained management action has been manually exercised.

## Balance observations and limits

A 20-seed sample after combat and retreat tuning produced 96 total open-format extractions versus 77 scarce-format extractions, across 360 player deployments per format. Average duration was about 136 versus 246 seconds. This is a small trial from one generated roster, not proof of balanced competition. Some single paired trials will show different or similar outcomes.

The match engine and history have measurable consistency checks. Enjoyment, tactical variety, economic balance, and broadcast pacing still require sustained human playtesting. See README.md for features that remain simplified or are not connected to the new simulator yet.

## Team-logo update — 3 November 2026

Matched all 100 professional organizations by name, avoiding shared-abbreviation collisions. Verified 43 academy aliases and documented 17 independent junior teams with no supplied logo. All 153 copied source files match their originals by SHA-256. All 100 selected images decoded successfully in Chrome; the updated standalone game displayed the saved league's Lotus Knights crest. TypeScript checking and production/portable builds passed. The final standings-screen inspection ended when the computer-use tool could not confidently determine the active browser URL, so no further browser actions were taken.

## Team-color update — 3 November 2026

Added 100 professional palettes, inherited academy colors, and stable provisional colors for independent juniors. Focused tests cover three distinct colors per club, academy inheritance, abbreviation collisions, automatic alternative selection, stable ordering, and readable colors plus unique squad numbers in a 20-team monochrome field. TypeScript and portable build were checked. Simulation and archived match data are unchanged.

## Arena and zone update — 3 November 2026

Engine 2.1.0: TypeScript and portable production build passed. All 16 automated checks passed, including reachable building interiors and exits on all four arenas; wall line-of-sight blocking; valid recorded movement; random weekly arena draws; seeded, nested zone forecasts ending on walkable ground; and legacy 2.0.1 replay reconstruction. A full season completed in 207 seconds with 783 archived matches and champion XSET. Career totals reconciled, rosters validated, and the first match reconstructed after the offseason. Results: season-check-v210.json. The earlier ten-season 2.0.1 report is preserved separately in season-check-v201-decade.json. The new larger maps cost more simulation time than the old arena.

The computer-use tool stopped because it could not reliably identify the active browser URL. No further browser actions were attempted; the final visual layout has not been inspected in-browser.

## Role-icon update — 3 November 2026

Added the six supplied designs to tactical markers, the role legend, followed-player panel, athlete lists and profiles, team rosters, and transfer cards. Map symbols use assigned match colors, including clash alternatives. Original PNGs are unchanged and embedded in the standalone HTML. A pixel-level check decoded all six sources and ran the production opacity function: every image has a nonempty foreground with clear outer transparency, including the opaque checkerboard Bandage source. Hashes, crop bounds, and embedding checks are recorded in role-icon-validation.json.

TypeScript checking, all 16 existing regression checks, and the production/portable build passed. The simulation engine remains 2.1.0. Browser inspection returned inconsistent window information and did not reliably switch to the game tab; the final icon layout has not been verified in the running browser.

## Team-logo marker bubbles — 3 November 2026

Replaced the tactical player squad numbers with circular team crests. Crests keep their original colors and aspect ratio, use a light backing for dark artwork where required, and retain a readable 18-pixel bubble across camera zoom levels. Logos preload and cache once, then redraw even when paused. Missing artwork falls back to team initials. Clicking the bubble follows its player. Removed squad-number references from the match scoreboard and legend. TypeScript and production/portable build passed. This presentation change does not modify simulation or save data; final in-browser visual inspection was not performed.

## Squad tactics and IGL update — engine 2.2.0

All 24 automated checks passed, including eight focused tactical checks for quality-scaled calls and formations, style-dependent engagement, line-of-sight contact memory, shared focus targets, backup leadership, runner/rescue assignments, early zone rotation, and 2.1.0 archive reconstruction. Existing geometry, scoring, loot ownership, scheduling, save, and watched/fast parity checks also passed. TypeScript and production/portable build were checked.

The six-style comparison uses a preserved roster/loadout fixture (tactics-check-input.json) and six seeds per style; detailed results are in tactics-check-v220.json and summarized in TACTICAL-AI.md. This is a behavior sample, not a balance certification. A 20-squad battle royale sample completed in about eight seconds under concurrent validation work. The new leadership controls and viewer presentation have not been manually verified in-browser.

Full-season validation completed: **784 archived matches**, world champion **Pioneers**, **512 player records**, about **485 seconds** including weekly checkpoint saves. The offseason completed, all career totals reconciled against the archive, rosters validated, and the first archived match reconstructed with its original checksum. Results: season-check-v220.json. The earlier interrupted run produced no final report; these figures are from the completed restart.

Browser inspection was attempted again but returned a game accessibility tree paired with an unrelated document screenshot. No further browser input was attempted. Final visual inspection remains unverified.

## Tactical execution and theme restoration — 2.3.0

All 31 automated checks passed. A completed full season archived **785 matches**, champion **FearX**, and **512 player records** in about **771 seconds**, including checkpoint writes. Career/archive totals, rosters, offseason, and first replay reconciliation passed. Results: season-check-v230.json. Historical six-style samples are preserved in tactics-check-v220.json and tactics-check-v230.json. These reports do not validate later engines.

## Fullscreen and perception — 2.4.0, 6 November 2026

All **39 automated checks** passed, including awareness scans, facing/cover visibility, contact isolation, third-party commitment, solo hiding/recovery/rescue, close fights, physical separation, legacy replay fixtures, scoring, equipment, weekly scheduling, battle royale and save recovery. TypeScript and portable production build passed. After a distance-before-LOS performance improvement, all eight focused perception tests passed again. A 20-squad royale sample completed in about 29.8 seconds under concurrent work. No full-season 2.4.0 run was performed.

Chrome successfully loaded the existing Season 2 league (891 archived matches) and its saved Deep Velvet Nocturne theme. An unsaved exhibition visibly verified fullscreen playback, fitted controls/standings, pause, player selection, and the sensory overlay. The Escape action was sent, but the subsequent session reset prevented confirming the return to windowed mode. League results were unchanged.

## Sound and three-seat extraction — 2.5.0, 6 November 2026

The full **44-test** suite passed. An additional end-to-end final-extraction test was then added; all **six extraction tests** passed, bringing the validated set to **45 checks**. TypeScript and production/portable build passed. Tests cover stationary silence, moving footsteps, omnidirectional gunfire through cover, sound expiry, regional alarm recipients, tactical interception without enemy tracking, capacity enforcement, immediate closed-site rerouting, seeded central final pads on every arena, and the frozen 2.4.0 replay checksum (e3214a88).

The preserved final-extraction fixture fills all nine main seats and all three final seats. The match ends at **191.5 seconds**, exactly on the twelfth departure; surviving stranded players are eliminated at that timestamp, all unsecured items are lost, no later actions occur, and watched/fast checksums match. This is a targeted scenario with cautious callers and reduced aim to exercise the complete extraction lifecycle, not a balance sample. The full suite also covers weekly scheduling, battle royale, offseason, scoring, geometry, and compressed saves. No full-season 2.5.0 run was performed.

The 2.5.0 browser check was stopped by the computer-use tool because it could not determine the active browser URL reliably. No further browser interaction was attempted. The new extraction seat board, regional shading, and revised rules text were built and type-checked, but were not visually verified in the running browser. Fullscreen and the perception overlay were visually verified on 2.4.0 as described above.

## Shields, health and healing — 2.6.0, 14 December 2026

All **51 automated checks** passed, including five new health checks: frozen 2.5.0 replay reconstruction, heal priorities and caps (a cell on a 70-shield athlete stops at 70; tier-5 armour gives 100), no restoration of shield or health anywhere in recorded frames without an item, medic, Sentinel or revive at that moment, crack events, and death-box supplies. TypeScript check passed. The preserved final-extraction fixture still validates the 2.5.0 engine; the 2.6.0 lifecycle check uses the same input with seed 7, because with the new rules the original seed ends in a four-squad standoff at the last open exit.

Same-input comparison, 60 exhibition matches from three generated leagues, saved to disk so both engines ran identical rosters (world generation is not seeded, so cross-run comparisons are otherwise unreliable):

| | 2.5.0 | 2.6.0 |
|---|---:|---:|
| Matches that filled all 12 seats | 14 | 22 |
| Matches that hit the 6:00 deadline | 43 | 36 |
| Extractions per match | 9.1 | 9.8 |
| Players stranded per match | 5.0 | 4.2 |
| Kills per match | 3.9 | 4.1 |
| Share of points from kills | 10% | 10% |
| Shield cracks per match | — | 11.4 |
| Heal uses per match | — | 33.9 |

Removing regeneration changed the survival economy but not combat's weight in scoring: heals replace regeneration, and time-to-down and fight frequency are unchanged. Typed weapons, abilities and fight-selection changes are expected to carry that. Not verified in a browser.

## Strategy layer, ALGS-style ring and fight movement — 2.7.0, 14 December 2026

All **59 automated checks** passed, including seven new strategy checks:
- frozen 2.6.0 extraction and royale replays reconstruct exactly;
- rings are nested and seeded, damage escalates, and every ring ends with a final close;
- squads only learn the next ring, and only Recon players read beacons;
- strongholds cover every structure;
- royales are decided by fights, with ring calls, champion calls and throttled push calls;
- a committed push downs a player in a median of 2–9 seconds;
- players reposition during gunfights.

Style unit tests run with survival caution off, so they still isolate style logic. Push is accepted wherever a test expects a committed engagement. TypeScript and the production build passed. The royale broadcast was checked in Chrome: future rings, final-ring marker, callout banner and feed.

**Battle royale, 20 squads, six seeds, the same seeds for both engines** (squads alive):

| | 2:00 | 4:00 | 6:00 | 7:00 | 8:00 | 9:00 | Zone deaths | Winner left standing |
|---|---|---|---|---|---|---|---|---|
| 2.6.0 | 20 | 19–20 | 18–20 | 18–19 | 15–19 | 13–16 | 8–15 | 3 of 6 |
| 2.7.0 | 20 | 16–20 | 12–17 | 8–13 | 3–6 | 1–3 | 1–4 | 6 of 6 |

Committed pushes in 2.7.0 downed a player in a median 5.5 s (25th–75th percentile 2.5–9.5 s; 214 downs).

**Extraction, 60 saved matches from three leagues, identical inputs:**

| | 2.6.0 | 2.7.0 |
|---|---:|---:|
| Matches that filled all 12 seats | 22 | 27 |
| Matches that hit the 6:00 deadline | 36 | 9 |
| Extractions per match | 9.8 | 10.5 |
| Players stranded per match | 4.2 | 0.9 |
| Kills per match | 4.1 | 6.6 |
| Share of points from kills | 10% | 14% |
| Median seconds to down a player | 20.5 | 8.5 |

Extraction rules are unchanged; only squad behaviour differs. The squads alive at the final ring vary from 1 to 6 across seeds; most finals are 2–4 squads. These are behaviour samples from generated rosters, not balance certification.

Full-season validation on 2.7.0 completed: **787 archived matches**, playoffs and finals ran through, world champion **Talon Esports**, **512 player records**, about **480 seconds**. Career and archive totals reconciled, rosters validated, and the first archived match reconstructed.
