# Handoff: the Dec 7–8 2026 push (v540 to v587)

Read this before picking up graphics, realism, load or frame-rate work on Corley's Island. It covers the 100-item
plan the owner approved on Dec 7, what shipped, where each item lives in the code, the PC test setup, the lessons
that cost real time, and what is still open. CLAUDE.md and the README's file table stay the rules and the map; this
is the history behind them.

## The plans

- Round one, items 1–50 (at v539): https://claude.ai/artifact/JjozQatvgG4zQiyAwZ1RU2. Load 1–13, frame rate 14–26,
  graphics 27–38, realism 39–50.
- Round two, items 51–100 (at v555): https://claude.ai/artifact/WmiQHTRjVrv1q6rn538dCJ. Load 51–63, frame rate
  64–76, graphics 77–88, realism 89–100.
- The work was split over four threads, one per group. Each item below gives its version, the file and the
  names to grep. Tuning keys are in `TUNE` (js/tune.js), Graphics rows in `GFX` and the options list (js/gfx.js).

## Testing on the owner's PC

- The owner's PC (RTX 3070 Ti, Windows, Chrome through Direct3D, ultrawide, High) is the only place that shows real
  freezes and shader stalls. The cloud's headless Chromium (SwiftShader) shows neither.
- Runs go through a Remote Control session on the owner's PC ("Corleys-PC"), driven by a separate thread ("Run load
  and tour test on PC"). Ask the coordinator to relay requests: a thread can't message the runner directly. The owner
  approved as many runs as needed (Dec 7).
- The test is the in-game tour: ☰ → Island tour test, or open the game with `?tourtest` (js/tourtest.js). It drives a
  fixed route with legs, a night leg on Main Street (`TOUR_NIGHTLEG`) and optional rain, then writes a row.
- Results land in Supabase project `fuel-model` (wcrsomethkjlfhhuurmh), table `island_tour_runs`: kind `load` rows are
  load reports (cover ms, `steps`, `sum`, `cold`, `shWait`), kind `tour*` rows are tours (`data->>'line'` summary,
  `rec.legs[]` with calls, tris, GPU parts `gp`, `rec.slow` slow frames named by cause, `rec.tri` triangles by kind).
- Runs must be hands-off: a runner polling the tab made 134 fake slow frames (row 404 vs 411). A hidden or covered
  Chrome window slows timers to 1/s and makes loads look 2x longer (row 402).
- Every frame over 0.2 s in a load and every frame over 33 ms in a tour is named. Read the row before calling a stall
  fixed. "Outside game code" with no shader count change has twice been many new buffers first drawn in one frame.

## Load (items 1–13, 51–63)

- v542: 1 crowd shadow freeze (main.js `warmShadows` copies side/alphaTest/map so the real depth program is built
  behind the cover); 3a slow first draws named (`warmWho`); 6 hidden tab keeps loading (start.js background pump).
- v545 (+ forge-studio v1.191): 2 Daylight building pictures packed as KTX2 (forgetown.js `bfTxPlug`, `bfTxKey`;
  forge-studio `building/tools/building_tex.mjs`, rerun after any building rebuild). `?bftex=0` turns it off.
- v547: 9 train pictures packed (tools/ktx_models.mjs), 12 load summary line (`loadSum`, `bhd_loadLast`), 13 the cover
  says when Chrome is rebuilding shaders.
- v548: 4/7 High/Ultra build only the lamps-lit shadow set (238 → 227 programs). v550: 11 first visit fetches the
  town's GLBs ahead (`bfAhead`).
- v556: 54 Family Island signs small until near (`famSignTick`), 55 worker/scans/cars' pictures packed, 60 load guard
  (release.py vs data/load-guard.json). v558: 61 early preloads, 59 next version's files fetched in play (`verAhead`,
  sw.js), 63 the cover shows your last view (`viewShotTick`, `#startLast`). v562: 53 townsfolk pictures packed
  (tools/ktx_people.mjs, townfolk.js `tfPack`; owner said yes).
- v569/v571/v577 (from PC load rows 399, 418): island machines' shaders warmed after the first pass, `loadHold` holds
  for far batches, building gaps shortened behind the cover (`bfGap`, `BF_GAP_LOAD`). PC warm load: 57 s (v536) → 22.8 s
  (v577, row 418), 0 freezes, 253 shaders.
- Closed: 5 explained (the quiet stretch was waiting on the town), 8 and 10 low value, 56 measured (unifying materials
  merges almost nothing), 57 (one script file: defeats the per-file device cache), 62 (lift the cover early: the owner
  chose a longer load over stutter on Nov 19). Low/Medium build a second lamp set (~400 shaders): normal.

## Frame rate (items 14–26, 64–76) and the PC tour fixes

- v544: 14 tour reports main thread and GPU ms, 25 night leg, 15 `bfJoin` (materials joined by vertex colour),
  22 `bfSeen` (insides only when a doorway or window is in view). v555: 23 `bfShellView` (only buildings in view),
  19 hoses far, 26 memory meter, 24 a resolution step that doesn't help is undone (`prTry`).
- v560: 64 triangles by kind in the tour, 67 slow frames named, 69 Graphics "Sharp at lower resolution" (TAA upscale,
  Off by default; the owner was asked to try 75%). v570: 75 holiday wreaths packed and culled (props.js `propPk`;
  give any prop kind with many copies a `pk`). v573: ~60 more tour timings (`TOUR_TIMED`, `TOUR_IN`).
- From PC tours (details in project memory "frame-rate-pc-tours"): v575 the graphics guard ignores hidden tabs
  (`tabSeen`); v578 resolution steered by GPU time (`gpuT`); v579 rain roof map redrawn less; v580 street reflection
  cubes made in the frame slot (`stBakeDraw`) and water steps spread over frames (`wtS`); v582 umbrellas and smoke in
  `warmList` (first-rain stall gone); v584 water surface normals from heights; v585 parked cars' shadows one mesh per
  kind (`tfParkShadow`); v586 far parked cars joined (`tfParkJoin`); v587 their first draws staggered.
- Result (rows 484/487/490, v587): 0 freezes, 59.6–59.9 FPS average, Main Street ~765 draws, main thread 14.4–15.4 ms,
  16–67 slow frames a tour.
- Closed: 16, 17, 18, 20, 21 (already in the game or no gain), 65, 66, 71, 72, 74, 76 (measured, not worth it).

## Graphics (items 27–38, 77–88)

- v540: 27 lake mirrors the shore by a screen-space trace (lake.js `lkTrace`), 30 Karis bloom. v543: 31 cloud
  afterglow, 33 wet film, 34 height blend, 36 specular AA, 37 contact shade, 38 grade by time of day, clouds ported
  from beach-simulator (storm.js `CL_GEN`). v554: 29 TAA on Ultra, 32 sun shafts and lamp beam cones (Ultra),
  28 Main Street's baked reflection (forgetown.js `stBake`, tools/bake_street.js: re-bake when Main Street changes).
- v559: 77 light that lands (js/pools.js, Graphics "Light on the ground", Tuning `lndK`), 78 wet streets mirror the
  street (rain.js `pudTrace`, Tuning `wetRef`), 87 close-up grain (materials.js `cdPatch`, Graphics "Close-up detail"),
  81 furniture and insides fade in (forgetown.js `lmOn` `uBfFade`, `bfFadeIn`, Tuning `bfFade`).
- v564: 82 road wear (mainland.js grime cells 7–9, suburbs.js `subRoadWear`), 86 a sky kind per day (storm.js `clDay`,
  Tuning `clDay`), 80 morning mist (post.js `mistTick`, Tuning `mist`), 83 photo mode (js/photo.js, F2; Save reads
  `toDataURL` in the frame just drawn, as the canvas keeps no copy). 85 was already there (room lighting, High).
- v574: 79 rooms behind far windows (js/farrooms.js `frPatch` on the town's glass, fades in by the fragment's distance
  from `TU.frNear` 45 m; at night a share lit from roomlights.js; Graphics "Rooms behind far windows", Tuning `frK`).
- v576: 88 Graphics row "Street lamp shadows" (`propLtSh`, props.js `propSpots`: Off / Nearest / Two nearest). High
  defaults to Off; Ultra keeps 2. PC test on Nearest (v579, rows 425/426): 85 s load with a shader rebuild, one 4.1 s
  freeze on Main Street at night outside game code. **Keep High Off** until a second warm load says otherwise.

## Realism (items 39–50, 89–100)

- v541: 39 seasons (js/season.js), 46 room-by-room house lights (js/roomlights.js), 47 wind by day (js/wind.js
  `DWIND`; dirt.js already owns a global `WIND`). v546: 48 wet sand, 45 leaves and grit (js/litter.js), 44 wet prints
  and tyre tracks (js/prints.js). v549: 49 washing (js/wash.js), 42 birds (js/birds.js). 43 faces were already there.
  v551: 40 frost and snow on the ground. v552: 50 realism check (js/realism.js `REAL_VIEWS`, docs/realism.html).
- v557: 90 holidays (js/holiday.js). v561: 93 chimney smoke, breath and steam (js/smoke.js). v563: 95 small life
  (js/critters.js). v565: 97 falling leaves (js/leaffall.js). v566: 96 sound by season (ambience.js `ambSeason`).
  v567: 98 shop hours (roomlights.js `rlBizTick`). v568: 94 the lake follows the weather (lake.js). v581: 99 town cars'
  lights and spray (js/carlights.js), 91 people dress for the day (js/dress.js, umbrellas), 100 four more realism
  views. v583: 92 snow that stays (js/snow.js, `snPatch` with a per-material uniform so no shader split).
- 89 weathering (was 41): done in Daylight's own Age setting and rebuilt on the owner's PC (forge-studio v1.192),
  since the cloud can't reach tiles.cruisin.cc. A plan redrawn by plan_buildings.mjs drops `age`: set it again.

## Continuity (v572)

- The owner asked "when I log in stuff is where it was". Ground, machines, loads, blocks, lawn, map edits, trees,
  stats, town memory and gas station days were already saved and synced. v572 opens a device with a saved worker where
  it left off (controls.js `startBack`, `site.back` from `bhd_rigs` `wk`); only a first visit starts at the marina.
  `?resume` does it on a test address. Not kept by design: loose clods, townsfolk/train/boat positions (they follow the
  clock), and the clock itself is per device.

## Still open

- **84** done (Dec 8, owner's yes): High has `fgUltra:2` (gfx.js), the two nearest townsfolk on their ultra mesh.
- **88**: High stays Off until a clean second warm PC load with lamp shadows on.
- **69** done (Dec 8, owner's yes before trying it): High defaults to `up:0.75` (TAA upscale). Watch the next PC
  tour's GPU ms and the owner's word on sharpness.
- **Snow** finished Dec 8: snow along branches and on needles (snow.js `snPatch` on `treeMats`, k 2 = thin-surface
  threshold), footprints and tyre tracks pressed into it (prints.js kinds 2/3, `prSnowy`, Tuning `printSnow`), drifts on
  buildings' lee walls (`snowDrifts`, from SOLIDS `foot:1`, DWIND, gaps at RM_DOORS, none on plough roads). Prints mesh,
  piles and drifts are in `warmList`. Townsfolk outdoors within 70 m leave prints too (`prFolk`, v589).
- **Frame rate**: Main Street's main thread is still ~15 ms of 16.7 (drawing ~10 ms, ~765 draws). The next real gain
  needs 200+ fewer draws or less work per draw; merging FX_MESH still things by material (~87 draws) is tangled with
  fixed.js's editor bookkeeping. ~35 fewer draws did not move the main thread (v585).
- Row 402 ended with 427 shaders on High (a second set at 64 s): cause unknown; watch the next reports' counts (~253).

## Lessons that cost time

- Anything that first shows mid-play (in some weather, at dusk, built while playing) goes in main.js `warmList` or has
  its first draws staggered (v582, v587). Many new buffers or shaders in one frame stall the PC for seconds.
- Anything that draws the scene by itself is called from the frame beside `postRender`, never from a tick (v580's
  street reflection was a 4 s freeze from dnTick).
- A define toggled on materials shared by everything makes the PC rebuild its shader cache (~3 min once): batch such
  changes and warn the owner. Changes limited to a few materials (the glass in v574) cost little.
- Run release.py with `TOWN_WAIT_MIN=25` here, keep ../forge-studio on origin/main (or its scene check 404s), never
  edit the working tree while it runs (its `commit -qam` picks edits up), and once it prints "vNNN released" check
  Vercel `list_deployments` for READY and `pkill -f release.py` (the cloud proxy blocks the site it polls).
- Headless: one play.js at a time; wait for `bf.lots` and `!loadHold()`; after a big shader rebuild SwiftShader shows a
  blank frame for 20–60 s; a test camera inside a fade-in distance shows nothing (79 cost an hour that way).

Project memory (claude.ai project) has the long notes: load-items, frame-rate-items, frame-rate-pc-tours,
realism-items, realism-items-2, continuity, graphics-perf-plan.

## Dec 8 evening (v590–v593)
- Tour camera now turns all the way round every 40 s (`TOUR_SPIN`, `&still` keeps the old fixed view); reports list draws in view by kind.
- v592 PC tour: 10 freezes. Main Street at night 6.9/1.3/0.6 s were inside three's `probe` (`clientWaitSync` with the flush flag, from `readRenderTargetPixelsAsync`). v593 swaps all three readbacks (ground bounce, auto exposure, rain drips) to `glReadAsync` (core.js: `getSyncParameter`, no flush). Not proven until the next PC tour.
- Still open: two ~1.95 s "Drawing the frame" freezes on Main Street at night and 3.7 s at the marina (new meshes on first view; 32 shaders built mid-run). A pre-draw of the townsfolk crowds was tried and reverted (it never reached the meshes). Night adds almost no draws over day (1,011 vs 1,027 headless).

## Dec 10: items 162–261 (100 more, graphics and speed)
- Plan and build log: https://claude.ai/artifact/YWP7cVik43NdvEmvmmyRg2 (speed 162–191, load and memory 192–211, graphics 212–251, measuring 252–261).
- 162/163: core.js patches `Object3D.prototype.updateMatrixWorld` (`MW_FAST`, `?mw=0` for three's own): an object is recomposed only when its position, turn, size or matrix differs from what was last composed (`_mw`). Checked equal on 12,000 objects, about half the walk's time. The scene is walked ~1.6 times a frame.
- 196: vr.js `vrHud.big()` (the panel's canvas is 2 px until a headset is used). 212: post.js `postFlare` (`uFlare`, Tuning `fxGlare`). 215/221: sky shader `uAur`, `uTownG` (core.js; daynight.js sets them; Tuning `aurora`, `townGlow`).
- 252: scene-check.js `streetDraws` (draws in one frame on Main Street at 2 PM); the load guard checks it once data/load-guard.json has a `streetDraws` limit.
- Unpacked pictures by size (headless, 60 s after the cover): High's close-up townsperson 64 MB (`body_ultra` colour, relief, roughness at 2,048 px), the shop sign sheet 21 MB, the pistol 16 MB, bridges' painted sets ~40 MB, 32 crowd sheets 43 MB.
- v602: the every-frame walk is sleep.js `slpWorld` (it replaces `scene.updateMatrixWorld`), so v601's patch of three's own walk was not in play; `slpWorld` now places things through core.js `mwLocal` (`MW.on`). Headless Main Street: 0.57 to 0.48 ms a walk over 2,100 shown objects, matrices equal. 171: `shGateTick` lets a thing already passed by before any other test; `ltTick` reads the lamp list every 4 s where the set never changes. 172: walker.js `wkSolidsNear` (11 solids of 9,754 on Main Street; same push at 4,000 random spots). 173: `updateHoses` does nothing with the excavator past `HOSE_FAR`+14 m. 260: load guard plainMB 330, streetDraws 950.
- Profiling the main thread headless: frames take 2 s of wall time, so anything on a real-time budget or timer (roTick, puSpots, blkPush's quarter-second list) looks many times dearer per frame than at 60 FPS. A steady game clock (performance.now stepped 16.7 ms a frame) fixes timers but lets time budgets run for ever. Read only the steady per-frame parts: drawing was 20 of 42 ms, the shader gate 2.4, the walk 1.3, the walker's wall check 1.0.
- 213 (rippling light on the lake bed) was tried in the lake shader with lake.js `uNrm`'s blue channel as the noise and did not read as light on the bed in three test pictures; not shipped.
- Dec 10 late, second thread (items 164 on): **count before building a speed item.** Main Street by day, headless High, is about 650 view draws plus the shadow passes. By the file that added them (hook `renderer.renderBufferDirect` under `postRender`, walk up to `userData.pfSrc`): mainland 75, bridges 73, models 65, boats 52, trees 47, props 47, family 40, turf 38, forgetown 36, scenery 31; shopfront 4, pools 5, carlights 1. So 165, 166, 167 were already batched, and the instanced lists (models.js `mdlSpotCull`, props, townsfolk) are already repacked to what is in view each frame (177). A count taken outside shadowproxy.js's own hook (as scene-check's `streetDraws` is) also counts the still shadow casters that the kept shadow map then skips (`shc`: 190 was already in the game), so it reads high.
- 188: js/stillmerge.js joins the still, solid meshes of the place files (bridges, mainland, family, scenery, marina, waterfront, square, suburbs, jessica, dexter) that share a material, flags and a 240 m square: Main Street 945 to 888 draws headless, same picture. Most of what is left alone has a material of its own (a bridge's painted surfaces: 66 of its parts) or is see-through. Parts come off every layer (never `.visible`); `smChanged` watches each and `smApart` undoes a group at once; a part that moves twice gets `userData.noMerge`. `smStats()` in the console. Only a PC tour says what it buys.
- Graphics this round (all behind a Tuning number, 0 switches each off): 232 `clTown` (storm.js `uTown` in the cloud march), 220 `snSpark` (SEASON_U.uSnSp, in materials.js SEASON_GLSL and snow.js SNOW_GLSL), 228 `lampFail` (props.js fx 3, `lampFail()`), 247 `trLights` (train.js `trn.beam`, `trn.win`, in `warmList`), 229 `smkGlow` (smoke.js `uTint`, `uLamp`), 242 `winFlash` (farrooms.js `uFrSun`: keep the line `uniform vec4 uFr,uFrLit;` as it is, shopfront.js replaces that exact text), 223 `lakeGust` (lake.js `uGustB`; the grass already brightened in gusts). 181 `rainGov` (rain streaks follow `gpuT.ms`). 257: the meter's resolution turns amber and Graphics says so when the governor has lowered it. 253: the tour's text has "Draws in town against the last run" (`rec.dr`).
- Found already in the game this round: 168 (the near shadow map only reaches 36 m and the far one skips small parts, `farSm`), 175 (turf `uThin`), 176 (`terFar` tiles), 178 (three sorts opaque draws by program and material), 190 (`shc`), 211 (the meter's memory tooltip), 245 (the moon is the scene's light at night, so the lake already shows its path), 255 and 256 (the Profiler's In view tables; Graphics' frame graph), 258 (the tour's "Vs last run like this").
- Dec 10 late, third thread (v604): 248 photo mode has Focus (post.js `uFoc`: sharp round that distance, blurred beyond and short of it; Auto is the old middle-of-the-picture focus), Tilt (`PH.roll`, a roll of the camera after its look) and Look (`PH_LOOKS`: a CSS filter over the canvas, laid into the saved PNG through a plain canvas); its extra style rules live in photo.js so css/game.css and the screen editor were not touched. 234 rain.js `rainFxTick`: under a grey sky the sun loses its warmth and the sky light turns blue-grey (`wxCoolSun`, `wxCoolSky`), and `wxClear` (up in rain, down over five island hours) pushes the haze up to 30% farther off after rain; Tuning `wxLight`. 244 daynight.js `dnMote`/`dnMoteTick`: dust in the light indoors by day; it uses the fireflies' shader (`DN_FF_VS`/`DN_FF_FS`, colour, blink, drift and size are uniforms now), so no new shader kind; Tuning `motes`; both are in `warmList`. 219 forgetown.js `bfRoofs`/`bfRoofTick`: the town's `shingle` materials darken and lose roughness with rain.js `wetAllU` (the Daylight buildings' materials never took the wet look: `wetPatchAll` runs before they load, and patching them would be a new shader for each); Tuning `roofWet`. 207 start.js: the cover's bar is paced by the last load's real shares of time (`bhd_loadPace`: scripts, files, warm-up, last pictures; `LOADP.pace`). 208 main.js: the last `pagehide` listener hands the graphics memory back (`forceContextLoss`, with core.js `pageGoing` so it is not counted as a reset) unless the page is only set aside (`persisted`).
- 254: `tools/street-shots.js` (a play.js steps file): five fixed views on High, kept in `tools/street/` (off the deploy), each compared with the kept one (mean pixel change at 96 x 54, and brightness). `STREET_KEEP=1` keeps the new set. 10 to 20 minutes; not in release.py.
- 203 (shader kinds, counted v603 headless on High after the town was in: 251): 141 of them belong to one material each. The clusters: the worker's clothes (10: suit, hat, vest, high-poly body, each two or three ways), unnamed car parts from models (own:*), the pickup (3), one-off ShaderMaterials (sky, rain, storm, critters, props, mud, dirt: one or two each, as they must be), and 21 that nothing in the scene holds any more (PMREM and bake passes, and materials since let go). Nothing there folds without changing how something is lit, so none was folded; the worker's clothes are the place to look if the limit has to come down. To list them: for each mesh material read `renderer.properties.get(m).programs` and group by program id and the ancestor's `userData.pfSrc`.
- Found already in the game this round: 194 (the title picture is the start card's CSS background only), 227 and 243 (pools.js: a neon sign's colour on the walk and its sheen, and a lit shop's front rooms spilling out onto the sidewalk), 233 (dnTick: "the mountains take the horizon's light"), 236 (the cab glass has the sky's cube, excavator.js `glass`). 185: the governor parks at 1.35x because 1.5x measured over the card's 15.6 ms; a finer step would not fit under 13.5 ms either, so it is left until a PC row shows the card's time at 1.35x.
- v604 PC tour (rows 573-584, by eye): the wet shingle roof showed a big grey splotch (the sky's cube in a roof made 42% smoother); v605 keeps the darkening and only 10% less roughness. Still open from that tour, not looked at: a dark sawtooth strip of gutter leaves and a grey square on Main Street's road, lit shop windows near white at night, no far-window flash seen at sunset (242), snow grey-green with autumn leaves still on the trees, a black decal under one shrub, the café washed out near white at 10 AM (so the dust, 244, cannot show), the night train's cars unlit (247), the canvas at 1611 x 783 on v604 against 2537 x 1233 on v603 (governor or window size: not known), loads 36 to 40 s against 26 s on v596, and two shaders built in play on Main Street each tour (an unnamed MeshStandardMaterial at ~150 s, the rifle's at ~238 s). 208 proved: card memory 5,052 to 1,960 MiB within 2 s of a reload (the page's own 5.6 GB still took 45 s to go). 188 showed no draw drop on Main Street on the PC; the door join (v597) halves door draws at night.
- v606 (Dec 11, thread "Fix tour bugs and finish the 100 items"), the v604 tour's by-eye list, each seen headless first: the gutter leaves stood half buried (litter.js `litLay` took the curb beside a strip for a slope; gutter strips now lie on the gutter's sheet by `baseHeight`); the "grey square" is 102's asphalt patch, far too pale (mainland.js `stPa`, now 0.05 linear); shop windows at night: the display's night light was 2.5 times its picture (shopfront.js, now capped and rolled off); a thin snow pack was a grey-green wash (materials.js `sgS`, snow.js `snS`: opacity is now `min(1, 3 × pack)`, the pack only sets how much is covered), leaf litter lay on top of snow as dark blots (litter.js `open`, `LIT.sn`), and light and far tree models showed their kept share of leaf cards in autumn colours all winter (trees.js: past `TREE_BARE_CAP` they are tinted twig grey; the oak holds 15% of its leaves, was 38%); the café: indoors the eye rises a third as far by day in a Daylight room that lights itself (interiors.js `self`) and the eye adjustment may bring a room down to Tuning `aeIn` (post.js `aeRaw`); the train's lit windows fade out within 150 ft of the line, not 800 (train.js `winK`). Not bugs: the canvas "drop" (Chrome's pixel ratio there is 1.575: 1611 × 783 CSS is 2537 × 1233 device pixels) and the loads (26 to 43 s on one version). The tour's "New shaders" line now says for each whether it was built ahead in the background (`gpuWarm`: the rifle near the gun shop, the marina boats' `Base_047Other02`: both harmless) or as it was first drawn, and names the mesh, its file and place (tourtest.js `tourProgWho`): read the next row for the unnamed MeshStandardMaterial on Main Street at about 150 s before guessing at it. Headless here the road's brick picture arrives a minute or two after the cover lifts (tan road, green tinge): take a throwaway view first.

### v607 (Dec 11): second pass after the v606 PC tour (rows 593-596)

- The "grey square" on Main Street was the brick street's asphalt repair patch (mainland.js `stPomPatch`), a square by
  design, lighter than the brick at night. Now one cell in ten and always a narrow trench cut across the lane.
- Night train: the lit window cards only showed from 45 m off the line; the tester stood at 38 m. Now from 6 m (train.js `winK`).
- Thin snow: nothing shows under a pack of 0.1 (`smoothstep(0.1,0.38,uSeason.w)`), so no lone pale blobs.
- Post office windows at night: reproduced headless (walk at 4,607 facing +x, 9:30 PM). It is not glare: switching the
  street's reflection off changed nothing. What shows is the lit room's own pale walls through the glass. Left as is:
  the room is the Daylight design. Café walls the same (white paint, lit); `aeIn` default 0.5 -> 0.42.
- New: dust and wipe marks on window glass in a low sun (226, farrooms.js, `uFr.w`, Tuning winDust), old glass with
  slightly wavy reflections (225, `uFrLit.z`, winWave), far wires thin out with distance (240, mainland.js `wireFade`,
  shared by the bar's string-light wire so it stays one shader), the resolution governor's step-up estimate uses the
  real last step (1.5x to 1.575x on the owner's PC).
- The tour named the Main Street shader: `tf_hold_cup` (townfolk.js, a held thing's plain material), built in the
  background, no stall. The boat's `Base_047Other02` (Object_14) is built as first drawn although boats.js sends the
  LOD through gpuWarm: cause not known. v606's first PC load was 58 s (shader text changed, so the browser's shader
  cache was rebuilt), the next 47 s.

### v608 (Dec 11): three more of the 100, and what the rest measured at (thread "Finish the last 21 graphics items")

- 222: shore lamps streak the lake at night (lake.js `lkLampTick`, `uLkL` twelve lamps, `uLkG` the ripples' slope spread
  and the strength; Tuning lakeStreak; High and Ultra, `LAKE_Q>1`). The lamps are the lit lamp heads of props.js
  `propHalos` whose ground is within 7 m of the water's height with water within 60 m, one a 30 m square (8 found at the
  marina), the twelve nearest the camera, looked up every 3 s. For each, the chance a ripple is tipped to mirror it to
  the eye (the slope needed against a Gaussian of the ripples' slopes): no extra reflection trace. Seen headless from
  the water off the docks at 9:30 PM, on against off. The town's own street lamps stand too high and far back to count.
- 231: far rain shafts (storm.js `uShaft`, in the cloud shader after the sunbeams: eight samples 900 m to 7 km out, under
  the cloud base, where the cover map is deepest; Tuning rainShaft). Under a wholly grey sky they do not show (same grey).
- 195: the shop glass lettering sheet (shopfront.js `sfText`) is painted at a quarter size (0.5 MB, not 11) until the
  camera is within 110 m of a shop door, back to a quarter past 150 m (`SF.textK`; the lettering only shows within 45 m).
- The tour's "built as it was first drawn" for the jet ski's `Base_047Other02` was a false reading: tourtest.js looked
  for `compileAsync` in a call stack, which Chrome cuts at ten frames, and the boat sits deep in groups. It now sets a
  flag round `renderer.compile`/`compileAsync` (`tour.inC`). Headless the boats' see-through materials hold two shaders
  each (back and front faces: three draws them in two passes, and its compile builds both), the hull one.
- Measured, not built: 210 (115 painted canvases, 93 MB, only 0.9 MB of them the same picture twice), 204 (editor.js,
  tourtest.js, bench.js and fixed.js compile in 6 ms together in V8), 193 (already: `textures/shop_displays.ktx2`, one
  sheet, the painted stand-in let go when it arrives), 205 (library.json is 4.6 MB but the browser's own cache answers
  it with a quick check; a kept copy would show a building sent from Daylight one load late), 239 (the ground has the
  macro map on High; roads not looked at), 224 (tree shadows are kept between frames, `shc`, so they cannot sway
  without redrawing the shadow map every frame), 235 (machines already wear and gather dirt, models.js `wearPatch`,
  Tuning machWear; tying it to each machine's hour meter, stats `exTime`, `trTime`, is not done).
- Still not started: 179, 180 (wait for the door-join PC proof), 186, 187, 189, 191, 197, 198, 199, 201, 214, 250, 259.

### v609 (Dec 11): the last 13 of the 100, and four things seen on the v608 PC tour (thread "Finish the final 13 graphics items")

- Lamp streaks (222) did not show from the town shore: only low lamps within 60 m of water counted, so the bridge's,
  the promenade's and the street's never did. lake.js `lkLampTick` now takes `propHalos` and family.js `FAM_LAMPS` at
  any height with open water within 160 m (one a 20 m square, within 1,200 m, those ahead of the camera first), a
  narrower ripple spread (`uLkG.x` 0.032 + 0.042 chop) and a fall-off of 110 m (was 30). Seen headless at 9:30 PM from
  (-120, 520) toward the cable-stayed bridge: five long streaks under its lamps.
- The "dark trees in the middle of the lake" at night were not trees and not shadows: the lake's screen-space mirror
  showed the hazy pale mountains, and the dark night sky between their peaks read as a row of black trees. By night
  what stands more than 380 to 700 m off now drops out of the mirror (`uLkNt` = the stars' strength, Tuning lakeNight;
  0 puts it back). Day is unchanged.
- Far rain (231) was hidden: the shafts were in the cloud shader, and the mountains (front range 790 m from the world's
  middle) cover that band. storm.js now also hangs five rain veils (`veils`, the curtain's own material cloned once,
  one shader kind) inside the ring of mountains, 380 m or more from the camera, under a sky of cover 0.45 and up,
  fainter once it rains where you stand. Seen headless at cover 0.8 looking north over the lake.
- High cloud striping: the cirrus band's lines wander (the weather map bends them), its second layer is turned across
  the first and it fades out past 16 to 42 km, where the lines packed into fine stripes.
- 214 icicles: snow.js `snowIcicles` (from season.js `seasonTick`), one InstancedMesh `iceIM` (2,600 five-sided cones,
  the snow piles' material: no new shader kind; in `warmList`). Eaves are found per building, once (`iceEaves`): the
  level low edges of the sloped faces of its shingle roofs (`bfRoofs`). They show with snow lying, the air under about
  34 F and on about six days in ten (`isleR`), longer in clumps; buildings within 130 m. Tuning icicles;
  `ICE.force=1;ICE.t=0` in the console shows them for a test. What six headless runs taught: only roofs that keep
  their own shingle picture are in `bfRoofs` (Jessica's cottage and its door hood, the Town Hall, the library: three
  lots of 81); every other roof is joined into `bfJoined` with the walls, and `userData.inside`/`furn` are set on
  nearly everything headless, so neither the material nor those flags can pick roofs out there. The cottage's roof is
  one two-sided sheet of four triangles wound facing down (so the slope is read without its sign, and "outward" is
  away from the face's third corner). Seen on the cottage: clear on the door hood; on the main eave they hang at the
  sheet's edge, which is behind the gutter, so only the longer ones show under it. A search for the gutter's lip by
  the building's vertices found nothing (a long gutter has corners only at its ends) and was taken out. Wants a look
  on the PC, and a way to reach the joined roofs, before it is called finished.
- 259: Graphics rows show what a change cost on this device: gfx.js `gfxCostNote` notes the card's time (`gpuT.ms`)
  before a change the player makes and 6 s after (only if the view stood still and the resolution did not step),
  keeps the last three per row in `bhd_gfxCost` and `gfxCostShow` writes "Measured here: A to B saved X ms a frame"
  under the row. Nothing shows until a row has been changed once; headless there is no card timer.
- 250 was already in the game: Soft sun shadows (`shSoft`, core.js) on High and Ultra.
- Measured and left (headless High, Main Street): 187 (the far world's ticks are not what a frame inside a shop
  spends), 186 (no small single thing stood wholly behind a building), 189 (the worker is 18 draws of 1,133 and ten
  shader kinds: joining needs one material), 191 (the water step has been off the PC's slow-frame lists since v584),
  201 (all but 32 small townsfolk sheets are already KTX2), 179/180 (about 35 draws; v585 showed that many does not
  move the main thread and the PC holds 59.6 FPS).
- Left as the owner's call: 198 (KTX2 pictures keep their bytes after upload: 432 MB of 838 MB of picture data held in
  JS; dropping them needs a reload of every picture when the browser loses the graphics context), 197 (meshes keep
  400 MB of vertex data, 173 MB of it the town's, which door joining, icicles and shadow stand-ins read), 199.

### v610 (Dec 11): naming the dock-leg stall

- v609's PC tour (row 613) had the dock-leg stall again (0.7 s, "Four-wheeler to the dock"), and for the first time it
  had a name: `poll (core.js)` 645 ms. That is `glReadAsync`'s wait: the card had said the read was ready
  (`getSyncParameter`), and `getBufferSubData` then sat 645 ms, the main thread waiting on the browser's graphics
  process while it was busy with something else. So the read-back is where the stall shows, not what causes it; it is
  the same stall as v586/v594's (then "outside the game's code"), now 4 of about 19 tours, cause still not known.
  v609 changed nothing in the read-backs. Each read now waits in a function named for it (`read_exposure`,
  `read_ground_bounce`, `read_rain_roofs`), so the next row that has it says which read it was. If it is always the
  exposure meter (every 0.2 s), the thing to try is skipping a reading while the card's last frame ran long.

## v611: fog and rain looks (Dec 14, owner: "the fog and rain look like crap")

- Haze in rain (core.js fog chunk, `HZ_U.uHzWx`, set by rain.js `hzWxTick`; Tuning `wxHaze`): with the rain the haze
  turns from the clear day's (gathers far off, Gaussian) to wet air's (from close by, exponential: `fog.near` comes in
  to about 14 m), and drifts in thicker and thinner banks (value noise on the hazed point, only while `uHzWx.y > 0`:
  one uniform branch, nothing on a dry day). No new shader kinds (no define), but every shader's source changed once.
- Mountains in rain: `mtnTick` shrinks the High/Medium ranges' haze reach with `uHzWx.x` (they stood sharp through a
  downpour); `mtnWxTick` fades the simple ranges toward the haze. Their low ground now lies in the same haze as the far
  lake (`hz=max(hz,...)` in mtnMat), so no dark range stands behind a pale band of fogged water.
- Rain: one colour for drops, splashes and drips, `rainC` (the haze colour lifted; it was a fixed near-white that glowed
  at night), shorter streaks, each drop its own strength (`vS`), a softer streak profile. The veil cylinder is drawn only
  in a band round eye level (overhead it drew fans of arcs in the sky) and with softer streaks. Shader uniform names:
  `uRC` is taken by the shelter map (rcU), hence `uRCol`.

## v614 (Dec 16): light townsfolk packed, icicles on every shingle roof

- Picture memory (the load guard's `plainMB`, goal 300 MB): headless High measured 315 MB at v613. The 32 light
  townsfolk pictures (`models/peds/folk_lo/*.webp`, 512 px, the stand-ins High draws until each Human Forge crowd is
  built) were 43 MB of it, unpacked. `tools/ktx_people.mjs` now also writes each `models/peds/folk*/<id>.webp` as a
  `.ktx2` beside it (ETC1S, cut-out alpha kept, flipped as three.js draws a WebP; 5.2 MB for all 64), listed in
  `models/peds/ktx.json` (`island-peds-tex/1`); townfolk.js `tfTex` loads the packed one when listed, else the WebP.
  Headless High: 272 MB plain. Medium draws the 1024 px `folk/` set, 170 MB unpacked before, also packed now.
  Still the biggest plain ones: the close-up townsperson's three 2048 px pictures (64 MB, Human Forge's from R2; the
  pool keeps up to `tfUltraKeep` characters' worth) and the shop sign sheet (21 MB, mainland.js `mainSignsAdd`).
- Icicles (item 214) reached three roofs because snow.js read eaves from meshes whose material was still `shingle`,
  and every other roof had been joined (`bfJoin`) and instanced (`bfInstSync`) by then. forgetown.js `bfPack` now
  keeps each kind's shingle triangles in building space (`K.roofs`; through `plain()` first: the GLBs are quantized,
  and `applyMatrix4` on a normalized attribute clamps it to -1..1, which is why a first try found eaves 2 m long);
  snow.js `iceEdges()` finds the kind's eaves once (`K.eaves`) and `iceEaves(B)` places them per building. Flat roofs
  (Main Street, the general store) have no shingle and no icicles. Nearest buildings fill the 4,000 icicles first.

## v627 (Dec 16): reloads (thread "Speed up reloading the game")

PC reloads (same tab) took 39-118 s against 29-38 s for a new window (v620-v626 rows 731-740).
- core.js `skyEnvPre`: its `compileAsync` of the speck (a MeshStandardMaterial with `envMap: skyEnv`) made three.js
  build the sky's blurred copy (PMREM `fromCubemap`) on the spot to learn its size, drawing with blur shaders not yet
  built: 5.5-8.3 s idle in `getProgramInfoLog` on each reload (rows 732, 740). The speck is now compiled with our own
  CubeUV target standing in (same kind and size, so the same shader). `skyEnvSize` during the wait asks again for the
  new size (`skyEnvPre.gen`).
- main.js `warmNearTick`: a near thing whose shaders Chrome is still building (`warmPend` 2: a program in
  `properties.programs` with `isReady()` false) waits on one side (`N.H`) up to `WARM_HOLD` 10 s instead of being
  drawn; past that it is left undrawn for play's shader gate. The gate's seeding (`shGateTick`) no longer trusts a
  program still building. Row 737's 68 s "Near thing first drawn" was a town building waiting in Chrome's queue. The
  summary mark "Near world all drawn" says how many waited and how many were left to play.
- `?keepctx`: pagehide skips `renderer.forceContextLoss()`. A test of whether dropping the context is why a reload
  rebuilds nearly every shader (280 asked for, GPU busy till ~71 s on row 740). Compare reloads with and without it.
- v627 PC rows 741-752: the skyEnvPre stall is gone and `?keepctx` made no clear difference (ruled out). The same
  idle `getProgramInfoLog` (5.5-11 s a reload) moved to core.js's PMREM `_fromTexture` wrapper, called from
  townfolk.js load callbacks before the sky's shaders were ready: a townsperson's shiny material made three.js build
  the sky's blurred copy on the spot (WebGLEnvironments `getPMREM`, fresh branch). The v627 hold in warmNearTick
  never acted on those loads.

## v628 (Dec 16): the sky's blurred copy is lent until it is ready

- core.js `_fromTexture` wrapper: before `skyEnvPre.ok`, a first request for skyEnv's blurred copy gets
  `skyEnvPre.rt` (made by skyEnvPre's own generator, same kind and size, blank) and nothing is drawn; three.js keeps it
  and the first `skyEnvUpdate` (needsPMREMUpdate) fills that same target. A generator filling a target it did not make
  first makes its working targets (`_allocateTargets`, the extra one thrown away). Checked headless: the lent target
  filled is the same, texel sum for texel sum, as a fresh `fromCubemap`. skyEnvPre does not dispose a lent target.
- v628 PC rows 753-759: the lent target works (lent on 756/759, filled in place). Remaining sky wait (core.js
  `_fromTexture`, 1.7-4.2 s on two reloads) was skyEnvPre compiling the blur materials on an empty BufferGeometry:
  no position attribute, so other program keys; the real ones were built at the first picture.

## v629 (Dec 16): the sky's blur shaders built ahead on the real plane

- skyEnvPre compiles CubemapToCubeUV and the GGX blur on `g._lodMeshes[0].geometry` (three.js's own plane). Headless:
  2 PMREM programs in all (was 4), "shaders 7 to 11, 11 once the sky's picture was made" (nothing new at the picture).
- storm.js `clMake3D`: the cloud volume's noise shader is compileAsync'd first and waited for between steps (yields
  'wait', which ends clVolTick's 5 ms burst for that frame). Was 2.3-2.7 s idle at storm.js:77 on rows 753/759.
- Left after v628 (getProgramInfoLog > 1 s on reloads, sync compiles in draws behind the cover): rain.js:170 (`rcRender`), main.js:730 (`warmDraw`), post.js:280 (main draw into postRT).
- main.js `shBld()` (in `loadHold`, and rain.js `rainCover` behind the cover): while any program in
  `renderer.info.programs` reports `isReady()` false, nothing is drawn behind the cover, at most `SH_BLD_MAX` 12 s in
  all; mark "Held while shaders built". Aimed at the main.js:730 / post.js:280 / rain.js:170 waits. Headless never
  holds (no KHR_parallel_shader_compile there), so only a PC report shows its effect: check cover time did not grow.
- main.js `warmNearTick`: a near thing whose shaders were never asked for (`warmPend` 1) was left to be drawn (and
  built on the spot) as before.
- v629 PC rows 760-766: all loads under 35 s (new 29.4, reloads 26.2/33.8/29.3, after tour 30.7; v628 39.2 and
  30.6-46.4). PMREM: no new program at the first picture. Left: main.js warmDraw drawing inside the held spells
  (1.1-4.4 s waits). v630: `warmNearTick` and `warmDrawTick` also wait on `shBld()`.
- v630 PC rows 768-778 (v630-v632): slower (reloads 30.8-42.7 s vs v629's 26.2-33.8): the near world started later
  and took 10 s instead of 3-4 after the town was in. v633 takes v630's two waits out again (back to v629's loading).
  Still seen: warmVm's warmDraw of the gun model waits 1-3 s in "Shader pass set-up"; row 770 a forgetown building's
  first draw 9.3 s (shader asked 15 s before; WARM_HOLD did not catch it: cause not known).
- PC rows 760-808: in slow loads a late long-haired close-up townsperson brought three new shaders (Human Forge
  heroSway's key `hfsw_g`: hair hung from guides, `U.hfHg`), 5-11 s, and "Far world all built" waited for them.
  v636: townfolk.js `tfUhBoot` loads, after the first close-up, a long-haired one (`TF_LONG_HAIR`) when the first was
  short-haired (`U.long` set from the material's key), so both sets are built behind the cover. Headless: both keys
  built before the cover; the load was ~38 s against ~31-33 s (one more close-up to fetch and build): A/B on the PC.
- v637 A/B vs v635 (PC, local copies): 35.9 vs 40.9 s average over six loads each (not proven); hfsw_g still asked
  at 15-24 s. v638: `tfUhBoot` starts as soon as Human Forge is in (no wait for the first crowd), the long-haired
  close-up first, then a short-haired one. Headless: both sets built, load ~30 s (v637 ~38 s).
- v639 A/B vs v635: no gain (35.2 vs 32.1 s; v635 itself drifted 40.9 -> 32.1 between hours). The wait moves to
  whatever shader is asked for last (short-hair set, forgetown see-through and brewery instanced shaders, unnamed ones
  asked at ~31 s). v641 takes the extra long-haired close-up out again (back to v635's tfUhBoot, guard limits back).
  Idea left: ask for the whole fixed list of ~286 shaders early with stand-ins. Also: the first load after a release
  whose shaders changed is cold (row 832, v639: 56 s, 20 s of rebuild), the next ~28 s.

## v642 (Dec 16): `?shpre`, every shader of the last visit asked for at once (a test)

- core.js `shPreAsk`/`shPreRec`: with `?shpre`, a minute into play the game keeps each program's two source texts
  (from `getAttachedShaders`/`getShaderSource`, deduped, gzipped into IndexedDB `bhd-shpre`), and the next `?shpre`
  visit compiles and links all of them with plain WebGL right after the context is made (no status read, so Chrome
  builds them in the background), deleting them a minute into play. Marks "Shaders asked from last visit" and "Shaders
  from last visit at the cover" (how many were built by then). Headless: 215 kept, asked in 49 ms, all link.
- A/B on one version: `?nosync` vs `?nosync&shpre` alternating (the first shpre visit only records). Unknown: whether
  Chrome reuses a program already building when the game asks for the same one, or builds it twice.
- v642 `?shpre` PC test: much slower (on 44.8-81.5 s, and the ordinary loads after it went cold: 63, 63, then 44, 38,
  35), Chrome apparently building programs twice. Taken out in v643 (IndexedDB `bhd-shpre` is no longer written).
- Likely cause of the 30-45 s swing on one version: Chrome keeps only 6 MB of linked program binaries (gpu_preferences.h
  `kDefaultMaxProgramCacheMemoryBytes`, LRU, also what goes to the disk cache; switch `--gpu-disk-cache-size-kb`). The
  game makes ~280 programs from ~19 MB of source text, so they cannot all stay kept, and any extra programs (shpre's)
  push the game's own out. Levers: fewer programs (merge near-duplicates), and a test with that switch raised.
