# Cook Burgers (Roblox)
- `src/` = the game. `shared` both sides, `server` rules and saving, `client` screens, sounds, moves.
- `lune run tools/place.luau` builds `build/CookBurgers.rbxl` (map + every script in one file).
- `tools/sim.luau` is a pretend Roblox. Run `t_play`, `t_hack`, `t_full`, `t_file` before sending a build.
- `tools/t_shots.luau` + `tools/gui.js` draw pictures of the real screens.
- Passes, products, codes and helpers: `src/shared/Config.luau`.
