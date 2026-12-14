# Player role icons

The six supplied PNGs are preserved unchanged in assets/role-icons. Duplicate attachments were counted once.

| Role | Design | Original file |
| --- | --- | --- |
| Assault | Forward arrow | file_00000000bec881f4b8c0d348ec469bbd.png |
| Recon | Eye | file_000000007fd481f49c0d92c5c296cb46.png |
| Assassin | Dagger | file_0000000024908246b4c41f2fddb8258d.png |
| Bandage | Stencil medical cross | file_000000008090820cbff6dff815042b12.png |
| Glitch | Split lightning bolt | file_000000002df881f4bd951a850bca6144.png |
| Sentinel | Armored shield | file_000000006804820aa2b26e6496abffc7.png |

## In the game

- Tactical player markers and the followed-player panel use each squad's assigned match color, including secondary and third colors when needed.
- Small team-logo bubbles, health/shield bars, downed indicators, objective rings, and extraction progress remain separate from the role symbol.
- A six-role legend appears beneath the camera controls.
- Athlete lists, profiles, team rosters, and transfer cards show the same role designs. Dark team colors get a light backing in management panels.
- Icons stay upright and use a bounded screen size as the camera zooms.

## Rendering and portability

The Bandage source contains an opaque checkerboard. The renderer derives its transparency from brightness; the other five use their existing alpha channel with faint export noise removed. Shapes are centered in square masks without distortion. Source files are not modified. Masks and tinted sprites are cached, and a loading or unknown-role fallback displays role letters. Loading also redraws a paused match.

All six source images are embedded in the portable HTML. No internet or separate image folder is required to play. No league-save migration or simulation change is involved.
