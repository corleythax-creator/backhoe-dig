# Credits

Corley's Island, by Corley, built with Claude Code. Below is where everything in the game comes from and its licence. Add a row whenever something from outside the repo comes in.

## Code libraries

| What | Licence | Where |
|---|---|---|
| three.js r186 (and its add-ons, such as the glTF loader) | MIT | https://threejs.org, loaded from jsDelivr |
| marked (renders the docs on `hub.html`) | MIT | https://marked.js.org, loaded from cdnjs |

## Fonts

| Font | Licence | Where |
|---|---|---|
| Saira, Saira Condensed, Barlow Condensed | SIL Open Font License | Google Fonts |

## Sounds

Every sound is cut from CC0 (public domain) field recordings on Freesound by `tools/sounds.py`. The full list of recordings and recordists is in [`sounds/CREDITS.md`](sounds/CREDITS.md).

## 3D models

| Model | Source | Licence |
|---|---|---|
| `models/worker.glb`, the worker on foot | MakeHuman base mesh, skeleton and skins ("makehuman_system_assets", "skins02") built in Blender with MPFB2 by `tools/build_worker.py` | CC0 |
| `models/player/*` (your own character: body, faces, skins, hair and about 35 clothes, ☰ Play → My character) | MakeHuman base mesh, game_engine skeleton, skins, eyes and the community's hair and clothes, built in Blender with MPFB2 by `tools/player/`; each piece with its author in [models/player/CREDITS.md](models/player/CREDITS.md) | CC0 and CC BY 4.0 (Elvaerwyn, punkduck, Mindfront, culturalibre; see that file) |
| `models/peds/folk*` (the 32 townsfolk) | MakeHuman base mesh, game_engine skeleton, skins, eyes, eyebrows, hair and clothes from the MakeHuman community's CC0 asset packs (makehuman_system_assets, skins01-03, hair01, eyebrows01, shirts01, pants01, shoes01, suits01-02, suits05, dress01, skirts01, hats01, glasses01; https://static.makehumancommunity.org/assets/assetpacks/index.html), built in Blender with MPFB2 by `tools/peds/build_folk.py` | CC0 |
| `models/people/*` (the townsfolk on High and Ultra: the same 32 rigged and animated) | Human Forge (human-forge repo) from the MakeHuman base mesh and community assets built in Blender with MPFB2; animations Human Forge's own; full list in [models/people/CREDITS.md](models/people/CREDITS.md) | CC0 (see that file) |
| `models/people/mocap*.glb` (127 motion capture clips the townsfolk can play: styled walks, everyday actions, action; loaded only when the game asks) | Motion capture taken onto the Forge skeleton by Human Forge (`tools/forge_mocap.py`): the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, created with funding from NSF EIA-0196217; BVH conversion by Bruce Hahne) and Quaternius' Universal Animation Library (quaternius.com) | CMU: free for any use; Quaternius: CC0 |
| The town's sedans, hatchbacks, wagons and SUVs in `models/cars.glb` (sources in `tools/models/cars_src/`, fitted by `tools/models/cars.js`) | "Kiri '10", "Ace '11", "Sigil '07" and "Urban '10 - Low poly model" by Daniel Zhabotinsky (https://sketchfab.com/DanielZhabotinsky), from Sketchfab via the Objaverse set | CC BY 4.0 |
| The town's vans in `models/cars.glb` (source `tools/models/cars_src/van.glb`) | "2014 Fiat Ducato" by razor24 (https://sketchfab.com/3d-models/2014-fiat-ducato-8a651ad182414bb0a8b6c6d8d5bd7c01), from Sketchfab via the Objaverse set | CC BY 4.0 |
| `models/scans.glb`: the fire hydrant, Jersey barrier, steel drum, generator, tyre stack, fire pit, lamp post, trash can and utility box (built by `tools/scans.js`) | [Poly Haven](https://polyhaven.com/models): fire_hydrant, concrete_road_barrier_02, barrel_03, portable_generator, old_tyre, stone_fire_pit, street_lamp_01, metal_trash_can, utility_box_01 | CC0 |
| Every other `models/*.glb` (excavator, dump truck, dozer, loader, semi, pickup, four-wheeler, the town's minivans and pickups) | Built from code for this game by `tools/build_model.js` | The game's own |
| The trees, props, islands and everything else drawn in `js/` | Built from code for this game | The game's own |

## Textures

| What | Source | Licence |
|---|---|---|
| The rest of the material library (`textures/*.jpg`), the birch bark, the ground pack (`textures/ground/`) | Generated with OpenAI GPT Image / ChatGPT from the prompts in `docs/IMAGE_PROMPTS.md`, made seamless by `tools/textures.py` and `tools/trees_tex.py`; untouched originals in `art/source/` | The game's own (OpenAI's terms assign the output to the user) |
| Relief and sheen maps (`*_n.jpg`, `*_r.jpg`) | Made from those textures by `tools/pbr.py` | The game's own |
| Photo-scanned siding, plaster and decking (`textures/siding_white`, `siding_brown`, `siding_red`, `siding_grey`, `plaster`, `deck_grey`, each with its own `_n` and `_r`) | [ambientCG](https://ambientcg.com): WoodSiding009, WoodSiding007, WoodSiding005, WoodSiding011, Plaster007, Planks023A | CC0 |
| Photo-scanned boardwalk planks (`textures/board_brown`, `board_grey`, `board_drift`, `board_tan`, `board_cedar`, `board_dark`, each with its own `_n` and `_r`, by `tools/cc0.py`) | [ambientCG](https://ambientcg.com): Planks036A, Planks023A, Planks027A, Planks030A, Planks035A, Planks037A | CC0 1.0 |
| Photo-scanned leaf trees and bark (`textures/tree_leaves.jpg` and `tree_leaves_a.jpg`: the maple, oak and birch leaf sprays, laid out from single scanned leaves by `tools/trees_scan.py`; `textures/tree_bark.jpg` and `tree_bark_n.jpg`) | [ambientCG](https://ambientcg.com): LeafSet010, LeafSet012, LeafSet008, Bark012 | CC0 |
| Photo-scanned pine foliage and bark (`textures/tree_leaves.jpg`: the spruce branch and the pine needle tuft, laid out from scanned twigs by `tools/trees_scan.py`; `textures/tree_pbark.jpg` and `tree_pbark_n.jpg`) | [Poly Haven](https://polyhaven.com): the twig and bark maps of fir_tree_01 and pine_tree_01 | CC0 |
| The cut ends of logs and stumps (`textures/tree_end.jpg`) | [ambientCG](https://ambientcg.com): TreeEnd003 | CC0 |
| Photo-scanned stone of the boulders (`textures/rock_granite` and `rock_dark`, each with its `_n`) | [ambientCG](https://ambientcg.com): Rock046L, Rock028 | CC0 |
| Photo-scanned library materials (`textures/<id>.jpg` with `_n` and `_r`, by `tools/cc0.py`): gravel, riverrock, sand, dirt2, clay, mulch, granite, concrete, concrete_old, aggregate, pavers, asphalt, cobble, herringbone, flagstone, brick, brick_old, planks, diamond, corrugated | [ambientCG](https://ambientcg.com): Gravel041, Rocks022, Ground080, Ground048, Ground066, Ground082S, Rock023, Concrete034, Concrete036, Concrete025, PavingStones099, Asphalt033, PavingStones070, PavingStones118, Bricks075A, Bricks085, Bricks097, Planks029S, DiamondPlate009, CorrugatedSteel009 | CC0 |
| More library materials (`textures/<id>.jpg` with `_n` and `_r`, by `tools/cc0.py`): grass2 (lawn sod), grating, fabric | [ambientCG](https://ambientcg.com): Grass006, MetalWalkway004, Fabric039 | CC0 |
| Photo-scanned library materials from Poly Haven (by `tools/cc0.py`): concrete_broom, plywood, rustplate, cmu, shingles | [Poly Haven](https://polyhaven.com): brushed_concrete_04, plywood (Rob Tuytel), rust_coarse_01 (Dimitrios Savva, Rico Cilliers), concrete_block_wall (Charlotte Baglioni), grey_roof_01 (Rob Tuytel) | CC0 |
| Cedar Creek's photo-scanned logs (`textures/cedar_log`, with `_n` and `_r`, by `tools/cedar_logs.py`) | [Poly Haven](https://polyhaven.com): wood_trunk_wall (Amal Kumar) | CC0 |
| The Victorian house's furniture and materials (`models/victorian/things.glb`, `textures/victorian/`, packed by `tools/victorian/build.mjs`) | [Poly Haven](https://polyhaven.com/models) scans: Rockingchair_01, vintage_grandfather_clock_01, ClassicConsole_01, vintage_oil_lamp, antique_ceramic_vase_01, ornate_mirror_01, lantern_chandelier_01, fancy_picture_frame_01 and 02, Chandelier_01 to 03, potted_plant_01, mantel_clock_01, ceramic_vase_01, Sofa_01, sofa_02, ArmChair_01, GreenChair_01, gothic_coffee_table, tea_set_01, round_wooden_table_01, brass_candleholders, dining_chair_02, vintage_cabinet_01, book_encyclopedia_set_01, side_table_tall_01, chess_set, marble_bust_01, brass_pot_01, brass_pan_01, wooden_bowl_01, food_apple_01, wicker_basket_01, croissant, painted_wooden_chair_01, painted_wooden_cabinet, GothicBed_01, ClassicNightstand_01, GothicCabinet_01, GothicCommode_01, old_bed_frame, treasure_chest, horse_statue_01, vintage_suitcase, spinning_wheel_01, and its brick, slate, plaster, wood, tile and cloth pictures. The house itself is the owner's design | CC0 |
| The building kits' breakwater granite, standing-seam roofing and awning canvas (`textures/rock_bw`, `roof_seam`, `canvas`, with `_n` and `_r`, by `tools/cc0.py`) | ambientCG Granite005B; Poly Haven box_profile_metal_sheet, rough_linen | CC0 |
| Photo-scanned street paving (`textures/street_brick`, `street_cobble`, `street_fan`, `street_oldbrick`, each with `_n` and the packed `_m`, by `tools/street_tex.py`) | [ambientCG](https://ambientcg.com): PavingStones092, PavingStones119, PavingStones151, PavingStones129 | CC0 |
| Photo-scanned lawn grass on the ground (`textures/ground/*/grass.jpg` at 512, 1024 and 2048 px, and its relief `textures/ground/grass_n.jpg`, from the set's own NormalGL) | [ambientCG](https://ambientcg.com/view?id=Grass001): Grass001 | CC0 |
| Boat gelcoat, the machines' paint, bare steel and rubber detail, Yellow steel and Polished steel (`textures/gelcoat`, `mach_paint`, `mach_steel`, `mach_rubber`, `yellowsteel`, `steel_polished`, by `tools/cc0.py`) | [ambientCG](https://ambientcg.com): Plastic013B, PaintedMetal001, Metal038, Rubber004, Metal009 | CC0 |
| Mud and its drier looks (`textures/mud`, `mud_drying`, `mud_cracked`, by `tools/cc0.py`) | [Poly Haven](https://polyhaven.com): muddy_tracks, brown_mud_dry, mud_cracked_dry_03 | CC0 |
| The Building Forge brewery's taproom floor (`textures/wood_floor`, with `_n` and `_r`, by `tools/cc0.py`) | [Poly Haven](https://polyhaven.com): wood_floor_worn | CC0 |
| The town's flat shop roofs (`textures/roof_flat`, with `_n` and `_r`, by `tools/cc0.py`) | [Poly Haven](https://polyhaven.com/a/bitumen): bitumen | CC0 |
| Photo-scanned roof shingles (`textures/roof_grey`, with `_n` and `_r`) | [Poly Haven](https://polyhaven.com/a/grey_roof_01): grey_roof_01, by Rob Tuytel | CC0 |
| Service pistol (`models/pistol/`) | [Poly Haven](https://polyhaven.com/a/service_pistol): service_pistol, by Mateusz Sadek | CC0 |
| Screams, cries of pain and dying groans (`sounds/voice_f.mp3`, `sounds/voice_m.mp3`, cut and levelled from the originals) | [OpenGameArt](https://opengameart.org): Female High Pitched Scream SFX, Female Scream 1, High pitch scream sounds, 15 vocal male strain/hurt/pain/jump sounds, Grunts: male death and pain, Female hurt grunts & groans | CC0 |
| Bolt-action rifle (`models/rifle/`) | [Poly Haven](https://polyhaven.com/a/bolt_action_rifle_7_62): bolt_action_rifle_7_62, by Mateusz Sadek | CC0 |
| The marina's jet ski, wakeboard boat and kayak (loaded live from the Vehicle Forge, corley-forge-studio.vercel.app/vehicle/library: `seadoo_gti`, `yamaha_212x`, `kayak`) | "2012 Sea-Doo GTI SE 130" and "2008 212X Yamaha Wakeboard Boat" by the BoatUS Foundation (@boatusfoundation) on Sketchfab (https://sketchfab.com/3d-models/2012-sea-doo-gti-se-130-d7b3e903d7dc43a694720bd347f4fadf, https://sketchfab.com/3d-models/2008-212x-yamaha-wakeboard-boat-df598113531f4c74ac48c6e0a530b6c0); the kayak is the owner's own | CC BY 4.0 |
| The owner's Prompt Forge pictures (Dec 11, Gemini): the title screen behind the loading cover (`shots/title.jpg`), the promo (`shots/promo.jpg`, build page and link previews), the Harbor Light Brewing sign (`textures/sign_harbor.jpg`), the HUD icons (`shots/hud-icons.png`, the Machines list) and Fresh dug clay (`textures/clay_wet.jpg`, with `_n` and `_r` by `tools/pbr.py`) | Made for this game by the owner | The owner's |
| Photo window displays in the shops (`textures/shop_displays.jpg`, eight in one picture) | Made for this game with OpenAI GPT Image | The owner's |
| Your own textures (uploaded in the map editor) | Whoever uploads them | Theirs; only upload images you have the right to use |

## Services

Vercel (hosting), Supabase (saves sync, live tuning, the screen skin, your own textures), GitHub.
