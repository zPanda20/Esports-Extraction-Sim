# Extraction — World Circuit

Run a 160-team esports league, watch tactical matches, and follow players across seasons. The game runs in your browser and saves your league on the device you play on.

## Run from source

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the address printed by Vite. The default development address is `http://localhost:3000`. No account, API key, or database server is required.

For a static host such as GitHub Pages, run `npm run build` and serve the contents of `dist/`. This repository publishes automatically: `.github/workflows/deploy-pages.yml` builds and deploys the game on every push to `main`. In the repository's **Settings → Pages**, **Source** must be set to **GitHub Actions**; "Deploy from a branch" serves the unbuilt source and shows a blank page. Relative asset paths support project subdirectories. Run `npm run preview` to try the production build locally. For a single offline file, run `npm run portable`. Both build outputs are generated locally and excluded from Git.

## Local saves

The browser stores your current league and one previous save in IndexedDB. No league data goes to GitHub or a game server. Wait for **Saved on this device** before closing the tab. Private browsing and clearing site data can discard local progress.

To move a league between devices, browser profiles, or sites, use **League settings → Export complete league** in the original game. Then open the destination game and choose **League settings → Import league save**. Import replaces the active league at that location. An offline HTML file, the development server, and a hosted site each have separate storage. Moving to a hosted site does not copy an existing offline save automatically.

## Play

For offline play, double-click the generated **Play Extraction.html** and open it in Chrome or Edge. Keep using the same browser and file location for your saved universe.

1. Open **Match center**, choose an arena, and select **Watch extraction**.
2. Exhibitions use the new three-seat extraction rules without changing your league.
3. Use **Broadcast**, click a player to follow them, or choose **Free camera** and drag/scroll the map. Pause, seek, restart, and change speed with the controls beneath the map. **Fullscreen** expands the match to your display; press Escape or **Exit fullscreen** to return. Select a player and enable **Show perception** to inspect their cover-blocked sight cone, smaller hearing circle, and currently perceived opponents.
4. Return to the overview to advance a week, run playoffs, or simulate seasons and decades. A long simulation shows progress and can be cancelled; cancellation discards that unfinished batch.
5. Use **League settings → Export complete league** for a portable backup. Saves are automatic and compressed. **Restore previous save** restores the preceding saved state.

## What changed

- **Engine 2.7.0 — strategy, fights and broadcast moments.**
  - *Battle royale ring:* seven rings hold, then close, with escalating zone damage and a final close. Squads only know the current ring and the next one. A Recon can scan one of eight survey beacons to learn the ring after next. The broadcast shows every future ring (dotted) and the final ring, which only viewers can see.
  - *Squad strategy:* squads draft their own landing spot, then claim holdable ground (each structure and dense cover cluster holds one squad), like the prioritised tasks with capacity limits in Halo 3's objective system. Controller, Protector and Pathfinder callers play zone and rotate early. Aggressor and Opportunist callers play the edge and arrive late. Adaptive callers do either. Placement makes early fights costly, so squads take only clear advantages until the late rings. They assume unseen squad members are nearby unless they saw them fall.
  - *Fights:* players peek from cover, duck when hurt, hop to fresh angles and strafe. Squads push on a knock, two cracked shields, a clear edge, or when the ring or the clock forces them. A failed push falls back to trading. Range sets lethality: long trades stay slow, while a push at close range downs a player in about 4–9 seconds.
  - *Extraction:* the rules are unchanged. Squads value escape over eliminations, reroute when an exit is contested, and force the fight as seats and time run out instead of standing off until the deadline.
  - *Broadcast:* feed callouts and an on-map banner mark pushes, third parties, squad wipes, double and triple knocks, beacon reads, ring warnings, standoffs, the final ring and the champions. The director camera cuts to them.
  - Archived 2.6.0 matches replay with their frozen engine.
- **Engine 2.6.0 — shields, health and healing.** Shields and health are separate pools and no longer regenerate on their own. Armour sets maximum shield (60 at tier 1 up to 100 at tier 5); every restoration stops at that maximum. Athletes carry shield cells (+25 shield, 3 s), shield batteries (full shield, 5 s), syringes (+25 health, 5 s) and med kits (full health, 8 s). The backpack tier decides the starting kit and how many items fit (6 to 14). Healing slows movement, stops firing and is spent only when it completes. Medical supplies sit beside every equipment cache, and eliminated athletes leave their unused heals where they fell. Breaking a shield is announced as a crack; called targets favour cracked opponents, and a cracked athlete with shield heals backs into cover while still facing the threat, then recharges out of sight. Medic and Sentinel abilities remain, now capped at each athlete's own maximum. Archived 2.5.0 matches replay with their frozen engine.
- The original seven interface palettes are restored through the top-bar **Theme** selector, together with bold monospaced headings, heavier borders, and square panels. The current management layout remains. Theme choices persist in league saves; the tactical map keeps its terrain and team colors.
- Calling styles now drive distinct firing ranges, silent setup, opportunistic engagement, bypass routes, and carrier escorts. Quality affects assembly, opening-shot coordination, cover choice, support distance, and reaction to the zone. New matches use engine 2.5.0; old replays preserve their original behavior.
- Players see through a forward 110-degree field of view, blocked by walls and cover. Footsteps are heard at much shorter range through cover; standing still is silent. Gunfire is heard in all directions through cover at sight range. Awareness controls how frequently they check their surroundings; unseen enemies leave only an expiring last-known position. Facing arrows make actual looking direction visible.
- Aggressive squads pursue nearby contacts; cautious squads use cover and selective engagements, with immediate defense against close, exposed opponents. Third-party calls wait for observed damage or casualties in rival fights before joining. A lone survivor takes viable duels or forced fights, otherwise hides, waits for pursuit to clear, recovers, and attempts a safe revive. Opposing players are physically separated.

- Squads follow shared tactical plans led by distinct in-game leaders. Choose a captain and calling style in a team’s Roster tab. Better decision-making, teamwork, and chemistry improve coordination; the viewer shows current calls and assignments. See TACTICAL-AI.md.

- Six custom role icons appear on the tactical map and management screens. Match icons follow each squad's primary, secondary, or third match color; the legend identifies every role.

- One seeded simulation produces movement, combat, scoring, equipment outcomes, and match records. Fast simulation and watched matches use the same engine.
- Players move around physical cover, acquire targets with line of sight, fire, retreat, escort carriers, revive teammates, and attempt timed extractions. Their attributes and roles affect those decisions and encounters.
- The map displays continuous movement between half-second simulation frames. An automatic director follows recent action; free camera and player following provide alternatives.
- Objectives, extraction seats, and equipment have separate purposes. The viewer explains the scoring, identifies carriers, shows selected players' equipment, and presents a final equipment ledger.
- Historical matches retain their original rosters, attributes, equipment, seed, rules, and engine version. Replay reconstruction checks its result against the original checksum. Engines 2.0.0, 2.0.1, 2.1.0, 2.2.0, 2.3.0, and 2.4.0 are included for saves created during this overhaul.
- Seasons preserve champions, player statistics, team stints, trophies, rivalries, and match archives. Players develop, age, retire, and are replaced. Records remain after retirement.
- The existing team, player, and transfer management tools are retained and connected to the new league. Survival statistics and match inspection read the new archive.

## The prototype sport

Regular-season lobbies normally contain six squads of three; the final professional lobby each week contains four squads. All 160 teams play once per week. The season has splits of 12, 10, and 6 weeks.

| Action | Points |
|---|---:|
| Eliminate an opponent | 1 |
| Extract a player | 3 |
| Extract an objective | 5 |

Two objectives, equipment caches and medical supplies are placed across the selected extraction arena, including inside enterable buildings. Main exits open at 1:10, 1:45, and 2:20. Each has **three seats total**, shared across all teams, and permanently closes after its third completed departure. A departure requires seven uninterrupted seconds without nearby perceived, exposed opponents or recent incoming fire.

When all three main sites close, **one final three-seat exit** opens at a seeded, reachable location near the map centre. Its coordinates are public. Its third departure immediately ends the match: every remaining active or downed player is eliminated, and all unsecured loot is lost. If seats remain unused, the existing six-minute deadline ends the match instead. Permits are no longer required. These rules apply to new matches in existing and new leagues; archived matches retain their original rules.

Calling extraction sounds an alarm throughout that site's geographic third, defined by the closest of the three main sites. The final exit uses the region containing its location. The viewer shows those region boundaries, highlights an alerted region, and displays seats and closures on the map and sidebar. An alarm reveals the extraction site, not continuous tracking of the callers. Teams can intercept, defend, or reroute as seats fill.

Carrying equipment is not the same as securing it. Death drops carried items; extraction transfers equipment into the carrier's team vault. Teams equip their available vault gear in future regular-season matches. Missing slots receive basic service gear. Vaults hold up to 45 items; excess is sold at 300 per tier. Championship loadouts are standardized and do not consume regular-season equipment.

Playoffs use battle royale survival and placement points. The top 20 teams qualify in splits one and three. Split two starts with 40 teams in two semifinal groups. Finals require reaching 50 points and then winning a subsequent match. The split-three winner becomes world champion.

## Maps and the zone

**Meridian Station** (1600 × 1100), **Verdant Array** (1800 × 1200), and **Ember Foundry** (1600 × 1200) form the extraction rotation. Each regular-season week draws an arena at random from the world seed. Every lobby shares that week's draw for fairness. Repeated draws are possible. The original map and engines remain available for historical replays.

**Horizon Reach** (4800 × 3200) is always the battle royale arena: sixteen times the original map's area, with 24 enterable structures and 144 additional pieces of cover, including interior consoles. From engine 2.7.0 it uses seven rings and a final close over about ten minutes. Squads see the current and next ring only; survey beacons reveal one more.

All new buildings have open interior floors and four doorways. Walls and cover block movement and shots. Objectives and caches encourage entering structures; navigation routes through actual openings. The original layouts use a sci-fi frontier aesthetic: biotech halls, abandoned industry, hazard colors, basalt fields, and bright wayfinding. They do not reproduce maps or art from Marathon or Apex.

The royale closing destination is selected randomly on walkable ground for each match and is public from deployment. Squads rotate toward announced safe areas and prioritize escaping the active zone. The viewer shows the current zone, dashed next circle, final destination crosshair, and closure countdown. Six phases alternate holds and contraction; circles remain nested while their centers move toward the final location.

Use **Match center** to choose an extraction arena for exhibitions or **Watch Horizon Reach · Battle royale** to preview the large map. These previews do not advance your league. **Whole map** resets the view; scroll to zoom up to 8×, drag to pan, or follow a player.

## Current scope

This is the first playable overhaul, with three extraction arenas, a dedicated large battle royale map, and a tactical broadcast presentation. It is ready for playtesting, not a claim that the sport's balance is final.

Class abilities are simplified. The engine uses one weapon, armor, and backpack per player; secondary weapons and some retained management fields, such as individual class mastery, sponsor requirements, and injuries, do not yet have full simulation effects. Tactical preferences and team chemistry now influence leadership and squad coordination. The original interface palettes and terminal-inspired styling now also apply to the new application shell. Commentary is an event feed with optional sound cues, not voiced commentary or 3D cameras.

Initial world generation uses the existing random content generator. Individual archived matches are reproducible from their saved inputs; the world seed alone does not recreate an entire starting universe. Legacy imports preserve their earlier totals, but cannot reconstruct matches whose original inputs were never saved.

The extraction rule lab has been replaced by the agreed three-seat sport. Computer-controlled decision making, extraction timing, and the long-term economy will benefit from further playtesting.

## Team logos

The supplied crests are now included for all 100 professional teams. The 43 affiliated academies use their parent club's crest. The 17 independent junior teams without supplied logos retain their initials badges. See TEAM-LOGOS.md for the full mapping and missing-team list.

Logos appear in standings, team profiles, the overview leader card, match cards, replay standings, results, and season champions. Existing saves resolve logos automatically by team name. All 153 supplied files, including alternate versions, are preserved unchanged in assets/team-logos; selected images are embedded in the standalone HTML for offline play. Dark marks receive a light backing where needed for visibility.

Run npm run logos after changing assets/team-logo-map.json, then npm run portable to rebuild the playable file.

## Team colors

Team profiles and the overview show primary, secondary, and third swatches. The tactical broadcast chooses alternatives when colors clash and labels the selected color in its scoreboard. Small logo bubbles beside player icons connect map markers to team crests in the scoreboard. See TEAM-COLORS.md for the palettes. Existing saves use the new schemes automatically.

## Development

Use these commands to check the source and build the offline edition.

```sh
npm run lint
npm test
npm run portable
```

`npm run portable` rebuilds the self-contained HTML. The simulation worker is embedded, so the playable file does not depend on a running server. `npm run check:decade` exercises ten complete seasons, playoff progression, retirements, roster validation, archived replay reconstruction, and reconciliation of cumulative career totals.

See **ARCHITECTURE.md** for the code layout and **VALIDATION.md** for the checks performed on this delivery.
