# Squad tactics and in-game leaders — engine 2.5.0

## What changes in a match

Squads now keep a shared plan instead of having each athlete independently chase the nearest item or opponent. Plans include gearing up, recovering objectives, extracting, contesting departures, rotating, holding ground, ambushing, engaging, disengaging, regrouping, and rescuing teammates.

Calls consider squad health and shields, the athletes available locally, visible enemy health, carried loot, extraction timing, travel distance, separation, and the public zone forecast. Aggression influences whether an evenly matched fight is worth starting. Numerical disadvantage, injuries, and valuable cargo encourage retreat. Opportunists look for wounded opponents and evidence of rival squads already fighting.

A runner takes the objective or permit while teammates escort. Medics stay farther back in fights; a single rescuer is assigned while other players cover. Coordinated squads focus a reported target, use different firing positions, and give Assassins flanking approaches. Regroup calls close gaps. Travel can detour around reported threats. Combat and retreat positions score nearby physical cover. Retreat calls persist for several seconds to reduce rapid changes of direction.

## Quality matters

Calling quality derives from decision-making, teamwork, experience, and a small stable individual aptitude difference. Coordination also considers squad decision-making, teamwork, and team chemistry. Better squads reconsider plans faster, share a new contact sooner, retain useful sighting memory longer, assess fights with less error, hold tighter formations, and coordinate focus fire and flanks more consistently. Individual decision-making also changes reaction time on acquiring a new opponent. Aim and movement retain their physical effects.

A stronger caller is not guaranteed to win. Position, equipment, role composition, opponents, and seeded combat outcomes still matter. Weak squads retain basic objectives and survival behavior.

## Leader identities

| Style | Tendencies |
| --- | --- |
| Aggressor | Pressure, earlier commitment, closer fights, greater risk tolerance |
| Controller | Cover, safe ground, crossfires, deliberate ambush setup |
| Opportunist | Wounded or isolated opponents, third-party openings, flanks |
| Pathfinder | Earlier zone rotations, safer approaches, wider flanks |
| Protector | Earlier banking, carrier protection, conservative fight selection |
| Adaptive | Balanced priorities as the situation changes |

Older players already have a stable derived calling style based on their identity, personality, and preferred tactic. Their ratings evolve with their existing attributes and experience. No save reset is necessary.

Under Teams & standings, open a team and its Roster tab. The In-game leadership panel lets you select an active captain and their calling style. Automatic selection chooses the strongest available caller. A captain who is transferred, benched, or retired is automatically replaced for subsequent matches. When a caller is downed, eliminated, or extracted during a match, an active teammate takes over and coordination is temporarily reduced.

Changing a calling style edits that athlete, so the choice follows them if they transfer. It applies to future matches. Archived matches retain their original inputs and leadership snapshots.

## Watching decisions

Field standings show the current caller and squad plan. Following a player shows their assignment and the call's reason. Style names and coordination percentages are kept out of the default match view; actual movement and shot timing carry the distinction. With labels enabled, the squad's plan destination is marked on the map. The event feed includes calls for the selected player's squad. Squad plans and positions come from the simulation; the viewer does not invent tactical movement.

## Information limits

The squad director learns opponents through an active teammate's perception. Sight reaches 225 map units (275 for Recon), within a forward 110-degree cone and blocked by walls or cover. Moving players emit footsteps heard within 55 units in every direction, even through cover. Stationary players are silent unless they fire. Gunfire is heard at the listener’s sight range (225, or 275 for Recon) regardless of direction or cover. Sound observations last one simulation step; remembered reports still expire normally. A heard opponent must still be faced and unobstructed before a shot can be fired. Awareness controls surrounding checks, from roughly every 7.5 seconds at zero to every 2 seconds at 100. Older saves derive a stable awareness rating; newly generated athletes store it explicitly.

Initial contact sharing has a quality-scaled delay. Memory expires, and an unseen enemy does not continue updating its position, health, status, or combat activity. Opposing aim and decision ratings are not used to calculate fight strength. Opening objective sites and caches are treated as public information; claimed loot and subsequent drops require observation. The zone forecast is public to all squads. The broadcast still shows the whole field for spectators; its optional selected-player perception overlay shows that player's actual sensory limits.

This remains a tactical sports simulation. There is no learned AI, full fog-of-war interface, grenade physics, or multi-level building model. The small style sample is a behavioral comparison, not proof of competitive balance. Large battle royale simulations now do more tactical work; speed depends on hardware and the number of survivors.

## Compatibility and checks

New matches use engine 2.5.0. Engines 2.0.0, 2.0.1, 2.1.0, 2.2.0, 2.3.0, and 2.4.0 are retained for historical replay reconstruction, with checksum verification. Watched and fast simulations use the same tactical engine.

Focused checks exercise style-dependent commitments, quality scaling, line-of-sight intelligence and memory, shared targeting, captain replacement, rescue/runner assignments, early zone rotation, automatic leader fallback, and archived replay compatibility. Existing checks cover movement geometry, scoring, loot ownership, scheduling, and save recovery. See VALIDATION.md for final results.

## What to watch for in new matches

- Aggressor squads prioritize eliminating nearby perceived opponents, closing to shorter firing ranges even when a cautious caller would retreat. The lone-survivor safety rules take precedence when only one teammate remains active.
- Controllers move into separate firing lanes before opening. They hold ground and refuse unfavorable fights rather than walking directly into enemy positions.
- Opportunists stand off from healthy, evenly matched squads; observed damage, isolation, or fighting between rivals gives them an opening.
- Pathfinders bypass even fights to continue objectives and take earlier rotations, with wider flank approaches.
- Protectors prioritize an objective extraction and assign teammates to positions near the moving carrier. They refuse costly fights and withdraw when threatened.
- Adaptive callers choose closer pressure when clearly ahead, or longer-range coordinated engagements otherwise, alongside the shared rescue, banking, and rotation priorities.

Higher coordination means a larger fraction of teammates must assemble before a patient opening; weaker callers release their players in staggered order. Fast forward players in organized squads wait for nearby support on long approaches. Cover preference, route clearance, flank width, and decision pace also scale with the profile. These change movement and timing, not hidden damage bonuses.

An engagement setup waits at most roughly 8–16 seconds before committing. Incoming fire or point-blank defense can break fire discipline. Captains still use imperfect reported information, and a backup can have a different style. Early extraction and avoidance can produce quiet matches when a whole field shares a cautious style. Balance and entertainment value require broader mixed-style playtesting.

## Recorded style sample — 2.3.0

Six extraction seeds per style, using the same saved roster/loadout input. All six initial captains are set to the tested style; backup callers retain their own identities. There are 108 player deployments per style. This is a homogeneous-field comparison, not a ranking or a prediction for mixed-style league play.

| Style | Eliminations | Extractions | Objectives banked |
| --- | ---: | ---: | ---: |
| Aggressor | 40 | 68 | 11 |
| Controller | 11 | 86 | 11 |
| Opportunist | 10 | 93 | 11 |
| Pathfinder | 2 | 106 | 12 |
| Protector | 1 | 107 | 12 |
| Adaptive | 4 | 92 | 12 |

This is a historical 2.3.0 sample, preserved in tactics-check-v230.json. It does not measure the newer perception rules. The earlier sample is preserved in tactics-check-v220.json. scripts/tactics-check.ts uses the preserved tactics-check-input.json fixture.

## Close encounters, third parties, and solo survival (2.4.0)

Unobstructed contacts within 60 units trigger immediate fighting, including for cautious styles. Hearing does not permit shooting through walls. Collision resolution keeps rivals and teammates physically separated instead of stacking on one location.

A squad can spot two rival teams near one another and hold at a covered standoff. It tracks only observed participants: disappearance alone is not evidence of a casualty. An observed down or substantial damage creates the third-party opening. Aggressors have less patience; other styles can wait longer. Once committed, a healthy squad continues pressure against the surviving opposition instead of cancelling merely because it has started firing itself.

A lone active survivor accepts a viable one-on-one, or fights when the final circle or lack of reachable hiding cover forces the issue. Otherwise they seek cover that blocks every perceived nearby opponent. They wait for five seconds without perceived pursuit before recovery or rescue. From engine 2.6.0 recovery means using carried healing items, so a survivor with nothing useful to use goes straight to the rescue or objective instead of waiting. Critical health is healed before a revive, while a viable survivor prioritizes a downed teammate. Rescue still depends on the teammate being alive and reachable. These are match decisions, not viewer-only animations.

Fullscreen keeps playback and camera controls available alongside a scrolling standings panel. Facing arrows follow recorded player orientation. Select a player, then enable Show perception: the green sight cone clips against cover, the blue hearing circle ignores cover, and white rings identify currently perceived opponents. Historical replays without sensory frames cannot display this overlay.

## Limited seats and extraction interception (2.5.0)

Every new extraction match uses three seats at each main site and a final central site after all main sites fill. The final site's third departure ends the match immediately. Site availability and the final coordinates are public. Callers exclude closed sites, prefer exits with room for the squad, and reconsider immediately on closure. The final exit takes priority over ordinary looting.

Extraction alarms are delivered only to squads with an active teammate inside the source site's region when the call begins. Regions are the three nearest-main-site areas, shown on the tactical map; a final alarm uses the region containing the final pad. Alarms identify the site, with a short-lived report, without inserting omniscient enemy contacts. Healthy groups often abandon ordinary objectives to contest a heard extraction; aggressors always consider the interception, while cargo protection, poor health, solo safety and known unfavorable odds can discourage it. A squad arriving at an already closed site reroutes immediately. Approaching gunfire can also reveal combat through walls and behind the listener, creating third-party opportunities.

The main opening schedule and seven-second channel remain. The six-minute deadline remains a fallback if sites never fill. Successful departures consume seats atomically in deterministic simulation order: competing players cannot overfill a site in the same tick. Interrupted channels consume no seat, and progress cannot transfer between sites.
