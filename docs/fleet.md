# Corley’s Island vehicle models

The four rebuilt rides share an atlas and two geometry packs. Existing seats, instruments, couplers, controls, cargo and save slots stay on the game rigs. The fallback meshes stay available for distance and network failures. The pickup cargo floor follows the visible liner when a body switches. The new meshes replace the old pickup and ATV GLB loading paths. The existing files are retained for older snapshots.

| Vehicle | Full triangles | Light triangles | Additional visible draws per rebuilt body, including wheels and windows |
| --- | ---: | ---: | ---: |
| Pickup | 13,428 | 5,928 | 3 |
| Four-wheeler | 13,642 | 5,826 | 2 |
| Golf cart | 11,536 | 4,264 | 3 |
| Go-kart | 8,402 | 3,446 | 3 |

Counts include all four wheels and exclude the original controls, separate shadow passes, cargo and driver. Shapes share geometry between copies. One instanced draw handles the four wheels, with two draws on the kart because the rear axle uses wider tires. The atlas stores printed labels, paint, alloy, upholstery and rubber. The second texture carries roughness and metalness. The game converts the combined sRGB vertex and atlas colors to linear light in core.js.

## Frame pacing

Phones, Work and simple machine mode use the light body within 52 m. Detailed desktop mode uses the full body within 108 m. Each has a 10 m margin on departure. If automatic resolution is enabled, three consecutive samples below 56 fps select light geometry. Continuing pressure shortens its range. A sustained recovery at 59 fps or faster restores detail in stages. Detailed trim for nine other rigs appears only nearby. The resolution controller keeps its existing 0.75 floor and rolls back changes that fail to improve frame rate.

The 60 fps target allows 16.67 ms per frame. Open the build with `?fleetstats=1` for a rolling 300-frame readout during play. It shows FPS, the 95th-percentile interval and the number of frames longer than 50 ms. It excludes the start cover, hidden tabs, the editor, benchmark runs and VR. No samples are uploaded.

On each target device, use normal graphics defaults, clear the frame cap or set it to 60, and drive the same route twice. Check the first approach to Dexter’s yard, switch between the pickup and ATV, enter and leave the cab, then take the golf cart and kart past parked equipment. Check that the first pass and the warm pass each hold 60 fps, p95 near one refresh and zero long frames. Record device, browser, render resolution and graphics preset. Software WebGL and mobile viewport emulation do not establish hardware performance.

## Rebuild

The game itself needs no build step. To regenerate the committed assets in a clean checkout with Node 24 and a sans-serif system font, run

```sh
npm install --no-save --package-lock=false three@0.186.1 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 meshoptimizer@1.3.0 @napi-rs/canvas@1.2.1
node tools/fleet.mjs
python3 tools/swfiles.py
```

The generator writes the full and light GLBs and the two atlas PNGs. It uses a fixed seed for abrasion. Regenerate the cache manifest after any change to the models, textures or game scripts.

## Integration check

In a disposable browser session with sync disabled, run the game with its frame loop paused after initialization. Load `tools/fleet-check.js` as a classic script and await `checkFleet()`. Repeat with touch emulation and a small screen. It checks all eight copies, wheel steering updates, active shell counts, geometry and draw budgets, pickup cargo height, distance transitions and automatic detail recovery. The controlled test simulates slow and recovered FPS samples only for testing the switching logic.
