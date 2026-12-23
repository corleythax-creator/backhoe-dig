/* Human Forge runtime: puts Forge people (rigged, animated GLBs from human-forge) into any three.js game, r128 to r186.
 * No GLTFLoader needed: it reads the Forge files itself. Two ways to draw people:
 *   hero  - one skinned person with an AnimationMixer: cross-fades, props in hand, three LODs (four with { ultra: true }
 *           for people built with the ultra tier: the whole mesh smoothed, 100-150k triangles). For the few near the camera.
 *   crowd - any number of one character as a single InstancedMesh, skinned on the GPU from a baked bone texture; each
 *           instance has its own clip, phase and speed. One draw call per character (plus one for its shadow).
 * Classic script: sets window.HumanForge. ES module: import './human-forge.js' then use window.HumanForge (or
 * globalThis.HumanForge).
 *
 *   const forge = await HumanForge.load(THREE, 'models/people/');        // reads library.json and anims.glb
 *   const bob = await forge.hero('fan_olemiss_03'); scene.add(bob.object); bob.play('walk');
 *   const fans = await forge.crowd('fan_olemiss_03', {max: 400, clips: ['sit', 'sit_clap', 'sit_cheer']});
 *   scene.add(fans.object); const h = fans.add({x, y, z, heading, clip: 'sit_clap'});
 *   every frame: forge.update(dt)   (heroes' mixers and every crowd's clock)
 * Coordinates: metres, y up, a person faces +z at heading 0 (heading in radians, turning left is +).
 * Clothes (1.5): heroes built with fabrics are shaded by them (weave, roughness, the fibres' sheen; fabric_a.webp and
 * fabric_b.webp beside library.json). load(THREE, base, { cloth: false }) leaves them plain; { clothRelief: false }
 * drops the weave's relief (phones). HumanForge.cloth(THREE, material, { fabric: 'denim', a, b, unit }) shades a
 * game's own garment the same way; HumanForge.fabrics lists them.
 * Peach fuzz (1.6): heroes packed since carry it (_FUZZ per vertex, extras.forge.fuzz): a sheen of light skimming or
 * behind the skin and a rim on every LOD, and on the ultra tier the fine hairs themselves close up.
 * load(THREE, base, { fuzz: false }) leaves it off; { fuzzStrands: false } keeps the sheen without the hairs.
 * Hair (1.6): lamps (point and spot lights) light it as the sun does, highlights and all, not only the directional and
 * hemisphere lights.
 * Clip packs (1.7): more clips beside anims.glb (the motion capture pack, mocap.glb): load(THREE, base, { packs:
 * ['mocap'] }) or await forge.pack('mocap'); forge.packs lists what library.json offers. Seated pack clips carry the
 * seat they were fitted to (forge.clips[name].seat, metres; origin on the floor under the seat's middle, as sit).
 * The body over the clips (1.9), heroes: hero.move(speed) blends idle, walk and run by speed (m/s), in step, leaning
 * into the turns the game makes; hero.look(point or Object3D) turns the head, neck and chest to it; hero.ground =
 * (x, z) => y stands the feet on uneven ground; breathing on every clip (hero(id, { breathe: false }) for none);
 * hero.onstep = (side, position) => {} as each foot lands. Crowds: anim() fades from the last clip (p.fade, 0.25 s).
 * Crowds (1.10), in the shader: crowd(id, { ground: (x, z) => y }) (or c.ground, or place()'s p.slope) stands each
 * person's feet on the slope under them; c.look(i, point or Object3D or null) turns their head, neck and chest to it.
 * Heroes, more of the body (1.12), all on by default in h.update(dt) (forge.update calls it):
 *   - the face: with human-forge-face.js loaded first, hero() rigs the face (eye, lid and jaw bones; { face: false }
 *     for none) and update() drives it: the eyes lead look() (a quick saccade to the target, at most 30 degrees aside
 *     and 20 up or down, the head and neck catching up), small looks about when idle; blinks every 2-6 s (now and then
 *     twice) and with a big look change or a fast turn; h.talk(true | 0..1 | false | null) moves the jaw by syllables
 *     (talk-type clips do on their own); h.react('happy' | 'surprise' | 'wince' | 'sad' | 'angry', seconds) shows a
 *     passing reaction in the lids, jaw, eyes, head, chest and shoulders (the body's part without the face too).
 *     h.can says what the face allows; a game that ticks the face itself keeps it. h.faceDrive = false stops it.
 *   - turned standing (the game turning h.object while it stands), the feet step round rather than spin on the spot
 *     (h.turnSteps = false / { turnSteps: false } for none); a turn of over 35 degrees in one frame is a placement.
 *   - move(): starting from standing takes the walk up on a footfall and leans into the first step; stopping takes a
 *     last step at the pace it had and brings the trailing foot up beside the other (h.settle / { settle: false });
 *     h.speed is the gait's eased speed: moving the person by it keeps the feet from sliding.
 * Crowds (1.12): everyone walks and runs their own way (arm swing, bob, lean, neck and chin, shoulders rolled and
 * raised, arms held out; legs and feet as the clip has them), from their slot or add()/place()'s p.seed (a number or
 * string: the same seed, the same walk, whichever slot), c.style(i, { swing, bob, lean, ... }) by hand, crowd(id,
 * { style: 0 }) none (0.5 half). Hair and loose clothes (skirts, dresses, aprons) sway with the body's motion and their
 * speed ({ sway: false } none). Far people cost less: crowd(id, { far: { adjust: [30, 40], style: [15, 25], sway:
 * [12, 20], step: 0, fps: 15 } }) (metres from the camera; c.far = {...} later): the look and the ground ease out over
 * adjust (none past it: not worked out, look() not eased, anim() cuts), their own walk over style, the sway over sway,
 * and past step (0: never) the animation steps at fps with no blending between baked frames. The camera is the one drawing the crowd (or
 * forge.update(dt, camera)'s). o.lod ('md'; 'hi', 'lo') is the mesh every person of the crowd draws with: a crowd
 * has one, so a game wanting fewer vertices far away makes a 'lo' crowd for the far people.
 * Close-ups and making way (1.13), both opt-in and costing nothing until used:
 *   - const cu = forge.closeups(crowd, { count: 2, near: 6, far: 8, camera, ultra: false, face: true, lod: 'hi' with the face add-on, else 'md' })
 *     hands the count people of the crowd nearest the camera (within near metres; let go past far) to heroes and back
 *     as they leave. The game changes nothing: it goes on with place / anim / look / turn / tint on its slots, and each
 *     close-up mirrors its slot every frame (the instance's place, heading, scale and tilt; its clip and place in it,
 *     on the crowd's clock, so the swap shows nothing; a new clip as a cross-fade; look()'s target or turn()'s yaw and
 *     pitch; the crowd's ground; the tint) while the instance is hidden (its data kept). A slot the game moves with a
 *     walk or run goes by hero.move() at the speed measured (start and stop steps); the face, blinks, eyes, breathing,
 *     turn steps and talking clips are the hero's own. Heroes load in the background (the crowd person stays drawn till
 *     one is ready), a few per set kept for reuse (count + 1 at most; none at count 0). cu.list: [{ crowd, slot, hero, react(kind, s),
 *     talk(v) }]; cu.onenter(fn) / cu.onleave(fn); cu.count = 1 (phones); cu.dispose(). forge.update(dt, camera) drives
 *     it. A game that clear()s and re-add()s its crowd each frame should pass p.seed: close-ups are known again by it
 *     (else by the same clip within 0.5 m).
 *   - c.makeWay(i | null, obstacle, { radius: 1.2, ease: 3, look: true }) (or crowd(id, { makeWay: { of, radius, ...
 *     } }), the camera by default): walkers whose path brings them within radius of it step aside on top of where the
 *     game places them (the side away from it, kept; up to radius + 0.3 m), turn into the step (20 degrees at most),
 *     slow to 80 % passing and glance at it, then ease back; people standing take a half step out of the way of it
 *     coming by at over 1 m/s. c.offsetOf(i) is the offset, c.clearance the defaults. Repacking games: by p.seed.
 *   - c.boneAt(i, name, out): where one of person i's bones is in the world, from the baked pose.
 * Bodies and clothes (1.14), on by default for heroes and crowds; each off by hero(id, {...}) / crowd(id, {...}) with
 * shift: false, breath: false, feet: false, hands: false or loose: false (all five off: as 1.13.2, a crowd pixel for pixel):
 *   - shift: standing still on both feet (a clip that stands, or move() at rest), the weight goes from one hip to the
 *     other every 3 to 27 s over about a second (the hips 4 cm over the standing foot, the free knee bending, the feet
 *     kept); in arms-free clips (idle, stand_listen) a hand now and then goes into a pocket or onto the hip, or the
 *     arms cross or the hands clasp, for 8 to 28 s; h.restPose('pocket' | 'crossed' | 'hip' | 'clasped' | null,
 *     { side, seconds }) asks for one. Crowds: the same shifts in the shader (2.8 cm, every 9 to 17 s, each person on
 *     their own clock); a close-up takes the hero over where the crowd's weight was.
 *   - breath: breathing by effort: faster and deeper after running or a working clip (forge's EFFORT table, else the
 *     clip's speed), back to rest over 30 to 60 s; 12 breaths a minute and under a degree at rest, the mouth a little
 *     open past half effort. h.exertion (0..1).
 *   - feet: the soles on the ground (h.ground, else the floor): a step's edge under a foot stands it flat on the higher
 *     side, a slope tilts it, the hips come down for a leg that cannot reach, the toes bend flat as the heel lifts and
 *     never go into the ground; the packs' clips whose soles went under the floor are lifted (measured once per clip;
 *     load(THREE, base, { feet: false }) leaves the clips as they were); crowds bake the same lift into their soles.
 *   - hands: hands a clip leaves stiff (the packs' claw, flat open) rest in a relaxed curl, and clips that plainly hold
 *     something close on it (answer_phone, sip_coffee, brush_teeth, ...); h.hold(obj | null, { hand: 'r' | 'l', grip:
 *     'phone' | 'cup' | 'bar' | 'bag' }) puts obj in a hand (under an anchor hold_r / hold_l; obj's origin where it is
 *     gripped: a bar along +y, a phone at its middle with +y up the screen and the screen +z, a cup's bottom, a bag's
 *     knot) and closes the fingers round it; h.held. The prop node is the clips' own, as before. Crowds bake the hands.
 *   - loose: the hems of loose tops and short sleeves (read off the mesh: a hem standing off what is under it) as well
 *     as hair, skirts and dresses sway with the body (heroes: a spring on the trunk and one on the head, WebGL 2) and
 *     move in the wind: forge.wind({ x, y, z }) (m/s, world; null calm), crowds too.
 * Feet, voice and reach (1.15), heroes:
 *   - plant: a foot on the floor is held where it landed (heel or ball, whichever is down) until it lifts, so walks,
 *     starts, stops, curves and turn steps don't skate; hero(id, { plant: false }) or h.plant = false: off. Turn steps
 *     start sooner and step faster for a big turn.
 *   - h.voice(audioElement | AudioNode | MediaStream, { context, gain }): lip sync to real sound (needs the face add-on
 *     1.1.1): the jaw opens with its loudness and the mouth's shape follows its brightness (ee, eh, ah, oh, oo); null
 *     stops it. The element is still heard.
 *   - h.reach('l' | 'r', point | Object3D | null, { weight, ease, grip }) bends the arm so the palm gets to a real
 *     thing, the fingers closing by grip; null eases back.
 *   - the chest and shoulders follow through a moment behind a start, stop or turn.
 * Crowds (1.15): far people (setFar's step) blend from pose to pose instead of jumping; far: { smooth: false } as before.
 * Variety (1.16), crowds, each from the person's p.seed (else their slot), on by default:
 *   - carriage: each person's own walk now also has a mood (confident, tired, brisk, relaxed or plain) and their age's
 *     way of moving (library.json's age: a child's bounce, a teenager's slouch, from 55 a shorter swing and a forward
 *     stoop), and standing still they keep their lean, neck, chin, shoulders and arms too. Heroes: h.style(seed |
 *     { lean, ... } | false), hero(id, { seed }) or { style: true }; close-ups take their slot's.
 *   - mirroring: half the people (crowd(id, { mirror: 0.5 }); 0 none; only when o.clips is given) play their clips
 *     mirrored left for right (name~m; not clips with a prop, in a car, in bed, or facing one side on purpose).
 *   - idle pools: a crowd asked for idle, talk, sit or walk also bakes the other loops of that kind it has (POOLS; the
 *     packs loaded, mocap_idle's among them) and each person plays their own; c.clipOf(i) is still the clip asked for,
 *     c.playing(i) theirs; crowd(id, { pools: false }) none, { pools: { idle: [...] } } your own. Packs library.json marks
 *     auto (mocap_idle) load with load() ({ autoPacks: false }: not).
 *   - glances: people at ease (no ground speed, nothing in hand, not lying, driving or busy) look aside now and then
 *     in the shader (every 6 to 14 s, 15 to 45 degrees) unless the game gives them a look; { glance: false } none.
 *   - fidgets: someone in the idle pool now and then (40 to 110 s) stretches and yawns once and goes back; { fidget:
 *     false } none.
 *   - hands: standing at rest the hands hang open and relaxed (heroes too).
 * Phones (1.17), on by default:
 *   - crowds: people take a phone out by themselves now and then and put it away again, each on their own habit from
 *     their p.seed (a spell of 8 to 50 s every 40 s to 3 minutes; about a quarter of a crowd at a time), texting (the
 *     phone in the right hand in front of the chest, the screen to the eyes, the head bowed) or, one time in four, on a
 *     call (at the right ear, the head leaning into it, talking): while the game asks for a walk, idle or sit (and their
 *     pools), they play its phone variant in step, the phone growing into the hand over the fade. The phones are one more
 *     instanced mesh per crowd (one draw call, 92 triangles a phone) skinned to the hand by the crowd's own shader. c.clipOf(i)
 *     stays the clip asked for; c.playing(i) shows walk~text, idle~call... crowd(id, { phones: false }) none, a number
 *     the share of people who ever do (1); children under 10 never. Close-ups hold a phone in step.
 *   - forge.phoneOf(clip, 'text' | 'call') makes any clip's phone variant (clip~text, clip~call: the right arm, and for
 *     text the head, in the phone's pose; the legs and pace the clip's own), fitted to each person by arm IK so the
 *     phone is at the ear or before the eyes on every body; h.phone('text' | 'call' | null) plays the variant of what a
 *     hero plays; a hero playing a phone clip holds a phone by itself (h.phoneObj) unless its hand already holds
 *     something. forge.phone() is the phone mesh (a 6.1 in phone, lit screen, for hold(obj, { grip: 'phone' })).
 *   - hold()'s 'phone' grip turned over: the back of the phone in the palm and fingers, the thumb over the screen.
 * Smaller files and better hair (1.18):
 *   - people packed small (EXT_meshopt_compression, with or without KHR_mesh_quantization) are read as they are: the
 *     decoder is in this file (no loader, no wasm, parseGLB still synchronous; about 15 ms more a person). A page that
 *     has the wasm MeshoptDecoder loaded and ready can set HumanForge.meshopt = MeshoptDecoder.
 *   - a normal map at the ordinary levels (people packed with one): heroes wear it; load(THREE, base, { normals:
 *     false }) leaves it off (phones). Crowds stay without.
 *   - hair: its edges drawn soft on an antialiased canvas (alpha to coverage; { hairSoft: false } as before), heroes'
 *     hairline and tips ending strand by strand rather than along one cut line ({ hairEnds: false } none), and the
 *     hair's own shadow (under-layers and roots darker, baked by the packer; heroes and crowds).
 *   - long hair moves (heroes, WebGL 2): hair hanging below the head (a braid, a ponytail, hair to the shoulders) is
 *     hung from a few guides read off the mesh and simulated: the ends lag and swing behind a turn or a run, hang
 *     down when the person bends, settle, blow in forge.wind, and stay out of the head, shoulders and back. Short
 *     hair is as before. hero(id, { hairSim: false }) or load(THREE, base, { hairSim: false }): the 1.17 sway alone.
 */
(function (root) {
  'use strict';
  const VERSION = '1.18.0';
  const VOICE = { ctx: null, els: new WeakMap() };   // (1.15) h.voice(): the AudioContext made, each element's source (made once)

  // ------------------------------------------------------------------ compressed files (1.18)
  /* People packed small (forge_pack.py since Dec 2026): EXT_meshopt_compression (or KHR_meshopt_compression) on the
   * buffer views and KHR_mesh_quantization on the vertex data. Read here with no loader and no wasm, so a game needs
   * nothing new and parseGLB stays synchronous: meshoptimizer 1.3's reference decoder (MIT, Arseny Kapoulkine and
   * Jasper St. Pierre; vertex codec 0 and 1, every filter). A page that has loaded the fast wasm MeshoptDecoder can
   * hand it over: HumanForge.meshopt = MeshoptDecoder (once its ready has resolved). */
  const MESHOPT = /* MESHOPT */(function () {
  const MeshoptDecoder = {};
  MeshoptDecoder.supported = true;
  MeshoptDecoder.ready = Promise.resolve();

  function assert(cond) {
    if (!cond) {
      throw new Error('Assertion failed');
    }
  }

  function dezig(v) {
    return (v >>> 1) ^ -(v & 1);
  }

  MeshoptDecoder.decodeVertexBuffer = (target, elementCount, byteStride, source, filter) => {
    assert(source[0] === 0xa0 || source[0] === 0xa1);
    const version = source[0] & 0x0f;

    const maxBlockElements = Math.min((0x2000 / byteStride) & ~0x000f, 0x100);

    const deltas = new Uint8Array(maxBlockElements * byteStride);

    const tailSize = version === 0 ? byteStride : byteStride + byteStride / 4;
    const tailDataOffs = source.length - tailSize;
    const tempData = source.slice(tailDataOffs, tailDataOffs + byteStride);
    const channels = version === 0 ? null : source.slice(tailDataOffs + byteStride, tailDataOffs + tailSize);

    let srcOffs = 1; // Skip header byte

    const headerModes = [
      [0, 2, 4, 8], // v0
      [0, 1, 2, 4], // v1, when control is 0
      [1, 2, 4, 8], // v1, when control is 1
    ];
    for (let dstElemBase = 0; dstElemBase < elementCount; dstElemBase += maxBlockElements) {
      const attrBlockElementCount = Math.min(elementCount - dstElemBase, maxBlockElements);
      const groupCount = ((attrBlockElementCount + 0x0f) & ~0x0f) >>> 4;
      const headerByteCount = ((groupCount + 0x03) & ~0x03) >>> 2;
      const controlBitsOffs = srcOffs;
      srcOffs += version === 0 ? 0 : byteStride / 4;
      deltas.fill(0x00);
      for (let byte = 0; byte < byteStride; byte++) {
        const deltaBase = byte * attrBlockElementCount;
        const controlMode = version === 0 ? 0 : (source[controlBitsOffs + (byte >>> 2)] >>> ((byte & 0x03) << 1)) & 0x03;

        if (controlMode === 2) {
          continue;
        } else if (controlMode === 3) {
          deltas.set(source.subarray(srcOffs, srcOffs + attrBlockElementCount), deltaBase);
          srcOffs += attrBlockElementCount;
          continue;
        }
        const headerBitsOffs = srcOffs;
        srcOffs += headerByteCount;

        for (let group = 0; group < groupCount; group++) {
          const mode = (source[headerBitsOffs + (group >>> 2)] >>> ((group & 0x03) << 1)) & 0x03;
          const modeBits = headerModes[version === 0 ? 0 : controlMode + 1][mode];

          const deltaOffs = deltaBase + (group << 4);

          if (modeBits === 0) {
          } else if (modeBits === 1) {
            const srcBase = srcOffs;
            srcOffs += 0x02;
            for (let m = 0; m < 0x10; m++) {
              const shift = m & 0x07;
              let delta = (source[srcBase + (m >>> 3)] >>> shift) & 0x01;
              if (delta === 1) delta = source[srcOffs++];
              deltas[deltaOffs + m] = delta;
            }
          } else if (modeBits === 2) {
            const srcBase = srcOffs;
            srcOffs += 0x04;
            for (let m = 0; m < 0x10; m++) {
              const shift = 6 - ((m & 0x03) << 1);
              let delta = (source[srcBase + (m >>> 2)] >>> shift) & 0x03;
              if (delta === 3) delta = source[srcOffs++];
              deltas[deltaOffs + m] = delta;
            }
          } else if (modeBits === 4) {
            const srcBase = srcOffs;
            srcOffs += 0x08;
            for (let m = 0; m < 0x10; m++) {
              const shift = 4 - ((m & 0x01) << 2);
              let delta = (source[srcBase + (m >>> 1)] >>> shift) & 0x0f;
              if (delta === 0xf) delta = source[srcOffs++];
              deltas[deltaOffs + m] = delta;
            }
          } else {
            deltas.set(source.subarray(srcOffs, srcOffs + 0x10), deltaOffs);
            srcOffs += 0x10;
          }
        }
      }
      for (let elem = 0; elem < attrBlockElementCount; elem++) {
        const dstElem = dstElemBase + elem;

        for (let byteGroup = 0; byteGroup < byteStride; byteGroup += 4) {
          let channelMode = version === 0 ? 0 : channels[byteGroup >>> 2] & 0x03;
          assert(channelMode !== 0x03);

          if (channelMode === 0) {
            for (let byte = byteGroup; byte < byteGroup + 4; byte++) {
              const delta = dezig(deltas[byte * attrBlockElementCount + elem]);
              const temp = (tempData[byte] + delta) & 0xff; // wrap around

              const dstOffs = dstElem * byteStride + byte;
              target[dstOffs] = tempData[byte] = temp;
            }
          } else if (channelMode === 1) {
            for (let byte = byteGroup; byte < byteGroup + 4; byte += 2) {
              const delta = dezig(deltas[byte * attrBlockElementCount + elem] + (deltas[(byte + 1) * attrBlockElementCount + elem] << 8));
              let temp = tempData[byte] + (tempData[byte + 1] << 8);

              temp = (temp + delta) & 0xffff; // wrap around

              const dstOffs = dstElem * byteStride + byte;
              target[dstOffs] = tempData[byte] = temp & 0xff;
              target[dstOffs + 1] = tempData[byte + 1] = temp >>> 8;
            }
          } else if (channelMode === 2) {
            const byte = byteGroup;
            const delta =
              deltas[byte * attrBlockElementCount + elem] +
              (deltas[(byte + 1) * attrBlockElementCount + elem] << 8) +
              (deltas[(byte + 2) * attrBlockElementCount + elem] << 16) +
              (deltas[(byte + 3) * attrBlockElementCount + elem] << 24);
            let temp = tempData[byte] + (tempData[byte + 1] << 8) + (tempData[byte + 2] << 16) + (tempData[byte + 3] << 24);

            const rot = channels[byteGroup >>> 2] >>> 4;
            temp = temp ^ ((delta >>> rot) | (delta << (32 - rot))); // rotate and XOR

            const dstOffs = dstElem * byteStride + byte;
            target[dstOffs] = tempData[byte] = temp & 0xff;
            target[dstOffs + 1] = tempData[byte + 1] = (temp >>> 8) & 0xff;
            target[dstOffs + 2] = tempData[byte + 2] = (temp >>> 16) & 0xff;
            target[dstOffs + 3] = tempData[byte + 3] = temp >>> 24;
          }
        }
      }
    }

    const tailSizePadded = Math.max(tailSize, version === 0 ? 32 : 24);
    assert(srcOffs == source.length - tailSizePadded);
    if (filter === 'OCTAHEDRAL') {
      assert(byteStride === 4 || byteStride === 8);

      const dst = new (byteStride === 4 ? Int8Array : Int16Array)(target.buffer, target.byteOffset, elementCount * 4);
      const maxInt = byteStride === 4 ? 127 : 32767;

      for (let i = 0; i < elementCount * 4; i += 4) {
        let x = dst[i + 0],
          y = dst[i + 1],
          one = dst[i + 2];
        x /= one;
        y /= one;
        const z = 1.0 - Math.abs(x) - Math.abs(y);
        const t = Math.max(-z, 0.0);
        x -= x >= 0 ? t : -t;
        y -= y >= 0 ? t : -t;
        const h = maxInt / Math.sqrt(x * x + y * y + z * z);
        dst[i + 0] = Math.round(x * h);
        dst[i + 1] = Math.round(y * h);
        dst[i + 2] = Math.round(z * h);
      }
    } else if (filter === 'QUATERNION') {
      assert(byteStride === 8);

      const dst = new Int16Array(target.buffer, target.byteOffset, elementCount * 4);

      for (let i = 0; i < elementCount * 4; i += 4) {
        const inputW = dst[i + 3];
        const maxComponent = inputW & 0x03;
        const s = Math.SQRT1_2 / (inputW | 0x03);
        let x = dst[i + 0] * s;
        let y = dst[i + 1] * s;
        let z = dst[i + 2] * s;
        let w = Math.sqrt(Math.max(0.0, 1.0 - x * x - y * y - z * z));
        dst[i + ((maxComponent + 1) % 4)] = Math.round(x * 32767);
        dst[i + ((maxComponent + 2) % 4)] = Math.round(y * 32767);
        dst[i + ((maxComponent + 3) % 4)] = Math.round(z * 32767);
        dst[i + ((maxComponent + 0) % 4)] = Math.round(w * 32767);
      }
    } else if (filter === 'EXPONENTIAL') {
      assert((byteStride & 0x03) === 0x00);

      const expBits = new Uint32Array(1);
      const expFloat = new Float32Array(expBits.buffer);

      const src = new Int32Array(target.buffer, target.byteOffset, elementCount * (byteStride / 4));
      const dst = new Float32Array(target.buffer, target.byteOffset, elementCount * (byteStride / 4));
      for (let i = 0; i < elementCount * (byteStride / 4); i++) {
        const v = src[i];
        const exp = v >> 24,
          mantissa = (v << 8) >> 8;
        expBits[0] = (exp + 127) << 23; // Equivalent to 2**exp
        dst[i] = expFloat[0] * mantissa;
      }
    } else if (filter === 'COLOR') {
      assert(byteStride === 4 || byteStride === 8);

      const maxInt = (1 << (byteStride * 2)) - 1;

      const data = new (byteStride === 4 ? Uint8Array : Uint16Array)(target.buffer, target.byteOffset, elementCount * 4);
      const dataSigned = new (byteStride === 4 ? Int8Array : Int16Array)(target.buffer, target.byteOffset, elementCount * 4);

      for (let i = 0; i < elementCount * 4; i += 4) {
        const y = data[i + 0];
        const co = dataSigned[i + 1];
        const cg = dataSigned[i + 2];
        const alphaInput = data[i + 3];
        const alphaBit = 31 - Math.clz32(alphaInput);
        const as = (1 << (alphaBit + 1)) - 1;
        const r = y + co - cg;
        const g = y + cg;
        const b = y - co - cg;
        let a = alphaInput & (as >> 1);
        a = (a << 1) | (a & 1);
        const ss = maxInt / as;
        data[i + 0] = Math.round(r * ss);
        data[i + 1] = Math.round(g * ss);
        data[i + 2] = Math.round(b * ss);
        data[i + 3] = Math.round(a * ss);
      }
    }
  };

  function readfifo(fifo, n) {
    return fifo[(fifo.offset - 1 - n) & (fifo.length - 1)];
  }

  function pushfifo(fifo, n) {
    const offset = fifo.offset;
    fifo[offset] = n;
    fifo.offset = (offset + 1) & (fifo.length - 1);
  }

  MeshoptDecoder.decodeIndexBuffer = (target, count, byteStride, source) => {
    assert(source[0] === 0xe1);
    assert(count % 3 === 0);
    assert(byteStride === 2 || byteStride === 4);

    let dst;
    if (byteStride === 2) dst = new Uint16Array(target.buffer);
    else dst = new Uint32Array(target.buffer);

    const triCount = count / 3;

    let codeOffs = 0x01;
    let dataOffs = codeOffs + triCount;
    let codeauxOffs = source.length - 0x10;

    function readLEB128() {
      let n = 0;
      for (let i = 0; ; i += 7) {
        const b = source[dataOffs++];
        n |= (b & 0x7f) << i;

        if (b < 0x80) return n;
      }
    }

    let next = 0,
      last = 0;
    const edgefifo = new Uint32Array(32);
    const vertexfifo = new Uint32Array(16);
    edgefifo.offset = 0;
    vertexfifo.offset = 0;

    function decodeIndex(v) {
      return (last += dezig(v));
    }

    let dstOffs = 0;
    for (let i = 0; i < triCount; i++) {
      const code = source[codeOffs++];
      const b0 = code >>> 4,
        b1 = code & 0x0f;

      if (b0 < 0x0f) {
        const a = readfifo(edgefifo, (b0 << 1) + 0),
          b = readfifo(edgefifo, (b0 << 1) + 1);
        let c = -1;

        if (b1 === 0x00) {
          c = next++;
          pushfifo(vertexfifo, c);
        } else if (b1 < 0x0d) {
          c = readfifo(vertexfifo, b1);
        } else if (b1 === 0x0d) {
          c = --last;
          pushfifo(vertexfifo, c);
        } else if (b1 === 0x0e) {
          c = ++last;
          pushfifo(vertexfifo, c);
        } else if (b1 === 0x0f) {
          const v = readLEB128();
          c = decodeIndex(v);
          pushfifo(vertexfifo, c);
        }
        pushfifo(edgefifo, b);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, a);

        dst[dstOffs++] = a;
        dst[dstOffs++] = b;
        dst[dstOffs++] = c;
      } else {
        let a = -1,
          b = -1,
          c = -1;

        if (b1 < 0x0e) {
          const e = source[codeauxOffs + b1];
          const z = e >>> 4,
            w = e & 0x0f;

          a = next++;

          if (z === 0x00) b = next++;
          else b = readfifo(vertexfifo, z - 1);

          if (w === 0x00) c = next++;
          else c = readfifo(vertexfifo, w - 1);

          pushfifo(vertexfifo, a);
          if (z === 0x00) pushfifo(vertexfifo, b);
          if (w === 0x00) pushfifo(vertexfifo, c);
        } else {
          const e = source[dataOffs++];
          if (e === 0x00) next = 0;

          const z = e >>> 4,
            w = e & 0x0f;

          if (b1 === 0x0e) a = next++;
          else a = decodeIndex(readLEB128());

          if (z === 0x00) b = next++;
          else if (z === 0x0f) b = decodeIndex(readLEB128());
          else b = readfifo(vertexfifo, z - 1);

          if (w === 0x00) c = next++;
          else if (w === 0x0f) c = decodeIndex(readLEB128());
          else c = readfifo(vertexfifo, w - 1);

          pushfifo(vertexfifo, a);
          if (z === 0x00 || z === 0x0f) pushfifo(vertexfifo, b);
          if (w === 0x00 || w === 0x0f) pushfifo(vertexfifo, c);
        }

        pushfifo(edgefifo, a);
        pushfifo(edgefifo, b);
        pushfifo(edgefifo, b);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, c);
        pushfifo(edgefifo, a);

        dst[dstOffs++] = a;
        dst[dstOffs++] = b;
        dst[dstOffs++] = c;
      }
    }
  };

  MeshoptDecoder.decodeIndexSequence = (target, count, byteStride, source) => {
    assert(source[0] === 0xd1);
    assert(byteStride === 2 || byteStride === 4);

    let dst;
    if (byteStride === 2) dst = new Uint16Array(target.buffer);
    else dst = new Uint32Array(target.buffer);

    let dataOffs = 0x01;

    function readLEB128() {
      let n = 0;
      for (let i = 0; ; i += 7) {
        const b = source[dataOffs++];
        n |= (b & 0x7f) << i;

        if (b < 0x80) return n;
      }
    }

    const last = new Uint32Array(2);

    for (let i = 0; i < count; i++) {
      const v = readLEB128();
      const b = v & 0x01;
      const delta = dezig(v >>> 1);
      dst[i] = last[b] += delta;
    }
  };

  MeshoptDecoder.decodeGltfBuffer = (target, count, size, source, mode, filter) => {
    const table = {
      ATTRIBUTES: MeshoptDecoder.decodeVertexBuffer,
      TRIANGLES: MeshoptDecoder.decodeIndexBuffer,
      INDICES: MeshoptDecoder.decodeIndexSequence,
    };
    assert(table[mode] !== undefined);
    table[mode](target, count, size, source, filter);
  };

  MeshoptDecoder.decodeGltfBufferAsync = (count, size, source, mode, filter) => {
    const target = new Uint8Array(count * size);
    MeshoptDecoder.decodeGltfBuffer(target, count, size, source, mode, filter);
    return Promise.resolve(target);
  };
  return MeshoptDecoder;
  })()/* /MESHOPT */;

  // ------------------------------------------------------------------ GLB reading
  const CT = { 5126: Float32Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5122: Int16Array, 5120: Int8Array };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

  function parseGLB(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
    let off = 12, json = null, bin = null;
    while (off < buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
      else if (type === 0x004e4942) bin = buf.slice(off + 8, off + 8 + len);
      off += 8 + len;
    }
    // (1.18) compressed buffer views (meshopt): each decoded once, when first read
    const dec = {};
    const bytes = (vi) => {
      const v = json.bufferViews[vi], x = v.extensions && (v.extensions.EXT_meshopt_compression || v.extensions.KHR_meshopt_compression);
      if (!x) return { buf: bin, off: v.byteOffset || 0, stride: v.byteStride || 0 };
      if (!dec[vi]) {
        const out = new Uint8Array(x.count * x.byteStride);
        (HF.meshopt || MESHOPT).decodeGltfBuffer(out, x.count, x.byteStride, new Uint8Array(bin, x.byteOffset || 0, x.byteLength), x.mode, x.filter || 'NONE');
        dec[vi] = out;
      }
      return { buf: dec[vi].buffer, off: 0, stride: x.mode === 'ATTRIBUTES' ? x.byteStride : 0, len: dec[vi].byteLength };
    };
    const acc = (i) => {
      const a = json.accessors[i], T = CT[a.componentType], nc = NC[a.type];
      if (a.bufferView === undefined) return new T(a.count * nc);
      const b = bytes(a.bufferView), base = b.off + (a.byteOffset || 0), st = b.stride, sz = T.BYTES_PER_ELEMENT;
      if ((!st || st === nc * sz) && base % sz === 0) return new T(b.buf, base, a.count * nc);
      // interleaved or padded vertex data (byteStride, as glTF-Transform and gltfpack write it), or data not on its
      // type's boundary: copy each element out into a packed array
      const out = new T(a.count * nc), step = st || nc * sz, dv = new DataView(b.buf);
      const rd = { 5126: 'getFloat32', 5121: 'getUint8', 5123: 'getUint16', 5125: 'getUint32', 5122: 'getInt16', 5120: 'getInt8' }[a.componentType];
      for (let k = 0; k < a.count; k++) for (let c = 0; c < nc; c++) out[k * nc + c] = dv[rd](base + k * step + c * sz, true);
      return out;
    };
    // (1.18) an accessor as plain floats whatever it is stored as (KHR_mesh_quantization: bytes and shorts, normalised
    // or not), so everything after reads positions, normals and UVs as it always has
    const UNIT = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
    const floats = (i) => {
      const a = json.accessors[i], r = acc(i);
      if (a.componentType === 5126) return r;
      const out = new Float32Array(r.length), u = a.normalized ? UNIT[a.componentType] : 0;
      if (u) for (let k = 0; k < r.length; k++) out[k] = Math.max(r[k] / u, -1); else out.set(r);
      return out;
    };
    const view = (i) => { const b = bytes(i), v = json.bufferViews[i]; return new Uint8Array(b.buf, b.off, b.len || v.byteLength); };
    return { json, acc, floats, view };
  }

  async function fetchBuf(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Human Forge: ' + url + ' ' + r.status);
    return r.arrayBuffer();
  }

  // decoded off the main thread as an ImageBitmap where the browser can, so uploading a close-up person's 2048 maps
  // doesn't also decode them in the frame; every texture made from one keeps flipY false, which is how glTF pictures
  // are laid out, and the tiling micro and weave maps don't care
  function loadImage(bytes, mime) {
    if (typeof createImageBitmap === 'function') return createImageBitmap(new Blob([bytes], { type: mime }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => loadImg(bytes, mime));
    return loadImg(bytes, mime);
  }
  function loadImg(bytes, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => { URL.revokeObjectURL(url); res(im); };
      im.onerror = rej;
      im.src = url;
    });
  }

  // ------------------------------------------------------------------ hair
  /* Hair shaded as hair, not painted plastic: two highlights that run across the strands (Kajiya-Kay, as film and games
   * shade hair cards: a near-white one, and a broader one in the hair's own colour shifted down the strand), each strand
   * catching them a little differently, light through the hair when it is lit from behind, and alpha kept up in the
   * smaller mipmaps so thin hair does not wear away with distance. The strand direction comes from the texture: strands
   * run along v (axis 0) or u (axis 1).
   *   o.rect   the hair's part of the texture [u0, v0, u1, v1] (default: all of it)
   *   o.axis   0 or 1;  o.lum: the hair's mean linear brightness, its strands are told apart by it (default 0.1)
   *   o.size   the texture's size in pixels (the mipmap level is worked out from it)
   *   o.shine  0..2, how glossy (default 1)
   *   o.ends   (1.18) true: soft hairline and ragged tips (four more texture reads a pixel: for people seen close)
   *   o.soft   (1.18) true: alpha to coverage (the hair's edges soft on an antialiased canvas; the built people's by default)
   *   o.head   (1.18) [x, y, z, radius]: the head's middle and radius in the mesh's rest space: salt and pepper then
   *            starts at the temples and crown (hfSaltAt) rather than evenly; uniforms.hfHairHead later
   *   o.grey   the texture is grey (forge_morph.py's _g.webp, brightness over the mean, / 1.8): tint it with
   *            material.userData.hfHair.tint (a linear THREE.Color)
   * Works on a MeshStandardMaterial already patched or not; returns it. */
  const GLSL_HAIR_PARS = `
    uniform vec4 hfHairRect;
    uniform float hfHairAxis, hfHairLum, hfHairShine, hfHairGrey, hfHairSalt, hfTexSize, hfLightK, hfLegacy;
    // a lamp's light falling off with distance, as three has it (before r155 its own way)
    float hfAtt(float d, float cut, float decay) {
      if (hfLegacy > 0.5) return (cut > 0.0 && decay > 0.0) ? pow(clamp(1.0 - d / cut, 0.0, 1.0), decay) : 1.0;
      float a = 1.0 / max(pow(d, decay), 0.01);
      if (cut > 0.0) a *= pow2(clamp(1.0 - pow4(d / cut), 0.0, 1.0));
      return a;
    }
    uniform vec3 hfHairTint;
    float hfInHair() { vec2 u = HF_UV; return step(hfHairRect.x, u.x) * step(u.x, hfHairRect.z) * step(hfHairRect.y, u.y) * step(u.y, hfHairRect.w); }
    varying vec3 vHfStrand;
    varying float vHfHairAo;
    // (1.18) grey that starts where it does on a head: the share of white strands at a place on the head, from the share
    // asked for (g). hfHairHead: the head's middle (the mesh's rest space) and its radius (0: the same share
    // everywhere, as before). The temples go first (2 x), then the sides and the crown, the back of the head last
    // (0.4 x); past 0.6 the rest catches up, and at 1 every strand is white. forge_pack.py's salt() and the designer
    // use the same sum.
    uniform vec4 hfHairHead;
    varying vec3 vHfHairP;
    float hfSaltAt(float g) {
      if (hfHairHead.w <= 0.0) return g;
      vec3 q = (vHfHairP - hfHairHead.xyz) / hfHairHead.w;
      float t = smoothstep(0.45, 0.85, abs(q.x)) * smoothstep(-0.5, 0.1, q.z) * (1.0 - smoothstep(0.45, 0.9, q.y));
      float c = smoothstep(0.5, 0.95, q.y) * smoothstep(0.45, -0.25, q.z);
      float w = 0.4 + 1.6 * max(t, 0.5 * c);
      return clamp(g * w + max(0.0, g - 0.6) * 1.5, 0.0, 1.0);
    }
    float hfStrand(vec3 T, vec3 H, float e) { float th = dot(T, H); return pow(max(1.0 - th * th, 0.0), e); }
    vec3 hfHairLight(vec3 L, vec3 col, vec3 N, vec3 V, vec3 T1, vec3 T2, vec3 hc, float gl) {
      vec3 H = normalize(L + V);
      float wrap = clamp(dot(N, L) * 0.6 + 0.4, 0.0, 1.0);
      vec3 s = mix(vec3(1.0), hc / max(max(hc.r, max(hc.g, hc.b)), 1e-3), 0.45) * hfStrand(T1, H, 70.0) * 0.1 + hc * hfStrand(T2, H, 14.0) * gl;
      vec3 through = hc * pow(clamp(dot(-L, V), 0.0, 1.0), 6.0) * 0.5;
      return col * (s * wrap * hfHairShine + through) * hfLightK;
    }
  `;
  const GLSL_HAIR_TINT = `
    // salt and pepper's strands across the texture, and how many of them a pixel spans (out here: derivatives need the whole quad)
    float hfAc = (hfHairAxis < 0.5 ? HF_UV.x : HF_UV.y) * 1000.0, hfAl = hfHairAxis < 0.5 ? HF_UV.y : HF_UV.x;
    float hfSw = fwidth(hfAc);
    // (1.18) the hair's own shadow: under-layers and roots darker (baked per vertex by forge_pack.py, the preview's hfAo)
    if (hfInHair() > 0.5) diffuseColor.rgb *= 1.0 - 0.55 * vHfHairAo;
    if ((hfHairGrey > 0.5 || hfHairSalt > 0.0) && hfInHair() > 0.5) {
      vec3 W = vec3(0.2126, 0.7152, 0.0722);
      float k;
      if (hfHairGrey > 0.5) {
        // grey hair texture: brightness over the hair's mean; darker parts deeper and richer, lighter ones paler (hair's
        // own scattering), not one colour scaled
        k = diffuseColor.r * 1.8;
        float l = max(dot(hfHairTint, W), 1e-4);
        vec3 q = pow(max(hfHairTint / l, vec3(1e-4)), vec3(clamp(1.0 + 0.35 * (1.0 - k), 0.75, 1.4)));
        diffuseColor.rgb = q / max(dot(q, W), 1e-4) * l * k;
      } else k = dot(diffuseColor.rgb, W) / max(hfHairLum, 1e-3);   // (1.18) hair in its own colours (the built people): the same, over its mean
      if (hfHairSalt > 0.0) {
        // salt and pepper: a share of the strands white, the rest a little duller (forge_pack.py's salt(), the same sum)
        float h = fract(floor(hfAc + 3.0 * sin(hfAl * 23.0)) * 0.1031); h *= h + 33.33; h *= h + h; h = fract(h);
        float hfSalt = hfSaltAt(hfHairSalt);   // (1.18) more at the temples and crown, with hfHairHead
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, W)), 0.15 * hfSalt);
        vec3 hfWh = vec3(0.3, 0.29, 0.275) * min(k, 1.5);  // unpigmented hair: silvery, its brightness the strand's own
        // a strand thinner than a pixel: the share of white, evenly (no shimmer as it moves)
        float hfW = mix(step(h, hfSalt), hfSalt, smoothstep(0.35, 0.9, hfSw));
        diffuseColor.rgb = mix(diffuseColor.rgb, hfWh, hfW);
      }
    }
  `;
  const GLSL_HAIR_ALPHA = `
    { vec2 t = HF_UV * hfTexSize; vec2 dx = dFdx(t), dy = dFdy(t);
      diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.25; }
  `;
  /* (1.18) soft hairline and ragged tips, the designer's rule (designer.js HAIR_ENDS, the same sums): each strand across
   * the texture fades out at its own point along the texture's soft edge, and near a hard edge (the texture a few mm
   * either way along the strand) strands drop out at their own points, so a hairline or a blunt cut ends in single
   * strands, not along one line. Eased out once a strand is thinner than a pixel (far people: the texture's own edge,
   * nothing to shimmer). With alpha to coverage (a canvas with antialiasing) each strand is drawn soft. */
  const GLSL_HAIR_ENDS = `
    #ifdef USE_MAP
    { // the hair's part of the atlas is a small copy of its own texture: strands and millimetres counted in that one
      float hfRw = max(hfHairAxis < 0.5 ? hfHairRect.z - hfHairRect.x : hfHairRect.w - hfHairRect.y, 0.05);
      float hfRl = max(hfHairAxis < 0.5 ? hfHairRect.w - hfHairRect.y : hfHairRect.z - hfHairRect.x, 0.05);
      float hfA = diffuseColor.a, hfS = floor(hfAc * 0.6 / hfRw);
      vec2 hfO = (hfHairAxis < 0.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0)) / hfTexSize * hfRl;
      float hfNear = 1.0 - 0.25 * (texture2D(map, HF_UV + hfO * 6.0).a + texture2D(map, HF_UV - hfO * 6.0).a +
        texture2D(map, HF_UV + hfO * 16.0).a + texture2D(map, HF_UV - hfO * 16.0).a);
      float hfK = hfInHair() * (1.0 - smoothstep(0.6, 1.6, hfSw * 0.6 / hfRw));
      if (hfK > 0.0) {
        float hfB = hfA;
        if (hfA < 0.98) {
          float hfR = fract(sin(hfS * 12.9898) * 43758.5453), hfT = 0.1 + 0.5 * hfR;
          hfB = smoothstep(hfT - 0.1, hfT + 0.1, hfA);
        }
        float hfE = clamp(hfNear, 0.0, 1.0);
        if (hfE > 0.0) hfB *= smoothstep(-0.05, 0.05, fract(sin(hfS * 78.233) * 43758.5453) - hfE * 0.9);
        diffuseColor.a = mix(hfA, hfB, hfK);
      }
    }
    #endif
  `;
  const GLSL_HAIR_LIGHT = `
    vec3 hfP = -vViewPosition;
    vec3 dpx = dFdx(hfP), dpy = dFdy(hfP);
    vec2 dux = dFdx(HF_UV), duy = dFdy(HF_UV);  // outside the branch: derivatives need the whole pixel quad
    // scaled up to about 1 (the direction is the same): a pixel's steps are tiny, their products under mediump's range
    float hfSp = max(max(length(dpx), length(dpy)), 1e-20), hfSu = max(max(length(dux), length(duy)), 1e-20);
    dpx /= hfSp; dpy /= hfSp; dux /= hfSu; duy /= hfSu;
    if (hfInHair() > 0.5) {
      // the strand: smooth, from the mesh (strands()); else this triangle's own, from the UVs' screen-space steps
      vec3 hfT = dot(vHfStrand, vHfStrand) > 1e-8 ? vHfStrand : hfHairAxis < 0.5 ? dux.x * dpy - duy.x * dpx : duy.y * dpx - dux.y * dpy;
      vec3 hfN = normal;
      hfT = hfT - hfN * dot(hfT, hfN);
      if (dot(hfT, hfT) > 1e-6) {
        hfT = normalize(hfT);
        vec3 hfV = normalize(vViewPosition);
        vec3 hc = diffuseColor.rgb;
        float g = clamp(dot(hc, vec3(0.2126, 0.7152, 0.0722)) / max(hfHairLum, 1e-3), 0.0, 2.0);
        float j = (g - 1.0) * 0.25;
        vec3 T1 = normalize(hfT + hfN * (0.1 + j)), T2 = normalize(hfT + hfN * (-0.15 + j));
        vec3 hs = vec3(0.0);
        float gl = 0.4 + 0.6 * g;
        #if NUM_DIR_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
            hs += hfHairLight(directionalLights[ i ].direction, directionalLights[ i ].color, hfN, hfV, T1, T2, hc, gl);
          }
          #pragma unroll_loop_end
        #endif
        #if NUM_HEMI_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
            hs += 0.35 * hfHairLight(hemisphereLights[ i ].direction, hemisphereLights[ i ].skyColor, hfN, hfV, T1, T2, hc, gl);
          }
          #pragma unroll_loop_end
        #endif
        // lamps: point and spot lights (a room at night), each falling off as three's do
        #if NUM_POINT_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
            { vec3 lv = pointLights[ i ].position - hfP; float d = length(lv);
              hs += hfHairLight(lv / max(d, 1e-4), pointLights[ i ].color * hfAtt(d, pointLights[ i ].distance, pointLights[ i ].decay), hfN, hfV, T1, T2, hc, gl); }
          }
          #pragma unroll_loop_end
        #endif
        #if NUM_SPOT_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
            { vec3 lv = spotLights[ i ].position - hfP; float d = length(lv); vec3 L = lv / max(d, 1e-4);
              float cone = smoothstep(spotLights[ i ].coneCos, spotLights[ i ].penumbraCos, dot(L, spotLights[ i ].direction));
              hs += hfHairLight(L, spotLights[ i ].color * hfAtt(d, spotLights[ i ].distance, spotLights[ i ].decay) * cone, hfN, hfV, T1, T2, hc, gl); }
          }
          #pragma unroll_loop_end
        #endif
        reflectedLight.directSpecular += hs * diffuseColor.a;
      }
    }
  `;
  const GLSL_HAIR_VPARS = `
    attribute vec3 hfStrand;
    varying vec3 vHfStrand;
    varying float vHfHairAo;
    varying vec3 vHfHairP;
  `;
  const GLSL_HAIR_VERTEX = `
    {
      vec3 hfS = hfStrand;
      vHfHairP = position;
      // (1.18) how deep in the hair this vertex lies, carried in the strand's length (strands(): 1 open, 0.25 deepest)
      float hfSl = length(hfS);
      vHfHairAo = hfSl > 1e-4 ? clamp((1.0 - hfSl) / 0.75, 0.0, 1.0) : 0.0;
      #ifdef HF_CROWD
        hfS = mat3(hfM) * hfS;
      #endif
      #ifdef USE_SKINNING
        hfS = (skinMatrix * vec4(hfS, 0.0)).xyz;
      #endif
      #ifdef USE_INSTANCING
        hfS = mat3(instanceMatrix) * hfS;
      #endif
      vHfStrand = mat3(modelViewMatrix) * hfS;
    }
  `;
  /* each vertex's strand direction (along the hair texture's v, or u with axis 1), smoothed over its triangles, as the
   * geometry's hfStrand attribute: the hair shader's highlights follow it. Only triangles inside o.rect count. */
  function strands(THREE, g, o) {
    o = o || {};
    const P = g.attributes.position.array, UV = g.attributes.uv.array, n = P.length / 3;
    const I = g.index ? g.index.array : null, nt = (I ? I.length : n) / 3;
    const r = o.rect || [0, 0, 1, 1], ax = o.axis || 0;
    let a = g.attributes.hfStrand;
    if (!a || a.count !== n) { a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('hfStrand', a); }
    const S = a.array;
    S.fill(0);
    for (let t = 0; t < nt; t++) {
      const i0 = I ? I[t * 3] : t * 3, i1 = I ? I[t * 3 + 1] : t * 3 + 1, i2 = I ? I[t * 3 + 2] : t * 3 + 2;
      const u0 = UV[i0 * 2], v0 = UV[i0 * 2 + 1], du1 = UV[i1 * 2] - u0, dv1 = UV[i1 * 2 + 1] - v0, du2 = UV[i2 * 2] - u0, dv2 = UV[i2 * 2 + 1] - v0;
      const cu = u0 + (du1 + du2) / 3, cv = v0 + (dv1 + dv2) / 3;
      if (cu < r[0] || cu > r[2] || cv < r[1] || cv > r[3]) continue;
      const det = du1 * dv2 - du2 * dv1;
      if (!det) continue;
      // dp/du = (e1 dv2 - e2 dv1) / det, dp/dv = (e2 du1 - e1 du2) / det
      const ka = ax ? dv2 : -du2, kb = ax ? -dv1 : du1;
      let x = 0, y = 0, z = 0;
      for (let c = 0; c < 3; c++) {
        const e1 = P[i1 * 3 + c] - P[i0 * 3 + c], e2 = P[i2 * 3 + c] - P[i0 * 3 + c], d = (e1 * ka + e2 * kb) / det;
        if (c === 0) x = d; else if (c === 1) y = d; else z = d;
      }
      const l = Math.hypot(x, y, z);
      if (!l) continue;
      x /= l; y /= l; z /= l;
      for (const i of [i0, i1, i2]) { S[i * 3] += x; S[i * 3 + 1] += y; S[i * 3 + 2] += z; }
    }
    // (1.18) the hair's own shadow rides in the strand's length (no attribute to spare in a crowd): 1 open hair, 0.25
    // the deepest; from _CLOTH's second byte (forge_pack.py: 0 open, 255 deepest; people packed before have 0)
    const C = g.attributes.hfCloth, ao = C && C.itemSize >= 2 ? C.array : null, cs = C ? C.itemSize : 0;
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]);
      if (l) { const k = (ao ? 1 - 0.75 * ao[i * cs + 1] / 255 : 1) / l; S[i * 3] *= k; S[i * 3 + 1] *= k; S[i * 3 + 2] *= k; }
    }
    a.needsUpdate = true;
    return g;
  }
  function hair(THREE, mat, o) {
    o = o || {};
    const U = {
      hfHairRect: { value: new THREE.Vector4().fromArray(o.rect || [0, 0, 1, 1]) },
      hfHairAxis: { value: o.axis || 0 }, hfHairLum: { value: o.lum || 0.1 }, hfHairShine: { value: o.shine === undefined ? 1 : o.shine },
      hfHairGrey: { value: o.grey ? 1 : 0 }, hfHairSalt: { value: +o.salt || 0 }, hfHairTint: { value: new THREE.Color(1, 1, 1) },
      hfHairHead: { value: new THREE.Vector4().fromArray(o.head || [0, 0, 0, 0]) },
      hfTexSize: { value: o.size || 1024 }, hfLightK: { value: 1 }, hfLegacy: { value: 0 }
    };
    mat.userData.hfHair = { uniforms: U, tint: U.hfHairTint.value };
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      // the lights' units: before r155 (or with legacy lights) a light's colour is already times pi
      const legacy = 'useLegacyLights' in sh ? sh.useLegacyLights : 'physicallyCorrectLights' in sh ? !sh.physicallyCorrectLights : parseInt(THREE.REVISION, 10) < 155;
      U.hfLightK.value = legacy ? 1 : 1 / Math.PI; U.hfLegacy.value = legacy ? 1 : 0;
      Object.assign(sh.uniforms, U);
      // the map's UVs: vMapUv from r151, vUv before
      const uv = /vMapUv/.test(THREE.ShaderChunk.uv_pars_fragment) ? 'vMapUv' : 'vUv';
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + GLSL_HAIR_VPARS)
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n' + GLSL_HAIR_VERTEX);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n#define HF_UV ' + uv + '\n' + GLSL_HAIR_PARS)
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + GLSL_HAIR_TINT)
        .replace('#include <alphatest_fragment>', GLSL_HAIR_ALPHA + (o.ends ? GLSL_HAIR_ENDS : '') + '#include <alphatest_fragment>')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GLSL_HAIR_LIGHT);
    };
    const key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = function () { return 'hfHair' + (o.ends ? 'e' : '') + (key ? key.call(this) : ''); };
    // (1.18) hair edges drawn soft where the canvas is antialiased (three r127 on; nothing without MSAA)
    if (o.soft && 'alphaToCoverage' in mat) mat.alphaToCoverage = true;
    mat.needsUpdate = true;
    return mat;
  }

  /* the ultra tier's skin (from 1.4; people built since carry _SKIN per vertex: pores, ridges, creases, and 1 on skin):
     the fine relief from the library's micro map (skin_micro.webp, laid over the skin in the body's own space, so pores
     keep their size in mm and stay put as it moves), bumped through the screen's derivatives and faded out once a pixel
     is wider than about half a millimetre; and light through the skin, the diffuse light wrapped round past the
     terminator, further in red than in blue, off the normal without the fine relief, further where the skin curves
     sharply, and (1.8) light from behind glowing red through thin parts (ears, fingers), the curvature from the mesh's
     own normals. The designer's (designer.js) sums.
     o: { micro (texture, repeating), tileMm, smooth (0..1), age (years), matte (0..1, foundation), sss (0..1) } */
  const SKIN_PARS = `
uniform sampler2D hfSkMicro;
uniform vec4 hfSkSet;     // mm per unit, the micro map's square (mm), the light through the skin, the fine lines' depth
uniform vec2 hfSkSoft;    // smoothness, foundation
varying vec4 vHfSkin;
varying vec3 vHfSkP, vHfSkN;
vec3 hfDN;
float hfMicroH(vec3 p, vec3 w, vec4 amp) {
  vec3 q = p * hfSkSet.x / hfSkSet.y;
  vec4 a = texture2D(hfSkMicro, q.yz + vec2(0.31, 0.17)) * w.x + texture2D(hfSkMicro, q.xz + vec2(0.57, 0.83)) * w.y + texture2D(hfSkMicro, q.xy) * w.z;
  return dot(a * 2.0 - 1.0, amp);
}
vec3 hfBumpS(vec3 pos, vec3 n, vec2 dH, float fd) {
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}
float hfCurv = 0.0;  // how sharply the skin curves (1/m, the mesh's own normals): ears, fingers most (1.8)
vec3 hfSkinNL(vec3 L, vec3 n) {
  if (vHfSkin.a < 0.5) return vec3(clamp(dot(n, L), 0.0, 1.0));
  float nl = dot(normalize(mix(hfDN, n, 0.35)), L);
  vec3 w = hfSkSet.z * vec3(0.5, 0.2, 0.12) * (0.75 + 0.65 * smoothstep(20.0, 200.0, hfCurv));
  return pow(clamp((nl + w) / (1.0 + w), 0.0, 1.0), vec3(1.0) + w);
}
// light from behind through thin skin (ears, fingers, the nostrils' wings), red; not at an outline (1.8)
vec3 hfSkinThrough(vec3 L, vec3 V) {
  if (vHfSkin.a < 0.5) return vec3(0.0);
  // (nor near the body's middle line: the lids, nostrils and lips curve sharply with the head behind them)
  float thin = smoothstep(110.0, 320.0, hfCurv) * smoothstep(0.15, 0.45, abs(dot(hfDN, V))) * smoothstep(52.0, 68.0, abs(vHfSkP.x) * hfSkSet.x);
  if (thin <= 0.0) return vec3(0.0);
  float t = pow(clamp(dot(V, -normalize(L + hfDN * 0.4)), 0.0, 1.0), 4.0);
  return hfSkSet.z * thin * t * vec3(0.75, 0.18, 0.08);
}
`;
  const SKIN_NORMAL = `
  hfDN = normal;
  if (vHfSkin.a > 0.5) {
    hfCurv = min(length(fwidth(normalize(vNormal))) / max(length(fwidth(vViewPosition)), 1e-6), 400.0);
    float fp = length(fwidth(vHfSkP)) * hfSkSet.x;
    float fade = 1.0 - smoothstep(0.35, 1.2, fp);
    float sm = hfSkSoft.x, keep = 1.0 - 0.55 * hfSkSoft.y * step(0.3, vHfSkin.r);
    vec4 amp = vec4(0.06 * vHfSkin.r * (1.0 - 0.35 * sm), 0.04 * smoothstep(0.3, 1.0, vHfSkin.b) * hfSkSet.w * (1.0 - 0.6 * sm) + 0.005 * hfSkSet.w,
      0.05 * vHfSkin.g, 0.1 * smoothstep(0.4, 1.0, vHfSkin.r) * (1.0 - 0.35 * sm)) * keep;
    if (fade > 0.0) {
      vec3 w = pow(abs(normalize(vHfSkN)), vec3(4.0)); w /= w.x + w.y + w.z;
      vec3 px = dFdx(vHfSkP), py = dFdy(vHfSkP);
      float h0 = hfMicroH(vHfSkP, w, amp);
      vec2 dH = vec2(hfMicroH(vHfSkP + px, w, amp) - h0, hfMicroH(vHfSkP + py, w, amp) - h0) * 0.001 * fade;
      normal = hfBumpS(-vViewPosition, normal, dH, gl_FrontFacing ? 1.0 : -1.0);
      float pit = clamp(-h0 / 0.04, 0.0, 1.0) * fade;
      diffuseColor.rgb *= 1.0 - 0.1 * pit;
      roughnessFactor = min(1.0, roughnessFactor + 0.18 * pit);
    }
  }
`;
  function skinLight(chunk) {
    return chunk
      .replace(/float dotNL = saturate\( dot\( ([\w.]+), directLight\.direction \) \);/, (m, n) => m + '\n\tvec3 hfIrrD = hfSkinNL( directLight.direction, ' + n + ' ) * directLight.color;')
      .replace(/irradiance \*= PI;/, 'irradiance *= PI; hfIrrD *= PI;')
      .replace(/reflectedLight\.directDiffuse \+= ([^;]*?)irradiance \* BRDF_([^;]*);/, 'reflectedLight.directDiffuse += $1hfIrrD * BRDF_$2;\n\treflectedLight.directDiffuse += directLight.color * hfSkinThrough( directLight.direction, normalize( vViewPosition ) ) * material.diffuseColor;');
  }
  function skin(THREE, mat, o) {
    o = o || {};
    const U = {
      hfSkMicro: { value: o.micro },
      hfSkSet: { value: new THREE.Vector4(1000 * (o.unit || 1), o.tileMm || 16, o.sss === undefined ? 1 : o.sss, 0.7 + Math.min(1.3, Math.max(0, ((o.age || 30) - 18) / 40))) },
      hfSkSoft: { value: new THREE.Vector2(o.smooth || 0, o.matte || 0) }
    };
    mat.userData.hfSkin = { uniforms: U };
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec4 hfSkin;\nvarying vec4 vHfSkin;\nvarying vec3 vHfSkP, vHfSkN;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHfSkin = hfSkin; vHfSkP = position; vHfSkN = normal;');
      sh.fragmentShader = SKIN_PARS + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SKIN_NORMAL)
        .replace('#include <lights_physical_pars_fragment>', skinLight(THREE.ShaderChunk.lights_physical_pars_fragment));
    };
    mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|hfskin'; };
    mat.needsUpdate = true;
    return mat;
  }

  /* peach fuzz (from 1.6; people packed since carry _FUZZ per vertex: how much shows there, laid down by foundation, and
     the way the hairs lie, from tools/forge_skin.py's skin_fuzz.webp; extras.forge.fuzz gives how much on the whole and
     the hairs' colour): fine hairs standing off the skin catch light skimming it and light from behind (a sheen into
     three's direct light: Charlie, Estevez and Kulla 2017, with Neubelt and Pettineo's visibility) and brighten the
     ambient light where the skin turns away (a rim), on every LOD for a few instructions a light; with strands (the ultra
     tier) the hairs themselves once a pixel is under about a fifth of a millimetre: pale, about 25 microns thick, 0.6 to
     1.3 mm long, each in its own cell of the skin's surface at rest. The designer's (designer.js) sums.
     fuzz(THREE, mat, o): o { amount (0..1), color ([r, g, b] linear), strands (true: the hairs), unit (mm per unit of
     position; 1000 for metres) } */
  const FUZZ_PARS = `
uniform vec4 hfFzU;       // how much (spec.face.fuzz), the hairs' colour (linear)
varying vec4 vHfFz;       // how much shows here, the way the hairs lie (x, y, z as 0..1)
float hfFzAmt() { return vHfFz.x * hfFzU.x; }
vec3 hfFuzzSheen(vec3 L, vec3 n, vec3 V) {
  float a = hfFzAmt();
  if (a <= 0.0) return vec3(0.0);
  vec3 H = normalize(L + V);
  float nl = clamp(dot(n, L), 0.0, 1.0), nv = clamp(abs(dot(n, V)), 1e-3, 1.0), nh = clamp(dot(n, H), 0.0, 1.0);
  float D = 4.5 * pow(max(1.0 - nh * nh, 1e-4), 1.25) / 6.2831853;   // sheen roughness 0.4
  float vis = 1.0 / (4.0 * (nl + nv - nl * nv) + 1e-3);
  return hfFzU.yzw * (0.4 * a * D * vis);
}
#ifdef HF_FZ_STRANDS
uniform float hfFzUnit;
varying vec3 vHfFzP, vHfFzN;
// one fuzz hair's cover of this point (p in mm on the body at rest, n its normal, t the way the hairs lie, px mm a pixel)
float hfFzStrand(vec3 p, vec3 n, vec3 t, float dens, float px) {
  vec3 b = normalize(cross(n, t));
  vec2 q = vec2(dot(p, b) / 0.32, dot(p, t) / 1.4);
  vec2 ci = floor(q), f = fract(q);
  vec3 h = fract(sin(vec3(dot(ci, vec2(127.1, 311.7)), dot(ci, vec2(269.5, 183.3)), dot(ci, vec2(419.2, 371.9)))) * 43758.5453);
  if (h.z > dens) return 0.0;
  float len = 0.45 + 0.5 * h.y;
  float along = smoothstep(0.0, 0.06, f.y) * (1.0 - smoothstep(len - 0.2, len, f.y));
  float d = abs(f.x - 0.2 - 0.6 * h.x - (h.y - 0.5) * 0.6 * f.y) * 0.32;   // mm from the hair, a little slanted
  float r = 0.013 * (1.0 - 0.6 * f.y / len);                                // its radius, tapering to the tip
  float aa = max(r, 0.5 * px);
  return along * (1.0 - smoothstep(0.0, aa, d)) * min(1.0, r / aa * 1.5);
}
#endif
`;
  const FUZZ_STRANDS = `
#ifdef HF_FZ_STRANDS
  {
    float fzP = length(fwidth(vHfFzP)) * hfFzUnit;   // mm a pixel (outside the branch: derivatives need the whole quad)
    float fzFade = 1.0 - smoothstep(0.06, 0.2, fzP);
    if (fzFade > 0.0 && hfFzAmt() > 0.0) {
      vec3 fn = normalize(vHfFzN), ft = vHfFz.yzw * 2.0 - 1.0;
      ft = ft - fn * dot(ft, fn);
      if (dot(ft, ft) > 1e-4) {
        float cov = hfFzStrand(vHfFzP * hfFzUnit, fn, normalize(ft), vHfFz.x * min(1.0, hfFzU.x * 1.4), fzP) * fzFade;
        diffuseColor.rgb = mix(diffuseColor.rgb, hfFzU.yzw, 0.55 * cov);
        roughnessFactor = mix(roughnessFactor, 0.45, 0.5 * cov);
      }
    }
  }
#endif
`;
  // the rim: brighter ambient light where the skin turns away (the hairs stand off it against the view)
  const FUZZ_RIM = `
  {
    float hfFzR = hfFzAmt();
    if (hfFzR > 0.0) {
      float hfNvR = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
      reflectedLight.indirectDiffuse *= 1.0 + 0.55 * hfFzR * pow(1.0 - hfNvR, 4.0);
    }
  }
`;
  // the sheen into three's direct light, after its diffuse (r128 to r186 have these lines)
  function fuzzLight(s) {
    return s.replace(/(float dotNL = saturate\( dot\( ([\w.]+), directLight\.direction \) \);[\s\S]*?reflectedLight\.directDiffuse \+=[^;]*;)/,
      (m, all, n) => all + '\n\treflectedLight.directSpecular += irradiance * hfFuzzSheen( directLight.direction, ' + n + ', normalize( vViewPosition ) );');
  }
  function fuzz(THREE, mat, o) {
    o = o || {};
    const c = o.color || [0.45, 0.37, 0.27], st = !!o.strands;
    const U = { hfFzU: { value: new THREE.Vector4(o.amount === undefined ? 0.6 : o.amount, c[0], c[1], c[2]) }, hfFzUnit: { value: o.unit || 1000 } };
    mat.userData.hfFuzz = { uniforms: U };
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    const def = st ? '#define HF_FZ_STRANDS\n' : '';
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec4 hfFuzz;\nvarying vec4 vHfFz;\n' + (st ? 'varying vec3 vHfFzP, vHfFzN;\n' : '') +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHfFz = hfFuzz;' + (st ? ' vHfFzP = position; vHfFzN = normal;' : ''));
      let f = sh.fragmentShader;
      if (f.indexOf('#include <lights_physical_pars_fragment>') >= 0) f = f.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment);
      sh.fragmentShader = def + FUZZ_PARS + fuzzLight(f)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FUZZ_STRANDS)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FUZZ_RIM);
    };
    mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|hffuzz' + (st ? 's' : ''); };
    mat.needsUpdate = true;
    return mat;
  }

  /* cloth (from 1.5): how each fabric takes the light (data/fabrics.json; the weaves baked by tools/forge_fabric.py into
     fabric_a.webp and fabric_b.webp, which repeat). The weave laid over the cloth in its own space (warp up the body, so
     threads keep their size in mm and stay put as it moves; three ways round, blended by the normal), bumped through the
     screen's derivatives and faded out once a thread is narrower than a pixel or so, the colour shaded by it (valleys
     darker, denim's white weft in them, slubs and dye streaks along the warp); roughness per fabric, peaks a little
     shinier; and the fibres' sheen: a soft highlight of light skimming the cloth (Charlie, Estevez and Kulla 2017, with
     Neubelt and Pettineo's visibility), from the cloth's own colour to white, plus brighter ambient light at grazing
     angles (velvety). The designer (designer.js), the private page's own layers and the built people (forge_pack.py's
     _CLOTH: the fabric's place in the table plus 1 on each garment's vertices, 0 on skin) all use this.
     cloth(THREE, mat, o): o { fabric (name), a, b (the two weave maps), unit (mm per unit of the cloth's positions; 1000
     for metres), at (the attribute that holds them, default position), relief (false: no weave bump, for phones),
     rough (false: leave the material's roughness), table (true: the fabric per vertex from hfCloth, for one material
     over skin and clothes) }. Returns { set(fabric) }. */
  const FAB = /* FABRICS */{"patterns":["plain","twill","jersey","rib","satin","grain","fuzz","basket"],"fabrics":{"cotton":{"label":"Cotton (woven)","pattern":"plain","tile":5,"relief":0.45,"rough":0.84,"sheen":0.45,"sheen_rough":0.5,"sheen_white":0.2,"rim":0.15,"tone":0.22,"fleck":0.0,"mottle":0.15,"nap":0.15},"jersey":{"label":"Cotton jersey","pattern":"jersey","tile":10,"relief":0.55,"rough":0.9,"sheen":0.6,"sheen_rough":0.45,"sheen_white":0.25,"rim":0.2,"tone":0.3,"fleck":0.0,"mottle":0.2,"nap":0.2},"rib":{"label":"Ribbed cotton","pattern":"rib","tile":16,"relief":0.9,"rough":0.9,"sheen":0.55,"sheen_rough":0.45,"sheen_white":0.25,"rim":0.2,"tone":0.4,"fleck":0.0,"mottle":0.15,"nap":0.15},"denim":{"label":"Denim","pattern":"twill","tile":13,"relief":0.8,"rough":0.88,"sheen":0.35,"sheen_rough":0.55,"sheen_white":0.15,"rim":0.1,"tone":0.45,"fleck":0.55,"mottle":0.55,"nap":0.1},"twill":{"label":"Cotton twill","pattern":"twill","tile":8,"relief":0.5,"rough":0.82,"sheen":0.35,"sheen_rough":0.5,"sheen_white":0.2,"rim":0.12,"tone":0.25,"fleck":0.12,"mottle":0.2,"nap":0.1},"wool":{"label":"Wool suiting","pattern":"twill","tile":5,"relief":0.35,"rough":0.76,"sheen":0.6,"sheen_rough":0.4,"sheen_white":0.3,"rim":0.25,"tone":0.18,"fleck":0.05,"mottle":0.15,"nap":0.3},"flannel":{"label":"Flannel","pattern":"plain","tile":7,"relief":0.25,"rough":0.95,"sheen":0.85,"sheen_rough":0.35,"sheen_white":0.3,"rim":0.4,"tone":0.12,"fleck":0.0,"mottle":0.25,"nap":0.7},"knit":{"label":"Knitted wool","pattern":"jersey","tile":64,"relief":1.0,"rough":0.95,"sheen":0.75,"sheen_rough":0.4,"sheen_white":0.3,"rim":0.4,"tone":0.5,"fleck":0.0,"mottle":0.2,"nap":0.45},"fleece":{"label":"Fleece","pattern":"fuzz","tile":20,"relief":0.4,"rough":0.96,"sheen":0.9,"sheen_rough":0.3,"sheen_white":0.25,"rim":0.5,"tone":0.15,"fleck":0.0,"mottle":0.15,"nap":0.6},"terry":{"label":"Terry towelling","pattern":"fuzz","tile":12,"relief":1.0,"rough":0.98,"sheen":0.7,"sheen_rough":0.35,"sheen_white":0.2,"rim":0.45,"tone":0.45,"fleck":0.0,"mottle":0.1,"nap":0.5},"satin":{"label":"Satin","pattern":"satin","tile":5,"relief":0.3,"rough":0.28,"sheen":0.35,"sheen_rough":0.6,"sheen_white":0.6,"rim":0.05,"tone":0.08,"fleck":0.0,"mottle":0.05,"nap":0.0},"silk":{"label":"Silk","pattern":"satin","tile":4,"relief":0.2,"rough":0.22,"sheen":0.45,"sheen_rough":0.55,"sheen_white":0.5,"rim":0.1,"tone":0.06,"fleck":0.0,"mottle":0.12,"nap":0.0},"lace":{"label":"Lace","pattern":"plain","tile":8,"relief":0.5,"rough":0.7,"sheen":0.45,"sheen_rough":0.5,"sheen_white":0.35,"rim":0.1,"tone":0.2,"fleck":0.0,"mottle":0.05,"nap":0.0},"sheer":{"label":"Sheer nylon","pattern":"jersey","tile":3,"relief":0.25,"rough":0.4,"sheen":0.6,"sheen_rough":0.5,"sheen_white":0.35,"rim":0.15,"tone":0.1,"fleck":0.0,"mottle":0.05,"nap":0.0},"spandex":{"label":"Spandex","pattern":"jersey","tile":4,"relief":0.25,"rough":0.44,"sheen":0.55,"sheen_rough":0.5,"sheen_white":0.35,"rim":0.1,"tone":0.12,"fleck":0.0,"mottle":0.05,"nap":0.0},"micro":{"label":"Microfibre","pattern":"jersey","tile":3,"relief":0.2,"rough":0.55,"sheen":0.5,"sheen_rough":0.45,"sheen_white":0.3,"rim":0.12,"tone":0.1,"fleck":0.0,"mottle":0.05,"nap":0.0},"nylon":{"label":"Nylon (ripstop)","pattern":"basket","tile":6,"relief":0.3,"rough":0.48,"sheen":0.2,"sheen_rough":0.5,"sheen_white":0.4,"rim":0.05,"tone":0.12,"fleck":0.0,"mottle":0.05,"nap":0.0},"canvas":{"label":"Canvas","pattern":"basket","tile":14,"relief":0.7,"rough":0.9,"sheen":0.3,"sheen_rough":0.55,"sheen_white":0.2,"rim":0.1,"tone":0.3,"fleck":0.1,"mottle":0.2,"nap":0.15},"leather":{"label":"Leather","pattern":"grain","tile":14,"relief":0.6,"rough":0.42,"sheen":0.1,"sheen_rough":0.6,"sheen_white":0.4,"rim":0.0,"tone":0.2,"fleck":0.0,"mottle":0.25,"nap":0.0},"suede":{"label":"Suede","pattern":"fuzz","tile":6,"relief":0.25,"rough":1.0,"sheen":1.0,"sheen_rough":0.3,"sheen_white":0.2,"rim":0.5,"tone":0.15,"fleck":0.0,"mottle":0.3,"nap":0.5},"felt":{"label":"Wool felt","pattern":"fuzz","tile":8,"relief":0.2,"rough":0.95,"sheen":0.7,"sheen_rough":0.35,"sheen_white":0.25,"rim":0.35,"tone":0.1,"fleck":0.0,"mottle":0.2,"nap":0.4},"latex":{"label":"Latex","pattern":"none","tile":8,"relief":0.0,"rough":0.1,"sheen":0.0,"sheen_rough":0.5,"sheen_white":0.5,"rim":0.0,"tone":0.0,"fleck":0.0,"mottle":0.0,"nap":0.0},"plastic":{"label":"Plastic","pattern":"none","tile":8,"relief":0.0,"rough":0.32,"sheen":0.0,"sheen_rough":0.5,"sheen_white":0.5,"rim":0.0,"tone":0.0,"fleck":0.0,"mottle":0.0,"nap":0.0},"coating":{"label":"Wool coating","pattern":"twill","tile":16,"relief":0.55,"rough":0.93,"sheen":0.55,"sheen_rough":0.4,"sheen_white":0.2,"rim":0.25,"tone":0.34,"fleck":0.08,"mottle":0.45,"nap":0.55},"shell":{"label":"Winter jacket","pattern":"plain","tile":9,"relief":0.5,"rough":0.74,"sheen":0.3,"sheen_rough":0.5,"sheen_white":0.2,"rim":0.12,"tone":0.2,"fleck":0.0,"mottle":0.2,"nap":0.1}},"guess":[["sheer",["transparent_bra","pantyhose","stocking"]],["plastic",["glass","sunglass","helmet","visor","headset"]],["lace",["lace_panty","lace_thong"]],["satin",["camisole1","babydoll","french_lingerie","bow_front","bow_bottom","bandeau"]],["spandex",["sport_bra","sport_briefs"]],["jersey",["socks","t-shirt","tshirt","tee","tank","v_neck","camisole_top","bra","panties","panty","briefs","thong","bootyshorts","polo","sportsuit"]],["leather",["boots","oxford","shoes0","gloves"]],["canvas",["sneakers"]],["nylon",["running_shoes","tactical","swim"]],["denim",["jean"]],["twill",["cargo","coverall","worksuit","emt_","patrol_cap","newsboy","fishing_hat","casualsuit","girly_shorts"]],["knit",["sweater","beanie"]],["fleece",["hooded","sweat"]],["felt",["fedora"]],["coating",["winter_coat"]],["shell",["uniform_jacket"]],["cotton",["shirt","blouse","chef","dress"]],["wool",["suit","trouser","wool","skirt","pants"]]]}/* /FABRICS */;
  const FAB_NAMES = Object.keys(FAB.fabrics || {});
  // the fabric a garment is made of: its own, else from the words in its asset's name (data/fabrics.json guess)
  function fabricOf(asset, own) {
    if (own && FAB.fabrics[own]) return own;
    const n = String(asset || '').toLowerCase();
    for (const [f, words] of FAB.guess || []) if (words.some((w) => n.indexOf(w) >= 0)) return f;
    return 'cotton';
  }
  // a fabric as the shader's three vec4s: (weave, tile mm, relief, rough), (sheen, its roughness, its whiteness, rim),
  // (tone, fleck, mottle, nap); none: all 0
  function fabricVec(name) {
    const f = FAB.fabrics && FAB.fabrics[name];
    if (!f) return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    return [FAB.patterns.indexOf(f.pattern), f.tile, f.relief, f.rough, f.sheen, f.sheen_rough, f.sheen_white, f.rim, f.tone, f.fleck, f.mottle, f.nap];
  }
  const CLOTH_VPARS = `
#ifdef HF_FB_TABLE
attribute float hfCloth;
uniform vec4 hfFbT[HF_FB_N];
#else
uniform vec4 hfFb[3];
#endif
varying vec4 vHfFb0, vHfFb1, vHfFb2;
varying vec3 vHfFbP, vHfFbN;
`;
  const CLOTH_VERT = `
  vHfFbP = HF_FB_AT; vHfFbN = normal;
#ifdef HF_FB_TABLE
  {
    int k = int(hfCloth + 0.5) - 1;
    if (k < 0) { vHfFb0 = vec4(0.0); vHfFb1 = vec4(0.0); vHfFb2 = vec4(0.0); }
    else { vHfFb0 = hfFbT[k * 3]; vHfFb1 = hfFbT[k * 3 + 1]; vHfFb2 = hfFbT[k * 3 + 2]; }
  }
#else
  vHfFb0 = hfFb[0]; vHfFb1 = hfFb[1]; vHfFb2 = hfFb[2];
#endif
`;
  const CLOTH_PARS = `
uniform sampler2D hfFbA, hfFbB;
uniform float hfFbUnit;
varying vec4 vHfFb0, vHfFb1, vHfFb2;
varying vec3 vHfFbP, vHfFbN;
// the weave's height at q (in tiles): its own channel, and the nap (fuzz) over it
float hfFbS(vec2 q) {
  float p = vHfFb0.x, nap = vHfFb2.w;
  vec4 b = texture2D(hfFbB, q);
  float h = dot(b, vec4(equal(vec4(p), vec4(4.0, 5.0, 6.0, 7.0))));
  if (p < 3.5) h = dot(texture2D(hfFbA, q), vec4(equal(vec4(p), vec4(0.0, 1.0, 2.0, 3.0))));
  return mix(h, b.b, nap * 0.5);
}
// three ways round, warp (the maps' v) up the body: from the side (z, y), from the front (x, y), from above (x, z)
float hfFbH(vec3 q, vec3 w) { return hfFbS(q.zy) * w.x + hfFbS(q.xy) * w.z + hfFbS(q.xz) * w.y; }
vec3 hfFbBump(vec3 pos, vec3 n, vec2 dH, float fd) {
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}
// the fibres' sheen for one light (times its irradiance, so n.l is in it)
vec3 hfFbSheen(vec3 L, vec3 n, vec3 base) {
  if (vHfFb0.y <= 0.0 || vHfFb1.x <= 0.0) return vec3(0.0);
  vec3 V = normalize(vViewPosition), H = normalize(L + V);
  float nl = clamp(dot(n, L), 0.0, 1.0), nv = clamp(abs(dot(n, V)), 1e-3, 1.0), nh = clamp(dot(n, H), 0.0, 1.0);
  float inv = 1.0 / max(vHfFb1.y, 0.07);
  float D = (2.0 + inv) * pow(max(1.0 - nh * nh, 1e-4), inv * 0.5) / (2.0 * PI);
  float vis = 1.0 / (4.0 * (nl + nv - nl * nv) + 1e-3);
  return mix(sqrt(max(base, vec3(0.0))), vec3(1.0), vHfFb1.z) * (0.6 * vHfFb1.x * D * vis);
}
`;
  const CLOTH_NORMAL = `
  if (vHfFb0.y > 0.0) {
    float tile = vHfFb0.y, relief = vHfFb0.z;
    vec3 q = vHfFbP * hfFbUnit / tile;
    vec3 w = pow(abs(normalize(vHfFbN)), vec3(6.0)); w /= w.x + w.y + w.z;
    // a thread is a 16th of the tile: the weave fades out between 5 and 1.7 pixels a thread (finer, it would sparkle)
    float fp = length(fwidth(vHfFbP)) * hfFbUnit * 16.0 / tile;
    float fade = 1.0 - smoothstep(0.2, 0.6, fp);
    float h = 0.5;
    if (vHfFb0.x > -0.5 && hfFbM > 0.5) {
      h = hfFbH(q, w);
#ifndef HF_FB_FLAT
      if (fade > 0.0 && relief > 0.0) {
        // a thread stands about a third of its width: the height in metres, across a pixel each way
        vec3 px = dFdx(q), py = dFdy(q);
        vec2 dH = vec2(hfFbH(q + px, w) - h, hfFbH(q + py, w) - h) * relief * tile * 0.02 * 0.001 * fade;
        normal = hfFbBump(-vViewPosition, normal, dH, gl_FrontFacing ? 1.0 : -1.0);
      }
#endif
      h = mix(0.5, h, fade);
    }
    vec3 c = diffuseColor.rgb;
    c *= mix(1.0, 0.55 + 0.9 * h, vHfFb2.x);
    // denim's white weft in the valleys; from further off, a little paler all over
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, vec3(lum * 0.6 + 0.45) * vec3(0.96, 0.97, 1.0), vHfFb2.y * mix(0.1, 0.55 * smoothstep(0.55, 0.15, h), fade));
    // slubs and dye streaks, long along the warp
    if (vHfFb2.z > 0.0 && hfFbM > 0.5) {
      vec3 m = q * vec3(0.07, 0.015, 0.07);
      float s = texture2D(hfFbB, m.zy).b * w.x + texture2D(hfFbB, m.xy).b * w.z + texture2D(hfFbB, m.xz).b * w.y;
      c *= 1.0 + vHfFb2.z * 0.45 * (s - 0.5);
    }
    diffuseColor.rgb = c;
#ifdef HF_FB_TABLE
    roughnessFactor = vHfFb0.w;
#endif
    roughnessFactor = clamp(roughnessFactor * (1.0 + 0.3 * relief * (0.5 - h)), 0.04, 1.0);
  }
`;
  // the rim: brighter ambient light where the cloth turns away (fibres standing off it catch the light)
  const CLOTH_RIM = `
  if (vHfFb0.y > 0.0 && vHfFb1.w > 0.0) {
    float nvR = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    reflectedLight.indirectDiffuse *= 1.0 + vHfFb1.w * 2.0 * pow(1.0 - nvR, 3.0);
  }
`;
  // the sheen into three's direct light, after its diffuse (r128 to r186 have these lines)
  function clothLight(s) {
    return s.replace(/(float dotNL = saturate\( dot\( ([\w.]+), directLight\.direction \) \);[\s\S]*?reflectedLight\.directDiffuse \+=[^;]*;)/,
      (m, all, n) => all + '\n\treflectedLight.directSpecular += irradiance * hfFbSheen( directLight.direction, ' + n + ', material.diffuseColor );');
  }
  function cloth(THREE, mat, o) {
    o = o || {};
    const table = !!o.table, n = FAB_NAMES.length;
    const U = { hfFbA: { value: o.a || null }, hfFbB: { value: o.b || null }, hfFbUnit: { value: o.unit || 1000 }, hfFbM: { value: o.a && o.b ? 1 : 0 } };
    if (table) {
      const v = [];
      FAB_NAMES.forEach((f) => { const a = fabricVec(f); for (let i = 0; i < 3; i++) v.push(new THREE.Vector4(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3])); });
      U.hfFbT = { value: v };
    } else U.hfFb = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
    const h = {
      uniforms: U, fabric: null,
      set(name) {
        h.fabric = FAB.fabrics[name] ? name : null;
        if (table) return h;
        const a = fabricVec(h.fabric);
        for (let i = 0; i < 3; i++) U.hfFb.value[i].set(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]);
        if (o.rough !== false && h.fabric) mat.roughness = FAB.fabrics[h.fabric].rough;
        return h;
      }
    };
    h.set(o.fabric);
    mat.userData.hfCloth = h;
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    const defs = '#define HF_FB_AT ' + (o.at || 'position') + '\n' + (table ? '#define HF_FB_TABLE\n#define HF_FB_N ' + n * 3 + '\n' : '') +
      (o.relief === false ? '#define HF_FB_FLAT\n' : '');
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = defs + CLOTH_VPARS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + CLOTH_VERT);
      let f = sh.fragmentShader;
      if (f.indexOf('#include <lights_physical_pars_fragment>') >= 0) f = f.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment);
      f = clothLight(f)
        .replace('#include <common>', '#include <common>\nuniform float hfFbM;\n' + CLOTH_PARS)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + CLOTH_NORMAL)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + CLOTH_RIM);
      sh.fragmentShader = defs + f;
    };
    mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|hfcloth' + (table ? 't' : '') + (o.relief === false ? 'f' : '') + (o.at || ''); };
    mat.needsUpdate = true;
    return h;
  }

  // ------------------------------------------------------------------ hands (1.14)
  // The fingers' local rotations of the right hand (index, middle, ring, pinky, thumb; 01 to 03 each), read off the
  // library's own clips (the left hand is their mirror: x, -y, -z, w): open (wave), the clips' default resting hand
  // (idle), a closed grip round a handle (shovel), round a glass (sit_drink), round a phone (phone), hooked through a
  // bag's handles (tie_trash); claw: the motion capture packs' stiff curl (for telling it apart only)
  const GRIPQ = {"open":[0.148,-0.429,0.015,0.891,0.142,0.004,-0.007,0.99,0.085,-0.0,-0.017,0.996,0.146,-0.357,0.165,0.908,0.085,0.004,-0.037,0.996,0.085,-0.008,0.006,0.996,0.107,-0.326,0.248,0.906,0.082,-0.021,-0.046,0.995,0.095,0.017,0.026,0.995,0.1,-0.244,0.313,0.912,0.117,-0.002,-0.025,0.993,0.034,0.024,0.013,0.999,0.273,-0.687,-0.436,0.513,0.044,0.059,0.192,0.979,0.172,-0.079,0.049,0.981],
    "idle":[0.282,-0.422,0.08,0.858,0.322,0.002,-0.007,0.947,0.204,-0.002,-0.017,0.979,0.282,-0.326,0.227,0.874,0.27,-0.003,-0.037,0.962,0.206,-0.007,0.007,0.978,0.243,-0.281,0.314,0.874,0.273,-0.03,-0.041,0.961,0.219,0.02,0.024,0.975,0.239,-0.185,0.377,0.876,0.312,-0.007,-0.024,0.95,0.163,0.026,0.01,0.986,0.254,-0.719,-0.391,0.516,0.089,0.068,0.189,0.976,0.229,-0.076,0.053,0.969],
    "bar":[0.55,-0.371,0.215,0.716,0.673,-0.001,-0.008,0.74,0.454,-0.006,-0.015,0.891,0.552,-0.223,0.34,0.728,0.638,-0.018,-0.033,0.769,0.461,-0.005,0.009,0.888,0.514,-0.138,0.424,0.733,0.649,-0.044,-0.025,0.759,0.479,0.026,0.017,0.877,0.508,-0.01,0.471,0.721,0.689,-0.016,-0.019,0.724,0.435,0.028,0.002,0.9,0.183,-0.806,-0.194,0.529,0.256,0.099,0.174,0.945,0.439,-0.062,0.069,0.894],
    "cup":[0.443,-0.398,0.16,0.787,0.536,0.001,-0.008,0.844,0.351,-0.004,-0.016,0.936,0.444,-0.272,0.297,0.8,0.493,-0.012,-0.035,0.869,0.357,-0.006,0.008,0.934,0.407,-0.204,0.385,0.803,0.502,-0.039,-0.032,0.864,0.373,0.023,0.02,0.927,0.402,-0.09,0.44,0.798,0.543,-0.012,-0.022,0.84,0.324,0.027,0.006,0.946,0.207,-0.782,-0.268,0.524,0.198,0.089,0.18,0.959,0.367,-0.068,0.064,0.925],
    "phone":[0.409,-0.405,0.143,0.805,0.491,0.001,-0.007,0.871,0.32,-0.004,-0.016,0.947,0.41,-0.285,0.282,0.819,0.447,-0.01,-0.036,0.894,0.324,-0.006,0.008,0.946,0.372,-0.222,0.37,0.821,0.454,-0.037,-0.034,0.89,0.34,0.023,0.021,0.94,0.368,-0.113,0.428,0.817,0.495,-0.011,-0.022,0.869,0.289,0.027,0.007,0.957,0.232,-0.751,-0.337,0.519,0.139,0.077,0.185,0.97,0.294,-0.072,0.058,0.951],
    "bag":[0.527,-0.378,0.203,0.734,0.643,-0.0,-0.007,0.765,0.431,-0.006,-0.015,0.902,0.529,-0.235,0.331,0.746,0.607,-0.017,-0.033,0.794,0.437,-0.005,0.009,0.899,0.491,-0.153,0.416,0.75,0.617,-0.043,-0.027,0.785,0.455,0.025,0.018,0.89,0.485,-0.029,0.466,0.74,0.658,-0.015,-0.02,0.753,0.411,0.028,0.003,0.911,0.216,-0.772,-0.292,0.522,0.178,0.085,0.182,0.963,0.342,-0.069,0.062,0.935],
    "claw":[0.482,-0.313,0.405,0.712,0.622,-0.052,0.036,0.78,0.623,-0.029,-0.029,0.781,0.487,-0.329,0.399,0.704,0.623,0.004,0.028,0.782,0.623,-0.039,0.003,0.781,0.495,-0.34,0.389,0.698,0.623,-0.005,0.006,0.782,0.623,-0.029,-0.02,0.781,0.549,-0.298,0.365,0.69,0.623,0.016,0.023,0.782,0.622,0.007,0.04,0.782,-0.286,0.829,0.044,-0.478,0.182,0.082,0.123,0.972,0.599,-0.122,0.336,0.716]};
  const FINGERS = ['index_01', 'index_02', 'index_03', 'middle_01', 'middle_02', 'middle_03', 'ring_01', 'ring_02', 'ring_03', 'pinky_01', 'pinky_02', 'pinky_03', 'thumb_01', 'thumb_02', 'thumb_03'];
  // where what is held sits in the right hand, from the same clips' prop node (the hand bone's frame; place in hand
  // lengths, wrist to the middle finger's knuckle): bar the shovel's (+y along the handle), cup the glass's, phone the
  // phone's, bag the bag's (hook grip)
  const HOLDAT = {"bar":{"p":[0.262,1.036,0.391],"q":[0.791,-0.473,0.108,-0.373]},"cup":{"p":[0.061,0.162,0.226],"q":[-0.675,-0.339,0.017,0.655]},"phone":{"p":[0.226,0.618,0.245],"q":[-0.397,-0.276,0.336,-0.808]},"bag":{"p":[-0.199,-0.491,-0.059],"q":[-0.054,0.64,0.013,0.767]}};
  // clips whose hands plainly hold something the clip's fingers do not close round (the packs': motion capture has no
  // fingers): the hand and the grip
  const AUTO_GRIP = { answer_phone: 'r:phone', dial_phone: 'l:phone', sip_coffee: 'r:cup', drink_water: 'r:cup', drink: 'r:cup', chug: 'r:cup',
    brush_teeth: 'r:bar', comb_hair: 'r:bar', shave: 'r:bar', open_umbrella: 'r:bar', box: 'lr:fist', punch_ready: 'lr:fist', punch_jab: 'lr:fist', punch_cross: 'lr:fist' };
  // clips that keep a curled or flat hand on purpose (fists, weapons, swimming)
  const HANDS_KEEP = /punch|^box$|sword|pistol|torch|lift_weights|^cast|swim|tread_water|cheer|clap|drive|ride/;
  // (1.14) how hard a clip works the body (0 at rest, 1 flat out), for breathing; clips with a ground speed and not
  // listed go by it
  const EFFORT = { run: 0.8, run_hard: 1, sprint: 1, run_steady: 0.75, jog: 0.55, shovel: 0.6, dig: 0.6, sandbag: 0.7, chop_wood: 0.7,
    carry: 0.4, move_box: 0.45, cheer: 0.45, sit_cheer: 0.25, dance: 0.55, exercise: 0.65, lift_weights: 0.6, box: 0.65, punch_jab: 0.5,
    punch_cross: 0.5, jump_start: 0.6, jump_air: 0.6, jump_land: 0.6, roll: 0.5, swim: 0.8, tread_water: 0.5, rake: 0.4, mop: 0.3, sweep: 0.3,
    sweep_floor: 0.3, vacuum: 0.3, hammer: 0.4, saw: 0.5, paint_wall: 0.25, wash_window: 0.25, crouch_walk: 0.4, march: 0.3, walk_quick: 0.28,
    sword_attack: 0.6, get_up_back: 0.35, get_up_front: 0.35, get_up_side: 0.35, stand_up: 0.15, pick_up_low: 0.3, put_down_low: 0.3,
    load: 0.2, unload: 0.2, weed: 0.25, fix_kneeling: 0.2 };
  // (1.14) standing clips whose arms hang at rest: a person playing one now and then settles into a hand in a pocket,
  // arms crossed, a hand on the hip or the hands clasped
  const ARMS_FREE = /^(idle|stand_listen|wait|idle_plain|look_around|idle_stand|idle_strong)(~m)?$/;
  // (1.16) idle pools: a crowd asked for the first clip of a pool also bakes the others it has (packs loaded) and plays
  // each person one of them, picked by their seed (crowd(id, { pools: false }) none; or { pools: { idle: [...] } } its
  // own). Only loops, and only the same kind (standing with the hands free, talking standing, seated on a chair).
  const POOLS = {
    idle: ['idle', 'idle_stand', 'idle_strong', 'stand_listen'],
    talk: ['talk', 'talk_explain'],
    sit: ['sit', 'sit_still', 'sit_listen', 'sit_chat'],
    walk: ['walk', 'walk_easy', 'walk_plain']
  };
  // (1.16) now and then (every 40 to 110 s) a person standing in an idle pool's clip plays one of these once and goes back
  const FIDGETS = ['stretch_yawn'];
  // (1.17) phones: a clip's phone variants (name~text: looking at the screen in the right hand; name~call: the phone at
  // the right ear) are the clip with the right arm (and for text the neck and head) put in these local turns (the rig's
  // bones, x y z w), moving a little: a thumb's scroll for text, the head leaning into it for a call. Made in place by
  // phoneOf() from any clip; crowds make them from the walks, idle and sit (PHONE_FROM), and their people take a phone
  // out now and then (crowd(id, { phones })).
  const PHONE_POSE = /* PHONE_POSE */{"text":{"clavicle_r":[-0.0303,-0.0537,0.8362,0.5449],"upperarm_r":[0.2086,-0.0608,0.5878,0.7793],"lowerarm_r":[-0.1279,-0.5202,-0.8312,-0.1489],"hand_r":[0.3653,0.8125,0.4331,0.1371],"neck_01":[0.3267,0.013,-0.0039,0.945],"head":[-0.0053,0.0183,-0.0009,0.9998]},
    "call":{"clavicle_r":[0.1126,-0.145,0.5791,0.7943],"upperarm_r":[0.6498,0.0924,0.3287,0.6791],"lowerarm_r":[0.9577,0.0714,0.0016,0.2789],"hand_r":[-0.4776,-0.6741,-0.5455,0.1409]}}/* /PHONE_POSE */;
  // where the phone is held (its middle, +y up the screen, the screen +z) in a bone's frame, for the reference body
  // (library.json's ref_height; scaled by each person's height): text in front of the chest, about 16 in from the eyes
  // and 50 degrees below them, the screen facing them; call against the right ear, the bottom toward the mouth. Each
  // person's arm reaches it (two-bone IK per key, phoneFit) so a short or tall body holds it in the same place.
  const PHONE_AT = /* PHONE_AT */{"text":{"bone":"spine_03","p":[-0.0347,0.1335,0.4303],"q":[0.0476,0.8681,0.4911,-0.0542]},"call":{"bone":"head","p":[-0.0974,-0.0149,0.0305],"q":[-0.3467,0.7084,-0.2603,0.557]}}/* /PHONE_AT */;
  // how much of the pose the neck and head take over the clip's own (the rest of the body is the clip's)
  const PHONE_HEAD = { text: 0.85, call: 0 };
  const PHONE_MODES = ['text', 'call'];
  // the clips crowds make phone variants of; a pool's other clips use their pool's first (idle, sit)
  const PHONE_FROM = /^(walk|walk_easy|walk_plain|walk_formal|walk_slow|walk_happy|walk_confident|walk_cool|walk_quick|idle|sit)$/;
  // the phone (6.1 in: 5 3/4 by 2 7/8 by 5/16 in): its outline's corner radius, the screen's border
  const PHONE_SIZE = { l: 0.1468, w: 0.0716, t: 0.0079, r: 0.0105, b: 0.0025 };
  // (1.12) a person's own way of walking: each number's name and how far it goes either side (a bell)
  const STYLE_KEYS = [['swing', 0.25], ['bob', 0.3], ['lean', 0.045], ['neck', 0.07], ['chin', 0.05], ['roll', 0.06], ['raise', 0.04], ['out', 0.04]];
  // (1.16) carriages, as [share, [swing, bob, lean, neck, chin, roll, raise, out]] on top of each person's own (the
  // shader's signs: lean and neck + forward, chin + down, roll + forward, raise + up, out + away from the body)
  const MOODS = [
    [0.2, [0.15, 0, -0.02, -0.03, -0.035, -0.04, -0.01, 0.01]],      // confident: chest up, chin up, shoulders back
    [0.2, [-0.25, -0.2, 0.035, 0.05, 0.04, 0.05, -0.01, -0.01]],     // tired: a slouch, the head down, little swing
    [0.15, [0.2, 0.12, 0.015, 0, 0, 0, 0, 0]],                        // brisk
    [0.15, [-0.08, -0.05, -0.01, 0, 0, 0.02, 0, 0.025]],              // relaxed: loose arms
    [0.3, [0, 0, 0, 0, 0, 0, 0, 0]]                                  // plain
  ];
  // (1.16) by age (library.json's people[].age): children bounce and swing, teenagers slouch a little, from 55 the swing
  // and bob shorten and the back and neck come forward, more with every year
  function ageStyle(p) {
    const a = p && p.age, z = [0, 0, 0, 0, 0, 0, 0, 0];
    if (!(a > 0)) return z;
    if (a < 13) return [0.15, 0.3, -0.01, 0, -0.02, 0, 0, 0];
    if (a < 18) return [0, 0.05, 0.005, 0.02, 0.01, 0.025, 0, 0];
    if (a < 55) return z;
    const k = Math.min(1, (a - 55) / 25);
    return [-0.3 * k, -0.3 * k, 0.07 * k, 0.07 * k, -0.025 * k, 0.04 * k, 0.005 * k, 0.02 * k];
  }
  // (1.16) clips a crowd's glances leave alone: lying, driving, falling, kneeling, turning, or looking somewhere already
  const NO_GLANCE = /~text|drive|ride|lie|sleep|bed|swim|tread|fall|roll|get_up|turn|crouch|kneel|weed|look_around|read|type|write|sit_tv|phone|wash|brush|shave|comb|chop|pour|stir|fold|wipe|scrub|oven|fridge|load|cast|pistol|sword|punch|box|hit_|jump|dance|exercise|flex|lift/;
  // (1.16) standing at rest with the hands hanging: they relax open (the realism review's fix 14)
  const STAND_REST = /^(idle|stand_listen|idle_plain|idle_stand|idle_strong)$/;

  // ------------------------------------------------------------------ the forge
  async function load(THREE, base, opts) {
    opts = opts || {};
    base = base.endsWith('/') ? base : base + '/';
    const lr = await fetch(base + 'library.json');
    if (!lr.ok) throw new Error('Human Forge: ' + base + 'library.json ' + lr.status);
    const lib = await lr.json();
    // (opts.fetchBuf: a page that already holds the clips' file hands it over, (url) => a promise of its ArrayBuffer or nothing)
    const agUrl = base + (lib.anims && lib.anims.file || 'anims.glb');
    const ag = parseGLB(await ((opts.fetchBuf && opts.fetchBuf(agUrl)) || fetchBuf(agUrl)));
    const info = {};
    (lib.anims && lib.anims.clips || []).forEach((c) => { info[c.name] = c; });
    const refHip = lib.anims && (lib.anims.ref_pelvis || lib.anims.ref_hip) || 0.95;
    // the clips, by node name (bone names are the same in every Forge person); each keeps the pelvis height its pelvis
    // track was made for (a pack's own ref_pelvis)
    function rawOf(g, ref) {
      return (g.json.animations || []).map((an) => {
        const tracks = an.channels.map((ch) => {
          const s = an.samplers[ch.sampler], node = g.json.nodes[ch.target.node].name;
          const times = Array.from(g.acc(s.input)), oa = g.json.accessors[s.output];
          // packs store rotations as normalised integers (glTF core allows it for animation output): back to -1..1
          const unit = oa.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[oa.componentType] : 0;
          const vals = Array.from(g.acc(s.output), unit ? (x) => Math.max(x / unit, -1) : undefined);
          return { node, path: ch.target.path, times, vals };
        });
        return { name: an.name, tracks, ref, duration: Math.max(...tracks.map((t) => t.times[t.times.length - 1])) };
      });
    }
    const rawClips = rawOf(ag, refHip);
    const linear = 'colorSpace' in new THREE.Texture();
    const types = {}, heroes = new Set(), crowds = new Set(), loaded = [];

    function clipOf(c, hip) {
      const k = hip / c.ref;
      return new THREE.AnimationClip(c.name, c.duration, c.tracks.map((t) => {
        if (t.path === 'rotation') return new THREE.QuaternionKeyframeTrack(t.node + '.quaternion', t.times, t.vals);
        const v = t.node === 'pelvis' ? t.vals.map((x) => x * k) : t.vals;
        if (t.node === 'pelvis' && c.lift && upAx) for (let i = upAx.i; i < v.length; i += 3) v[i] += upAx.s * c.lift * k;  // (1.14)
        return new THREE.VectorKeyframeTrack(t.node + '.position', t.times, v);
      }));
    }
    function clipsFor(hip) { return rawClips.map((c) => clipOf(c, hip)); }

    // (1.14) each clip, the first time a person plays or bakes it: how its hands are held (handsOf: fingers the clip
    // leaves stiff, flat or clawed get a relaxed curl, see GRIPQ), and, for the packs' clips, where its soles are. The
    // motion capture sinks some soles into the floor (run_hard and sprint by about 6 cm at each footfall, laugh, dance,
    // idle_plain by 1-2): the soles' lowest points (the feet's lowest vertices, in the foot and toe bones' frames) are
    // measured over the clip (15 a second), and their tenth percentile set level with idle's by moving the pelvis track
    // (standing clips only; within 10 cm; nothing under 8 mm). It is done to the clip itself, so heroes and every crowd
    // baked after get it; load(..., { feet: false }) leaves the clips as they come. Also whether the clip stands still
    // on both feet (the weight shifts, `stand`).
    let upAx = null;                     // the pelvis track's up axis (the root bone's frame): index and sign
    const rawBy = {};
    const rawOfName = (n) => rawBy[n] || (rawBy[n] = rawClips.find((c) => c.name === n));
    function handsOf(name) {
      const c = rawOfName(name);
      if (!c) return null;
      if (c.hands !== undefined) return c.hands;
      c.hands = null;
      const out = {};
      ['l', 'r'].forEach((s) => {
        out[s] = null;
        if (HANDS_KEEP.test(name)) return;
        const tr = FINGERS.map((f) => c.tracks.find((x) => x.node === f + '_' + s && x.path === 'rotation'));
        if (tr.some((x) => !x)) return;
        // fingers that move during the clip are the clip's own (talking, a grip, a gesture)
        for (const x of tr) {
          const v = x.vals;
          for (let i = 4; i < v.length; i += 4) if (Math.abs(v[0] * v[i] + v[1] * v[i + 1] + v[2] * v[i + 2] + v[3] * v[i + 3]) < 0.9985) return;
        }
        const near = (P) => {
          let d = 0;
          tr.forEach((x, k) => {
            const m = s === 'l' ? -1 : 1, q = P;
            d += 2 * Math.acos(Math.min(1, Math.abs(x.vals[0] * q[k * 4] + x.vals[1] * q[k * 4 + 1] * m + x.vals[2] * q[k * 4 + 2] * m + x.vals[3] * q[k * 4 + 3])));
          });
          return d / tr.length;
        };
        const lim = 6 * Math.PI / 180;
        // the library's own resting hand (idle's) is already relaxed: only the stiff ones (the packs' claw, flat open)
        if (near(GRIPQ.idle) >= lim && (near(GRIPQ.claw) < lim || near(GRIPQ.open) < lim)) out[s] = 'relax';
        // (1.16) standing at rest the hands hang open and relaxed, not in the loose fists idle's own hand makes
        else if (STAND_REST.test(c.mirror || name)) out[s] = 'relax';
      });
      // (1.16) a mirrored clip's grip is its original's on the other hand
      const mb = c.mirror, ag = AUTO_GRIP[mb || name];
      if (ag) { const [sd, gr] = ag.split(':'); for (const s of sd) out[mb ? (s === 'l' ? 'r' : s === 'r' ? 'l' : s) : s] = gr; }
      if (c.phone) out.r = 'phone';   // (1.17) a phone variant: the right hand round the phone
      if (out.l || out.r) c.hands = out;
      return c.hands;
    }
    // the feet's lowest points, in the bones' own frames (from the inverse bind matrices): per side the foot's (heel,
    // toe end, inner and outer edge) and the toe bone's (tip, middle)
    function soleOf(t) {
      if (t.sole !== undefined) return t.sole;
      t.sole = null;
      const g = t.lods.md || t.lods.hi || t.lods[Object.keys(t.lods)[0]];
      const P = g.attributes.position, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight;
      const names = t.jointIdx.map((n) => t.J.nodes[n].name);
      const S = {}, m = new THREE.Matrix4(), v = new THREE.Vector3(), Ja = J.array, Wa = Wt.array;
      const wk = Wa instanceof Uint8Array ? 1 / 255 : Wa instanceof Uint16Array ? 1 / 65535 : 1;   // (three r128 has no getComponent)
      for (const s of ['l', 'r']) {
        const fi = names.indexOf('foot_' + s), bi = names.indexOf('ball_' + s);
        if (fi < 0 || bi < 0) return null;
        const lo = [9, 9], cand = [];
        for (let i = 0; i < P.count; i++) {
          let wf = 0, wb = 0;
          for (let k = 0; k < 4; k++) { const j = Ja[i * 4 + k], w = Wa[i * 4 + k] * wk; if (j === fi) wf += w; else if (j === bi) wb += w; }
          if (wf + wb < 0.6) continue;
          const c = wb > wf ? 1 : 0;
          cand.push([i, c]);
          lo[c] = Math.min(lo[c], P.getY(i));
        }
        // the lowest centimetre of each part (the foot's: heel to the ball; the toes': 1.5 cm)
        const low = cand.filter(([i, c]) => P.getY(i) < lo[c] + (c ? 0.015 : 0.01));
        if (!low.some((x) => x[1] === 0) || !low.some((x) => x[1] === 1)) return null;
        const pick = (b, key, sign) => { let best = null, bv = -1e9; low.forEach(([i, w]) => { if (w !== b) return; const x = sign * key(i); if (x > bv) { bv = x; best = i; } }); return best; };
        const z = (i) => P.getZ(i), ax = (i) => Math.abs(P.getX(i));
        const fp = [pick(0, z, -1), pick(0, z, 1), pick(0, ax, -1), pick(0, ax, 1)].filter((i) => i !== null);
        const bp = [pick(1, z, 1), pick(1, ax, -1), pick(1, ax, 1)].filter((i) => i !== null);
        const loc = (list, j) => { const a = new Float32Array(list.length * 3); m.fromArray(t.ibm, j * 16); list.forEach((i, k) => { v.fromBufferAttribute(P, i).applyMatrix4(m); a[k * 3] = v.x; a[k * 3 + 1] = v.y; a[k * 3 + 2] = v.z; }); return a; };
        S[s] = { fi, bi, foot: loc(fp, fi), ball: loc(bp, bi), heel: 0 };
      }
      return (t.sole = S);
    }
    // the lowest of the soles' points over both feet (world y) for bones posed as they are
    const _sm = new THREE.Matrix4(), _sv = new THREE.Vector3();
    function soleLow(S, bones) {
      let lo = 1e9;
      for (const s of ['l', 'r']) {
        const F = S[s];
        for (const [j, a] of [[F.fi, F.foot], [F.bi, F.ball]]) {
          const e = bones[j].matrixWorld.elements;
          for (let k = 0; k < a.length; k += 3) { const y = e[1] * a[k] + e[5] * a[k + 1] + e[9] * a[k + 2] + e[13]; if (y < lo) lo = y; }
        }
      }
      return lo;
    }
    // (1.14) a clip measured the first time it is played or baked: its hands (handsOf); whether it stands still on both
    // feet (for the weight shifts); and for the packs' clips, how far its soles go under the floor (the lowest tenth of
    // its frames against idle's, t.lvRef: the soles' floor as the library's own idle has it), its pelvis moved up by that
    function prepClip(name, t) {
      const c = rawOfName(name);
      if (c && c.phone) phoneFit(name, t);
      if (!c || (c.prep && t.lvRef !== undefined)) return;
      const first = !c.prep;
      c.prep = true;
      if (first) handsOf(name);
      const S = soleOf(t);
      if (!S) return;
      if (!t.lv) {
        const r = rig(t);
        t.lv = { r, mixer: new THREE.AnimationMixer(r.group), by: {} };
        r.bones.forEach((b) => { t.lv.by[b.name] = b; });
        r.group.updateMatrixWorld(true);
        const pl = t.lv.by.pelvis;
        if (pl && !upAx) {
          const q = pl.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), u = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
          const i = Math.abs(u.x) > Math.abs(u.y) ? (Math.abs(u.x) > Math.abs(u.z) ? 0 : 2) : Math.abs(u.y) > Math.abs(u.z) ? 1 : 2;
          upAx = { i, s: Math.sign([u.x, u.y, u.z][i]) };
        }
        t.lv.pel = pl ? pl.getWorldPosition(new THREE.Vector3()).y : 1;
        t.lv.ank = t.lv.by.foot_l ? t.lv.by.foot_l.getWorldPosition(new THREE.Vector3()).y : 0.08;
      }
      const L = t.lv, by = L.by;
      const meas = (clip) => {
        L.mixer.stopAllAction();
        const a = L.mixer.clipAction(clip);
        a.reset().play();
        const n = Math.max(4, Math.round(clip.duration * 15)), lows = [], pel = [];
        let x0 = [1e9, 1e9, 1e9, 1e9], x1 = [-1e9, -1e9, -1e9, -1e9], up = 0;
        for (let f = 0; f < n; f++) {
          a.time = (f / n) * clip.duration;
          L.mixer.update(0);
          L.r.group.updateMatrixWorld(true);
          lows.push(soleLow(S, L.r.bones));
          pel.push(by.pelvis ? by.pelvis.getWorldPosition(_sv).y / L.pel : 1);
          ['foot_l', 'foot_r'].forEach((b, k) => {
            if (!by[b]) return;
            by[b].getWorldPosition(_sv);
            x0[k * 2] = Math.min(x0[k * 2], _sv.x); x1[k * 2] = Math.max(x1[k * 2], _sv.x); x0[k * 2 + 1] = Math.min(x0[k * 2 + 1], _sv.z); x1[k * 2 + 1] = Math.max(x1[k * 2 + 1], _sv.z);
            if (_sv.y > L.ank + 0.04) up++;
          });
        }
        a.stop(); L.mixer.uncacheAction(clip);
        lows.sort((p, q) => p - q); pel.sort((p, q) => p - q);
        let drift = 0;
        for (let k = 0; k < 4; k++) drift = Math.max(drift, x1[k] - x0[k]);
        return { p10: lows[Math.floor(n * 0.1)], pel: pel[n >> 1], drift, up: up / (2 * n) };
      };
      const tc = (nm) => t.clips.find((x) => x.name === nm);
      if (t.lvRef === undefined) { const ic = tc('idle'); t.lvRef = ic ? meas(ic).p10 : soleLow(S, L.r.bones); }
      if (!first) return;
      const own = tc(name);
      if (!own) return;
      const M = meas(own), k = t.hip / c.ref, inf = info[name] || {};
      // standing still on both feet: no ground speed, no prop, the hips at standing height, the feet put
      c.stand = !(inf.speed > 0) && !inf.prop && M.pel > 0.9 && M.pel < 1.08 && M.drift < 0.05 && M.up < 0.05;
      if (!c.pack || opts.feet === false || M.pel < 0.8 || M.pel > 1.15 || !upAx) return;
      const lift = clamp(t.lvRef - M.p10, -0.1, 0.1);
      if (Math.abs(lift) < 0.008) return;
      c.lift = lift / k;
      // the clips already made for people loaded: their pelvis track moved where it is
      loaded.forEach((lt) => {
        const cl = lt.clips.find((x) => x.name === name), tr = cl && cl.tracks.find((x) => x.name === 'pelvis.position');
        if (!tr) return;
        const d = upAx.s * c.lift * (lt.hip / c.ref);
        for (let i = upAx.i; i < tr.values.length; i += 3) tr.values[i] += d;
      });
    }

    // clip packs (1.7): more clips beside anims.glb, listed in library.json's packs ({ name: { file, clips, ... } },
    // tools/forge_mocap.py); opt-in, as they cost a download: load(THREE, base, { packs: ['mocap'] }) or later
    // await forge.pack('mocap'). A pack's clips join forge.clips and every person, hero and crowd made after; heroes
    // already out get them too, crowds keep the clips they were baked with. A name anims.glb already has stays its own.
    const packs = {};
    function pack(name) {
      if (packs[name]) return packs[name];
      const P = lib.packs && lib.packs[name];
      if (!P) return Promise.reject(new Error('Human Forge: no pack ' + name + ' in library.json'));
      packs[name] = fetchBuf(base + (P.file || name + '.glb')).then((buf) => {
        const raw = rawOf(parseGLB(buf), P.ref_pelvis || P.ref_hip || refHip).filter((c) => {
          if (info[c.name] && info[c.name].pack !== name) { console.warn('Human Forge: pack ' + name + ' clip ' + c.name + ' left out (taken)'); return false; }
          return true;
        });
        (P.clips || []).forEach((c) => { if (raw.some((r) => r.name === c.name)) info[c.name] = Object.assign({ pack: name }, c); });
        raw.forEach((c) => { c.pack = name; rawClips.push(c); });
        loaded.forEach((t) => raw.forEach((c) => t.clips.push(clipOf(c, t.hip))));
        heroes.forEach((h) => h.type.clips.forEach((c) => { if (!h.actions[c.name]) h.actions[c.name] = h.mixer.clipAction(c); }));
        return raw.map((c) => c.name);
      });
      return packs[name];
    }

    // (1.16) a clip mirrored left for right (name + '~m'): the rig is symmetric (each _l bone's rest frame the mirror of
    // its _r partner's across x), so mirroring is swapping the sides' tracks, a rotation (x, y, z, w) going to
    // (x, -y, -z, w) and a translation (x, y, z) to (-x, y, z) in every bone's own frame. Made once, the first time a
    // crowd bakes it or a close-up plays it, and handed to every person loaded since, as a pack's clips are. Clips with
    // a prop, seated in a car, or that face one side on purpose are not mirrored (MIRROR_NOT).
    const MIRROR_NOT = /drive|ride|bed|lie_|sleep|turn_|get_up|fridge|oven|brush_teeth_sink|wash_hands|tie_trash|open_door|unload|load|sit_eat|sit_drink|sit_tv|type|write|read|chop|pour|stir/;
    const sideOf = (n) => (/_l$/.test(n) ? n.slice(0, -2) + '_r' : /_r$/.test(n) ? n.slice(0, -2) + '_l' : n);
    function mirrorable(name) {
      const c = info[name];
      return !!rawOfName(name) && !(c && c.prop) && !MIRROR_NOT.test(name) && !/~(m|text|call)$/.test(name);
    }
    function mirrorOf(name) {
      const mn = name + '~m';
      if (rawOfName(mn)) return mn;
      if (!mirrorable(name)) return null;
      const c = rawOfName(name);
      const m = { name: mn, ref: c.ref, duration: c.duration, pack: c.pack, lift: c.lift, mirror: name,
        tracks: c.tracks.map((t) => {
          const v = t.vals.slice();
          if (t.path === 'rotation') for (let i = 0; i < v.length; i += 4) { v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; }
          else if (t.path === 'translation') for (let i = 0; i < v.length; i += 3) v[i] = -v[i];
          return { node: sideOf(t.node), path: t.path, times: t.times, vals: v };
        }) };
      if (c.prep) { m.prep = true; m.stand = c.stand; }
      if (c.hands !== undefined) m.hands = c.hands && { l: c.hands.r, r: c.hands.l };
      rawClips.push(m); rawBy[mn] = m;
      const ci = info[name];
      if (ci) info[mn] = Object.assign({}, ci, { name: mn, mirror: name, steps: ci.steps && ci.steps.map(([t, s]) => [t, s === 'l' ? 'r' : 'l']) });
      loaded.forEach((t) => t.clips.push(clipOf(m, t.hip)));
      heroes.forEach((h) => { const cl = h.type.clips.find((x) => x.name === mn); if (cl && !h.actions[mn]) h.actions[mn] = h.mixer.clipAction(cl); });
      return mn;
    }

    // (1.17) a clip's phone variant (name~text, name~call): the clip with the right arm in PHONE_POSE's turns (and for
    // text the neck and head mostly), keyed 12 times a second over the clip, with a little life: the hand's slow scroll
    // and the thumb's taps for text (the hand's grip is 'phone', handsOf), the head tipping toward the phone for a call.
    // Everything else, the legs and the walk's own pace and steps, is the clip's. Made once, the first time it is asked
    // for, and handed to every person loaded since, as mirrorOf's are.
    const _pq = new THREE.Quaternion(), _pr = new THREE.Quaternion(), _pa = new THREE.Vector3();
    function sampleQ(tr, tm, out) {
      const T = tr.times, V = tr.vals, n = T.length;
      if (n < 2 || tm <= T[0]) return out.fromArray(V, 0);
      if (tm >= T[n - 1]) return out.fromArray(V, (n - 1) * 4);
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= tm) lo = m; else hi = m; }
      out.fromArray(V, lo * 4);
      return out.slerp(_pr.fromArray(V, hi * 4), (tm - T[lo]) / (T[hi] - T[lo] || 1));
    }
    function phoneOf(name, mode) {
      if (!name) return null;
      const pn = name + '~' + mode;
      if (rawOfName(pn)) return pn;
      const c = rawOfName(name), P = PHONE_POSE[mode];
      if (!c || !P || c.phone || c.mirror || /~/.test(name)) return null;
      const n = Math.max(3, Math.round(c.duration * 12) + 1), times = [];
      for (let k = 0; k < n; k++) times.push((k / (n - 1)) * c.duration);
      // the life: whole cycles over the clip, so a loop stays a loop
      const cyc = (per) => (2 * Math.PI * Math.max(1, Math.round(c.duration / per))) / c.duration;
      const wS = cyc(2.6), wT = cyc(0.45), wH = cyc(3.4), hk = PHONE_HEAD[mode] || 0;
      const tracks = c.tracks.filter((t) => !(t.path === 'rotation' && P[t.node] && (hk > 0 || !/^(neck_01|head)$/.test(t.node))));
      Object.keys(P).forEach((b) => {
        const head = b === 'neck_01' || b === 'head';
        if (head && !hk) return;
        const own = c.tracks.find((t) => t.node === b && t.path === 'rotation'), vals = [];
        times.forEach((tm) => {
          _pq.fromArray(P[b]);
          if (b === 'hand_r' && mode === 'text') {
            // the scroll: the wrist rocks a few degrees, now and then quicker (a flick)
            const a = 0.035 * Math.sin(wS * tm) + 0.012 * Math.sin(wT * tm) * (Math.sin(wS * tm * 0.5) > 0.3 ? 1 : 0);
            _pq.multiply(_pr.setFromAxisAngle(_pa.set(1, 0, 0), a));
          }
          if (b === 'head' && mode === 'text') _pq.multiply(_pr.setFromAxisAngle(_pa.set(0, 0, 1), 0.03 * Math.sin(wH * tm)));
          if (head && own) { const q = sampleQ(own, tm, new THREE.Quaternion()); _pq.copy(q.slerp(_pq, hk)); }
          vals.push(_pq.x, _pq.y, _pq.z, _pq.w);
        });
        tracks.push({ node: b, path: 'rotation', times, vals });
      });
      if (mode === 'call') {
        // the head leans a little into the phone (toward the right shoulder), turning slowly while they talk
        const own = c.tracks.find((t) => t.node === 'head' && t.path === 'rotation');
        if (own) {
          const vals = [];
          times.forEach((tm) => {
            sampleQ(own, tm, _pq).multiply(_pr.setFromAxisAngle(_pa.set(0, 0, 1), -0.12 + 0.03 * Math.sin(wH * tm)));
            vals.push(_pq.x, _pq.y, _pq.z, _pq.w);
          });
          const k = tracks.indexOf(own);
          tracks.splice(k, 1, { node: 'head', path: 'rotation', times, vals });
        }
      }
      const m = { name: pn, ref: c.ref, duration: c.duration, pack: c.pack, lift: c.lift, phone: mode, base: name, tracks,
        wob: mode === 'text' ? (tm) => 0.035 * Math.sin(wS * tm) + 0.012 * Math.sin(wT * tm) * (Math.sin(wS * tm * 0.5) > 0.3 ? 1 : 0) : null };
      rawClips.push(m); rawBy[pn] = m;
      const ci = info[name];
      info[pn] = Object.assign({}, ci || { loop: true, speed: 0 }, { name: pn, phone: mode, base: name, prop: false,
        about: ((ci && ci.about) || name) + (mode === 'text' ? ', looking at a phone in the right hand' : ', on the phone at the right ear') });
      loaded.forEach((t) => t.clips.push(clipOf(m, t.hip)));
      heroes.forEach((h) => { const cl = h.type.clips.find((x) => x.name === pn); if (cl && !h.actions[pn]) h.actions[pn] = h.mixer.clipAction(cl); });
      return pn;
    }
    // (1.17) a phone clip fitted to one person: per key, the clip posed, the phone's place (PHONE_AT, scaled by their
    // height) from the bone it goes with, the wrist put where the hand holds it there (hold()'s 'phone' place, in their
    // hand lengths) by two-bone IK in the plane PHONE_POSE bends the elbow in, the hand turned to it. Written into
    // their own copy of the clip (t.clips), once per person and clip, before it is played or baked.
    const _fm = new THREE.Matrix4(), _fa = new THREE.Matrix4(), _fp = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fs = new THREE.Vector3();
    function phoneFit(name, t) {
      t.phFit = t.phFit || {};
      if (t.phFit[name]) return;
      t.phFit[name] = true;
      const raw = rawOfName(name), cl = t.clips.find((x) => x.name === name), A = PHONE_AT[raw.phone];
      if (!cl || !A) return;
      const r = rig(t), by = {};
      r.bones.forEach((b) => { by[b.name] = b; });
      const U = by.upperarm_r, L = by.lowerarm_r, Hd = by.hand_r, ref = by[A.bone], mb = by.middle_01_r;
      if (!U || !L || !Hd || !ref) return;
      const tr = (b) => cl.tracks.find((x) => x.name === b + '.quaternion');
      const tU = tr('upperarm_r'), tL = tr('lowerarm_r'), tH = tr('hand_r');
      if (!tU || !tL || !tH) return;
      const k = (t.height || 1.75) / ((lib.anims && lib.anims.ref_height) || 1.8162);
      const hl = mb ? mb.position.length() : 0.1, H = HOLDAT.phone;
      // the hand's place from the phone's: the inverse of hold()'s anchor
      _fa.compose(_fp.set(H.p[0], H.p[1], H.p[2]).multiplyScalar(hl), _fq.set(H.q[0], H.q[1], H.q[2], H.q[3]).normalize(), _fs.set(1, 1, 1)).invert();
      const rel = new THREE.Matrix4().compose(new THREE.Vector3().fromArray(A.p).multiplyScalar(k), new THREE.Quaternion().fromArray(A.q).normalize(), _fs.set(1, 1, 1));
      const mixer = new THREE.AnimationMixer(r.group), act = mixer.clipAction(cl);
      act.play();
      const tg = new THREE.Vector3(), hq = new THREE.Quaternion();
      const times = tH.times;
      for (let f = 0; f < times.length; f++) {
        act.time = times[f];
        mixer.update(0);
        r.group.updateMatrixWorld(true);
        _fm.copy(ref.matrixWorld).multiply(rel).multiply(_fa);       // where the hand bone goes (world)
        _fm.decompose(tg, hq, _fs);
        ik2(U, L, Hd, tg, hq, r.group);
        if (raw.wob) Hd.quaternion.multiply(_fq.setFromAxisAngle(_fp.set(1, 0, 0), raw.wob(times[f])));
        U.quaternion.toArray(tU.values, f * 4); L.quaternion.toArray(tL.values, f * 4); Hd.quaternion.toArray(tH.values, f * 4);
      }
      act.stop(); mixer.uncacheRoot(r.group);
    }
    // (1.17) the phone itself: one small mesh (92 triangles), the screen lit. Its origin in the middle, +y up the screen,
    // the screen facing +z (as hold()'s 'phone' grip has it). Vertex colours (the dark body, the screen) and hfGlow (the
    // screen's own light). xf: a Matrix4 the vertices go through (a crowd's: into the hand's place at rest).
    function phoneGeo(xf) {
      const S = PHONE_SIZE, ring = (w, l, r) => {
        const pts = [];
        [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
          for (let k = 0; k <= 3; k++) {
            const a = (q + k / 3) * Math.PI / 2;
            pts.push([sx * (w / 2 - r) + r * Math.cos(a), sy * (l / 2 - r) + r * Math.sin(a)]);
          }
        });
        return pts;
      };
      const O = ring(S.w, S.l, S.r), I = ring(S.w - 2 * S.b, S.l - 2 * S.b, S.r - S.b), N = O.length, z = S.t / 2;
      const pos = [], nrm = [], col = [], glow = [];
      const BODY = [0.05, 0.052, 0.058], SCR = [0.3, 0.38, 0.5];
      const tri = (a, b, c, n, cl, g) => { [a, b, c].forEach((v) => { pos.push(v[0], v[1], v[2]); nrm.push(n[0], n[1], n[2]); col.push(cl[0], cl[1], cl[2]); glow.push(g); }); };
      const cI = [0, 0, z + 0.0002], cB = [0, 0, -z];
      for (let k = 0; k < N; k++) {
        const j = (k + 1) % N, o0 = O[k], o1 = O[j], i0 = I[k], i1 = I[j];
        tri(cI, [i0[0], i0[1], z + 0.0002], [i1[0], i1[1], z + 0.0002], [0, 0, 1], SCR, 1);                     // the screen
        tri([o0[0], o0[1], z], [o1[0], o1[1], z], [i1[0], i1[1], z], [0, 0, 1], BODY, 0);                       // its border
        tri([o0[0], o0[1], z], [i1[0], i1[1], z], [i0[0], i0[1], z], [0, 0, 1], BODY, 0);
        tri(cB, [o1[0], o1[1], -z], [o0[0], o0[1], -z], [0, 0, -1], BODY, 0);                                    // the back
        const nx = (o0[0] + o1[0]) / 2, ny = (o0[1] + o1[1]) / 2, nl = Math.hypot(nx, ny) || 1, sn = [nx / nl, ny / nl, 0];
        tri([o0[0], o0[1], -z], [o1[0], o1[1], -z], [o1[0], o1[1], z], sn, BODY, 0);                            // the band
        tri([o0[0], o0[1], -z], [o1[0], o1[1], z], [o0[0], o0[1], z], sn, BODY, 0);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('hfGlow', new THREE.Float32BufferAttribute(glow, 1));
      if (xf) g.applyMatrix4(xf);
      return g;
    }
    let phoneMatOne = null;
    function phoneMat(crowdKey) {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.4 });
      m.name = 'forge_phone';
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = 'attribute float hfGlow;\nvarying float vHfGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHfGlow = hfGlow;');
        sh.fragmentShader = 'varying float vHfGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHfGlow * vec3(0.22, 0.3, 0.42);');
      };
      m.customProgramCacheKey = () => 'hfphone' + (crowdKey || '');
      return m;
    }
    function phoneMesh() {
      if (!phoneMatOne) phoneMatOne = { g: phoneGeo(null), m: phoneMat() };
      const ms = new THREE.Mesh(phoneMatOne.g, phoneMatOne.m);
      ms.name = 'phone'; ms.userData.grip = 'phone'; ms.castShadow = true;
      return ms;
    }

    // (1.12, 1.16) a person's own way of walking and standing from a seed (a number or string) and who they are (id: their
    // age): 8 numbers (STYLE_KEYS' order) into out, times k
    function styleFor(id, seed, k, out) {
      let a = 0;
      if (typeof seed === 'string') { for (let q = 0; q < seed.length; q++) a = Math.imul(a ^ seed.charCodeAt(q), 2654435761); }
      else a = Math.imul((seed | 0) + 0x9e3779b9, 2654435761) ^ Math.imul(Math.floor((seed % 1) * 1e6), 40503);
      a ^= id.length * 0x27d4eb2d;
      const rnd = () => { a = (a + 0x6d2b79f5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
      // three uniforms make a bell from -1 to 1: most people near the middle, a few far out
      for (let q = 0; q < 8; q++) out[q] = k * STYLE_KEYS[q][1] * ((rnd() + rnd() + rnd()) / 1.5 - 1);
      // (1.16) a carriage of their own on top (MOODS: confident, tired, brisk, relaxed or plain, by the seed) and their
      // age's (ageStyle: a child's bounce, a teenager's slouch, an older person's shorter swing and forward stoop)
      let r = rnd(), mood = MOODS[MOODS.length - 1];
      for (const m of MOODS) { if (r < m[0]) { mood = m; break; } r -= m[0]; }
      const ag = ageStyle((lib.people || []).find((x) => x.id === id));
      for (let q = 0; q < 8; q++) out[q] += k * (mood[1][q] + ag[q]);
      // (1.18) a wide body (bulky gear, a thick coat, a full skirt at the hips) carries the arms further out, so a
      // swinging or hanging hand clears it instead of passing through
      out[7] += k * (BULK[id] || 0);
      return out;
    }

    // (1.18) how much further out a person carries their arms for their width (radians at the shoulder): the trunk and
    // thighs' half width at the height the hands hang, over the person's height; the cast's middle is 0.116, the
    // widest tenth from 0.13 (the EMS crews in their gear 0.15): from 0.125 on, what takes the hand that much further out
    const BULK = {};
    function bulkOf(g, names) {
      const P = g.attributes.position.array, Jx = g.attributes.skinIndex.array, Wa = g.attributes.skinWeight.array, n = P.length / 3;
      const wk = Wa instanceof Uint8Array ? 1 / 255 : Wa instanceof Uint16Array ? 1 / 65535 : 1;
      const trunk = new Set(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'thigh_l', 'thigh_r'].map((b) => names.indexOf(b)));
      let H = 0, w = 0;
      for (let v = 0; v < n; v++) if (P[v * 3 + 1] > H) H = P[v * 3 + 1];
      for (let v = 0; v < n; v++) {
        const y = P[v * 3 + 1];
        if (y < 0.47 * H || y > 0.62 * H) continue;
        let t = 0;
        for (let c = 0; c < 4; c++) if (trunk.has(Jx[v * 4 + c])) t += Wa[v * 4 + c] * wk;
        if (t > 0.6 && Math.abs(P[v * 3]) > w) w = Math.abs(P[v * 3]);
      }
      return H > 0 ? Math.min(0.12, Math.max(0, (w / H - 0.125) * H / 0.6)) : 0;
    }

    async function texOf(g, i, data) {
      const img = g.json.images[i || 0];
      const tex = new THREE.Texture(await loadImage(g.view(img.bufferView), img.mimeType));
      tex.flipY = false;
      if (data) { if (linear) tex.colorSpace = ''; }  // normal and roughness maps: numbers, not colours
      else if (linear) tex.colorSpace = opts.linearTextures ? 'srgb-linear' : 'srgb';
      else if (!opts.linearTextures && THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    }

    /* Long work a slice at a time: load(THREE, base, { pace: () => ms }) gives the milliseconds a frame that a hero made in
       play may take of the main thread (0 or no pace: straight through, as before). A close-up person's ultra mesh takes
       a few tenths of a second to read, to work out how loose its clothes are and to rig its face, one long frame
       otherwise. The long functions are generators that yield now and then: run() drains one there and then, slowly()
       waits for the next frame whenever the slice is used up. What they work out is the same either way. */
    const run = (gen) => { for (;;) { const r = gen.next(); if (r.done) return r.value; } };
    const nextFrame = () => new Promise((r) => { let on = true; const go = () => { if (on) { on = false; r(); } }; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go); setTimeout(go, 100); });
    const slowly = async (gen) => {
      let ms = opts.pace ? opts.pace() : 0, t0 = 0;
      if (ms) { await nextFrame(); t0 = performance.now(); }
      for (;;) {
        const r = gen.next();
        if (r.done) return r.value;
        if (ms && performance.now() - t0 > ms) { await nextFrame(); ms = opts.pace(); t0 = performance.now(); }
      }
    };

    const meshesOf = (g) => run(meshesG(g));
    function* meshesG(g) {
      const J = g.json, lods = {};
      for (const n of J.nodes) {
        if (n.mesh === undefined) continue;
        const pr = J.meshes[n.mesh].primitives[0], a = pr.attributes;
        const geo = new THREE.BufferGeometry();
        // (1.18) quantized files: positions, normals and UVs back to floats in metres, the node's own scale and offset
        // (how a packer undoes the quantization) and the texture's transform (KHR_texture_transform) applied here, so
        // the rest pose reads as it always has (the looseness, the hems, the bake all read these arrays)
        const P = g.floats(a.POSITION); yield; const N = g.floats(a.NORMAL); yield; const UV = g.floats(a.TEXCOORD_0); yield;
        if (n.matrix || n.translation || n.scale || n.rotation) {
          const m = new THREE.Matrix4();
          if (n.matrix) m.fromArray(n.matrix);
          else m.compose(new THREE.Vector3().fromArray(n.translation || [0, 0, 0]), new THREE.Quaternion().fromArray(n.rotation || [0, 0, 0, 1]), new THREE.Vector3().fromArray(n.scale || [1, 1, 1]));
          const pa = new THREE.BufferAttribute(P, 3), na = new THREE.BufferAttribute(N, 3);
          pa.applyMatrix4(m); na.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(m));
          geo.setAttribute('position', pa); geo.setAttribute('normal', na);
        } else {
          geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
          geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        }
        if (J.accessors[a.NORMAL].componentType !== 5126) { const na = geo.attributes.normal.array; for (let k = 0; k < na.length; k += 3) { const l = Math.hypot(na[k], na[k + 1], na[k + 2]) || 1; na[k] /= l; na[k + 1] /= l; na[k + 2] /= l; } }
        const M0 = (J.materials || [])[pr.material || 0], bt = M0 && M0.pbrMetallicRoughness && M0.pbrMetallicRoughness.baseColorTexture;
        const tt = bt && bt.extensions && bt.extensions.KHR_texture_transform;
        if (tt) { const o = tt.offset || [0, 0], sc = tt.scale || [1, 1]; for (let k = 0; k < UV.length; k += 2) { UV[k] = UV[k] * sc[0] + o[0]; UV[k + 1] = UV[k + 1] * sc[1] + o[1]; } }
        geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); yield;
        geo.setAttribute('skinIndex', new THREE.BufferAttribute(g.acc(a.JOINTS_0), 4)); yield;
        geo.setAttribute('skinWeight', new THREE.BufferAttribute(g.acc(a.WEIGHTS_0), 4, true)); yield;
        if (a._SKIN !== undefined) geo.setAttribute('hfSkin', new THREE.BufferAttribute(g.acc(a._SKIN), 4, true));  // the ultra tier's skin (1.4)
        if (a._CLOTH !== undefined) geo.setAttribute('hfCloth', new THREE.BufferAttribute(g.acc(a._CLOTH), 4));  // each garment's fabric (1.5)
        if (a._FUZZ !== undefined) geo.setAttribute('hfFuzz', new THREE.BufferAttribute(g.acc(a._FUZZ), 4, true));  // peach fuzz (1.6)
        yield; geo.setIndex(new THREE.BufferAttribute(g.acc(pr.indices), 1));
        yield; geo.computeBoundingSphere(); yield;
        lods[n.name.replace('body_', '')] = geo;
      }
      return lods;
    }

    // the skin's micro map (library.json's skin), shared by every ultra person
    let micro = null;
    function microOf() {
      if (!micro) micro = fetchBuf(base + lib.skin.micro).then((b) => loadImage(new Uint8Array(b), 'image/webp')).then((im) => {
        const t = new THREE.Texture(im); t.flipY = false;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true;
        return t;
      });
      return micro;
    }

    // the weaves (library.json's fabric, tools/forge_fabric.py), shared by every person built with fabrics; null if the
    // library has none (the cloth is then shaded without its weave)
    let fabMaps = null;
    function fabricsOf() {
      if (!fabMaps) {
        const f = lib.fabric || { a: 'fabric_a.webp', b: 'fabric_b.webp' };
        const one = (file) => fetchBuf(base + file).then((b) => loadImage(new Uint8Array(b), 'image/webp')).then((im) => {
          const t = new THREE.Texture(im); t.flipY = false;
          t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true;
          return t;
        });
        fabMaps = Promise.all([one(f.a), one(f.b)]).catch(() => null);
      }
      return fabMaps;
    }

    /* the ultra tier (built with forge.py build --ultra): its own file, the whole mesh smoothed, a 2048 texture */
    function ultra(t) {
      const u = t.meta.ultra;
      if (!u) return Promise.resolve(null);
      // ultra files live in R2 (library.json's ultraBase, forge.py publish), not beside the library; a game's own copy wins
      const at = opts.ultraBase || (u.local ? base : lib.ultraBase || base);
      if (!t.ultra) t.ultra = fetchBuf(at + u.file).then(async (buf) => {
        const g = parseGLB(buf), M = g.json.materials[0], P = M.pbrMetallicRoughness || {};
        const img = (ref) => ref && g.json.textures[ref.index].extensions.EXT_texture_webp.source;
        const out = { geo: (await slowly(meshesG(g))).ultra, tex: await texOf(g, img(P.baseColorTexture)) };
        // its own hair: the ultra atlas is laid out for its own pieces
        const fx = (g.json.nodes.find((n) => n.extras && n.extras.forge) || {}).extras;
        out.hair = fx && fx.forge.hair;
        if (out.hair) { if (opts.pace && opts.pace()) await nextFrame(); strands(THREE, out.geo, out.hair); }
        if (M.normalTexture) out.normal = await texOf(g, img(M.normalTexture), true);
        if (P.metallicRoughnessTexture) out.rough = await texOf(g, img(P.metallicRoughnessTexture), true);
        out.skin = fx && fx.forge.skin;  // smoothness, age, foundation (forge_pack.py)
        out.fuzz = fx && fx.forge.fuzz;  // peach fuzz: how much, its colour (1.6)
        if (out.geo.attributes.hfSkin && lib.skin && opts.skin !== false) out.micro = await microOf().catch(() => null);
        return out;
      });
      return t.ultra;
    }

    async function type(id) {
      if (types[id]) return types[id];
      const p = (async () => {
        const g = parseGLB(await fetchBuf(base + id + '.glb'));
        const J = g.json;
        const tex = await texOf(g);
        const M0 = (J.materials || [])[0], nt = M0 && M0.normalTexture && J.textures[M0.normalTexture.index];
        const normal = nt && opts.normals !== false ? await texOf(g, nt.extensions && nt.extensions.EXT_texture_webp ? nt.extensions.EXT_texture_webp.source : nt.source, true) : null;
        const skin = J.skins[0];
        const joints = skin.joints.map((n) => J.nodes[n]);
        const parent = {};
        J.nodes.forEach((n, i) => (n.children || []).forEach((c) => { parent[c] = i; }));
        const ibm = g.acc(skin.inverseBindMatrices);
        const lods = meshesOf(g);
        BULK[id] = bulkOf(lods.lo || lods.md || lods.hi, joints.map((n) => n.name));
        const forge = (J.nodes.find((n) => n.extras && n.extras.forge) || {}).extras;
        if (forge && forge.forge.hair) Object.keys(lods).forEach((k) => strands(THREE, lods[k], forge.forge.hair));
        const meta = lib.people.find((q) => q.id === id) || {};
        // the pelvis' rest height (world y of its head, from its inverse bind matrix): walk clips scale to it
        const pj = skin.joints.findIndex((n) => J.nodes[n].name === 'pelvis');
        const pm = pj >= 0 ? new THREE.Matrix4().fromArray(ibm, pj * 16).invert ? new THREE.Matrix4().fromArray(ibm, pj * 16).invert() : new THREE.Matrix4().getInverse(new THREE.Matrix4().fromArray(ibm, pj * 16)) : null;
        const t = { id, J, joints, jointIdx: skin.joints, parent, ibm, lods, tex, normal, meta, height: (forge && forge.forge.height) || meta.height || 1.75,
          hair: forge && forge.forge.hair, fuzz: forge && forge.forge.fuzz };
        // clothes with their fabrics (people built since 1.5): the weaves, once
        t.cloth = Object.keys(lods).some((k) => lods[k].attributes.hfCloth);
        if (t.cloth && opts.cloth !== false) t.fab = await fabricsOf();
        t.hip = pm ? pm.elements[13] : refHip;
        t.clips = clipsFor(t.hip);
        loaded.push(t);
        return t;
      })();
      types[id] = p;
      return p;
    }

    function rig(t) {
      // bones from the GLB's nodes, the person's group holding them and the prop node
      const group = new THREE.Group();
      group.name = t.id;
      const byNode = {};
      t.jointIdx.forEach((ni) => {
        const n = t.J.nodes[ni], b = new THREE.Bone();
        b.name = n.name;
        if (n.translation) b.position.fromArray(n.translation);
        if (n.rotation) b.quaternion.fromArray(n.rotation);
        byNode[ni] = b;
      });
      t.jointIdx.forEach((ni) => { const p = t.parent[ni]; if (byNode[p]) byNode[p].add(byNode[ni]); else group.add(byNode[ni]); });
      const bones = t.jointIdx.map((ni) => byNode[ni]);
      const inv = bones.map((b, i) => new THREE.Matrix4().fromArray(t.ibm, i * 16));
      const prop = new THREE.Object3D();
      prop.name = 'prop';
      group.add(prop);
      return { group, bones, skeleton: new THREE.Skeleton(bones, inv), prop };
    }

    // ---------------------------------------------------------------- (1.14) shared by heroes and crowd bakes
    const WIND = new THREE.Vector3();   // forge.wind(vec): the wind (world, m/s) loose clothes and hair move in
    // two bones (thigh, calf) turned so the ankle reaches t (world), the knee bending in the plane it bent in
    // (D. Holden's two-joint solution); the foot keeps its world rotation footQ. Scratch objects only (no allocation).
    const IK = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), ca: new THREE.Vector3(), ba: new THREE.Vector3(),
      ab: new THREE.Vector3(), cb: new THREE.Vector3(), ta: new THREE.Vector3(), ax0: new THREE.Vector3(), ax1: new THREE.Vector3(),
      qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), pa: new THREE.Quaternion(), r0: new THREE.Quaternion(), r1: new THREE.Quaternion(),
      r2: new THREE.Quaternion(), na: new THREE.Quaternion(), nb: new THREE.Quaternion(), t: new THREE.Quaternion() };
    function ik2(A, Bn, C, t, footQ, g) {
      const K = IK, cl = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), dot = (u, v) => cl(u.dot(v), -1, 1);
      const a = A.getWorldPosition(K.a), b = Bn.getWorldPosition(K.b), c = C.getWorldPosition(K.c);
      const lab = b.distanceTo(a), lcb = c.distanceTo(b), lat = cl(t.distanceTo(a), 0.01, lab + lcb - 0.002);
      const ca = K.ca.copy(c).sub(a).normalize(), ba = K.ba.copy(b).sub(a).normalize(), ab = K.ab.copy(a).sub(b).normalize(), cb = K.cb.copy(c).sub(b).normalize(), ta = K.ta.copy(t).sub(a).normalize();
      const acab0 = Math.acos(dot(ca, ba)), babc0 = Math.acos(dot(ab, cb)), acat0 = Math.acos(dot(ca, ta));
      const acab1 = Math.acos(cl((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat), -1, 1));
      const babc1 = Math.acos(cl((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb), -1, 1));
      const ax0 = K.ax0.crossVectors(ca, ba);
      if (ax0.lengthSq() < 1e-8) ax0.set(1, 0, 0).applyQuaternion(g.getWorldQuaternion(K.t));
      ax0.normalize();
      const ax1 = K.ax1.crossVectors(ca, ta);
      const qa = A.getWorldQuaternion(K.qa), qb = Bn.getWorldQuaternion(K.qb), pa = A.parent.getWorldQuaternion(K.pa);
      const r0 = K.r0.setFromAxisAngle(ax0, acab1 - acab0), r1 = K.r1.setFromAxisAngle(ax0, babc1 - babc0);
      const r2 = ax1.lengthSq() > 1e-10 ? K.r2.setFromAxisAngle(ax1.normalize(), acat0) : K.r2.set(0, 0, 0, 1);
      // the thigh: bent in its plane, then swung onto the target; the calf bent about the same knee axis
      const na = K.na.copy(r2).multiply(r0).multiply(qa);
      const nb = K.nb.copy(r2).multiply(r0).multiply(r1).multiply(qb);
      A.quaternion.copy(pa.conjugate()).multiply(na);
      Bn.quaternion.copy(K.t.copy(na).conjugate()).multiply(nb);
      C.quaternion.copy(nb.conjugate()).multiply(footQ);
    }
    // the hand presets as quaternions per side (the left mirrored), and the relaxed hand: each finger part of the way
    // from open to the closed grip, the index least and the little finger most (a hand at rest curls more toward the
    // little finger), the end joints a little less; the thumb as the clips rest it
    let PRE = null;
    const RELAX_A = [0.16, 0.18, 0.15, 0.21, 0.23, 0.19, 0.27, 0.29, 0.24, 0.33, 0.35, 0.29];
    function presets() {
      if (PRE) return PRE;
      PRE = {};
      Object.keys(GRIPQ).forEach((k) => {
        const v = GRIPQ[k];
        PRE[k] = { r: [], l: [] };
        for (let i = 0; i < 15; i++) {
          PRE[k].r.push(new THREE.Quaternion(v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]).normalize());
          PRE[k].l.push(new THREE.Quaternion(v[i * 4], -v[i * 4 + 1], -v[i * 4 + 2], v[i * 4 + 3]).normalize());
        }
      });
      PRE.fist = PRE.bar;
      PRE.relax = { r: [], l: [] };
      ['l', 'r'].forEach((s) => { for (let i = 0; i < 15; i++) PRE.relax[s].push(relaxQ(new THREE.Quaternion(), s, i, 0)); });
      return PRE;
    }
    // finger i of side s relaxed, a little tenser (+) or looser (-) by d
    function relaxQ(out, s, i, d) {
      const P = PRE;
      if (i >= 12) return out.copy(P.idle[s][i]);
      return out.copy(P.open[s][i]).slerp(P.bar[s][i], Math.max(0, RELAX_A[i] + d));
    }
    // the fingers of side s (FB: the 15 bones in FINGERS' order) as the clip's hand class asks: 'relax' or a grip, w of it
    const _hq = new THREE.Quaternion();
    function handSet(FB, s, cls, w, touch, d, full) {
      if (!cls || w < 0.002) return;
      const P = presets(), G = cls === 'relax' ? null : P[cls] || P.bar, k = Math.min(1, w) * (G && !full ? 0.9 : 1);
      for (let i = 0; i < 15; i++) {
        const b = FB[i];
        if (touch) touch(b);
        if (G) b.quaternion.slerp(G[s][i], k); else b.quaternion.slerp(relaxQ(_hq, s, i, d || 0), k);
      }
    }
    // a person's rest: where the head, the hips' joints, the pelvis, chest and shoulders are, which bones are the legs'
    // and the upper arms' (for the sway and the loose clothes)
    function restOf(t) {
      if (t.rest) return t.rest;
      const r = rig(t), by = {};
      r.bones.forEach((b) => { by[b.name] = b; });
      r.group.updateMatrixWorld(true);
      const v = new THREE.Vector3(), wp = (n) => (by[n] ? by[n].getWorldPosition(v).clone() : null);
      const pel = wp('pelvis') || new THREE.Vector3(0, 1, 0), s3 = wp('spine_03') || pel.clone().setY(pel.y + 0.25);
      const ix = (n) => r.bones.indexOf(by[n]);
      return (t.rest = { head: by.head ? wp('head').y : 1.6, hip: by.thigh_l ? wp('thigh_l').y : 0.9,
        legL: ['thigh_l', 'calf_l'].map(ix), legR: ['thigh_r', 'calf_r'].map(ix), thighs: ['thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'].map(ix),
        pel, chest: s3, sh: by.upperarm_l ? wp('upperarm_l').y : s3.y + 0.2, thX: by.thigh_l ? Math.abs(wp('thigh_l').x) : 0.1,
        arm: ['l', 'r'].map((s) => ({ j: [ix('upperarm_' + s), ix('lowerarm_' + s)], a: wp('upperarm_' + s), b: wp('lowerarm_' + s) })) });
    }

    function material(t, extra, u, near) {
      const m = new THREE.MeshStandardMaterial(Object.assign({ map: t.tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 }, extra || {}));
      // the hair's part of the texture and its strand direction (forge_pack.py, from 1.3): shaded as hair
      const h = u ? u.hair : t.hair;
      if (h && opts.hair !== false) hair(THREE, m, Object.assign({ size: (u ? u.tex : t.tex).image.width, ends: !!near && opts.hairEnds !== false, soft: opts.hairSoft !== false }, h));
      return m;
    }
    const OLD_SKINNING = 'skinning' in new THREE.MeshStandardMaterial(); // three before r129 wants skinning: true on the material
    // the ultra normal maps point green up the image (MakeHuman's, OpenGL style) and the atlas runs v down it: three
    // (r128 to r186 alike, tested) reads green along +v, so flip it
    const NORMAL_Y = -1;
    function heroMaterial(t, u) {
      // (1.18) people packed with a normal map at the ordinary levels (folds, the face's relief) wear it as heroes
      const m = material(t, u ? Object.assign({ map: u.tex }, u.normal ? { normalMap: u.normal, normalScale: new THREE.Vector2(1, NORMAL_Y) } : {},
        u.rough ? { roughnessMap: u.rough, roughness: 1 } : {}) : t.normal && opts.normals !== false ? { normalMap: t.normal, normalScale: new THREE.Vector2(1, NORMAL_Y) } : null, u, true);
      if (OLD_SKINNING) m.skinning = true;
      if (u && u.micro) skin(THREE, m, Object.assign({ micro: u.micro, tileMm: lib.skin.tile_mm }, u.skin || {}));
      // peach fuzz (1.6): the sheen and rim on every LOD, the hairs themselves on the ultra tier
      const gf = u ? u.geo : t.lods.hi || t.lods[Object.keys(t.lods)[0]], fz = u ? u.fuzz : t.fuzz;
      if (gf && gf.attributes.hfFuzz && fz && opts.fuzz !== false) fuzz(THREE, m, Object.assign({ unit: 1000, strands: !!u && opts.fuzzStrands !== false }, fz));
      // the clothes by their fabrics (1.5): each garment's own, per vertex; opts.cloth false leaves them plain,
      // opts.clothRelief false keeps the sheen and roughness without the weave (phones)
      const g = u ? u.geo : t.lods.hi || t.lods[Object.keys(t.lods)[0]];
      if (g && g.attributes.hfCloth && opts.cloth !== false) {
        const f = t.fab || null;
        cloth(THREE, m, { table: true, a: f && f[0], b: f && f[1], unit: 1000, relief: opts.clothRelief !== false });
      }
      return m;
    }

    /* (1.18) long hair, heroes: guides. The built people's hair is part of the one mesh, so the guides are read off it:
       the hair (the hair's part of the texture) hanging below the head's joint, in HG_G sectors round the head; each
       sector with hair at least 8 cm down gets a guide, a chain of HG_N nodes HG_SEG apart going down from the joint's
       height, each node where that sector's hair is at that depth (and skinned as the nearest vertex is, so its
       target follows the head, neck and back as the mesh does). Short hair: no guides, the spring sway as before. */
    const HG_G = 8, HG_N = 6;   // the nodes 5 to 12 cm apart, by how long the person's hair is
    function inRect(uv, v, r) { const a = uv[v * 2], b = uv[v * 2 + 1]; return a >= r[0] && a <= r[2] && b >= r[1] && b <= r[3]; }
    function hairGuides(t, g, hx) {
      if (t.hg !== undefined) return t.hg;
      t.hg = null;
      const hh = hx || t.hair, hr = hh && hh.rect;
      if (!hr || !g) return null;
      const R = restOf(t), P = g.attributes.position.array, uv = g.attributes.uv.array, n = P.length / 3;
      const J = g.attributes.skinIndex.array, Wa = g.attributes.skinWeight.array, wk = Wa instanceof Uint8Array ? 1 / 255 : Wa instanceof Uint16Array ? 1 / 65535 : 1;
      const hv = [];
      let cx = 0, cz = 0, nc = 0;
      for (let v = 0; v < n; v++) if (inRect(uv, v, hr)) { hv.push(v); if (P[v * 3 + 1] > R.head) { cx += P[v * 3]; cz += P[v * 3 + 2]; nc++; } }
      if (hv.length < 12 || !nc) return null;
      cx /= nc; cz /= nc;
      const sec = (v) => Math.min(HG_G - 1, Math.floor((Math.atan2(P[v * 3] - cx, P[v * 3 + 2] - cz) + Math.PI) / (2 * Math.PI) * HG_G));
      const by = []; for (let q = 0; q < HG_G; q++) by.push([]);
      hv.forEach((v) => by[sec(v)].push(v));
      const guides = [];
      let longest = 0;
      hv.forEach((v) => { longest = Math.max(longest, R.head - P[v * 3 + 1]); });
      const HG_SEG = Math.min(0.12, Math.max(0.05, longest / (HG_N - 1)));
      for (let q = 0; q < HG_G; q++) {
        const L = by[q]; let len = 0, deep = 0;
        L.forEach((v) => { const d = R.head - P[v * 3 + 1]; if (d > len) len = d; if (d > 0.05) deep++; });
        if (len < 0.08 || deep < 3) continue;
        const nodes = [];
        for (let k = 0; k < HG_N; k++) {
          const dk = k * HG_SEG; let x = 0, y = 0, z = 0, c = 0;
          L.forEach((v) => { if (Math.abs(R.head - P[v * 3 + 1] - dk) < HG_SEG * 0.5) { x += P[v * 3]; y += P[v * 3 + 1]; z += P[v * 3 + 2]; c++; } });
          const pr = nodes[k - 1];
          const at = c ? new THREE.Vector3(x / c, R.head - dk, z / c) : pr ? pr.p.clone().setY(R.head - dk) : null;
          if (!at) { // no hair of this sector at the joint's height (a ponytail's own sector): start over its highest hair
            let bx = 0, bz = 0, bc = 0; L.forEach((v) => { if (R.head - P[v * 3 + 1] < HG_SEG) { bx += P[v * 3]; bz += P[v * 3 + 2]; bc++; } });
            if (!bc) L.forEach((v) => { bx += P[v * 3]; bz += P[v * 3 + 2]; bc++; });
            nodes.push({ p: new THREE.Vector3(bx / bc, R.head, bz / bc), has: false });
          } else nodes.push({ p: at, has: !!c });
        }
        // each node skinned as the sector's vertex nearest it
        nodes.forEach((nd) => {
          let best = -1, bd = 1e9;
          L.forEach((v) => { const d = (P[v * 3] - nd.p.x) ** 2 + (P[v * 3 + 1] - nd.p.y) ** 2 + (P[v * 3 + 2] - nd.p.z) ** 2; if (d < bd) { bd = d; best = v; } });
          nd.j = [0, 1, 2, 3].map((c) => J[best * 4 + c]); nd.w = [0, 1, 2, 3].map((c) => Wa[best * 4 + c] * wk);
          const sw = nd.w[0] + nd.w[1] + nd.w[2] + nd.w[3] || 1; nd.w = nd.w.map((x) => x / sw);
        });
        let ax = 0, az = 0; L.forEach((v) => { ax += P[v * 3] - cx; az += P[v * 3 + 2] - cz; });
        guides.push({ az: Math.atan2(ax, az), len, nodes });
      }
      if (!guides.length) return null;
      return (t.hg = { cx, cz, guides, seg: HG_SEG, maps: {} });
    }
    // each hair vertex of a level's geometry on the guides: RGBA8 by gl_VertexID (1024 a row): the two guides nearest
    // round the head, how much of the second, and how far down (0: the head joint's height or above; 1: the last node)
    function hairMap(t, key, g, hx) {
      const H = t.hg;
      if (H.maps[key]) return H.maps[key];
      const R = restOf(t), hr = (hx || t.hair).rect, P = g.attributes.position.array, uv = g.attributes.uv.array, n = P.length / 3;
      const rows = Math.max(1, Math.ceil(n / 1024)), data = new Uint8Array(1024 * rows * 4), G = H.guides;
      const HG_SEG = H.seg;
      const dAng = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
      for (let v = 0; v < n; v++) {
        if (!inRect(uv, v, hr)) continue;
        const d = R.head - P[v * 3 + 1];
        if (d <= 0) continue;
        const a = Math.atan2(P[v * 3] - H.cx, P[v * 3 + 2] - H.cz);
        let g0 = -1, g1 = -1, d0 = 9, d1 = 9;
        for (let q = 0; q < G.length; q++) { const x = dAng(a, G[q].az); if (x < d0) { g1 = g0; d1 = d0; g0 = q; d0 = x; } else if (x < d1) { g1 = q; d1 = x; } }
        if (d0 > 1.2) continue;                       // no guide on this side of the head: this hair stays put
        if (g1 < 0 || d1 > 1.2) { g1 = g0; d1 = d0; }
        // hair longer here than its guide's own hair moves as the guide's end does
        data[v * 4] = g0; data[v * 4 + 1] = g1; data[v * 4 + 2] = Math.round(255 * (d0 + d1 > 1e-6 ? d0 / (d0 + d1) : 0));
        data[v * 4 + 3] = Math.max(1, Math.round(255 * Math.min(1, d / (HG_SEG * (HG_N - 1)))));
      }
      const tex = new THREE.DataTexture(data, 1024, rows, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true;
      return (H.maps[key] = tex);
    }

    // (1.14) a hero's loose clothes and hair swayed: each vertex by how loose it is (hfLooseH by gl_VertexID, looseOf),
    // the body's spring (hfSwO) or the head's (hair, hfSwH), in the person's own frame, plus a flutter (hfSwF: size,
    // time); never inward through what it covers (the inward part cut by four fifths). WebGL 2 only (gl_VertexID).
    function heroSway(mat, U) {
      const prev = mat.onBeforeCompile;
      mat.onBeforeCompile = function (sh, r) {
        if (prev) prev.call(this, sh, r);
        sh.uniforms.hfLooseH = U.hfLooseH; sh.uniforms.hfSwO = U.hfSwO; sh.uniforms.hfSwH = U.hfSwH; sh.uniforms.hfSwF = U.hfSwF;
        // (1.18) long hair hung from guides: each hair vertex moved by its two guides' nodes (hfHgT: guide, guide, their
        // blend, how far down the guide), which the hero simulates (hairStep)
        const hg = U.hfHg ? 'uniform sampler2D hfHgT; uniform vec3 hfHg[' + HG_G * HG_N + '];\n' +
          'vec3 hfHgAt(float gi, float s) { float x = s * ' + (HG_N - 1) + '.0; int i0 = int(floor(x)); int i1 = min(i0 + 1, ' + (HG_N - 1) + '); int b = int(gi + 0.5) * ' + HG_N + '; return mix(hfHg[b + i0], hfHg[b + i1], x - float(i0)); }\n' : '';
        if (U.hfHg) { sh.uniforms.hfHgT = U.hfHgT; sh.uniforms.hfHg = U.hfHg; }
        const hgAdd = U.hfHg ? '  { vec4 hfGv = texelFetch(hfHgT, ivec2(gl_VertexID % 1024, gl_VertexID / 1024), 0);\n' +
          '    if (hfGv.a > 0.0) transformed += mix(hfHgAt(hfGv.r * 255.0, hfGv.a), hfHgAt(hfGv.g * 255.0, hfGv.a), hfGv.b); }\n' : '';
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D hfLooseH; uniform vec3 hfSwO; uniform vec3 hfSwH; uniform vec4 hfSwF;\n' + hg)
          .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n#if __VERSION__ >= 300\n{ vec4 hfLv = texelFetch(hfLooseH, ivec2(gl_VertexID % 1024, gl_VertexID / 1024), 0);\n' +
            '  if (hfLv.x > 0.0) { vec3 hfO = mix(hfSwO, hfSwH, hfLv.y); float hfPh = dot(position, vec3(11.0, 7.0, 5.0));\n' +
            '    hfO += vec3(sin(hfSwF.y * 11.0 + hfPh), 0.0, cos(hfSwF.y * 9.0 + hfPh * 1.3)) * hfSwF.x; hfO *= hfLv.x;\n' +
            '    vec3 hfN = normalize(objectNormal); float hfI = dot(hfO, hfN); if (hfI < 0.0 && hfLv.y < 0.5) hfO -= 0.8 * hfI * hfN; transformed += hfO; } }\n' + hgAdd + '#endif');
      };
      const key = mat.customProgramCacheKey;
      mat.customProgramCacheKey = function () { return 'hfsw_' + (U.hfHg ? 'g' : '') + (key ? key.call(this) : ''); };
      mat.needsUpdate = true;
      return mat;
    }

    // ---------------------------------------------------------------- heroes
    const HB = new WeakMap(); // (1.13) each hero's body, for close-ups to start its look where the crowd's was
    async function hero(id, o) {
      o = o || {};
      const t = await type(id);
      const r = rig(t);
      const mat = o.material || heroMaterial(t);
      if (o.material && OLD_SKINNING) o.material.skinning = true;
      const meshes = {};
      const u = o.ultra ? await ultra(t) : null;
      const geos = Object.assign({}, t.lods, u ? { ultra: u.geo } : {});
      Object.keys(geos).forEach((k) => {
        const m = new THREE.SkinnedMesh(geos[k], k === 'ultra' && !o.material ? heroMaterial(t, u) : mat);
        m.name = 'body_' + k;
        m.castShadow = o.castShadow !== false;
        m.receiveShadow = !!o.receiveShadow;
        m.frustumCulled = false; // the bounds are the rest pose's; a seated person leaves them
        r.group.add(m);
        m.bind(r.skeleton, new THREE.Matrix4());
        meshes[k] = m;
      });
      const mixer = new THREE.AnimationMixer(r.group);
      const actions = {};
      t.clips.forEach((c) => { actions[c.name] = mixer.clipAction(c); });
      let cur = null, lod = null;
      const B = body(r, o, t);
      const heroBody = B;
      // (1.14) loose clothes and hair swayed (the runtime's own materials; o.loose false: none)
      if (B.looseOn && !o.material) {
        B.swU = { hfLooseH: { value: null }, hfSwO: { value: new THREE.Vector3() }, hfSwH: { value: new THREE.Vector3() }, hfSwF: { value: new THREE.Vector4() } };
        // (1.18) long hair on guides (hero(id, { hairSim: false }) or load's: the spring alone, as 1.17)
        if (o.hairSim !== false && opts.hairSim !== false && hairGuides(t, geos.hi || geos[Object.keys(geos)[0]])) {
          B.swU.hfHgT = { value: null };
          B.swU.hfHg = { value: Array.from({ length: HG_G * HG_N }, () => new THREE.Vector3()) };
        }
        const done = new Set();
        Object.keys(meshes).forEach((k) => { const m = meshes[k].material; if (!done.has(m)) { done.add(m); heroSway(m, B.swU); } });
        // every level's looseness now (once per person), not when the level first changes in play
        for (const k of Object.keys(geos)) await slowly(looseG(t, k, null, { shirts: true, geo: geos[k], hair: u && k === 'ultra' ? u.hair : undefined }));
      }
      const anchor = {};   // (1.14) hold()'s anchors under the hands
      const h = {
        id, object: r.group, prop: r.prop, mixer, actions, type: t, clip: null,
        lod(k) {
          if (k === lod || !meshes[k]) return h;
          lod = k;
          Object.keys(meshes).forEach((q) => { meshes[q].visible = q === k; });
          if (B.swU) { const L = looseOf(t, k, null, { shirts: true, geo: geos[k], hair: u && k === 'ultra' ? u.hair : undefined }); B.swU.hfLooseH.value = L.tex; }
          if (B.swU && B.swU.hfHg) B.swU.hfHgT.value = hairMap(t, k, geos[k], u && k === 'ultra' ? u.hair : undefined);
          return h;
        },
        play(name, p) {
          p = p || {};
          const a = actions[name];
          if (!a) throw new Error('Human Forge: no clip ' + name);
          prepClip(name, t);
          const fade = p.fade === undefined ? 0.25 : p.fade;
          if (B.loco) {
            // leaving move(): the gait's clips fade out; one of them asked for by name keeps its place in the cycle
            const was = B.loco.list;
            B.loco = null;
            was.forEach((x) => { if (x !== a) { if (fade > 0) x.fadeOut(fade); else x.stop(); } });
            if (was.indexOf(a) >= 0 && !p.restart) {
              a.setEffectiveWeight(1).setEffectiveTimeScale(p.speed || 1);
              cur = a; h.clip = name; r.prop.visible = !!(info[name] && info[name].prop);
              return h;
            }
            cur = null;
            a.reset().setEffectiveWeight(1);
            a.setEffectiveTimeScale(p.speed || 1);
            if (p.time !== undefined) a.time = p.time; else if (p.phase !== undefined) a.time = p.phase * a.getClip().duration;
            a.play();
            if (fade > 0) a.fadeIn(fade);
            cur = a; h.clip = name; r.prop.visible = !!(info[name] && info[name].prop);
            return h;
          }
          if (cur === a && !p.restart) { if (p.speed) a.setEffectiveTimeScale(p.speed); return h; }
          a.reset();
          a.setEffectiveWeight(1);  // move() leaves its clips' weights where the gait had them
          a.setEffectiveTimeScale(p.speed || 1);
          if (p.time !== undefined) a.time = p.time; else if (p.phase !== undefined) a.time = p.phase * a.getClip().duration;
          a.play();
          if (cur && cur !== a && fade > 0) cur.crossFadeTo(a, fade, false);
          else if (cur && cur !== a) cur.stop();  // restarting the clip that plays must not stop it (before 1.7 it did)
          cur = a;
          h.clip = name;
          r.prop.visible = !!(info[name] && info[name].prop);
          return h;
        },
        /* walking speed (m/s) to the clip's own playback rate, so feet do not slide */
        pace(speed) {
          const c = info[h.clip];
          if (cur && c && c.speed && !B.loco) cur.setEffectiveTimeScale(speed / (c.speed * (t.hip / refHip) * h.object.scale.y));
          return h;
        },
        /* (1.9) going along at speed m/s (0 stands): idle, walk and run blended by speed, the two gaits kept in step,
           each played at the rate its feet need; it eases toward a new speed (p.ease, per second, default 4; p.now
           jumps). p.idle / p.walk / p.run name other clips (a pack's walk_sad, say). play() leaves it. Leans into
           turns as the game turns h.object, the head leading. */
        move(speed, p) {
          p = p || {};
          const names = [p.idle || 'idle', p.walk || 'walk', p.run || 'run'];
          names.forEach((n) => { if (!actions[n]) throw new Error('Human Forge: no clip ' + n); prepClip(n, t); });
          const L = B.loco;
          if (!L || L.names.join() !== names.join()) {
            const list = names.map((n) => actions[n]);
            const keep = L ? L.list : cur ? [cur] : [];
            if (L) L.list.forEach((x) => { if (list.indexOf(x) < 0) x.fadeOut(0.25); });
            else if (cur && list.indexOf(cur) < 0) cur.fadeOut(p.fade === undefined ? 0.25 : p.fade);
            list.forEach((x) => { if (keep.indexOf(x) < 0) { x.reset(); x.setEffectiveWeight(0); x.play(); } });
            B.loco = { names, list, v: L ? L.v : cur === list[1] || cur === list[2] ? speed : 0, target: 0, ease: 4,
              // fading in over a quarter second unless what played is one of these (then it carries on)
              master: L || keep.some((x) => list.indexOf(x) >= 0) ? 1 : 0 };
            cur = null;
            r.prop.visible = false;
          }
          B.loco.target = Math.max(0, speed);
          B.loco.ease = p.ease || 4;
          if (p.now) B.loco.v = B.loco.target;
          return h;
        },
        /* (1.9) look at a point (a THREE.Vector3 in the world, or an Object3D to follow) with the head, neck and chest,
           turned at most p.max degrees (70) and eased; null looks ahead again. p.weight 0..1. */
        look(target, p) { B.lookAt(target, p); return h; },
        /* (1.9) the ground's height (world y) at world x, z, or null; set, the feet stand on it (heights other than the
           origin's taken up by the knees and hips, soles tilted to its slope). h.ground = null turns it off. */
        get ground() { return B.ground; },
        set ground(fn) { B.ground = fn || null; },
        /* (1.9) breathing laid over every clip (the chest and shoulders; faster and deeper after running): on unless
           hero(id, { breathe: false }) or h.breathe = false */
        get breathe() { return B.breathe; },
        set breathe(v) { B.breathe = !!v; },
        /* (1.9) h.onstep = (side, position) => {}: called as a foot lands, for clips that list their footfalls
           (forge.clips[name].steps: walk, run, carry, carry_plate and the packs' moving loops) */
        onstep: null,
        /* (1.12) the gait's own speed (m/s) as move() eases it: a game that moves the person by it, starting and
           stopping, keeps the feet from sliding */
        get speed() { return B.loco ? B.loco.v : 0; },
        /* (1.16) their own carriage, as a crowd person's (the lean, neck, chin, shoulders, arms; walking, running or
           standing): h.style(seed) (a number or string: the same seed, the same carriage as in a crowd), h.style({ lean,
           neck, chin, roll, raise, out } in radians), h.style(false) none; hero(id, { seed }) or { style: true } (a random
           one) from the start. Close-ups take their slot's. */
        style(v) {
          if (v === false || v === null) { B.st = null; return h; }
          const out = B.st || new Float32Array(8);
          if (typeof v === 'object' && v.length === 8) for (let k = 0; k < 8; k++) out[k] = +v[k] || 0;
          else if (typeof v === 'object') for (let k = 0; k < 8; k++) out[k] = +v[STYLE_KEYS[k][0]] || 0;
          else styleFor(id, v, 1, out);
          B.st = out;
          return h;
        },
        /* (1.12) talking: h.talk(true or 0..1) moves the jaw by syllables (4-6 a second, a few degrees, in phrases with
           pauses), h.talk(false) or 0 keeps it shut, h.talk(null) leaves it to the clip (talk-type clips: talk,
           sit_chat... at 0.8). Needs the face (h.can.jaw). */
        talk(on) {
          B.talkSet = on === undefined || on === true ? 1 : on === null ? null : on === false ? 0 : clamp(+on || 0, 0, 1);
          return h;
        },
        /* (1.12) a passing reaction for p seconds (1.5): 'happy', 'surprise', 'wince', 'sad' or 'angry'; the head,
           chest and shoulders always, the lids, jaw and eyes with the face. null ends it. h.reactions lists them. */
        react(kind, seconds) {
          if (!kind) { if (B.re) B.reD = Math.min(B.reD, B.reT + 0.3); return h; }
          const R = B.REACT[kind];
          if (!R) throw new Error('Human Forge: no reaction ' + kind);
          B.re = R; B.reK = kind; B.reT = 0; B.reD = Math.max(R.attack + 0.3, seconds || 1.5);
          return h;
        },
        reactions: Object.keys(B.REACT),
        /* (1.12) what this hero's face can do: eyes, blinks and the jaw come with the face add-on's rig
           (human-forge-face.js, loaded before the hero is made: then hero() rigs it unless { face: false }) */
        get can() {
          const F = h.face && h.face.bones ? h.face : null;
          return { eyes: !!F, blink: !!F, jaw: !!(F && F.found && F.found.jaw), react: r.bones.some((b) => b.name === 'head'), driven: !!F && B.face && !B.ext };
        },
        /* (1.12) on unless hero(id, { faceDrive: false }): the runtime moves the face's eyes, lids and jaw each update */
        get faceDrive() { return B.face; },
        set faceDrive(v) { B.face = !!v; },
        /* (1.12) stepping round when turned standing (hero(id, { turnSteps: false }) for none) */
        get turnSteps() { return B.stepTurn; },
        set turnSteps(v) { B.stepTurn = !!v; if (!v) { B.lag.l = B.lag.r = B.lift.l = B.lift.r = 0; B.stp = null; } },
        /* (1.12) move()'s first step from standing and last step stopping, and the lean into a start (hero(id,
           { settle: false }) for none) */
        get settle() { return B.settle; },
        set settle(v) { B.settle = !!v; },
        /* (1.15) planted feet held still on the floor (hero(id, { plant: false }) for none) */
        get plant() { return B.plant; },
        set plant(v) { B.plant = !!v; if (!v) { B.pl.l = B.pl.r = null; B.pc.l.set(0, 0, 0); B.pc.r.set(0, 0, 0); } },
        /* (1.15) lip sync to a voice: h.voice(audio) with an <audio>/<video> element, a Web Audio node or a MediaStream;
           the jaw follows its loudness and the mouth's shape its brightness (ee and eh bright, oo and oh dark) while it
           plays, the clip's talking otherwise. p.context: the AudioContext to use (one is made, or the node's own);
           p.gain: how wide (1). h.voice(null) lets go. Needs the face add-on (h.can.jaw). An element is heard as before. */
        voice(src, p) {
          p = p || {};
          if (B.voice) { try { B.voice.src.disconnect(B.voice.an); } catch (e) { } B.voice = null; }
          if (!src) return h;
          const AC = root.AudioContext || root.webkitAudioContext;
          let ctx = src.context || p.context || VOICE.ctx || (AC ? (VOICE.ctx = new AC()) : null), node = null;
          if (!ctx) return h;
          if (src.connect && src.context) node = src;
          else if (root.MediaStream && src instanceof root.MediaStream) node = ctx.createMediaStreamSource(src);
          else if (src.play) {
            node = VOICE.els.get(src);
            if (!node) { node = ctx.createMediaElementSource(src); node.connect(ctx.destination); VOICE.els.set(src, node); }
            ctx = node.context;
            if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
          }
          if (!node) return h;
          const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.3;
          node.connect(an);
          B.voice = { src: node, an, td: new Float32Array(an.fftSize), fd: new Uint8Array(an.frequencyBinCount), lv: 0, br: 0, gain: p.gain || 1 };
          return h;
        },
        /* (1.15) reach with a hand: h.reach('l' | 'r', target, p): target a THREE.Vector3 (world) or an Object3D to follow;
           the palm's middle is brought to it, eased in (p.ease, per second, 6) to p.weight (1), the fingers closing by
           p.grip (0.7; 0 leaves them as they are). h.reach(side, null) eases back to the clip. */
        reach(side, target, p) {
          p = p || {};
          const s = side === 'left' ? 'l' : side === 'right' ? 'r' : side;
          if (!target) { if (B.reach[s]) B.reach[s].off = true; return h; }
          const R = B.reach[s] || { w: 0 };
          Object.assign(R, { t: target, want: p.weight === undefined ? 1 : p.weight, ease: p.ease || 6, grip: p.grip === undefined ? 0.7 : p.grip, off: false });
          B.reach[s] = R;
          return h;
        },
        /* (1.14) h.hold(obj, { hand: 'r' | 'l', grip: 'phone' | 'cup' | 'bar' | 'bag' }): obj (an Object3D: its origin
           where the hand grips it; a bar along its +y, a phone face up its +z) put in the hand, the fingers closed round
           it; grip defaults to obj.userData.grip, else 'bar'. h.hold(null, { hand }) lets go (obj taken off the hand;
           the game puts it where it goes). Under the hand bones as hold_r / hold_l; the prop node is the clips' own
           and stays as it was. */
        hold(obj, p) {
          p = p || {};
          const s = p.hand === 'l' ? 'l' : 'r', hb = r.bones.find((b) => b.name === 'hand_' + s);
          if (!hb) return h;
          if (!anchor[s]) {
            const a = anchor[s] = new THREE.Object3D();
            a.name = 'hold_' + s;
            hb.add(a);
          }
          const was = B.held[s];
          if (was && was !== obj && was.parent === anchor[s]) anchor[s].remove(was);
          B.held[s] = obj || null;
          if (!obj) return h;
          const grip = HOLDAT[p.grip] ? p.grip : HOLDAT[obj.userData && obj.userData.grip] ? obj.userData.grip : 'bar';
          B.holdG[s] = grip;
          const H = HOLDAT[grip], mb = r.bones.find((b) => b.name === 'middle_01_' + s), hl = mb ? mb.position.length() : 0.1, a = anchor[s];
          if (s === 'r') { a.position.set(H.p[0], H.p[1], H.p[2]).multiplyScalar(hl); a.quaternion.set(H.q[0], H.q[1], H.q[2], H.q[3]); }
          else { a.position.set(-H.p[0], H.p[1], H.p[2]).multiplyScalar(hl); a.quaternion.set(H.q[0], -H.q[1], -H.q[2], H.q[3]); }
          a.quaternion.normalize();
          a.add(obj);
          obj.position.set(0, 0, 0); obj.quaternion.set(0, 0, 0, 1);
          return h;
        },
        /* (1.14) what each hand holds (hold()): { l, r } */
        get held() { return { l: B.held.l, r: B.held.r }; },
        /* (1.14) a resting pose while standing: 'pocket', 'crossed', 'hip' or 'clasped' (p.side 'l', 'r' or 'lr' for
           pocket and hip; p.seconds, else until h.restPose(null)); people standing in arms-free clips take them now and
           then by themselves unless { shift: false } */
        restPose(name, p) { B.restPose(name, p); return h; },
        /* (1.14) each new part of the body, on unless hero(id, { shift, breath, feet, hands, loose: false }) */
        get shift() { return B.shiftOn; },
        set shift(v) { B.shiftOn = !!v; },
        get breath() { return B.breath2; },
        set breath(v) { B.breath2 = !!v; },
        get feet() { return B.feet2; },
        set feet(v) { B.feet2 = !!v; },
        get hands() { return B.handsOn; },
        set hands(v) { B.handsOn = !!v; },
        get loose() { return B.looseOn; },
        set loose(v) { B.looseOn = !!v; if (!v && B.swU) { B.swU.hfSwO.value.set(0, 0, 0); B.swU.hfSwH.value.set(0, 0, 0); B.swU.hfSwF.value.x = 0; } },
        /* (1.14) how out of breath (0 rested .. 1 flat out), rising with effort over some seconds, falling over 30-60 s */
        get exertion() { return B.ex2; },
        /* (1.17) h.phone('text' | 'call' | null): the phone variant of the clip playing (made if need be) or back to
           the clip itself (null); returns h. While a phone clip plays (name~text, name~call, a close-up's too) a phone
           is in the right hand by itself, unless the game has put something there (hold()); h.phoneObj is it. */
        phone(mode, p) {
          const base = h.clip ? (rawOfName(h.clip) && rawOfName(h.clip).base) || h.clip : 'idle';
          const n = mode ? phoneOf(base, mode) : base;
          if (n && actions[n] && n !== h.clip) h.play(n, Object.assign({ fade: 0.4, time: cur ? cur.time : undefined }, p));
          return h;
        },
        get phoneObj() { return B.phObj || null; },
        update(dt) {
          B.before(h, dt, actions, info, t, refHip, cur);
          mixer.update(dt);
          // (1.17) the phone in hand while a phone clip plays
          const pc = h.clip && rawOfName(h.clip), ph = !!(pc && pc.phone);
          if (ph && !B.held.r) { if (!B.phObj) B.phObj = phoneMesh(); h.hold(B.phObj, { hand: 'r', grip: 'phone' }); }
          else if (!ph && B.phObj && B.held.r === B.phObj) h.hold(null, { hand: 'r' });
          B.after(h, dt, info, lod);
          return h;
        },
        dispose() { heroes.delete(h); r.group.removeFromParent && r.group.removeFromParent(); mixer.stopAllAction(); },
        auto: o.autoLod !== false,
        ultra: !!u
      };
      h.lod(o.lod || (u ? 'ultra' : 'hi'));
      // (1.16) a carriage of their own when asked: { style: true } (a random one), { seed } or { style: { lean, ... } }
      if (o.style === true || (o.style && typeof o.style === 'object') || (o.seed !== undefined && o.style !== false)) h.style(o.style && typeof o.style === 'object' ? o.style : o.seed !== undefined ? o.seed : Math.floor(Math.random() * 1e9));
      h.play(o.clip || 'idle', { fade: 0, phase: o.phase !== undefined ? o.phase : Math.random() });
      // (1.12) the face add-on (human-forge-face.js) loaded: the close-up face rigged now (eyes, lids, jaw), driven by
      // update(); { face: false } leaves it to the game, { face: { levels } } picks the levels (ultra and hi)
      const FF = root.HumanForgeFace;
      if (FF && FF.rig && o.face !== false && !h.face) {
        const fo = Object.assign({}, o.face && typeof o.face === 'object' ? o.face : null, { hooks: true });
        try { if (FF.rigG) await slowly(FF.rigG(THREE, h, fo)); else FF.rig(THREE, h, fo); } catch (e) { console.warn('Human Forge: face', e); }
      }
      HB.set(h, heroBody);
      heroes.add(h);
      return h;
    }

    // ---------------------------------------------------------------- the body over the clips (1.9)
    // What a hero does on top of its mixer: move() blends idle, walk and run by speed in step; then, after the mixer has
    // posed the bones each frame, breathing, a lean into turns, the head turned to look, the feet set on the ground
    // and footsteps. Every change is made to the mixer's fresh pose and undone before the next mixer update, so a bone a
    // clip leaves untouched never drifts. Nothing is done (and nothing costs) when none of it is on.
    const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qd = new THREE.Quaternion();
    const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _vd = new THREE.Vector3(), _ve = new THREE.Vector3();
    const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
    const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

    function body(r, o, t) {
      const bone = {};
      r.bones.forEach((b) => { bone[b.name] = b; });
      const g = r.group;
      // the rest pose, in the person's own space (the group's): the head's facing, the ankle's height
      g.updateMatrixWorld(true);
      const gq = (b, out) => {   // a bone's rotation in the group's space, from the local rotations up to the group
        out.copy(b.quaternion);
        for (let p = b.parent; p && p !== g; p = p.parent) out.premultiply(p.quaternion);
        return out;
      };
      const restHead = bone.head ? gq(bone.head, new THREE.Quaternion()).conjugate() : null;
      const ankleRest = bone.foot_l ? bone.foot_l.getWorldPosition(new THREE.Vector3()).y : 0.08;
      const pelvisRest = bone.pelvis ? bone.pelvis.getWorldPosition(new THREE.Vector3()).y : 1;
      const ballRest = bone.ball_l ? bone.ball_l.getWorldPosition(new THREE.Vector3()).y : 0.02;
      // the bones changed this frame, as the mixer left them (a pool reused each frame: (1.14) nothing allocated)
      const saved = [];
      let nSaved = 0, stamp = 1;
      const touch = (b, pos) => {
        if (b.__hfS === stamp) { const e = b.__hfE; if (pos && !e.hp) { e.p.copy(b.position); e.hp = true; } return; }
        const e = saved[nSaved] || (saved[nSaved] = { b: null, q: new THREE.Quaternion(), p: new THREE.Vector3(), hp: false });
        nSaved++;
        e.b = b; e.q.copy(b.quaternion); e.hp = !!pos;
        if (pos) e.p.copy(b.position);
        b.__hfS = stamp; b.__hfE = e;
      };
      const B = {
        loco: null, ground: o.ground || null, breathe: o.breathe !== false, st: null, stW: 0,
        look: null, lookW: 0, lookMax: 70, yaw: 0, pitch: 0, wYaw: 0, lead: 0,
        bt: Math.random() * 20, exert: 0, lean: 0, heading: null, turn: 0,
        drop: 0, off: { l: 0, r: 0 }, phase: {},
        // (1.12) the start's lean and the stop's last step; stepping round when turned standing; the face's drive
        settle: o.settle !== false, fwd: 0, acc: 0, pos: new THREE.Vector3(), mv: 0,
        plant: o.plant !== false, fl: {}, pl: { l: null, r: null }, pc: { l: new THREE.Vector3(), r: new THREE.Vector3() }, plPose: { l: new THREE.Vector3(), r: new THREE.Vector3() },
        reach: { l: null, r: null }, fol: null, voice: null,
        pinGo: null, pin: null, stepTurn: o.turnSteps !== false, lag: { l: 0, r: 0 }, lift: { l: 0, r: 0 }, stp: null, quiet: 0, last: 'r',
        face: o.faceDrive !== false, ext: false, ey: 0, ep: 0, sy: 0, sp: 0, sacT: 0, rawY: null, rawP: 0,
        blink: 0, blT: -1, nb: null, since: 9, turnBlink: false,
        talkSet: null, tClip: null, tAuto: 0, jaw: 0, syl: 0, sylT: 0, sylA: 0, phr: 0, pause: 0,
        re: null, reK: null, reE: 0, reT: 0, reD: 0, rx: new Float32Array(8), fs: { blink: 0, yaw: 0, pitch: 0, jaw: 0, lids: 0, dt: 0, talk: 0, react: null, reactW: 0, looking: false },
        // (1.14) weight shifts and resting arms, breathing by effort, feet on the ground, hands, loose clothes
        shiftOn: o.shift !== false, breath2: o.breath !== false, feet2: o.feet !== false, handsOn: o.hands !== false, looseOn: o.loose !== false,
        shW: 0, sh: null, ex2: 0, bph: Math.random(), brate: 0.92 + 0.16 * Math.random(), held: { l: null, r: null }, hw: { l: 0, r: 0 },
        tense: (Math.random() - 0.5) * 0.1, ht: Math.random() * 50, sw: null, jawB: 0,
        lookAt(target, p) {
          p = p || {};
          B.look = target || null;
          B.lookW = target ? (p.weight === undefined ? 1 : p.weight) : 0;
          B.lookMax = p.max || 70;
        }
      };
      // a rotation about an axis of the group's space, given to a bone in its own
      function turnG(b, axis, ang) {
        if (!b || !ang) return;
        touch(b);
        gq(b, _qa);                                     // the bone in the group
        _qb.copy(_qa).multiply(_qc.copy(b.quaternion).conjugate()); // its parent in the group
        _qd.setFromAxisAngle(axis, ang);
        // (kept a unit rotation: each turn cubes what rounding left in the lengths up the spine, and after a dozen or so in
        // one frame an arm came out many times its size, its sleeve a sheet across the view for that frame)
        b.quaternion.copy(_qb.conjugate()).multiply(_qd).multiply(_qa).normalize();
      }

      B.before = function (h, dt, actions, info, t, refHip, cur) {
        // what the last frame changed goes back as the mixer left it
        for (let i = 0; i < nSaved; i++) { const e = saved[i]; e.b.quaternion.copy(e.q); if (e.hp) e.b.position.copy(e.p); }
        nSaved = 0; stamp++;
        const L = B.loco;
        if (!L) return;
        L.master = Math.min(1, L.master + dt / 0.25);
        const v0 = L.v;
        L.v += (L.target - L.v) * ease(dt, L.ease);
        const k = (t.hip / refHip) * h.object.scale.y;
        const [aI, aW, aR] = L.list, [nI, nW, nR] = L.names;
        const vw = ((info[nW] && info[nW].speed) || 1.3) * k, vr = Math.max(vw * 1.2, ((info[nR] && info[nR].speed) || 3.1) * k);
        const Tw = aW.getClip().duration, Tr = aR.getClip().duration;
        // each clip's footfalls: where its left foot lands (0..1)
        const lp = (n) => { const s = info[n] && info[n].steps; const f = s && s.find((x) => x[1] === 'l'); return f ? f[0] : 0; };
        let S = null;
        if (B.settle) {
          // (1.12) starting from standing: the walk taken up just as its left foot lands (both feet down, the right about
          // to push off), so the first step is a whole one
          if (L.target > 0.05 && v0 < 0.03 && !L.go) {
            L.go = true;
            if (aW.getEffectiveWeight() < 0.05) aW.time = lp(nW) * Tw;
          } else if (L.target <= 0.05 && L.v < 0.03) L.go = false;
          // stopping from a walk: a last step at the pace it had, until the next foot lands (not a stride frozen as it
          // fades), then the speed let go quickly and the walk held in that double support while idle takes over.
          // h.speed follows it: a game moving the person by it keeps the feet from sliding.
          const st = info[nW] && info[nW].steps;
          if (L.target > 0.05) L.stop = null;
          else if (!L.stop && st && v0 > 0.05 && L.v < vw && aW.getEffectiveWeight() > 0.05) {
            const ph = aW.time / Tw;
            let nx = null;
            st.forEach(([s]) => { const d = (s - ph + 1) % 1; if (nx === null || d < (nx - ph + 1) % 1) nx = s; });
            L.stop = { at: nx, ph, v: Math.min(v0, vw), landed: false };
          }
          S = L.stop;
          if (S && S !== true) {
            const ph = aW.time / Tw;
            if (!S.landed) {
              const crossed = S.ph <= ph ? S.ph < S.at && S.at <= ph : S.ph < S.at || S.at <= ph;
              S.ph = ph;
              if (crossed) { S.landed = true; const f = st.find((x) => x[0] === S.at); B.pinGo = f ? f[1] : 'l'; }
              else L.v = Math.max(L.v, S.v);
            }
            if (S.landed) { L.v -= L.v * ease(dt, 10); if (L.v < 0.02) { L.v = 0; L.stop = true; } }
          }
        }
        const v = L.v;
        if (dt > 0) B.acc = (v - v0) / dt;
        let wI = 0, wW = 0, wR = 0, sW = 1, sR = 1;
        if (v <= vw * 0.5) { wW = v / (vw * 0.5); wI = 1 - wW; sW = Math.max(v / vw, 0.45); }
        else if (v <= vw) { wW = 1; sW = v / vw; }
        else if (v < vr) {
          // between the gaits: a stride between theirs, both clips through a cycle in the same time
          wR = (v - vw) / (vr - vw); wW = 1 - wR;
          const stride = vw * Tw + (vr * Tr - vw * Tw) * wR, rate = v / stride;
          sW = Tw * rate; sR = Tr * rate;
        } else { wR = 1; sR = v / vr; }
        if (S === true || (S && S.landed)) sW = 0.15;   // held in the double support it landed in
        // the one with less weight follows the other's footfalls (each clip's left foot lands at its own phase)
        const lead = wW >= wR ? aW : aR, fol = lead === aW ? aR : aW;
        const fr = (((lead.time / lead.getClip().duration) - lp(lead === aW ? nW : nR) + lp(fol === aW ? nW : nR)) % 1 + 1) % 1;
        fol.time = fr * fol.getClip().duration;
        aI.setEffectiveWeight(wI * L.master); aW.setEffectiveWeight(wW * L.master); aR.setEffectiveWeight(wR * L.master);
        aW.setEffectiveTimeScale(sW); aR.setEffectiveTimeScale(sR); aI.setEffectiveTimeScale(1);
        h.clip = wI > wW && wI > wR ? nI : wW >= wR ? nW : nR;
        B.vNow = v; B.vRun = vr; B.vWalk = vw;
        B.lead = lead;
      };

      B.after = function (h, dt, info, lod) {
        if (!dt) return;
        const L = B.loco;
        const moving = L ? L.v : 0;
        // the turn rate, from the heading the game gives h.object (a jump of over 35 degrees or half a metre in one
        // frame is the game placing the person, not turning them)
        const track = L || B.lean || B.fwd || B.stepTurn;
        let dH = 0, jump = false;
        if (track) {
          h.object.getWorldDirection(_va);
          const hd = Math.atan2(_va.x, _va.z);
          g.getWorldPosition(_vb);
          const d2 = _vb.distanceToSquared(B.pos);
          jump = B.heading === null || d2 > 0.25;
          B.mv = jump ? 0 : Math.sqrt(d2) / dt;   // how fast the game moves the person (m/s)
          if (!jump) { dH = wrap(hd - B.heading); if (Math.abs(dH) > 0.6) { jump = true; dH = 0; } }
          B.pos.copy(_vb);
          B.heading = hd;
          B.turn += (clamp(dH / dt, -4, 4) - B.turn) * ease(dt, 8);
        } else B.heading = null;
        const turning = L || B.lean || B.fwd;
        const faceOn = B.face && h.face && h.face.bones;
        const reacting = B.re || B.rx[3] || B.rx[4] || B.rx[5] || B.rx[6] || B.rx[7] || B.rx[0] || B.rx[1] || B.rx[2];
        const life = B.shiftOn || B.feet2 || B.handsOn || B.looseOn || B.hw.l || B.hw.r || B.plant || B.reach.l || B.reach.r;
        if (!B.breathe && !turning && !B.stepTurn && !B.look && !B.lookW && !B.wYaw && !B.ground && !h.onstep && !faceOn && !reacting && !life && !B.st) return;
        // (1.14) the weight shifted from one leg to the other now and then standing, the arms settled for a while
        if (B.shiftOn || B.shW) shift(h, dt);
        // (1.12) stepping round when turned standing (before the look: the head leads such a turn too)
        if (B.stepTurn && bone.thigh_l && bone.foot_l && bone.pelvis) stand(h, dt, dH, jump, info);
        else B.stood = false;
        const doLook = B.look || B.lookW > 0.001 || B.wYaw || ((L || B.stood) && Math.abs(B.turn) > 0.01);

        // breathing: the chest lifts and the shoulders with it, quicker and deeper for a while after running; (1.14) by
        // the effort of what the person does (breath2)
        if (B.breathe && B.breath2) breathe(h, dt);
        else if (B.breathe) {
          const ex = L && B.vRun ? clamp((L.v - B.vWalk) / (B.vRun - B.vWalk), 0, 1) : 0;
          B.exert += (ex - B.exert) * ease(dt, ex > B.exert ? 0.5 : 0.08);
          B.bt += dt * (0.24 + 0.36 * B.exert);
          const s = Math.sin(2 * Math.PI * B.bt), amp = (0.8 + 1.4 * B.exert) * Math.PI / 180;
          turnG(bone.spine_02, _X, -0.5 * amp * s);
          turnG(bone.spine_03, _X, -0.5 * amp * s);
          turnG(bone.clavicle_l, _Z, 0.9 * amp * (s + 1) * 0.5);
          turnG(bone.clavicle_r, _Z, -0.9 * amp * (s + 1) * 0.5);
        }

        // (1.16) their own carriage (h.style): the lean, the neck and chin, the shoulders rolled and raised and the arms
        // held out, as a crowd person's, walking, running or standing still (not seated, lying or holding something)
        if (B.st) {
          const ci = info[h.clip] || {}, rc = rawOfName(h.clip);
          const k = L || ((ci.speed > 0 || (rc && rc.stand)) && !ci.prop) ? (L || ci.speed > 0 ? 1 : 0.8) : 0;
          B.stW += (k - B.stW) * ease(dt, 3);
          const S = B.st, w = B.stW;
          if (w > 0.002) {
            turnG(bone.spine_02, _X, S[2] * w);
            turnG(bone.neck_01, _X, S[3] * w);
            turnG(bone.head, _X, (S[4] - 0.7 * S[3]) * w);
            turnG(bone.clavicle_l, _Y, -S[5] * w); turnG(bone.clavicle_l, _Z, S[6] * w);
            turnG(bone.clavicle_r, _Y, S[5] * w); turnG(bone.clavicle_r, _Z, -S[6] * w);
            turnG(bone.upperarm_l, _Z, S[7] * w); turnG(bone.upperarm_r, _Z, -S[7] * w);
          }
        }

        // the lean into a turn, the whole body about the feet: as a body leans to go round (tan = v w / g); and (1.12)
        // forward into a start, as the body falls into its first step, a little back as it stops (half of it about the
        // feet, half in the spine)
        if (turning) {
          const want = L ? clamp(-Math.atan(moving * B.turn / 9.81), -0.26, 0.26) : 0;
          B.lean += (want - B.lean) * ease(dt, 6);
          if (Math.abs(B.lean) < 1e-4 && !L) B.lean = 0;
          const fw = L && B.settle ? (B.acc > 0 ? clamp(B.acc * 0.05, 0, 0.12) : clamp(B.acc * 0.02, -0.04, 0)) : 0;
          B.fwd += (fw - B.fwd) * ease(dt, 5);
          if (Math.abs(B.fwd) < 1e-4 && !fw) B.fwd = 0;
          const p = bone.pelvis;
          if (p && (B.lean || B.fwd)) {
            touch(p, true);
            _qd.setFromAxisAngle(_Z, B.lean).multiply(_qb.setFromAxisAngle(_X, B.fwd * 0.5));
            if (p.parent === r.group) { p.position.applyQuaternion(_qd); p.quaternion.premultiply(_qd); }
            else { turnG(p, _Z, B.lean); turnG(p, _X, B.fwd * 0.5); }
          }
          if (B.fwd) turnG(bone.spine_01, _X, B.fwd * 0.5);
        }

        // looking: at the target, or (moving) a little into the turn
        if (doLook && bone.head && restHead) {
          let yawE = 0, pitchE = 0, w = 0, dirYaw = 0;
          g.updateMatrixWorld(true);
          const hp = bone.head.getWorldPosition(_vb);
          g.worldToLocal(hp);
          gq(bone.head, _qa).multiply(restHead);
          const f = _va.copy(_Z).applyQuaternion(_qa);
          const fy = Math.atan2(f.x, f.z), fp = Math.asin(clamp(f.y, -1, 1));
          if (B.look) {
            const tp = B.look.isObject3D ? B.look.getWorldPosition(_vc) : _vc.copy(B.look);
            g.worldToLocal(tp).sub(hp);
            dirYaw = Math.atan2(tp.x, tp.z);
            yawE = wrap(dirYaw - fy);
            pitchE = Math.atan2(tp.y, Math.hypot(tp.x, tp.z)) - fp;
            // behind the shoulder: let it go rather than wrench the neck round
            w = Math.abs(yawE) > 2.1 ? 0 : B.lookW;
            const mx = B.lookMax * Math.PI / 180;
            yawE = clamp(yawE, -mx, mx); pitchE = clamp(pitchE, -0.6, 0.5);
          } else if (L || B.stood) { yawE = clamp(B.turn * 0.3, -0.45, 0.45); w = 1; dirYaw = fy + yawE; }
          B.wYaw += (yawE * w - B.wYaw) * ease(dt, 5);
          B.pitch += (pitchE * w - B.pitch) * ease(dt, 5);
          if (Math.abs(B.wYaw) < 1e-4 && Math.abs(B.pitch) < 1e-4 && !B.look) { B.wYaw = 0; B.pitch = 0; }
          const left = _vd.set(Math.cos(dirYaw), 0, -Math.sin(dirYaw));
          [['spine_01', 0.1, 0], ['spine_02', 0.15, 0], ['spine_03', 0.15, 0.15], ['neck_01', 0.25, 0.35], ['head', 0.35, 0.5]].forEach(([n, a, b]) => {
            turnG(bone[n], _Y, B.wYaw * a);
            turnG(bone[n], left, -B.pitch * b);
          });
        }

        // (1.12) a reaction's head, chest and shoulders (after the look, which would otherwise take the head's part back)
        if (reacting && reactStep(dt) && bone.head && restHead) {
          const rx = B.rx;
          gq(bone.head, _qa).multiply(restHead);
          const ax = _vd.copy(_X).applyQuaternion(_qa), az = _ve.copy(_Z).applyQuaternion(_qa);
          turnG(bone.neck_01, ax, rx[3] * 0.4); turnG(bone.head, ax, rx[3] * 0.6);
          turnG(bone.neck_01, _Y, rx[4] * 0.4); turnG(bone.head, _Y, rx[4] * 0.6);
          turnG(bone.head, az, rx[5]);
          turnG(bone.spine_02, _X, rx[6] * 0.5); turnG(bone.spine_03, _X, rx[6] * 0.5);
          turnG(bone.clavicle_l, _Z, rx[7]); turnG(bone.clavicle_r, _Z, -rx[7]);
        }

        // (1.12) the stop's last step: the landed foot held where it landed, the other brought up beside it
        if (B.pinGo || B.pin) settleFeet(h, dt);

        // the feet on the ground ((1.14) feet2: on steps too, soles never under it, toes flat as the heel lifts)
        // (1.15) planted feet held where they landed (no sliding): plant() works out how far, the feet's pass moves them
        const planting = B.plant && bone.thigh_l && bone.foot_l && plant(h, dt, jump);
        if (B.feet2 && sole && bone.thigh_l && bone.ball_l) feet2(h, dt);
        else if (B.ground && bone.thigh_l && bone.foot_l) feet(h, dt);
        else if (planting) for (const s of SIDES) {
          const C = bone['foot_' + s];
          if (B.pc[s].lengthSq() < 1e-8) continue;
          legIK(s, C.getWorldPosition(new THREE.Vector3()).add(B.pc[s]), C.getWorldQuaternion(new THREE.Quaternion()));
          g.updateMatrixWorld(true);
        }

        // (1.14) the hands: a relaxed curl where the clip leaves them stiff, grips round what they hold
        if ((B.handsOn || B.hw.l || B.hw.r) && FB) hands(h, dt);

        // (1.15) hands reaching for what the game names (h.reach); the chest and shoulders following through after a
        // start, stop or turn
        if (B.reach.l || B.reach.r) reachStep(dt);
        follow(dt, jump);

        // (1.12) the eyes, blinks, the talking jaw and a reaction's face, on a face rigged by the face add-on
        if (faceOn) faceTick(h, dt, lod);

        // (1.14) loose clothes and hair: the springs the shader sways them by
        if (B.looseOn && B.swU) swayStep(h, dt);

        // footsteps: the leading clip's footfalls crossed this frame
        if (h.onstep) {
          const a = L ? B.lead : h.actions[h.clip];
          const name = a && a.getClip().name, st = name && info[name] && info[name].steps;
          if (st && a.getEffectiveWeight() > 0.3) {
            const ph = a.time / a.getClip().duration, was = B.phase[name];
            B.phase[name] = ph;
            if (was !== undefined && was !== ph) st.forEach(([s, side]) => {
              const crossed = was <= ph ? was < s && s <= ph : was < s || s <= ph;
              if (crossed) {
                g.updateMatrixWorld(true);
                h.onstep(side, bone['foot_' + side] ? bone['foot_' + side].getWorldPosition(new THREE.Vector3()) : g.getWorldPosition(new THREE.Vector3()));
              }
            });
          }
        }
      };

      // (1.12) stepping round when the game turns a standing person: each foot stays where it is in the world as the
      // body turns (its lag, radians, the foot's heading less the body's; a slow swivel on the ball under 20 degrees);
      // past 35 degrees, or left behind once the turn is over, it steps round (lifted 5.5 cm, 0.32 s, a little ahead
      // into the turn), the other foot following while the turn goes on. Done with the legs' two-joint IK.
      const _sA = new THREE.Vector3(), _sO = new THREE.Vector3(), _sQ = new THREE.Quaternion(), _sR = new THREE.Quaternion();
      function stand(h, dt, dH, jump, info) {
        const lg = B.lag, lf = B.lift;
        if (!dH && !B.stp && !lg.l && !lg.r) { B.stood = false; B.quiet = 0; return; }
        if (jump) { lg.l = lg.r = lf.l = lf.r = 0; B.stp = null; B.stood = false; return; }
        g.updateMatrixWorld(true);
        const base = g.getWorldPosition(_sO).y, sc = g.getWorldScale(_sA).y;
        // standing: not carried along (under 0.3 m/s), no walking clip, the hips at standing height and both feet down
        // (in move(), all but still)
        const L = B.loco, c = info[h.clip];
        const py = (bone.pelvis.getWorldPosition(_sA).y - base) / sc;
        const low = (s) => (bone['foot_' + s].getWorldPosition(_sA).y - base) / sc < ankleRest + 0.05;
        const standing = (L ? L.v < 0.15 : !(c && c.speed > 0)) && B.mv < 0.3 && py > pelvisRest * 0.85 && py < pelvisRest * 1.1 && (B.stp || (low('l') && low('r')));
        B.stood = !!standing;
        if (!standing) {
          const k = ease(dt, 10);
          lg.l -= lg.l * k; lg.r -= lg.r * k; lf.l -= lf.l * k; lf.r -= lf.r * k;
          if (Math.abs(lg.l) + Math.abs(lg.r) < 1e-3) { lg.l = lg.r = lf.l = lf.r = 0; }
          B.stp = null;
        } else {
          B.quiet = Math.abs(B.turn) < 0.2 ? B.quiet + dt : 0;
          ['l', 'r'].forEach((s) => {
            if (B.stp && B.stp.s === s) return;
            lg[s] = clamp(lg[s] - dH, -1.4, 1.4);
            if (Math.abs(lg[s]) < 0.15) { lg[s] -= lg[s] * ease(dt, 0.5); if (Math.abs(lg[s]) < 1e-3) lg[s] = 0; }
          });
          if (B.stp) {
            const S = B.stp, s = S.s;
            S.t += dt;
            const u = Math.min(1, S.t / S.T), to = clamp(B.turn * 0.15, -0.25, 0.25);
            lg[s] = S.from + (to - S.from) * sstep(0, 1, u);
            lf[s] = 0.055 * Math.sin(Math.PI * u);
            if (u >= 1) {
              lf[s] = 0; B.stp = null; B.last = s;
              const o = s === 'l' ? 'r' : 'l';
              // the other foot follows straight on while the turn goes on
              if (Math.abs(lg[o]) > 0.25 && Math.abs(B.turn) > 0.3) B.stp = { s: o, from: lg[o], t: 0, T: Math.abs(lg[o]) > 0.8 ? 0.24 : 0.32 };
              if (h.onstep) { g.updateMatrixWorld(true); h.onstep(s, bone['foot_' + s].getWorldPosition(new THREE.Vector3())); }
            }
          } else {
            const s = Math.abs(lg.l) >= Math.abs(lg.r) ? 'l' : 'r', a = Math.abs(lg[s]);
            if (a > 0.45 || (B.quiet > 0.25 && a > 0.12)) B.stp = { s, from: lg[s], t: 0, T: a > 0.8 ? 0.24 : 0.32 };
          }
        }
        if (!lg.l && !lg.r && !lf.l && !lf.r) return;
        g.getWorldPosition(_sO);
        ['l', 'r'].forEach((s) => {
          if (!lg[s] && !lf[s]) return;
          const C = bone['foot_' + s];
          _sR.setFromAxisAngle(_Y, lg[s]);
          const A = C.getWorldPosition(_sA).sub(_sO).applyQuaternion(_sR).add(_sO);
          A.y += lf[s] * sc;
          C.getWorldQuaternion(_sQ).premultiply(_sR);
          legIK(s, A, _sQ);
          g.updateMatrixWorld(true);
        });
      }

      // (1.12) stopping: once the last step of move()'s walk lands (B.pinGo, its side), the feet are held where they are
      // in the world as idle takes over: the landed one eased onto idle's place in the second half, the trailing one
      // lifted (5 cm) and set down beside it over the first three quarters (0.45 s in all), so the stride closes with a
      // step rather than both feet sliding together
      function settleFeet(h, dt) {
        if (!bone.thigh_l || !bone.foot_l) { B.pinGo = null; B.pin = null; return; }
        g.updateMatrixWorld(true);
        if (B.pinGo) {
          const P = B.pin || (B.pin = { p: { l: new THREE.Vector3(), r: new THREE.Vector3() }, q: { l: new THREE.Quaternion(), r: new THREE.Quaternion() } });
          P.front = B.pinGo; P.t = 0; P.T = 0.45; P.on = true;
          ['l', 'r'].forEach((s) => { bone['foot_' + s].getWorldPosition(P.p[s]); bone['foot_' + s].getWorldQuaternion(P.q[s]); });
          B.pinGo = null;
        }
        const P = B.pin;
        if (!P.on) return;
        P.t += dt;
        if (!B.loco || B.loco.target > 0.05 || P.t >= P.T) {
          P.on = false;
          if (P.t >= P.T && h.onstep) { const s = P.front === 'l' ? 'r' : 'l'; h.onstep(s, bone['foot_' + s].getWorldPosition(new THREE.Vector3())); }
          return;
        }
        const sc = g.getWorldScale(_sA).y, T = P.T;
        ['l', 'r'].forEach((s) => {
          const front = s === P.front, u = front ? sstep(0.5 * T, T, P.t) : sstep(0, 0.75 * T, P.t);
          const C = bone['foot_' + s];
          const A = C.getWorldPosition(_sA).sub(P.p[s]).multiplyScalar(u).add(P.p[s]);
          if (!front) A.y += 0.05 * sc * Math.sin(Math.PI * Math.min(1, P.t / (0.75 * T)));
          C.getWorldQuaternion(_sQ);
          _sR.copy(P.q[s]).slerp(_sQ, u);
          legIK(s, A, _sR);
          g.updateMatrixWorld(true);
        });
      }

      // (1.12) reactions: [lids (the face add-on's: + heavier, - wider), jaw (radians open), the eyes' pitch (+ down),
      // the head's pitch (+ down), yaw (+ to its left), roll, the chest (+ forward), the shoulders (+ up)], and how fast
      // each comes on (s). Understated: a few degrees, as a face shows it in passing.
      const REACT = {
        happy: { v: [0.25, 0.02, -0.02, -0.04, 0, 0.05, -0.025, 0.02], attack: 0.25 },
        surprise: { v: [-0.25, 0.08, -0.04, -0.07, 0, 0, -0.05, 0.05], attack: 0.08 },
        wince: { v: [0.8, 0.015, 0.02, 0.09, 0.1, -0.05, 0.06, 0.07], attack: 0.06 },
        sad: { v: [0.45, 0, 0.16, 0.16, 0, 0.04, 0.06, -0.03], attack: 0.6 },
        angry: { v: [0.3, 0, 0.05, 0.06, 0, 0, -0.03, 0.03], attack: 0.15 }
      };
      B.REACT = REACT;
      function reactStep(dt) {
        const rx = B.rx, R = B.re;
        let e = 0;
        if (R) {
          B.reT += dt;
          const t = B.reT, D = B.reD, rel = Math.min(0.5, D * 0.4);
          e = t < R.attack ? sstep(0, R.attack, t) : t < D - rel ? 1 : 1 - sstep(D - rel, D, t);
          if (t >= D) B.re = null;
        }
        B.reE = e;
        const k = ease(dt, 14);
        let any = 0;
        for (let i = 0; i < 8; i++) {
          rx[i] += ((R ? R.v[i] * e : 0) - rx[i]) * k;
          if (!R && Math.abs(rx[i]) < 1e-4) rx[i] = 0;
          any += Math.abs(rx[i]);
        }
        return any > 0;
      }

      // (1.12) the face, through the face add-on's bones (HumanForgeFace.rig: eye_l/r, the lids, the jaw): the eyes lead
      // the head to what it looks at (15/s, at most 30 degrees aside and 20 up or down: the head and neck follow at their
      // own 5/s, so a new target is a quick saccade and then the head catching up) and look about in small jumps; blinks
      // every 2-6 s (now and then twice), and as the look jumps or the body turns fast; the jaw by syllables while
      // talking; a reaction's lids, jaw and eyes. A game that ticks or sets the face itself is left to it.
      function blinkNow(talk) {
        B.blT = 0;
        B.nb = talk ? 1.6 + Math.random() * 3 : 2 + Math.random() * 4;
        if (Math.random() < 0.12) B.nb = 0.28;
      }
      // (1.15) the voice's loudness and brightness, from an analyser on what plays (h.voice())
      function voiceLevel(dt) {
        const V = B.voice; if (!V || !V.an) return null;
        const an = V.an;
        an.getFloatTimeDomainData(V.td);
        let e = 0; for (let i = 0; i < V.td.length; i++) e += V.td[i] * V.td[i];
        const db = 10 * Math.log10(e / V.td.length + 1e-12), lv = clamp((db + 52) / 34, 0, 1);
        an.getByteFrequencyData(V.fd);
        const hz = an.context.sampleRate / an.fftSize, band = (a, b) => { let t = 0, n = 0; for (let i = Math.floor(a / hz); i <= Math.ceil(b / hz) && i < V.fd.length; i++) { t += V.fd[i]; n++; } return n ? t / n : 0; };
        const lo = band(250, 900), hi = band(1800, 4500);
        V.lv += (lv - V.lv) * ease(dt, lv > V.lv ? 40 : 22);
        const br = lo + hi > 4 ? clamp((hi / (lo + 1) - 0.3) * 2.2, -1, 1) : 0;
        V.br += (br - V.br) * ease(dt, 20);
        const on = V.lv > 0.04;
        return { open: on ? (0.015 + 0.06 * V.lv) * V.gain : 0, vis: !on ? undefined : V.br > 0.45 ? 'ee' : V.br > 0.1 ? 'eh' : V.br < -0.45 ? 'oo' : V.br < -0.15 ? 'oh' : 'ah' };
      }
      function faceTick(h, dt, lod) {
        const F = h.face;
        if (F.touched) { F.touched = false; B.ext = true; return; }
        B.ext = false;
        if (lod && F.found && F.found.levels && F.found.levels.indexOf('body_' + lod) < 0) return;  // not rigged at this level
        const rx = B.rx;
        if (B.nb === null) B.nb = 1 + Math.random() * 3;   // drawn here, not at hero(): a hero without a face takes no random numbers
        if (h.clip !== B.tClip) { B.tClip = h.clip; B.tAuto = /talk|chat|~call/.test(h.clip || '') ? 0.8 : 0; }
        const talk = B.talkSet !== null ? B.talkSet : B.tAuto;
        // where the eyes go, in the head's own frame (x to its left, y up, z ahead): yaw +left, pitch +down
        if ((B.sacT -= dt) <= 0) { B.sacT = 0.5 + Math.random() * 2.5; B.sy = (Math.random() - 0.5) * 0.24; B.sp = (Math.random() - 0.4) * 0.12; }
        let ty = B.sy, tp = B.sp;
        if (B.look && B.lookW > 0.3 && bone.head && restHead) {
          g.updateMatrixWorld(true);
          const e = F.bones[2].getWorldPosition(_vb).add(F.bones[5].getWorldPosition(_vc)).multiplyScalar(0.5);
          const d = (B.look.isObject3D ? B.look.getWorldPosition(_vc) : _vc.copy(B.look)).sub(e);
          d.applyQuaternion(g.getWorldQuaternion(_qc).invert());
          d.applyQuaternion(gq(bone.head, _qa).multiply(restHead).invert());
          const y = Math.atan2(d.x, d.z), p = Math.atan2(-d.y, Math.hypot(d.x, d.z));
          if (Math.abs(y) < 2.1) { ty = y + B.sy * 0.08; tp = p + B.sp * 0.08; }
        } else if (B.loco || B.stood) ty += clamp(B.turn * 0.12, -0.3, 0.3);
        // blinks: on their own every 2-6 s; with a jump of the look (over 20 degrees at once) or a fast turn
        B.since += dt;
        if (B.rawY !== null && Math.hypot(ty - B.rawY, tp - B.rawP) > 0.35 && B.since > 0.5 && B.blT < 0) blinkNow(talk);
        B.rawY = ty; B.rawP = tp;
        if (Math.abs(B.turn) > 1.2 && !B.turnBlink) { B.turnBlink = true; if (B.blT < 0 && B.since > 0.5) blinkNow(talk); }
        else if (Math.abs(B.turn) < 0.4) B.turnBlink = false;
        if ((B.nb -= dt) <= 0 && B.blT < 0) blinkNow(talk);
        if (B.blT >= 0) {
          const t = (B.blT += dt);
          B.blink = t < 0.05 ? t / 0.05 : t < 0.075 ? 1 : Math.max(0, 1 - (t - 0.075) / 0.08);
          if (t > 0.155) { B.blT = -1; B.blink = 0; B.since = 0; }
        }
        ty = clamp(ty, -0.52, 0.52); tp = clamp(tp + rx[2], -0.35, 0.35);
        const ke = ease(dt, 15);
        B.ey += (ty - B.ey) * ke; B.ep += (tp - B.ep) * ke;
        // talking: syllables 4-6 a second, a few degrees open (now and then hardly: a consonant), in phrases of 0.8-2.6 s
        // with pauses between
        let jw = 0, vis;
        const vo = B.voice && voiceLevel(dt);
        if (vo) {
          // (1.15) a voice playing: the jaw opens with its loudness, the mouth's shape from its brightness; silence shuts it
          jw = vo.open; vis = vo.vis;
        } else if (talk > 0) {
          if (B.pause > 0) { if ((B.pause -= dt) <= 0) B.sylT = B.syl; }
          else {
            if (B.phr <= 0) B.phr = 0.8 + Math.random() * 1.8;
            B.sylT += dt;
            if (B.sylT >= B.syl) { B.sylT = 0; B.syl = 1 / (4 + 2 * Math.random()); B.sylA = (Math.random() < 0.18 ? 0.25 : 1) * (0.035 + 0.045 * Math.random()); }
            jw = B.sylA * Math.sin(Math.PI * B.sylT / B.syl) * talk;
            if ((B.phr -= dt) <= 0) B.pause = 0.25 + Math.random() * 0.6;
          }
        } else { B.phr = 0; B.pause = 0; }
        B.jaw += (jw + rx[1] - B.jaw) * ease(dt, 25);
        const fs = B.fs;
        fs.blink = B.blink; fs.yaw = B.ey; fs.pitch = B.ep; fs.jaw = Math.max(0, B.jaw) + B.jawB; fs.lids = rx[0];
        // (1.14) what the face add-on's living layer reads: the step, talking, the reaction and its weight, a look
        fs.dt = dt; fs.talk = vo ? (vo.open > 0 ? 1 : 0.01) : talk; fs.vis = vis; fs.react = B.reK; fs.reactW = B.reE; fs.looking = !!(B.look && B.lookW > 0.3);
        F.set(fs);
        F.touched = false;
      }

      // two bones (thigh, calf) turned so the ankle reaches t (world), the knee bending in the plane it bent in
      // (D. Holden's two-joint solution); the foot keeps its world rotation
      function legIK(side, t, footQ) { limbIK(bone['thigh_' + side], bone['calf_' + side], bone['foot_' + side], t, footQ); }
      function limbIK(A, Bn, C, t, footQ) {
        touch(A); touch(Bn); touch(C);
        ik2(A, Bn, C, t, footQ, g);
      }

      function feet(h, dt) {
        const gr = B.ground;
        g.updateMatrixWorld(true);
        const base = g.getWorldPosition(new THREE.Vector3()).y, sc = g.getWorldScale(new THREE.Vector3()).y;
        const sides = ['l', 'r'], at = {}, want = {};
        sides.forEach((s) => {
          const p = bone['foot_' + s].getWorldPosition(new THREE.Vector3());
          at[s] = p;
          const y = gr(p.x, p.z);
          want[s] = typeof y === 'number' && isFinite(y) ? clamp(y - base, -0.45 * sc, 0.45 * sc) : 0;
        });
        // each foot follows its ground quickly (a swinging foot passes over it), the hips more slowly
        const kf = ease(dt, 30), kp = ease(dt, 10);
        sides.forEach((s) => { B.off[s] += (want[s] - B.off[s]) * kf; });
        B.drop += (Math.min(B.off.l, B.off.r) - B.drop) * kp;
        // the hips down (or up) by the lower foot's ground
        const p = bone.pelvis;
        if (p && Math.abs(B.drop) > 1e-5) {
          touch(p, true);
          const w = p.getWorldPosition(new THREE.Vector3());
          w.y += B.drop;
          p.position.copy(p.parent.worldToLocal(w));
          g.updateMatrixWorld(true);
        }
        sides.forEach((s) => {
          const C = bone['foot_' + s];
          const footQ = C.getWorldQuaternion(new THREE.Quaternion());
          const ankle = at[s];   // where the clip had it
          const tgt = ankle.clone();
          tgt.y += B.off[s];
          if (B.plant) { tgt.x += B.pc[s].x; tgt.z += B.pc[s].z; }   // (1.15) a planted foot held where it landed
          // planted (low in the clip): the sole tilted to the ground's slope
          const plant = 1 - sstep(ankleRest + 0.03, ankleRest + 0.14, (ankle.y - base) / sc);
          if (plant > 0.01) {
            const fwd = bone['ball_' + s] ? bone['ball_' + s].getWorldPosition(new THREE.Vector3()).sub(ankle) : new THREE.Vector3(0, 0, 0.12);
            fwd.y = 0;
            if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 0.12);
            fwd.setLength(0.12 * sc);
            const side = new THREE.Vector3(fwd.z, 0, -fwd.x).setLength(0.07 * sc);
            const hy = (x, z) => { const y = gr(x, z); return typeof y === 'number' && isFinite(y) ? y : base; };
            const yf = hy(ankle.x + fwd.x, ankle.z + fwd.z), yb = hy(ankle.x - fwd.x, ankle.z - fwd.z);
            const yl = hy(ankle.x + side.x, ankle.z + side.z), yr = hy(ankle.x - side.x, ankle.z - side.z);
            const df = fwd.clone().multiplyScalar(2); df.y = yf - yb;
            const ds = side.clone().multiplyScalar(2); ds.y = yl - yr;
            const n = new THREE.Vector3().crossVectors(df, ds).normalize();
            if (n.y < 0) n.negate();
            if (n.y > 0.5) {
              const tilt = new THREE.Quaternion().setFromUnitVectors(_Y, n);
              tilt.slerp(new THREE.Quaternion(), 1 - plant);
              footQ.premultiply(tilt);
            }
          }
          legIK(s, tgt, footQ);
          g.updateMatrixWorld(true);
        });
      }

      // ------------------------------------------------------------------ (1.14) more of the body
      const SIDES = ['l', 'r'];
      const sole = t ? soleOf(t) : null;
      const FB = FINGERS.every((n) => bone[n + '_l'] && bone[n + '_r']) ? { l: FINGERS.map((n) => bone[n + '_l']), r: FINGERS.map((n) => bone[n + '_r']) } : null;
      const _w1 = new THREE.Vector3(), _w2 = new THREE.Vector3(), _w3 = new THREE.Vector3(), _w4 = new THREE.Vector3(), _w5 = new THREE.Vector3(), _w6 = new THREE.Vector3();
      const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion();
      const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
      const _fp = { l: new THREE.Vector3(), r: new THREE.Vector3() }, _fq = { l: new THREE.Quaternion(), r: new THREE.Quaternion() };
      B.poseHand = { l: { g: null, w: 0 }, r: { g: null, w: 0 } };
      B.holdG = { l: 'bar', r: 'bar' };

      // breathing by effort: what the person does now (move()'s speed, else the clips playing, EFFORT) raises the need for
      // air over some 8 s and it falls back with a 16 s time constant (most of it gone in 30-60 s); the rate from 12 a
      // minute at rest to 37 flat out, the chest from 0.6 to 2.6 degrees, the shoulders with it, the mouth a little open
      // past half. A breath: in over a third, out slower, a pause at rest.
      const effortOf = (n, rt) => {
        const e = EFFORT[n];
        if (e !== undefined) return e * Math.min(1.3, Math.abs(rt));
        const c = info[n];
        if (c && c.speed > 0) { const v = c.speed * Math.abs(rt); return v > 2.6 ? 0.8 : v > 1.9 ? 0.5 : 0.15; }
        return 0;
      };
      function breathe(h, dt) {
        const L = B.loco;
        let E = 0;
        if (L && B.vRun) { const v = L.v; E = v <= B.vWalk ? 0.15 * v / B.vWalk : 0.15 + 0.7 * clamp((v - B.vWalk) / (B.vRun - B.vWalk), 0, 1.3); }
        else {
          const A = h.mixer._actions, n = h.mixer._nActiveActions;
          if (A && n !== undefined) for (let i = 0; i < n; i++) { const a = A[i], w = a.getEffectiveWeight(); if (w > 0.01) E += w * effortOf(a.getClip().name, a.getEffectiveTimeScale()); }
        }
        E = clamp(E, 0, 1);
        B.ex2 += (E - B.ex2) * (1 - Math.exp(-dt / (E > B.ex2 ? 8 : 16)));
        const X = B.ex2;
        B.exert = X;
        B.bph += dt * (0.2 + 0.42 * X) * B.brate;
        B.bph -= Math.floor(B.bph);
        const ph = B.bph, ti = 0.36, te = ti + 0.44 + 0.2 * (1 - X);
        const s = ph < ti ? sstep(0, ti, ph) : ph < te ? 1 - sstep(ti, te, ph) : 0;
        const amp = (0.6 + 2.0 * X) * Math.PI / 180, b = s - 0.35;
        turnG(bone.spine_02, _X, -0.5 * amp * b);
        turnG(bone.spine_03, _X, -0.5 * amp * b);
        const sh = (0.9 + 0.5 * X) * amp * s * 0.9;
        turnG(bone.clavicle_l, _Z, sh);
        turnG(bone.clavicle_r, _Z, -sh);
        if (X > 0.45) turnG(bone.spine_01, _X, 0.5 * amp * (X - 0.45) * (s - 0.5));   // heaving
        B.jawB = clamp((X - 0.5) * 2, 0, 1) * (0.012 + 0.02 * s);
      }

      // weight shifts: standing still on both feet (a clip that stands, or move() at rest), every 3 to 27 s the weight
      // goes over to the other leg (or both, now and then) over about a second: the hips 3 cm over the standing foot and
      // dropped a little on the free side (3 degrees), the spine taking the tilt back so the chest stays level, the
      // feet kept where they are by the legs' IK (the free knee bends). In a clip whose arms hang at rest, now and then
      // (a third of the shifts, after 5 s standing) a hand goes into a pocket, onto the hip on the standing side, or
      // the arms cross or the hands clasp in front, for 8 to 28 s.
      function standingNow(h) {
        if (!bone.pelvis || !bone.thigh_l || !bone.foot_l || !bone.foot_r) return false;
        if (B.stp || (B.pin && B.pin.on) || B.mv > 0.25) return false;
        const L = B.loco;
        let name = h.clip;
        if (L) { if (L.v > 0.03 || L.target > 0.03) return false; name = L.names[0]; }
        const c = rawOfName(name);
        return !!(c && c.stand);
      }
      const POSES = ['pocket', 'crossed', 'hip', 'clasped'];
      const mkSh = () => (B.sh = { w: 0, a: 0, b: 0, t: 1, T: 1, hold: 1 + Math.random() * 4, since: 0, pose: null, next: null, force: false });
      // a resting pose asked for (h.restPose): held until asked off or p.seconds are up, while standing
      B.restPose = (name, p) => {
        p = p || {};
        const S = B.sh || mkSh();
        if (!name) { if (S.pose) S.pose.out = true; S.next = null; S.force = false; return; }
        if (POSES.indexOf(name) < 0) throw new Error('Human Forge: no rest pose ' + name + ' (' + POSES.join(', ') + ')');
        if (!armTargets()[name]) return;
        S.force = true;
        startPose(name, S.w || (Math.random() < 0.5 ? -1 : 1), p.side, p.seconds || 1e9);
      };
      B.POSES = POSES;
      // a close-up taking over from the crowd: its weight where the crowd's shader had it
      B.shiftSet = (v) => { const S = B.sh || mkSh(); S.w = S.a = S.b = clamp(v * 0.93, -1, 1); S.t = S.T = 1; B.shW = 1; };
      function startPose(name, w, side, D) {
        const S = B.sh;
        if (S.pose && S.pose.w > 0.02) { S.pose.out = true; S.next = [name, w, side, D]; return; }
        name = name || POSES[Math.floor(Math.random() * POSES.length)];
        side = side || (name === 'hip' ? (w > 0 ? 'l' : 'r') : name === 'pocket' ? (Math.random() < 0.3 ? 'lr' : Math.random() < 0.5 ? 'l' : 'r') : 'lr');
        S.pose = { name, side, t: 0, D: D || 8 + Math.random() * 20, w: 0, out: false };
        S.next = null;
      }
      function shift(h, dt) {
        const on = B.shiftOn && standingNow(h);
        B.shW += ((on ? 1 : 0) - B.shW) * ease(dt, on ? 1.5 : 6);
        if (!on && B.shW < 1e-3) { B.shW = 0; if (B.sh) { B.sh.since = 0; B.sh.pose = null; B.sh.next = null; } return; }
        const S = B.sh || mkSh();
        const cn = B.loco ? B.loco.names[0] : h.clip || '';
        if (on) {
          S.since += dt;
          if (S.t < S.T) { S.t += dt; S.w = S.a + (S.b - S.a) * sstep(0, S.T, S.t); }
          else if ((S.hold -= dt) <= 0) {
            S.a = S.w; S.t = 0; S.T = 0.9 + 0.8 * Math.random(); S.hold = 3 + Math.pow(Math.random(), 1.7) * 24;
            const side = Math.abs(S.w) < 0.2 ? (Math.random() < 0.5 ? -1 : 1) : -Math.sign(S.w);
            S.b = Math.random() < 0.2 ? (Math.random() - 0.5) * 0.3 : side * (0.55 + 0.45 * Math.random());
            if (!S.force) {
              if (S.pose && S.pose.t > S.pose.D) S.pose.out = true;
              else if (!S.pose && S.since > 5 && ARMS_FREE.test(cn) && Math.random() < 0.35) startPose(null, S.b);
            }
          }
        }
        const P = S.pose;
        if (P) {
          P.t += dt;
          if (S.force && P.D && P.t > P.D) P.out = true;
          const want = !P.out && on && (S.force || ARMS_FREE.test(cn)) ? 1 : 0;
          P.w += (want - P.w) * ease(dt, want ? 2.4 : 3.2);
          if (!want && P.w < 0.01) {
            S.pose = null;
            if (S.next) { const q = S.next; S.next = null; startPose(q[0], q[1], q[2], q[3]); } else S.force = false;
          }
        }
        const sw = S.w * B.shW;
        if (Math.abs(sw) > 1e-4) {
          g.updateMatrixWorld(true);
          for (const s of SIDES) { bone['foot_' + s].getWorldPosition(_fp[s]); bone['foot_' + s].getWorldQuaternion(_fq[s]); }
          const p = bone.pelvis, sc = g.getWorldScale(_w1).y;
          touch(p, true);
          const w = p.getWorldPosition(_w2);
          w.addScaledVector(_w3.set(1, 0, 0).transformDirection(g.matrixWorld), 0.038 * sw * sc);
          w.y -= 0.006 * Math.abs(sw) * sc;
          p.position.copy(p.parent.worldToLocal(w));
          turnG(p, _Z, 0.05 * sw);
          turnG(bone.spine_01, _Z, -0.028 * sw);
          turnG(bone.spine_02, _Z, -0.022 * sw);
          g.updateMatrixWorld(true);
          legIK('l', _fp.l, _fq.l);
          legIK('r', _fp.r, _fq.r);
          g.updateMatrixWorld(true);
        }
        B.poseHand.l.w = B.poseHand.r.w = 0;
        if (S.pose && S.pose.w * B.shW > 1e-3) pose(S.pose, S.pose.w * B.shW);
      }

      // the resting arms: where each wrist goes (the palm's middle, less half a hand along it), which way the hand
      // points and its palm faces, and where the elbow goes, from the person's own build (the hips' joints, the waist's
      // side and the belly's and chest's front, read off the mesh in the rest pose); held in the pelvis's frame (the
      // chest's for crossed arms) so they move with the body
      let AT = null;
      function armTargets() {
        if (AT) return AT;
        const R = restOf(t), G = t.lods.hi || t.lods.md || t.lods[Object.keys(t.lods)[0]], P = G.attributes.position;
        // the body's front at height y (within dx of x), at least 6 cm before the spine (a coarse mesh can miss it)
        const front = (y, x, dx) => { let z = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < 0.05 && Math.abs(P.getX(i) - x) < dx) z = Math.max(z, P.getZ(i)); return Math.max(z, R.pel.z + 0.06); };
        const side = (y) => { let m = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < 0.03 && Math.abs(P.getZ(i) - R.pel.z) < 0.07 && Math.abs(P.getX(i)) < 0.26) m = Math.max(m, Math.abs(P.getX(i))); return m || R.thX + 0.07; };
        const hl = bone.middle_01_l ? bone.middle_01_l.position.length() : 0.1;
        const sx = R.arm[0].a ? Math.abs(R.arm[0].a.x) : 0.17;
        const hy = R.hip, cy = R.chest.y + 0.03, zc = front(cy, 0, 0.09), zb = front(hy - 0.06, 0, 0.09), wx = side(hy + 0.1);
        const V = (x, y, z) => new THREE.Vector3(x, y, z), N = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
        // per pose and side: [frame bone, palm middle, hand's direction, palm's facing, elbow toward, finger grip, how closed]
        const def = {
          hip: (sg) => ['pelvis', V(sg * (wx + 0.012), hy + 0.1, R.pel.z + 0.01), N(-sg * 0.12, -0.5, 0.86), N(-sg, 0, 0), N(sg, 0, -0.7), 'open', 0.6],
          // the fingers in a front pocket to the knuckles (the mesh hides them), the thumb out
          pocket: (sg) => ['pelvis', V(sg * (R.thX + 0.045), hy - 0.06, front(hy - 0.08, sg * (R.thX + 0.04), 0.045) - 0.03), N(-sg * 0.3, -0.93, 0.1), N(-sg * 0.25, 0, -0.97), N(sg * 0.6, 0, -1), 'relax', 1],
          // the left hand over the right upper arm's front, the right tucked under the left arm against the ribs
          crossed: (sg) => sg > 0
            ? ['spine_03', V(-(sx - 0.005), R.sh - 0.15, Math.max(R.chest.z + 0.07, zc - 0.05)), N(-0.75, -0.05, -0.65), N(-0.25, 0, -0.97), N(0.5, -1, 0.5), 'cup', 0.55]
            : ['spine_03', V(sx - 0.035, R.sh - 0.19, Math.max(R.chest.z + 0.04, zc - 0.08)), N(0.55, 0, -0.85), N(-0.95, 0, -0.3), N(-0.5, -1, 0.5), 'relax', 1],
          clasped: (sg) => sg > 0
            ? ['pelvis', V(0.015, hy - 0.11, zb + 0.035), N(-0.45, -0.85, 0.1), N(0, 0, -1), N(1, -0.5, -0.4), 'cup', 0.5]
            : ['pelvis', V(-0.015, hy - 0.1, zb + 0.065), N(0.45, -0.85, 0.1), N(0, 0, -1), N(-1, -0.5, -0.4), 'cup', 0.6]
        };
        AT = {};
        const jn = (n) => r.bones.indexOf(bone[n]);
        Object.keys(def).forEach((k) => {
          AT[k] = {};
          SIDES.forEach((s) => {
            const d = def[k](s === 'l' ? 1 : -1), fb = d[0], j = jn(fb);
            if (j < 0) return;
            const inv = new THREE.Matrix4().fromArray(t.ibm, j * 16), rq = new THREE.Quaternion().setFromRotationMatrix(inv);
            const wrist = d[1].clone().addScaledVector(d[2], -0.5 * hl);
            AT[k][s] = { bone: bone[fb], p: wrist.applyMatrix4(inv), dir: d[2].applyQuaternion(rq), n: d[3].applyQuaternion(rq), pole: d[4].applyQuaternion(rq), grip: d[5], gw: d[6] };
          });
        });
        // the palm's facing in the hand bone's frame (the way the fingers close), per side
        AT.palm = {};
        SIDES.forEach((s) => {
          const P2 = presets(), m1 = bone['middle_01_' + s], m2 = bone['middle_02_' + s], m3 = bone['middle_03_' + s];
          const tip = (G) => new THREE.Vector3().copy(m3.position).applyQuaternion(G[s][5]).add(m3.position).applyQuaternion(G[s][4]).add(m2.position).applyQuaternion(G[s][3]).add(m1.position);
          const y = m1.position.clone().normalize(), n = tip(P2.bar).sub(tip(P2.open));
          n.addScaledVector(y, -n.dot(y)).normalize().negate();
          const x = new THREE.Vector3().crossVectors(y, n);
          AT.palm[s] = new THREE.Matrix4().makeBasis(x, y, n).transpose();   // the inverse of the hand's basis
        });
        return AT;
      }
      // two-bone IK for an arm (shortest-arc turns), the hand set to face as asked; blended over the clip's by w
      function armIK(s, T, pole, dir, nrm, w) {
        const U = bone['upperarm_' + s], Lw = bone['lowerarm_' + s], Hd = bone['hand_' + s];
        if (!U || !Lw || !Hd) return;
        touch(U); touch(Lw); touch(Hd);
        _q3.copy(U.quaternion); _q4.copy(Lw.quaternion); _q5.copy(Hd.quaternion);
        const a = U.getWorldPosition(_w1), b = Lw.getWorldPosition(_w2), c = Hd.getWorldPosition(_w3);
        const l1 = a.distanceTo(b), l2 = b.distanceTo(c), d = _w4.copy(T).sub(a);
        const L = clamp(d.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
        d.normalize();
        const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
        const pp = _w5.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
        const e = _w6.copy(a).addScaledVector(d, l1 * ca).addScaledVector(pp, l1 * sa);   // the elbow
        // the upper arm turned so its elbow is at e
        U.getWorldQuaternion(_q1);
        _q2.setFromUnitVectors(b.sub(a).normalize(), c.copy(e).sub(a).normalize());
        _q1.premultiply(_q2);
        U.parent.getWorldQuaternion(_q2).invert();
        U.quaternion.copy(_q2.multiply(_q1));
        U.updateMatrixWorld(true);
        // the forearm onto the wrist's place
        const wr = Hd.getWorldPosition(_w2), tg = _w3.copy(a).addScaledVector(d, L);
        Lw.getWorldQuaternion(_q1);
        _q2.setFromUnitVectors(wr.sub(e).normalize(), tg.sub(e).normalize());
        _q1.premultiply(_q2);
        U.getWorldQuaternion(_q2).invert();
        Lw.quaternion.copy(_q2.multiply(_q1));
        Lw.updateMatrixWorld(true);
        // the hand: its own axis along dir, the palm toward nrm
        const y = _w1.copy(dir).normalize(), n = _w2.copy(nrm).addScaledVector(y, -nrm.dot(y)).normalize(), x = _w3.crossVectors(y, n);
        _m1.makeBasis(x, y, n).multiply(AT.palm[s]);
        _q1.setFromRotationMatrix(_m1);
        Lw.getWorldQuaternion(_q2).invert();
        Hd.quaternion.copy(_q2.multiply(_q1));
        // over the clip's by w
        if (w < 1) { U.quaternion.copy(_q3.slerp(U.quaternion, w)); Lw.quaternion.copy(_q4.slerp(Lw.quaternion, w)); Hd.quaternion.copy(_q5.slerp(Hd.quaternion, w)); }
        U.updateMatrixWorld(true);
      }
      const _pt = new THREE.Vector3(), _pd = new THREE.Vector3(), _pn = new THREE.Vector3(), _po = new THREE.Vector3();
      function pose(P, w) {
        const A = armTargets()[P.name];
        g.updateMatrixWorld(true);
        const k = sstep(0, 1, w);
        for (const s of SIDES) {
          if (P.side.indexOf(s) < 0 || !A[s]) continue;
          const D = A[s], fb = D.bone;
          fb.getWorldQuaternion(_q4);
          _pt.copy(D.p).applyMatrix4(fb.matrixWorld);
          _pd.copy(D.dir).applyQuaternion(_q4); _pn.copy(D.n).applyQuaternion(_q4); _po.copy(D.pole).applyQuaternion(_q4);
          armIK(s, _pt, _po, _pd, _pn, k);
          B.poseHand[s].g = D.grip; B.poseHand[s].w = k * D.gw;
        }
        g.updateMatrixWorld(true);
      }

      // the hands: where the clips playing leave the fingers stiff, flat or clawed (handsOf), a relaxed curl (each
      // person a little tenser or looser, drifting slowly); the grip a clip plainly needs (AUTO_GRIP); a resting pose's;
      // and hold()'s grip round what the hand holds, closing over 0.1 s
      const _hw = { l: 0, r: 0 }, _ha = { l: 0, r: 0 }, _hg = { l: null, r: null };
      function hands(h, dt) {
        B.ht += dt;
        _hw.l = _hw.r = _ha.l = _ha.r = 0; _hg.l = _hg.r = null;
        const A = h.mixer._actions, n = h.mixer._nActiveActions;
        if (B.handsOn && A && n !== undefined) for (let i = 0; i < n; i++) {
          const a = A[i], w = a.getEffectiveWeight();
          if (w < 0.01) continue;
          const hc = handsOf(a.getClip().name);
          if (!hc) continue;
          for (const s of SIDES) { const c = hc[s]; if (c === 'relax') _hw[s] += w; else if (c) { _ha[s] += w; _hg[s] = c; } }
        }
        for (const s of SIDES) {
          const H = B.held[s];
          B.hw[s] += ((H ? 1 : 0) - B.hw[s]) * ease(dt, 10);
          if (!H && B.hw[s] < 0.005) B.hw[s] = 0;
          if (_hw[s]) handSet(FB[s], s, 'relax', _hw[s], touch, B.tense + 0.025 * Math.sin(B.ht * 0.23 + (s === 'l' ? 0 : 2.1)));
          if (_ha[s]) handSet(FB[s], s, _hg[s], _ha[s], touch);
          const ph = B.poseHand[s];
          if (ph.w > 0.002) handSet(FB[s], s, ph.g, ph.w, touch, B.tense, true);
          if (B.hw[s]) handSet(FB[s], s, B.holdG[s], B.hw[s], touch, 0, true);
        }
      }

      // (1.15) planting: a foot the clip has down on the floor (its heel or ball near the floor it treads in this clip,
      // coming down or lifting slowly) is held where it came down in the world, the leg reaching it by the two-joint IK
      // in the feet's pass. Rolling from heel to ball keeps it continuous (the held point moves to the ball where it is
      // drawn). Held, it lets go only once 3.5 cm up, or swept along over 0.9 m/s (a slide that is the clip's own), and
      // eases out as it swings. At most 15 cm from the clip's place. Left alone while the turn steps (stand()) or the
      // stop's last step (settleFeet()) hold the feet. Off with hero(id, { plant: false }) or h.plant = false.
      const _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _pO = new THREE.Vector3();
      function plant(h, dt, jump) {
        g.updateMatrixWorld(true);
        const base = g.getWorldPosition(_pO).y, sc = g.getWorldScale(_pA).y, held = B.pin && B.pin.on;
        let any = false;
        for (const s of SIDES) {
          const c = B.pc[s];
          const A = bone['foot_' + s].getWorldPosition(_pA), Bl = bone['ball_' + s] ? bone['ball_' + s].getWorldPosition(_pB) : null;
          const ha = (A.y - base) / sc - ankleRest, hb = Bl ? (Bl.y - base) / sc - ballRest : 9;
          const busy = held || B.lag[s] || B.lift[s] || (B.stp && B.stp.s === s);
          // the floor each foot treads on in this clip (some captures carry a foot a little high): the lowest of late
          const f = B.fl[s] || (B.fl[s] = { a: 0, b: 0, ya: ha, yb: hb }), kr = ease(dt, 0.25);
          f.a = ha < f.a ? ha : f.a + (Math.min(0.045, ha) - f.a) * kr; f.b = hb < f.b ? hb : f.b + (Math.min(0.045, hb) - f.b) * kr;
          const va = dt > 0 ? Math.abs(ha - f.ya) / dt : 0, vb = dt > 0 ? Math.abs(hb - f.yb) / dt : 0;
          f.ya = ha; f.yb = hb;
          const on = B.pl[s], eb = on ? 0.035 : 0.018;
          // (both down: the one nearer its floor, so a heel strike holds the heel and a push-off the ball)
          const okB = hb < Math.max(0, f.b) + eb && (on || vb < 0.35), okA = ha < Math.max(0, f.a) + eb && (on || va < 0.25);
          const P = okA && (!okB || ha - Math.max(0, f.a) < hb - Math.max(0, f.b) - 0.006) ? A : okB ? Bl : null, kind = P === Bl ? 'b' : 'a';
          const pose = B.plPose[s];
          let fast = false;
          if (P && B.pl[s] && B.pl[s].k === kind && dt > 0) fast = Math.hypot(P.x - pose.x, P.z - pose.z) / dt > 0.9 * sc;
          if (jump || busy || !P || fast) {
            B.pl[s] = null;
            c.multiplyScalar(jump ? 0 : 1 - ease(dt, 10));
            if (c.lengthSq() < 1e-8) c.set(0, 0, 0);
          } else {
            if (!B.pl[s] || B.pl[s].k !== kind) B.pl[s] = { k: kind, x: P.x + c.x, z: P.z + c.z };
            const L = B.pl[s];
            c.set(L.x - P.x, 0, L.z - P.z);
            const m = 0.15 * sc;
            if (c.length() > m) { c.setLength(m); L.x = P.x + c.x; L.z = P.z + c.z; }
          }
          if (P) pose.copy(P);
          if (c.lengthSq() > 0) any = true;
        }
        return any;
      }

      // (1.15) follow-through: a spring hung off the chest, pushed by its acceleration in the world, leans the chest and
      // swings the shoulders and upper arms a moment behind a start, stop or turn
      const _o1 = new THREE.Vector3(), _o2 = new THREE.Vector3(), _oq = new THREE.Quaternion();
      function follow(dt, jump) {
        const p = bone.spine_03 || bone.pelvis; if (!p || !dt) return;
        g.updateMatrixWorld(true);
        const cp = p.getWorldPosition(_o1);
        if (!B.fol || jump) B.fol = { p: cp.clone(), v: new THREE.Vector3(), c: new THREE.Vector3(), cv: new THREE.Vector3() };
        const S = B.fol, v = _o2.copy(cp).sub(S.p).divideScalar(Math.max(dt, 1e-3));
        const ax = clamp((v.x - S.v.x) / Math.max(dt, 1e-3), -25, 25), az = clamp((v.z - S.v.z) / Math.max(dt, 1e-3), -25, 25);
        S.p.copy(cp); S.v.copy(v);
        const n = Math.max(1, Math.ceil(dt / (1 / 120))), d = dt / n;
        for (let i = 0; i < n; i++) {
          S.cv.x += (-95 * S.c.x - 10 * S.cv.x - ax) * d; S.cv.z += (-95 * S.c.z - 10 * S.cv.z - az) * d;
          S.c.addScaledVector(S.cv, d);
        }
        if (S.c.length() > 0.045) S.c.setLength(0.045);
        const C = _o2.set(S.c.x - v.x * 0.008, 0, S.c.z - v.z * 0.008).applyQuaternion(g.getWorldQuaternion(_oq).invert());
        const fz = clamp(C.z / 0.045, -1, 1), fx = clamp(C.x / 0.045, -1, 1);
        if (Math.abs(fz) + Math.abs(fx) < 0.01) return;
        turnG(bone.spine_03, _X, -0.05 * fz); turnG(bone.spine_03, _Z, 0.04 * fx);
        turnG(bone.clavicle_l, _Z, -0.04 * Math.abs(fz)); turnG(bone.clavicle_r, _Z, 0.04 * Math.abs(fz));
        if (!B.reach.l && !B.hw.l) turnG(bone.upperarm_l, _X, -0.08 * fz);
        if (!B.reach.r && !B.hw.r) turnG(bone.upperarm_r, _X, -0.08 * fz);
      }

      // (1.15) reaching: each arm (upper arm, forearm) turned so the palm's middle comes to the target, eased in and out
      // by its weight, the hand keeping the way the clip holds it, the fingers closing by grip as it gets there
      function reachStep(dt) {
        for (const s of SIDES) {
          const R = B.reach[s]; if (!R) continue;
          R.w += ((R.off ? 0 : R.want) - R.w) * ease(dt, R.ease);
          if (R.off && R.w < 0.01) { B.reach[s] = null; continue; }
          const A = bone['upperarm_' + s], Bn = bone['lowerarm_' + s], C = bone['hand_' + s];
          if (!A || !Bn || !C) continue;
          g.updateMatrixWorld(true);
          const tw = R.t.isObject3D ? R.t.getWorldPosition(new THREE.Vector3()) : R.t.clone();
          const hw = C.getWorldPosition(new THREE.Vector3());
          const mid = bone['middle_01_' + s] ? bone['middle_01_' + s].getWorldPosition(new THREE.Vector3()) : hw.clone();
          const wrist = tw.sub(mid.sub(hw).multiplyScalar(0.8));
          limbIK(A, Bn, C, hw.clone().lerp(wrist, R.w), C.getWorldQuaternion(new THREE.Quaternion()));
          g.updateMatrixWorld(true);
          if (R.grip > 0) gripHand(s, R.grip * R.w);
        }
      }
      const FING = ['index', 'middle', 'ring', 'pinky'];
      function gripHand(s, k) {
        const H = bone['hand_' + s]; if (!H || !bone['index_01_' + s] || !bone['pinky_01_' + s]) return;
        g.updateMatrixWorld(true);
        const hw = H.getWorldPosition(new THREE.Vector3()), ip = bone['index_01_' + s].getWorldPosition(new THREE.Vector3()), pp = bone['pinky_01_' + s].getWorldPosition(new THREE.Vector3());
        const th = bone['thumb_01_' + s] ? bone['thumb_01_' + s].getWorldPosition(new THREE.Vector3()) : hw;
        const n = new THREE.Vector3().crossVectors(ip.clone().sub(hw), pp.clone().sub(hw)).normalize();
        if (th.clone().sub(ip).dot(n) < 0) n.negate();   // the palm's side: the thumb's base lies a little toward it
        FING.forEach((f) => {
          [1, 2, 3].forEach((j, q) => {
            const b = bone[f + '_0' + j + '_' + s], c = bone[f + '_0' + (j + 1) + '_' + s] || null; if (!b) return;
            const bp = b.getWorldPosition(new THREE.Vector3()), tip = c ? c.getWorldPosition(new THREE.Vector3()) : bp.clone().add(bp.clone().sub(b.parent.getWorldPosition(new THREE.Vector3())));
            const dir = tip.sub(bp).normalize(), ax = new THREE.Vector3().crossVectors(dir, n).normalize();
            if (ax.lengthSq() < 0.5) return;
            touch(b);
            const wq = b.getWorldQuaternion(new THREE.Quaternion()), pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
            wq.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, k * [0.9, 1.1, 0.7][q]));
            b.quaternion.copy(pq.invert().multiply(wq));
            b.updateMatrixWorld(true);
          });
        });
      }

      // the feet: each sole on the ground (B.ground, else the floor the person stands on): where the ground under the
      // heel and the toe end is not one slope with the ankle's (a step's edge) the foot stands flat on the higher;
      // the hips lowered for the lower foot and for a leg that could not reach; a sole the clip puts under its floor
      // (motion capture) lifted out; and the toes: their tip kept out of the ground, and, the ball on it as the heel
      // lifts, laid flat on it (the roll onto the toes)
      const FT = { l: { want: 0, sink: 0, plant: 0, plane: true }, r: { want: 0, sink: 0, plant: 0, plane: true } };
      const _fa = { l: new THREE.Vector3(), r: new THREE.Vector3() }, _th = { l: new THREE.Vector3(), r: new THREE.Vector3() };
      const _ft = new THREE.Vector3(), _ff = new THREE.Vector3(), _fh = new THREE.Vector3(), _fQ = new THREE.Quaternion(), _fT = new THREE.Quaternion(), _fI = new THREE.Quaternion();
      const ptW = (bn, a, i, out) => out.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]).applyMatrix4(bn.matrixWorld);
      let legLen = 0;
      let fSkip = 0;
      function feet2(h, dt) {
        const gr = B.ground;
        // on flat floor with nothing to put right last time: looked at every third frame (a sole going under shows a
        // frame or two late, and is eased out)
        const held = B.plant && (B.pc.l.lengthSq() > 1e-8 || B.pc.r.lengthSq() > 1e-8);
        if (!gr && !held && !B.drop && !B.off.l && !B.off.r && !FT.l.sink && !FT.r.sink && (fSkip = (fSkip + 1) % 3)) return;
        g.updateMatrixWorld(true);
        const base = g.getWorldPosition(_w1).y, sc = g.getWorldScale(_w2).y, fl = (t.lvRef || 0) * sc;   // the soles' floor as idle has it
        if (!legLen) legLen = bone.calf_l.position.length() + bone.foot_l.position.length();
        const gy = (x, z) => { if (!gr) return base; const y = gr(x, z); return typeof y === 'number' && isFinite(y) ? clamp(y, base - 0.45 * sc, base + 0.45 * sc) : base; };
        let reach = 0, any = false;
        for (const s of SIDES) {
          const F = sole[s], T = FT[s], fb = bone['foot_' + s], bb = bone['ball_' + s], A = fb.getWorldPosition(_fa[s]);
          if (B.plant) A.add(B.pc[s]);   // (1.15) a planted foot: where it landed
          ptW(fb, F.foot, 0, _fh); ptW(fb, F.foot, 1, _ff);
          let under = base, plane = true;
          if (gr) {
            // one slope under the heel, ankle, the foot's front and the toes' joint: stand on it; else (a step's edge
            // under the foot) on the highest of the heel and the toes' joint, flat (the heel or the toes over the edge)
            const Bj = bb.getWorldPosition(_w4);
            const gA = gy(A.x, A.z), gH = gy(_fh.x, _fh.z), gF = gy(_ff.x, _ff.z), gB = gy(Bj.x, Bj.z);
            const dx = Bj.x - _fh.x, dz = Bj.z - _fh.z, L2 = dx * dx + dz * dz || 1e-6;
            const at = (x, z) => gH + (gB - gH) * clamp(((x - _fh.x) * dx + (z - _fh.z) * dz) / L2, 0, 1);
            plane = Math.abs(gA - at(A.x, A.z)) < 0.012 * sc && Math.abs(gF - at(_ff.x, _ff.z)) < 0.012 * sc;
            under = plane ? gA : Math.max(gH, gB);
          }
          T.plane = plane; T.want = under - base;
          let lo = 1e9;
          for (let k = 0; k < F.foot.length / 3; k++) lo = Math.min(lo, ptW(fb, F.foot, k, _ft).y);
          for (let k = 0; k < F.ball.length / 3; k++) lo = Math.min(lo, ptW(bb, F.ball, k, _ft).y);
          T.sink = Math.max(0, base + fl - lo);
          if (T.sink < 0.0015 * sc) T.sink = 0;
          T.plant = 1 - sstep(ankleRest + 0.03, ankleRest + 0.14, (A.y - base) / sc);
          bone['thigh_' + s].getWorldPosition(_th[s]);
          if (T.sink > 0.0015 * sc) any = true;
        }
        const kf = ease(dt, 30), kp = ease(dt, 10);
        for (const s of SIDES) {
          B.off[s] += (FT[s].want - B.off[s]) * kf;
          if (Math.abs(B.off[s]) > 1e-4) any = true;
          // a leg too short for where its foot must go: the hips come down for it
          const d = _ft.copy(_fa[s]).setY(_fa[s].y + B.off[s] + FT[s].sink).distanceTo(_th[s]) - (legLen * sc - 0.004);
          if (d > reach) reach = d;
        }
        if (!gr && !any && !held && Math.abs(B.drop) < 1e-4) { B.drop = 0; return; }
        B.drop += (Math.min(B.off.l, B.off.r) - reach - B.drop) * kp;
        const p = bone.pelvis;
        if (p && Math.abs(B.drop) > 1e-5) {
          touch(p, true);
          const w = p.getWorldPosition(_w3);
          w.y += B.drop;
          p.position.copy(p.parent.worldToLocal(w));
          g.updateMatrixWorld(true);
        }
        for (const s of SIDES) {
          const T = FT[s], fb = bone['foot_' + s];
          const tgt = _ft.copy(_fa[s]);
          tgt.y += B.off[s] + T.sink;
          fb.getWorldQuaternion(_fQ);
          // planted on one slope: the sole tilted to it
          if (gr && T.plant > 0.01 && T.plane) {
            const fwd = _w4.copy(_ff).sub(_fh); fwd.y = 0;
            if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 0.12);
            fwd.setLength(0.12 * sc);
            const sd = _w5.set(fwd.z, 0, -fwd.x).setLength(0.07 * sc), A = _fa[s];
            const yf = gy(A.x + fwd.x, A.z + fwd.z), yb = gy(A.x - fwd.x, A.z - fwd.z), yl = gy(A.x + sd.x, A.z + sd.z), yr = gy(A.x - sd.x, A.z - sd.z);
            fwd.multiplyScalar(2); fwd.y = yf - yb; sd.multiplyScalar(2); sd.y = yl - yr;
            const n = _w6.crossVectors(fwd, sd).normalize();
            if (n.y < 0) n.negate();
            if (n.y > 0.5) { _fT.setFromUnitVectors(_Y, n).slerp(_fI.set(0, 0, 0, 1), 1 - T.plant); _fQ.premultiply(_fT); }
          }
          if (gr || T.sink > 0.0015 * sc || Math.abs(B.drop) > 1e-5 || (B.plant && B.pc[s].lengthSq() > 1e-8)) { legIK(s, tgt, _fQ); g.updateMatrixWorld(true); }
          toes(s, gy, sc, fl);
        }
      }
      function toes(s, gy, sc, fl) {
        const F = sole[s], fb = bone['foot_' + s], bb = bone['ball_' + s];
        ptW(bb, F.ball, 0, _ft); ptW(fb, F.foot, 1, _ff);
        const hT = _ft.y - gy(_ft.x, _ft.z) - fl, hF = _ff.y - gy(_ff.x, _ff.z) - fl;
        const contact = 1 - sstep(0.008 * sc, 0.035 * sc, hF);
        const want = hT < 0 ? -hT : contact > 0 && hT > 0.003 * sc ? -hT * contact : 0;
        if (Math.abs(want) < 0.002 * sc) return;
        const J = bb.getWorldPosition(_fh), r = _ft.distanceTo(J);
        if (r < 1e-3) return;
        const ang = clamp(Math.asin(clamp(want / r, -1, 1)), -0.6, 0.45);
        const ax = _w4.copy(_ft).sub(J); ax.y = 0;
        if (ax.lengthSq() < 1e-8) return;
        ax.normalize().cross(_Y).applyQuaternion(g.getWorldQuaternion(_q1).invert()).normalize();
        turnG(bb, ax, ang);
        bb.updateMatrixWorld(true);
      }

      // loose clothes and hair (heroes): a damped spring follows the lower spine (the cloth) and another the head (the
      // hair); how far each lags, in the person's own frame (6 cm at most, a third of it up or down), plus the wind
      // (forge.wind) with gusts and a flutter growing with speed, goes to the shader, which moves each loose vertex by
      // it times how loose it is (looseOf: hair, skirts, the hems of loose tops), never into what is under it
      const spring = (P, V, T, k, c, dt) => { V.x += ((T.x - P.x) * k - V.x * c) * dt; V.y += ((T.y - P.y) * k - V.y * c) * dt; V.z += ((T.z - P.z) * k - V.z * c) * dt; P.addScaledVector(V, dt); };
      function swayStep(h, dt) {
        const U = B.swU, pb = bone.spine_01 || bone.pelvis, hb = bone.head || pb;
        if (!pb) return;
        g.updateMatrixWorld(true);
        const S = B.sw || (B.sw = { p: new THREE.Vector3(), v: new THREE.Vector3(), hp: new THREE.Vector3(), hv: new THREE.Vector3(), go: false, t: Math.random() * 30 });
        const T = pb.getWorldPosition(_w1), TH = hb.getWorldPosition(_w2);
        if (!S.go || S.p.distanceToSquared(T) > 0.25 || S.hp.distanceToSquared(TH) > 0.25) { S.p.copy(T); S.v.set(0, 0, 0); S.hp.copy(TH); S.hv.set(0, 0, 0); S.go = true; }
        const d = Math.min(dt, 0.05);
        spring(S.p, S.v, T, 60, 4.5, d);
        spring(S.hp, S.hv, TH, 40, 3.4, d);
        S.t += dt;
        g.getWorldQuaternion(_q1).invert();
        const sc = g.getWorldScale(_w3).y || 1;
        const W = _w4.copy(WIND).applyQuaternion(_q1), ws = WIND.length();
        const gust = 0.7 + 0.3 * Math.sin(S.t * 1.3) + 0.15 * Math.sin(S.t * 3.7 + 1);
        const o = _w5.copy(S.p).sub(T);
        if (o.length() > 0.06) o.setLength(0.06);
        o.applyQuaternion(_q1).multiplyScalar(1 / sc); o.y *= 0.35;
        U.hfSwO.value.copy(o).addScaledVector(W, 0.005 * gust);
        const oh = _w5.copy(S.hp).sub(TH);
        if (oh.length() > 0.06) oh.setLength(0.06);
        oh.applyQuaternion(_q1).multiplyScalar(1 / sc); oh.y *= 0.35;
        U.hfSwH.value.copy(oh).addScaledVector(W, 0.007 * gust);
        const v = Math.min(4, B.loco ? B.loco.v : B.mv);
        U.hfSwF.value.set(0.0025 * v + 0.0015 * Math.min(ws, 8) * gust, S.t, 0, 0);
        if (U.hfHg) { hairStep(dt, sc, gust); U.hfSwH.value.set(0, 0, 0); }   // long hair: the guides, not the head's spring
      }
      /* (1.18) the hair's guides, simulated: each node a point with its own inertia (Verlet, 60 steps a second, three a
         frame at most), drawn back to where the mesh's own skinning has it (firmly near the head, loosely at the
         ends, so the style keeps its shape and the ends swing, lag and settle), weighed down (hair hangs when the
         person bends), blown by the wind, kept at its length from the node above and out of the head, neck,
         shoulders and chest (spheres on those joints, none larger than the rest pose leaves room for). What the
         shader gets is each node's offset from its skinned place, in the person's own frame. */
      const HG_PULL = [1, 0.5, 0.24, 0.13, 0.085, 0.06];
      const _hgm = new THREE.Matrix4(), _hgv = new THREE.Vector3(), _hga = new THREE.Vector3();
      function hairStep(dt, sc, gust) {
        const H = t.hg, U = B.swU, G = H.guides, sk = r.skeleton;
        let S = B.hg;
        if (!S) {
          // the colliders, once: joints of the rest pose and a radius each (times the person's height over 1.75 m)
          const k = (t.height || 1.75) / 1.75, cols = [];
          const add = (name, rad, up) => { const b = bone[name]; if (b) cols.push({ b, r: rad * k, up: (up || 0) * k, c: new THREE.Vector3() }); };
          add('head', 0.1, 0.095); add('neck_01', 0.062); add('spine_03', 0.15); add('upperarm_l', 0.07); add('upperarm_r', 0.07);
          S = B.hg = { p: [], q: [], tg: [], len: [], room: [], cols, go: false, acc: 0 };
          g.updateMatrixWorld(true);
          const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
          cols.forEach((c) => { c.rest = c.b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); if (c.up) c.rest.y += c.up; });
          G.forEach((gd) => gd.nodes.forEach((nd, i) => {
            S.p.push(new THREE.Vector3()); S.q.push(new THREE.Vector3()); S.tg.push(new THREE.Vector3());
            S.len.push(i ? nd.p.distanceTo(gd.nodes[i - 1].p) : 0);
            // how near this node rests to each collider: it is never pushed further out than that
            S.room.push(cols.map((c) => Math.max(0, Math.min(c.r, nd.p.distanceTo(c.rest) - 0.004))));
          }));
          // the head's sphere sits above its joint, along the head's own up
          S.headUp = cols[0] && cols[0].up ? cols[0].up : 0;
        }
        // where the skinning has each node now (world)
        let ni = 0, far = false;
        for (let a = 0; a < G.length; a++) {
          for (let i = 0; i < HG_N; i++, ni++) {
            const nd = G[a].nodes[i], T = S.tg[ni].set(0, 0, 0);
            for (let c = 0; c < 4; c++) {
              if (!nd.w[c]) continue;
              _hgm.multiplyMatrices(sk.bones[nd.j[c]].matrixWorld, sk.boneInverses[nd.j[c]]);
              T.addScaledVector(_hgv.copy(nd.p).applyMatrix4(_hgm), nd.w[c]);
            }
            if (S.go && S.p[ni].distanceToSquared(T) > 0.36 * sc * sc) far = true;
          }
        }
        if (!S.go || far) { for (let i = 0; i < S.p.length; i++) { S.p[i].copy(S.tg[i]); S.q[i].copy(S.tg[i]); } S.go = true; S.acc = 0; }
        S.cols.forEach((c) => { c.b.getWorldPosition(c.c); if (c.up) c.c.addScaledVector(_hgv.set(0, 1, 0).transformDirection(c.b.matrixWorld), c.up * sc); });
        S.acc = Math.min(S.acc + dt, 0.05);
        const hstep = 1 / 60, hh = hstep * hstep;
        _hga.copy(WIND).multiplyScalar(1.2 * gust); _hga.y -= 5.5;
        while (S.acc >= hstep) {
          S.acc -= hstep;
          ni = 0;
          for (let a = 0; a < G.length; a++) {
            for (let i = 0; i < HG_N; i++, ni++) {
              const p = S.p[ni], q = S.q[ni], T = S.tg[ni];
              if (!i) { p.copy(T); q.copy(T); continue; }
              _hgv.copy(p).sub(q).multiplyScalar(0.93);
              q.copy(p);
              p.add(_hgv).addScaledVector(_hga, hh * sc * Math.min(1, i / 3));
              p.lerp(T, HG_PULL[i]);
              // its length from the node above
              const up = S.p[ni - 1], L = S.len[ni] * sc, d = _hgv.copy(p).sub(up), dl = d.length();
              if (dl > 1e-6) p.copy(up).addScaledVector(d, L / dl);
              const room = S.room[ni];
              for (let c = 0; c < S.cols.length; c++) {
                const rr = room[c] * sc;
                if (rr <= 0) continue;
                const cd = _hgv.copy(p).sub(S.cols[c].c), cl = cd.length();
                if (cl < rr && cl > 1e-6) p.copy(S.cols[c].c).addScaledVector(cd, rr / cl);
              }
            }
          }
        }
        // the offsets, in the person's own frame; never further than the hair above could let it go
        for (let i = 0; i < S.p.length; i++) {
          const k = i % HG_N, o2 = U.hfHg.value[i].copy(S.p[i]).sub(S.tg[i]), m = 0.75 * k * H.seg * sc;
          if (o2.length() > m) o2.setLength(m);
          o2.applyQuaternion(_q1).multiplyScalar(1 / sc);
        }
      }
      return B;
    }

    // ---------------------------------------------------------------- crowds
    const CI = new WeakMap(), cuTicks = new Set(); // (1.13) each crowd's insides, for close-ups; the close-up sets
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

    // (1.14) the crowd shader's weight shift (HF_SHIFT's hfShiftAt), the same integer hash
    const hHash = (x) => { x >>>= 0; x = (x ^ (x >>> 16)) >>> 0; x = Math.imul(x, 0x7feb352d) >>> 0; x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 0x846ca68b) >>> 0; return (x ^ (x >>> 16)) >>> 0; };
    const hU = (x) => (hHash(x) >>> 8) / 16777216;
    const hSide = (u, i) => { const a = hU((Math.imul(u, 7919) + Math.imul(i, 31)) >>> 0), m = a < 0.2 ? 0.15 * (a * 10 - 1) : 0.55 + 0.45 * (a - 0.2) / 0.8; return (i % 2 === 0 ? 1 : -1) * m; };
    function shiftAt(u, tm) {
      const per = 9 + 8 * hU((Math.imul(u, 3) + 1) >>> 0), T = tm / per + hU((Math.imul(u, 3) + 2) >>> 0) * 7, i = Math.floor(T);
      return hSide(u, i) + (hSide(u, i + 1) - hSide(u, i)) * sstep(0.86, 1, T - i);
    }
    function bake(t, names, fps, F) {
      F = F || {};
      // every clip's bone matrices, frame by frame, into one float texture: a row per frame, 4 texels per bone
      const r = rig(t);
      const m = new THREE.SkinnedMesh(t.lods.lo || t.lods.md, new THREE.MeshBasicMaterial());
      r.group.add(m);
      m.bind(r.skeleton, new THREE.Matrix4());
      const mixer = new THREE.AnimationMixer(r.group);
      // after the bones: 4 texels for the prop's matrix, then (1.10) 6 for the ground and look layers: each ankle
      // (xyz, how planted 0..1), and the pivots of spine_02, spine_03, neck_01 and head (xyz; spine_02's w: standing 0..1);
      // then (1.12) 5 for the way each person walks and the sway: the pivots of clavicle_l, clavicle_r, upperarm_l and
      // upperarm_r (xyz), their w: a walk or run (1, 2 with a prop in hand: the arms kept as they are, 0 anything else),
      // the pelvis's rise over the clip's mean (m), and each upper arm's swing forward over the clip's mean (radians);
      // and the clip's ground speed at rate 1 for this person (m/s, x)
      const nb = r.bones.length, X = nb * 4 + 4, cols = X + 11;
      const byName = {};
      r.bones.forEach((b) => { byName[b.name] = b; });
      const CHAIN = ['spine_02', 'spine_03', 'neck_01', 'head'].map((n) => byName[n]);
      const ANK = [byName.foot_l, byName.foot_r];
      const CLAV = [byName.clavicle_l, byName.clavicle_r], ARM = [byName.upperarm_l, byName.upperarm_r], ELB = [byName.lowerarm_l, byName.lowerarm_r];
      // each bone's part: 1-4 the look's chain (every bone takes the nearest of them it hangs from: the arms turn with the
      // chest, the jaw and eyes with the head), 5-7 the left thigh, calf and foot, 8-10 the right's; (1.12) plus 16 times
      // its place in an arm: 1 the left clavicle, 2 the left upper arm and all below it, 3 and 4 the right's
      const ROLE = { spine_02: 1, spine_03: 2, neck_01: 3, head: 4, thigh_l: 5, calf_l: 6, foot_l: 7, thigh_r: 8, calf_r: 9, foot_r: 10 };
      const ARMS = { clavicle_l: 1, upperarm_l: 2, clavicle_r: 3, upperarm_r: 4 };
      const role = new Float32Array(nb);
      r.bones.forEach((b, i) => {
        for (let o = b; o && o.isBone; o = o.parent) if (ROLE[o.name]) { role[i] = ROLE[o.name]; break; }
        for (let o = b; o && o.isBone; o = o.parent) if (ARMS[o.name]) { role[i] += 16 * ARMS[o.name]; break; }
      });
      r.group.updateMatrixWorld(true);
      const wp = (b, v) => (b ? b.getWorldPosition(v) : v.set(0, 0, 0));
      const restAnk = Math.min(...ANK.map((b) => wp(b, _p).y)), restPel = byName.pelvis ? wp(byName.pelvis, _p).y : 1;
      // (1.12) at rest, for the sway: where the head and the hips' joints are, and which bones are the legs'
      const rest = { head: byName.head ? wp(byName.head, _p).y : 1.6, hip: byName.thigh_l ? wp(byName.thigh_l, _p).y : 0.9,
        legL: ['thigh_l', 'calf_l'].map((n) => r.bones.indexOf(byName[n])), legR: ['thigh_r', 'calf_r'].map((n) => r.bones.indexOf(byName[n])) };
      const _e = new THREE.Vector3();
      const swingOf = (k) => { if (!ARM[k] || !ELB[k]) return 0; wp(ARM[k], _p); wp(ELB[k], _e).sub(_p); return Math.atan2(_e.z, -_e.y); };
      // (1.14) each clip measured (prepClip: its hands, standing, the packs' soles); then per frame the hands relaxed
      // or gripping as heroes' are (F.hands) and a sole under the floor lifted out by its leg (F.feet)
      names.forEach((n) => prepClip(n, t));
      const FBk = F.hands && FINGERS.every((n) => byName[n + '_l'] && byName[n + '_r']) ? { l: FINGERS.map((n) => byName[n + '_l']), r: FINGERS.map((n) => byName[n + '_r']) } : null;
      const SO = F.feet ? soleOf(t) : null, fl = t.lvRef || 0, LEG = { l: ['thigh_l', 'calf_l', 'foot_l'].map((n) => byName[n]), r: ['thigh_r', 'calf_r', 'foot_r'].map((n) => byName[n]) };
      const _fq = new THREE.Quaternion(), _ft = new THREE.Vector3();
      const lockSoles = () => {
        for (const s of ['l', 'r']) {
          const S = SO[s], fb = r.bones[S.fi], bb = r.bones[S.bi];
          let lo = 1e9;
          for (const [b, a] of [[fb, S.foot], [bb, S.ball]]) {
            const e = b.matrixWorld.elements;
            for (let k = 0; k < a.length; k += 3) { const y = e[1] * a[k] + e[5] * a[k + 1] + e[9] * a[k + 2] + e[13]; if (y < lo) lo = y; }
          }
          const d = fl - lo;
          if (d < 0.002 || d > 0.1 || !LEG[s][0]) continue;
          fb.getWorldQuaternion(_fq);
          fb.getWorldPosition(_ft).y += d;
          ik2(LEG[s][0], LEG[s][1], LEG[s][2], _ft, _fq, r.group);
          r.group.updateMatrixWorld(true);
        }
      };
      const clips = names.map((n) => t.clips.find((c) => c.name === n)).filter(Boolean);
      const at = {};
      let rows = 0;
      clips.forEach((c) => { const n = Math.max(2, Math.round(c.duration * fps * ((F.fpsK && F.fpsK[c.name]) || 1))); at[c.name] = { start: rows, frames: n, fps: n / c.duration, duration: c.duration }; rows += n; });
      const data = new Float32Array(cols * 4 * rows);
      const propM = new Float32Array(16 * rows);
      const ank = new Float32Array(5 * rows); // per row: the ankles' x, z (left, right) and standing, for propAt
      clips.forEach((c) => {
        const a = mixer.clipAction(c);
        mixer.stopAllAction();
        a.play();
        const A = at[c.name];
        const hc = FBk && handsOf(c.name), raw = rawOfName(c.name);
        const lock = SO && !/drive|ride|swim|tread_water|lie|sleep|roll|fall|crawl/.test(c.name);
        for (let f = 0; f < A.frames; f++) {
          a.time = (f / A.frames) * c.duration;
          mixer.update(0);
          if (hc) for (const s of ['l', 'r']) if (hc[s]) handSet(FBk[s], s, hc[s], 1, null, 0);
          r.group.updateMatrixWorld(true);
          if (lock && (byName.pelvis ? byName.pelvis.getWorldPosition(_p).y / restPel : 1) > 0.75) lockSoles();
          r.skeleton.update();
          data.set(r.skeleton.boneMatrices, (A.start + f) * cols * 4);
          r.prop.matrixWorld.toArray(propM, (A.start + f) * 16);
          data.set(r.prop.matrixWorld.elements, (A.start + f) * cols * 4 + nb * 16);
          const o = ((A.start + f) * cols + X) * 4;
          ANK.forEach((b, k) => {
            wp(b, _p);
            data.set([_p.x, _p.y, _p.z, 1 - sstep(restAnk + 0.03, restAnk + 0.14, _p.y)], o + k * 4);
            ank[(A.start + f) * 5 + k * 2] = _p.x; ank[(A.start + f) * 5 + k * 2 + 1] = _p.z;
          });
          // standing: the pelvis near its rest height (sitting, lying and driving clips keep off the ground layer)
          const st = sstep(0.62, 0.8, (byName.pelvis ? wp(byName.pelvis, _p).y : restPel) / restPel);
          ank[(A.start + f) * 5 + 4] = st;
          CHAIN.forEach((b, k) => { wp(b, _p); data.set([_p.x, _p.y, _p.z, k ? 1 : st], o + 8 + k * 4); });
          // (1.12) the clavicles' and upper arms' pivots, the pelvis's height and each arm's swing (made relative below)
          CLAV.concat(ARM).forEach((b, k) => { wp(b, _p); data.set([_p.x, _p.y, _p.z, 0], o + 24 + k * 4); });
          data[o + 31] = byName.pelvis ? wp(byName.pelvis, _p).y : 0;
          data[o + 35] = swingOf(0); data[o + 39] = swingOf(1);
        }
        // (1.12) a walk or a run (the clip has a ground speed and stands): its rise and swings about their means, so a
        // person's own arm swing and bob scale what the clip does, not where it holds them; anything else gets none
        const sp = (info[c.name] && info[c.name].speed) || 0, prop = info[c.name] && info[c.name].prop;
        const mean = [0, 0, 0];
        let stand = 1;
        for (let f = 0; f < A.frames; f++) {
          const o = ((A.start + f) * cols + X) * 4;
          mean[0] += data[o + 31] / A.frames; mean[1] += data[o + 35] / A.frames; mean[2] += data[o + 39] / A.frames;
          stand = Math.min(stand, ank[(A.start + f) * 5 + 4]);
        }
        const loco = sp > 0 && stand > 0.5 ? (prop ? 2 : 1) : 0;
        // (1.16) clips at ease (no ground speed, nothing in hand, upright or seated, not busy looking somewhere) glance about
        const glance = !(sp > 0) && !prop && !NO_GLANCE.test(c.name.replace(/~m$/, '')) ? 1 : 0;
        for (let f = 0; f < A.frames; f++) {
          const o = ((A.start + f) * cols + X) * 4;
          data[o + 27] = loco;
          data[o + 31] = loco ? data[o + 31] - mean[0] : 0;
          data[o + 35] = loco === 1 ? data[o + 35] - mean[1] : 0;
          data[o + 39] = loco === 1 ? data[o + 39] - mean[2] : 0;
          data[o + 40] = sp * (t.hip / refHip);
          data[o + 41] = raw && raw.stand ? 1 : 0;   // (1.14) stands still on both feet: the weight shifts
          data[o + 42] = glance;                     // (1.16) at ease: glances about now and then
        }
      });
      const tex = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat, THREE.FloatType);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.flipY = false;
      tex.needsUpdate = true;
      return { tex, at, cols, rows, nb, X, role, propM, ank, rest };
    }

    // (1.12) how loose each vertex of a person's LOD is, for the crowd's sway (per vertex by gl_VertexID, so no attribute:
    // WebGL allows a mesh 16 and a crowd with a game's own uses them all): RGBA8, 1024 a row, r how loose 0..1, g hair
    // rather than cloth. The packed people carry no mark of their loose clothes, so it is read off the geometry: the
    // hair (the hair's part of the texture, extras.forge.hair.rect) by how far below the head bone it hangs (a crop
    // none, hair to the shoulders all of it), and skirts, dresses, aprons and long coats by their weights bridging both
    // legs (a leg's own skin hangs from one thigh), more the further below the hips' joints; evened out over the mesh
    // twice so no seam opens where loose meets tight. (1.14, X.shirts) loose tops too: see shirtsOf.
    // X: { shirts, geo (a geometry other than t.lods[lod]: the ultra's), hair (its hair: { rect }) }
    const looseOf = (t, lod, B, X) => run(looseG(t, lod, B, X));
    function* looseG(t, lod, B, X) {
      X = X || {};
      t.loose = t.loose || {};
      const ck = lod + (X.shirts ? '+s' : '');
      if (t.loose[ck]) return t.loose[ck];
      const g = X.geo || t.lods[lod], P = g.attributes.position, n = P.count;
      const uv = g.attributes.uv.array, J = g.attributes.skinIndex.array, Wa = g.attributes.skinWeight.array;
      const wk = Wa instanceof Uint8Array ? 1 / 255 : Wa instanceof Uint16Array ? 1 / 65535 : 1;
      const R = B ? B.rest : restOf(t), hh = X.hair || t.hair, hr = hh && hh.rect;
      let l = new Float32Array(n), h = new Float32Array(n), any = false;
      for (let v = 0; v < n; v++) {
        const y = P.getY(v), u = uv[v * 2], w = uv[v * 2 + 1];
        if (hr && u >= hr[0] && u <= hr[2] && w >= hr[1] && w <= hr[3]) { l[v] = sstep(0.03, 0.35, R.head - y); h[v] = 1; }
        else {
          let a = 0, b = 0;
          for (let k = 0; k < 4; k++) {
            const j = J[v * 4 + k], wt = Wa[v * 4 + k] * wk;
            if (j === R.legL[0] || j === R.legL[1]) a += wt; else if (j === R.legR[0] || j === R.legR[1]) b += wt;
          }
          const br = Math.min(a, b);
          if (br > 0.1) l[v] = sstep(0.1, 0.3, br) * (0.35 + 0.65 * sstep(R.hip - 0.05, R.hip - 0.5, y));
        }
        if (l[v] > 0) any = true;
        if ((v & 4095) === 4095) yield;
      }
      if (X.shirts && g.index) {
        const sl = yield* shirtsG(t, g, J, Wa, wk);
        for (let v = 0; v < n; v++) if (sl[v] > l[v] && !h[v]) { l[v] = sl[v]; any = true; }
      }
      if (any && g.index) {
        const I = g.index.array;
        for (let pass = 0; pass < 2; pass++) {
          const sl = new Float32Array(n), sh = new Float32Array(n), cnt = new Float32Array(n);
          for (let f = 0; f < I.length; f += 3) {
            for (let e = 0; e < 3; e++) {
              const a = I[f + e];
              for (let q = 1; q < 3; q++) { const b = I[f + (e + q) % 3]; sl[a] += l[b]; sh[a] += h[b] * l[b]; cnt[a]++; }
            }
            if (f % 12288 === 0) yield;
          }
          const nl = new Float32Array(n), nh = new Float32Array(n);
          for (let v = 0; v < n; v++) {
            nl[v] = cnt[v] ? 0.5 * l[v] + 0.5 * sl[v] / cnt[v] : l[v];
            nh[v] = l[v] > 0 ? h[v] : sl[v] > 0 ? sh[v] / sl[v] : 0;
          }
          l = nl; h = nh; yield;
        }
      }
      const rows = Math.max(1, Math.ceil(n / 1024)), data = new Uint8Array(1024 * rows * 4);
      for (let v = 0; v < n; v++) { data[v * 4] = Math.round(Math.min(1, l[v]) * 255); data[v * 4 + 1] = Math.round(h[v] * 255); }
      const tex = new THREE.DataTexture(data, 1024, rows, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true;
      return (t.loose[ck] = { tex, any: data.some((x, k) => k % 4 === 0 && x > 0) });
    }
    // (1.14) loose tops, from the shape alone (the packed people carry no mark of them, and the body is cut away under
    // clothes): a top's hem stands off what it covers. From each vertex of the torso, a step at a time (1 cm, to 6) in
    // toward the body's axis (a sleeve's: toward the arm's bone, to 4 cm), the first vertex of another piece of the mesh
    // within 1.2 cm is the layer under it (trousers at the waist, a shirt under a jacket). A gap of 6 mm or less hangs
    // tight, 3 cm to 4.5 is loose (a sleeve 0.6 of it), past 6 cm is something else. A vertex with a layer outside it is
    // under, never loose. Then up from each hem, round the body in 24 slices, the rest of that piece of cloth eases
    // from the hem's looseness to none 20 cm above it. Worked out once per person and level (some tens of ms).
    function* shirtsG(t, g, J, Wa, wk) {
      const P = g.attributes.position.array, I = g.index.array, n = P.length / 3, R = restOf(t);
      const out = new Float32Array(n);
      // pieces of the mesh (connected by triangles)
      const par = new Int32Array(n);
      for (let v = 0; v < n; v++) par[v] = v;
      const fd = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      for (let f = 0; f < I.length; f += 3) { const a = fd(I[f]), b = fd(I[f + 1]), c = fd(I[f + 2]); par[b] = a; par[fd(c)] = a; if (f % 24576 === 0) yield; }
      const cp = new Int32Array(n);
      for (let v = 0; v < n; v++) cp[v] = fd(v);
      // a 3 cm grid
      const C = 0.03, key = (x, y, z) => ((Math.floor(x / C) + 512) * 1024 + (Math.floor(y / C) + 512)) * 1024 + (Math.floor(z / C) + 512);
      const grid = new Map();
      for (let v = 0; v < n; v++) { const k = key(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); const L = grid.get(k); if (L) L.push(v); else grid.set(k, [v]); if ((v & 4095) === 4095) yield; }
      // the nearest vertex of another piece within r along direction d (in a cone of about 50 degrees round it): how far
      // along d it is (0: none). The meshes are coarse (a few cm between vertices), so a cone, not a ray.
      const along = (x, y, z, dx, dy, dz, own, r) => {
        const g0x = Math.floor((x - r) / C), g1x = Math.floor((x + r) / C), g0y = Math.floor((y - r) / C), g1y = Math.floor((y + r) / C), g0z = Math.floor((z - r) / C), g1z = Math.floor((z + r) / C);
        let best = 0; bestD = 0; bestU = -1;
        for (let i = g0x; i <= g1x; i++) for (let j = g0y; j <= g1y; j++) for (let k = g0z; k <= g1z; k++) {
          const L = grid.get(((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512));
          if (L) for (let q = 0; q < L.length; q++) {
            const u = L[q];
            if (cp[u] === own) continue;
            const ex = P[u * 3] - x, ey = P[u * 3 + 1] - y, ez = P[u * 3 + 2] - z, e2 = ex * ex + ey * ey + ez * ez;
            if (e2 > r * r || e2 < 1e-8) continue;
            const s = ex * dx + ey * dy + ez * dz;
            if (s > cosA * Math.sqrt(e2) && (!best || e2 < bestD)) { best = s; bestD = e2; bestU = u; }
          }
        }
        return best;
      };
      let cosA = 0.64, bestD = 0, bestU = -1;
      const legs = new Set(R.thighs), arms = new Set([R.arm[0].j[0], R.arm[1].j[0]]);
      // the trunk's own bones (a top's body hangs from them; a hand by the hips does not)
      const names = t.jointIdx.map((q) => t.J.nodes[q].name), trunk = new Set(['pelvis', 'spine_01', 'spine_02', 'spine_03'].map((q) => names.indexOf(q)).filter((q) => q >= 0));
      const zAt = (y) => R.pel.z + (R.chest.z - R.pel.z) * clamp((y - R.pel.y) / Math.max(0.05, R.chest.y - R.pel.y), 0, 1);
      const y0 = R.hip - 0.32, y1 = R.sh - 0.05, SEC = 24;
      const hemTop = new Float32Array(SEC).fill(-9), hemL = new Float32Array(SEC), hemN = new Float32Array(SEC);
      const sec = new Int16Array(n).fill(-1), hits = new Map();
      const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
      for (let v = 0; v < n; v++) {
        const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
        if ((v & 255) === 255) yield;
        if (y < y0 - 0.1 || y > y1 + 0.15) continue;
        let lw = 0, aw = 0, ak = -1, tw = 0;
        for (let k = 0; k < 4; k++) {
          const j = J[v * 4 + k], w = Wa[v * 4 + k] * wk;
          if (legs.has(j)) lw += w;
          if (trunk.has(j)) tw += w;
          if (arms.has(j)) { aw += w; ak = j === R.arm[0].j[0] ? 0 : 1; }
        }
        let sleeve = false, dx, dy = 0, dz, L;
        if (aw >= 0.5 && ak >= 0) {
          // toward the arm's bone (the upper arm's segment at rest)
          const A = R.arm[ak];
          if (!A.a || !A.b) continue;
          _d.copy(A.b).sub(A.a);
          const u = _b.set(x, y, z).sub(A.a).dot(_d) / _d.lengthSq();
          if (u < 0.15 || u > 1.05) continue;   // the upper arm's own length (a short sleeve's hem), not the hand or shoulder
          _a.copy(A.a).addScaledVector(_d, u).sub(_b);
          L = _a.length();
          if (L > 0.09) continue;
          dx = _a.x / L; dy = _a.y / L; dz = _a.z / L; sleeve = true;
        } else {
          if (lw >= 0.6 || tw + lw < 0.6 || y < y0 || y > y1) continue;
          dx = -x; dz = zAt(y) - z; L = Math.hypot(dx, dz);
          if (L < 0.03) continue;
          dx /= L; dz /= L;
          const sc = Math.floor(((Math.atan2(x, z - zAt(y)) / (2 * Math.PI)) + 1) % 1 * SEC);
          sec[v] = sc;
        }
        if (L < 0.015) continue;
        const own = cp[v], max = sleeve ? 0.045 : 0.065;
        // something outside it: this is an under layer
        if (along(x, y, z, -dx, -dy, -dz, own, 0.035)) { sec[v] = -1; continue; }
        let gap = along(x, y, z, dx, dy, dz, own, Math.min(max, L));
        if (!gap && !sleeve) {
          // nothing inside it at its height (the body is cut away under clothes): what is below it, down and in (a
          // top's hem over the trousers' waist), by how far it stands off that, across
          const c = 0.7071;
          cosA = 0.57;
          if (along(x, y, z, dx * c, -c, dz * c, own, 0.08)) { const u = bestU; gap = (P[u * 3] - x) * dx + (P[u * 3 + 2] - z) * dz; }
          cosA = 0.64;
        }
        if (!(gap > 0)) continue;
        const lo = sstep(0.006, 0.03, gap) * (1 - sstep(0.045, 0.06, gap)) * (sleeve ? 0.6 : 1);
        if (lo <= 0) continue;
        out[v] = lo;
        if (!sleeve) {
          hits.set(own, (hits.get(own) || 0) + 1);
          const k = sec[v];
          if (y > hemTop[k]) hemTop[k] = y;
          hemL[k] += lo; hemN[k]++;
        }
      }
      // up from each hem: the same piece of cloth easing to none 20 cm above
      for (let k = 0; k < SEC; k++) if (hemN[k]) hemL[k] /= hemN[k];
      for (let v = 0; v < n; v++) {
        const k = sec[v];
        if (k < 0 || !hemN[k] || (hits.get(cp[v]) || 0) < 8) continue;
        const y = P[v * 3 + 1];
        const up = y > hemTop[k] ? hemL[k] * (1 - sstep(0, 0.2, y - hemTop[k])) : hemL[k];
        if (up > out[v]) out[v] = up;
      }
      // the lone hits of a piece of cloth with fewer than 8 (seams, buttons) dropped
      for (let v = 0; v < n; v++) if (out[v] && sec[v] >= 0 && (hits.get(cp[v]) || 0) < 8) out[v] = 0;
      return out;
    }

    const GLSL_PARS = `
      #define HF_CROWD
      uniform sampler2D hfBones; uniform float hfTime;
      attribute vec4 hfAnim; // first row, frames, frames per second, time offset (s)
      attribute vec4 hfAnimB; // (1.9) the clip faded out of: as hfAnim
      attribute vec4 hfFade;  // its rate, when the fade began (hfTime), how long it lasts (s; 0: no fade); w: the rate now
      #define hfRate hfFade.w
      attribute vec4 hfPose;  // (1.10) look yaw, pitch (radians); the ground's rise per metre along the person's x, z
      uniform float hfRole[HF_NB];
      #ifndef USE_SKINNING
      attribute vec4 skinIndex; attribute vec4 skinWeight;
      #endif
      mat4 hfBone(int row, float j) {
        int c = int(j) * 4;
        return mat4(texelFetch(hfBones, ivec2(c, row), 0), texelFetch(hfBones, ivec2(c + 1, row), 0),
                    texelFetch(hfBones, ivec2(c + 2, row), 0), texelFetch(hfBones, ivec2(c + 3, row), 0));
      }
      // (1.10) the look and the ground, per bone on top of the baked pose (only for people given one: hfPose not zero)
      vec4 hfX(int row, int k) { return texelFetch(hfBones, ivec2(HF_X + k, row), 0); }
      mat4 hfAbout(vec3 p, mat3 R) { return mat4(vec4(R[0], 0.0), vec4(R[1], 0.0), vec4(R[2], 0.0), vec4(p - R * p, 1.0)); }
      mat3 hfYP(float y, float p) {
        float cy = cos(y), sy = sin(y), cp = cos(p), sp = sin(p);
        return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp);
      }
      mat3 hfTiltOf(vec3 n, float w) {
        vec3 ax = vec3(n.z, 0.0, -n.x); float s = length(ax);
        if (s < 1e-4 || w < 0.01) return mat3(1.0);
        ax /= s; float a = asin(min(s, 1.0)) * w, c = cos(a), si = sin(a), t = 1.0 - c;
        return mat3(t * ax.x * ax.x + c, t * ax.x * ax.y + si * ax.z, t * ax.x * ax.z - si * ax.y,
                    t * ax.x * ax.y - si * ax.z, t * ax.y * ax.y + c, t * ax.y * ax.z + si * ax.x,
                    t * ax.x * ax.z + si * ax.y, t * ax.y * ax.z - si * ax.x, t * ax.z * ax.z + c);
      }
      const float HF_YAW[5] = float[5](0.0, 0.1, 0.25, 0.55, 1.0);
      const float HF_PIT[5] = float[5](0.0, 0.0, 0.1, 0.45, 1.0);
      // (1.12) per person, worked out once at the top of main() from their distance to the camera: how much of the look
      // and the ground applies (hfW: 1 near, easing to 0 between hfFar.x and .y m; none of it worked out past that), of
      // their own walk (hfSt: hfFarS), of the sway (hfSw: hfFar.z to .w), how far into stepping (hfQ: 0 to 1 from
      // hfStep.x m to a fifth further; hfStep.x 0: never), and their walk (hfPer, two texels a person by gl_InstanceID:
      // hfS0 = arm swing and bob over the clip's (times 1 + these), lean, neck forward; hfS1 = chin, shoulders rolled
      // forward, raised, arms held out; radians)
      uniform sampler2D hfPer; uniform sampler2D hfLoose; uniform vec3 hfEye; uniform vec4 hfFar; uniform vec4 hfStep;
      uniform vec2 hfFarS; // their own walk: full to x m, none past y
      uniform float hfCullR;
      float hfW, hfSw, hfSt, hfQ; vec4 hfS0, hfS1;
      // (1.14, 1.16) a hash per person (gl_InstanceID) for the weight shifts and the glances
      uint hfHash(uint x) { x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
      float hfU(uint x) { return float(hfHash(x) >> 8u) / 16777216.0; }
      // (1.16) the look as it stands: the game's (hfPose.xy) or, given none, a glance about now and then (hfGl): people at
      // ease in a clip that allows it (texel 10's z) look aside every 6 to 14 s for 1 to 3.5 s, 15 to 45 degrees, a
      // little up or down, each on their own clock
      vec2 hfGl, hfLk;
      void hfGlance() {
        hfGl = vec2(0.0);
        #ifdef HF_LIFE
        if (hfW <= 0.0 || hfPose.x != 0.0 || hfPose.y != 0.0) return;
        float a = hfX(int(hfAnim.x), 10).z;
        float k = hfFade.z > 0.0 ? clamp((hfTime - hfFade.y) / hfFade.z, 0.0, 1.0) : 1.0;
        if (k < 1.0) a = mix(hfX(int(hfAnimB.x), 10).z, a, k * k * (3.0 - 2.0 * k));
        if (a <= 0.0) return;
        uint u = uint(gl_InstanceID);
        float per = 6.0 + 8.0 * hfU(u * 5u + 11u), T = hfTime / per + hfU(u * 5u + 12u) * 9.0, i = floor(T), f = (T - i) * per;
        uint c = uint(i);
        float hold = 1.0 + 2.5 * hfU(u * 13u + c * 7u + 3u);
        float w = smoothstep(0.0, 0.6, f) * (1.0 - smoothstep(hold + 0.6, hold + 1.2, f));
        float yw = hfU(u * 17u + c * 11u + 5u) * 2.0 - 1.0;
        yw = sign(yw) * (0.26 + 0.52 * abs(yw));
        float pt = (hfU(u * 19u + c * 3u + 9u) - 0.45) * 0.3;
        hfGl = vec2(yw, pt) * (w * a * hfW);
        #endif
      }
      void hfInit() {
        #ifdef USE_INSTANCING
        float d = distance((modelMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 1.0)).xyz, hfEye);
        #else
        float d = distance((modelMatrix * vec4(0.0, 1.0, 0.0, 1.0)).xyz, hfEye);
        #endif
        hfW = 1.0 - smoothstep(hfFar.x, hfFar.y, d);
        hfSw = hfStep.w * (1.0 - smoothstep(hfFar.z, hfFar.w, d));
        hfQ = hfStep.x > 0.0 ? smoothstep(hfStep.x, hfStep.x * 1.2, d) : 0.0;
        hfSt = hfStep.z * (1.0 - smoothstep(hfFarS.x, hfFarS.y, d));
        hfGlance(); hfLk = hfPose.xy + hfGl;
        hfS0 = vec4(0.0); hfS1 = vec4(0.0);
        if (hfSt > 0.0) {
          int k = gl_InstanceID * 2;
          hfS0 = texelFetch(hfPer, ivec2(k % 1024, k / 1024), 0); hfS1 = texelFetch(hfPer, ivec2((k + 1) % 1024, (k + 1) / 1024), 0);
        }
      }
      // (1.12) turns about x, y and z by small angles (a person's own walk: a few degrees, under 0.5 rad), without the trig
      vec2 hfCS(float a) { float q = a * a; return vec2(1.0 - q * (0.5 - q / 24.0), a * (1.0 - q / 6.0)); }
      mat3 hfRX(float a) { vec2 e = hfCS(a); return mat3(1.0, 0.0, 0.0, 0.0, e.x, e.y, 0.0, -e.y, e.x); }
      mat3 hfRY(float a) { vec2 e = hfCS(a); return mat3(e.x, 0.0, -e.y, 0.0, 1.0, 0.0, e.y, 0.0, e.x); }
      mat3 hfRZ(float a) { vec2 e = hfCS(a); return mat3(e.x, e.y, 0.0, -e.y, e.x, 0.0, 0.0, 0.0, 1.0); }
      // (1.12) the extra texels between the two baked rows either side of now (hfSkin2 sets them)
      int hfRa, hfRb; float hfKk;
      vec4 hfXi(int k) { vec4 a = hfX(hfRa, k); return hfKk > 0.0 ? mix(a, hfX(hfRb, k), hfKk) : a; }
      // rv: the bone's part (hfRole); sw: how much of the person's own walk (0 off a walk or run); arms: theirs to change.
      // Built as a 3x3 turn R and a shift T (each turn about pivot p after it: R = R R2, T += R (p - R2 p))
      mat4 hfAdj(int row, float rv, float db, float dl, float dr, vec4 aL, vec4 aR, vec3 n, float st, float sw, bool arms, float bob) {
        int ri = int(rv + 0.5), r = ri - (ri / 16) * 16, arm = ri / 16;
        mat3 R = mat3(1.0); vec3 T = vec3(0.0), p; mat3 Q;
        bool look = hfLk.x != 0.0 || hfLk.y != 0.0;
        if (r >= 1 && r <= 4 && (look || sw > 0.0)) {
          for (int k = 1; k <= 4; k++) {
            if (k > r) break;
            // (1.12) their lean at spine_02, the neck carried forward at neck_01 and the head mostly back up, plus the chin
            float own = k == 1 ? hfS0.z : k == 3 ? hfS0.w : k == 4 ? hfS1.x - 0.7 * hfS0.w : 0.0;
            float pt = (HF_PIT[k] - HF_PIT[k - 1]) * hfLk.y * hfW + own * sw;
            p = hfXi(1 + k).xyz; Q = look ? hfYP((HF_YAW[k] - HF_YAW[k - 1]) * hfLk.x * hfW, pt) : hfRX(pt);
            T += R * (p - Q * p); R = R * Q;
          }
        }
        if (arm > 0 && sw > 0.0 && arms) {
          // (1.12) the shoulders rolled forward and raised (each clavicle), the arm held out and its swing scaled (upper arm)
          bool L = arm <= 2; float sg = L ? 1.0 : -1.0;
          p = hfXi(L ? 6 : 7).xyz; Q = hfRY(-sg * hfS1.y * sw) * hfRZ(sg * hfS1.z * sw);
          T += R * (p - Q * p); R = R * Q;
          if (arm == 2 || arm == 4) {
            vec4 u = hfXi(L ? 8 : 9);
            p = u.xyz; Q = hfRX(-hfS0.x * u.w * sw) * hfRZ(sg * hfS1.w * sw);
            T += R * (p - Q * p); R = R * Q;
          }
        }
        float dy = db;
        if (r >= 5) {
          bool L = r <= 7; int s = L ? r - 4 : r - 7;
          float d = (L ? dl : dr) - db;
          dy += d * (s == 1 ? 0.35 : s == 2 ? 0.85 : 1.0);
          if (s == 3) { vec4 a = L ? aL : aR; R = hfTiltOf(n, a.w * st); T = a.xyz - R * a.xyz; }
        } else if (r >= 1 || arm > 0) dy += hfS0.y * bob * sw;
        T.y += dy;
        return mat4(vec4(R[0], 0.0), vec4(R[1], 0.0), vec4(R[2], 0.0), vec4(T, 1.0));
      }
      // (1.12) the skin matrix between baked rows ra and rb (k of the way): each influence's bone blended between the two,
      // then the look, the ground and the person's own walk on top, worked out once for each part a vertex hangs from
      // (most hang from one) and not at all for influences of no weight
      mat4 hfSkin2(int ra, int rb, float k) {
        hfRa = ra; hfRb = rb; hfKk = k;
        float sw = 0.0, bob = 0.0; bool arms = false, adj = false;
        vec4 aL = vec4(0.0), aR = vec4(0.0); vec3 n = vec3(0.0, 1.0, 0.0);
        float db = 0.0, dl = 0.0, dr = 0.0, st = 0.0;
        if (hfW > 0.0 || hfSt > 0.0) {
          if (hfSt > 0.0) {
            vec4 lo = hfX(ra, 6);
            if (lo.w > 0.5) { sw = hfSt; arms = lo.w < 1.5; bob = hfXi(7).w; }
            // (1.16) standing still on both feet, their own carriage too (the lean, neck, chin, shoulders and arms; no swing)
            else if (hfX(ra, 10).y > 0.5) { sw = hfSt * 0.8; arms = true; bob = 0.0; }
          }
          adj = (hfW > 0.0 && (hfPose != vec4(0.0) || hfGl != vec2(0.0))) || sw > 0.0;
          if (hfW > 0.0 && (hfPose.z != 0.0 || hfPose.w != 0.0)) {
            aL = hfXi(0); aR = hfXi(1); st = hfXi(2).w * hfW;
            dl = clamp(dot(hfPose.zw, aL.xz), -0.25, 0.25) * st; dr = clamp(dot(hfPose.zw, aR.xz), -0.25, 0.25) * st;
            db = min(dl, dr); n = normalize(vec3(-hfPose.z, 1.0, -hfPose.w));
          }
        }
        mat4 M = mat4(0.0), A = mat4(1.0), B; float last = -1.0, rv;
        // written out four times (a loop indexing skinWeight[j] ran a third slower in SwiftShader)
        #define HF_INF(W, J) if (W > 0.0) { B = hfBone(ra, J); if (k > 0.0) B = B * (1.0 - k) + hfBone(rb, J) * k; if (adj) { rv = hfRole[int(J)]; if (rv != last) { A = hfAdj(ra, rv, db, dl, dr, aL, aR, n, st, sw, arms, bob); last = rv; } B = A * B; } M += W * B; }
        HF_INF(skinWeight.x, skinIndex.x) HF_INF(skinWeight.y, skinIndex.y) HF_INF(skinWeight.z, skinIndex.z) HF_INF(skinWeight.w, skinIndex.w)
        #undef HF_INF
        return M;
      }
      mat4 hfSkin(int row) { return hfSkin2(row, row, 0.0); }
    `;
    // the skin matrix, blended between the two baked frames either side of now; worked out once at the top of main()
    const GLSL_SKIN = `
      mat4 hfM;
      mat4 hfMatOf(vec4 an, float rt) {
        float hfF = (hfTime * rt + an.w) * an.z;
        // (1.12) far away: held on a baked row hfStep.y rows at a time, nothing blended (eased into over a fifth further
        // than hfStep.x, so it does not jump at the boundary)
        // (1.15) smooth (hfStep.y < 0, the default): the held rows blended into each other, so the far walk is the coarse
        // frames played smoothly rather than in jerks
        if (hfQ > 0.5 && hfStep.y < 0.0) {
          float hfSt2 = -hfStep.y, hfR = floor(hfF / hfSt2) * hfSt2;
          return hfSkin2(int(an.x + mod(hfR, an.y)), int(an.x + mod(hfR + hfSt2, an.y)), (hfF - hfR) / hfSt2);
        }
        if (hfQ > 0.0 && hfStep.y > 0.0) hfF = mix(hfF, floor(hfF / hfStep.y) * hfStep.y, hfQ);
        float hfI = floor(hfF);
        float hfK = hfF - hfI;
        int hfA = int(an.x + mod(hfI, an.y));
        int hfB = int(an.x + mod(hfI + 1.0, an.y));
        return hfSkin2(hfA, hfB, hfK);
      }
      mat4 hfMat() {
        mat4 m = hfMatOf(hfAnim, hfRate);
        // a change of clip eased over hfFade.z seconds (the same for every vertex of a person: no divergence)
        float k = hfFade.z > 0.0 ? clamp((hfTime - hfFade.y) / hfFade.z, 0.0, 1.0) : 1.0;
        if (k < 1.0) { k = k * k * (3.0 - 2.0 * k); m = hfMatOf(hfAnimB, hfFade.x) * (1.0 - k) + m * k; }
        return m;
      }
      #ifdef HF_SWAY
      // (1.12) how the baked pose moved a vertex over the last lag seconds of clip an (played at rt): where it was less
      // where it is (one bone at a time, so the code stays small: only crowds with something loose have it at all)
      vec3 hfLagOf(vec4 an, float rt, float lag, vec3 p0) {
        float f1 = (hfTime * rt + an.w) * an.z, f0 = f1 - lag * rt * an.z;
        float i0 = floor(f0), k0 = f0 - i0, i1 = floor(f1), k1 = f1 - i1;
        int a0 = int(an.x + mod(i0, an.y)), b0 = int(an.x + mod(i0 + 1.0, an.y)), a1 = int(an.x + mod(i1, an.y)), b1 = int(an.x + mod(i1 + 1.0, an.y));
        vec4 p = vec4(p0, 1.0); vec3 d = vec3(0.0);
        for (int j = 0; j < 4; j++) {
          float w = skinWeight[j];
          if (w <= 0.0) continue;
          float b = skinIndex[j];
          d += w * ((hfBone(a0, b) * p).xyz * (1.0 - k0) + (hfBone(b0, b) * p).xyz * k0 - (hfBone(a1, b) * p).xyz * (1.0 - k1) - (hfBone(b1, b) * p).xyz * k1);
        }
        return d;
      }
      // (1.12) loose parts (hfLoose by gl_VertexID: x how loose, y hair rather than cloth) follow where the body put them
      // a moment ago (hair 0.12 s, cloth 0.08 s), trail back and lift a little with the person's speed (the clip's
      // ground speed times its rate, m/s) and flutter with it
      vec3 hfSway(vec3 p0, vec2 lv) {
        float l = lv.x * hfSw, hair = lv.y, lag = mix(0.08, 0.12, hair);
        vec3 d = hfLagOf(hfAnim, hfRate, lag, p0);
        float k = hfFade.z > 0.0 ? clamp((hfTime - hfFade.y) / hfFade.z, 0.0, 1.0) : 1.0;
        if (k < 1.0) { k = k * k * (3.0 - 2.0 * k); d = mix(hfLagOf(hfAnimB, hfFade.x, lag, p0), d, k); }
        float sp = min(abs(hfRate) * hfX(int(hfAnim.x), 10).x, 6.0);
        float ph = dot(p0, vec3(11.0, 7.0, 5.0)) + float(gl_InstanceID) * 1.7;
        vec3 trail = vec3(0.0, mix(0.1, 0.25, hair), -1.0) * sp * mix(0.006, 0.01, hair);
        vec3 flutter = vec3(sin(hfTime * 11.0 + ph), 0.0, cos(hfTime * 9.0 + ph * 1.3)) * 0.003 * min(sp, 4.0);
        #if defined(HF_LOOSE14) && defined(USE_INSTANCING)
        // (1.14) the wind (forge.wind, world m/s) in the person's own frame, in gusts
        mat3 hfMI = mat3(modelMatrix) * mat3(instanceMatrix);
        vec3 wl = transpose(hfMI) * hfWind / max(dot(hfMI[0], hfMI[0]), 1e-4);
        flutter += wl * mix(0.005, 0.007, hair) * (0.75 + 0.25 * sin(hfTime * 1.3 + ph * 0.05)) + vec3(sin(hfTime * 7.0 + ph), 0.0, 0.0) * 0.0012 * min(length(hfWind), 8.0);
        #endif
        return l * (0.85 * d + trail + flutter);
      }
      #endif
      #ifdef HF_SHIFT
      // (1.14) the weight shifts of people standing still (their clip stands: texel 10's y), as heroes': every 9 to 17 s
      // (per person) over a second or two from one hip to the other (now and then to the middle), 2.8 cm at the hips,
      // the feet kept, less of it up the chest. The same hash in the runtime (shiftOf) starts a close-up where it was.
      float hfSide(uint u, uint i) {
        float a = hfU(u * 7919u + i * 31u);
        float m = a < 0.2 ? 0.15 * (a * 10.0 - 1.0) : 0.55 + 0.45 * (a - 0.2) / 0.8;
        return (i % 2u == 0u ? 1.0 : -1.0) * m;
      }
      float hfShiftAt(uint u, float tm) {
        float per = 9.0 + 8.0 * hfU(u * 3u + 1u), T = tm / per + hfU(u * 3u + 2u) * 7.0, i = floor(T);
        uint k = uint(i);
        return mix(hfSide(u, k), hfSide(u, k + 1u), smoothstep(0.86, 1.0, T - i));
      }
      uniform vec2 hfShY; // the ankles' and hips' height at rest
      vec3 hfShift(vec3 p0) {
        float a = hfX(int(hfAnim.x), 10).y;
        float k = hfFade.z > 0.0 ? clamp((hfTime - hfFade.y) / hfFade.z, 0.0, 1.0) : 1.0;
        if (k < 1.0) a = mix(hfX(int(hfAnimB.x), 10).y, a, k * k * (3.0 - 2.0 * k));
        a *= hfW;
        if (a <= 0.0) return vec3(0.0);
        float y = p0.y, g = y < hfShY.y ? clamp((y - hfShY.x) / (hfShY.y - hfShY.x), 0.0, 1.0) : 1.0 - 0.35 * clamp((y - hfShY.y) / 0.5, 0.0, 1.0);
        float s = hfShiftAt(uint(gl_InstanceID), hfTime) * a;
        return vec3(0.028 * s * g, -0.004 * abs(s) * g, 0.0);
      }
      #endif
    `;

    /* (1.18) people out of view cost next to nothing: three never culls an InstancedMesh by its instances, so a
       stadium's crowd was skinned whole in every pass (the view, each shadow map) wherever the camera looked. Here
       each person is tried against the pass's own camera first thing in the vertex shader (a sphere of hfCullR metres
       round their middle, wide enough for a lying person, a step aside and the sway) and, outside it, none of the
       bone texture is read: the vertex is put outside the clip volume and that is all. Works as it is for people the
       game moves, for perspective and orthographic (shadow) cameras and for VR's off-centre ones.
       crowd(id, { cull: false }) none, { cull: metres } another radius. */
    const HF_CULL = `
  if (hfCullR > 0.0) {
    float hfCs = length(instanceMatrix[1].xyz);
    vec4 hfCv = modelViewMatrix * vec4(instanceMatrix[3].xyz + instanceMatrix[1].xyz * 0.9, 1.0);
    vec4 hfCc = projectionMatrix * hfCv;
    float hfCp = abs(projectionMatrix[2][3]);   // 1 perspective, 0 orthographic
    float hfCr = hfCullR * hfCs * length(modelViewMatrix[0].xyz);
    if (hfCs == 0.0 || hfCv.z > hfCr || abs(hfCc.x) > hfCc.w + hfCr * (abs(projectionMatrix[0][0]) + abs(projectionMatrix[2][0]) + hfCp)
      || abs(hfCc.y) > hfCc.w + hfCr * (abs(projectionMatrix[1][1]) + abs(projectionMatrix[2][1]) + hfCp)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  }
`;
    function patch(mat, U) {
      const prev = mat.onBeforeCompile;
      mat.onBeforeCompile = function (sh, r) {
        if (prev) prev.call(this, sh, r);
        sh.uniforms.hfBones = U.hfBones;
        sh.uniforms.hfTime = U.hfTime;
        sh.uniforms.hfRole = U.hfRole;
        ['hfPer', 'hfLoose', 'hfEye', 'hfFar', 'hfFarS', 'hfStep', 'hfCullR'].forEach((k) => { sh.uniforms[k] = U[k]; });
        // (1.14) the wind on loose clothes, kept off what they cover (not in shadows: no normal there); the weight shifts
        const l14 = U.sway && U.loose14, nrm = l14 && !this.isMeshDepthMaterial && !this.isMeshDistanceMaterial;
        if (l14) sh.uniforms.hfWind = U.hfWind;
        if (U.shift) sh.uniforms.hfShY = U.hfShY;
        const pre = (l14 ? '#define HF_LOOSE14\nuniform vec3 hfWind;\n' : '') + (U.shift ? '#define HF_SHIFT\n' : '') + (U.life ? '#define HF_LIFE\n' : '');
        const swayAdd = nrm ? '{ vec3 hfD = hfSway(hfP0, hfLv.xy); float hfI = dot(hfD, objectNormal); if (hfI < 0.0 && hfLv.y < 0.5) hfD -= 0.8 * hfI * objectNormal; transformed += hfD; }' : 'transformed += hfSway(hfP0, hfLv.xy);';
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\n#define HF_NB ' + U.nb + '\n#define HF_X ' + U.X + '\n' + (U.sway ? '#define HF_SWAY\n' : '') + pre + GLSL_PARS + GLSL_SKIN)
          .replace(/void\s+main\s*\(\s*\)\s*\{/, 'void main() {\n' + HF_CULL + '  hfInit();\n  hfM = hfMat();')
          .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mat3(hfM) * objectNormal);')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 hfP0 = transformed;\ntransformed = (hfM * vec4(transformed, 1.0)).xyz;\n' +
            '#ifdef HF_SWAY\nif (hfSw > 0.0) { vec4 hfLv = texelFetch(hfLoose, ivec2(gl_VertexID % 1024, gl_VertexID / 1024), 0); if (hfLv.x > 0.0) ' + swayAdd + ' }\n#endif' +
            '\n#ifdef HF_SHIFT\nif (hfW > 0.0) transformed += hfShift(hfP0);\n#endif');
      };
      const key = mat.customProgramCacheKey;
      mat.customProgramCacheKey = function () { return 'hf4_' + U.nb + (U.sway ? 's' : '') + (U.sway && U.loose14 ? 'w' : '') + (U.shift ? 'h' : '') + (U.life ? 'g' : '') + (key ? key.call(this) : ''); };
      return mat;
    }

    async function crowd(id, o) {
      o = o || {};
      const t = await type(id);
      const names = o.clips || Object.keys(info);
      const fps = o.fps || 15;
      t.bakes = t.bakes || {};
      // (1.16) variety: each idle pool's other loops (POOLS) for a pool's first clip asked for, the fidgets beside an idle,
      // and (o.clips given) every clip that can be mirrored mirrored, for o.mirror of the people (0.5; 0 none)
      const pools = o.pools === false ? null : Object.assign({}, POOLS, typeof o.pools === 'object' ? o.pools : null);
      const poolOf = {}, bakeN = names.slice();
      const addN = (n) => { if (bakeN.indexOf(n) < 0) bakeN.push(n); };
      const isLoop = (n) => !info[n] || info[n].loop !== false;
      if (pools) names.forEach((n) => {
        const P = pools[n];
        if (!P || !rawOfName(n)) return;
        const v = [n].concat(P.filter((x) => x !== n && rawOfName(x) && isLoop(x)));
        if (v.length < 2) return;
        poolOf[n] = v; v.forEach(addN);
      });
      const fidgets = pools && poolOf.idle && o.fidget !== false ? FIDGETS.filter((n) => rawOfName(n)) : [];
      fidgets.forEach(addN);
      const share = o.mirror === undefined ? (o.clips ? 0.5 : 0) : +o.mirror || 0;
      // { fpsK: { clip: k } }: slow clips baked at k of the frame rate (a stander's needs no 15 a second), never mirrored
      if (share > 0) bakeN.slice().forEach((n) => { if (o.fpsK && o.fpsK[n]) return; const m = mirrorOf(n); if (m) addN(m); });
      // (1.14) the hands and soles baked in unless { hands: false } / { feet: false }
      const F = { hands: o.hands !== false, feet: o.feet !== false, fpsK: Object.assign({}, o.fpsK) };
      const bk = bakeN.join(',') + '@' + fps + (F.hands ? '+h' : '') + (F.feet ? '+f' : '');
      // (1.17) phones: crowd(id, { phones }) (the share of people who use one now and then: 1 by default, 0 or false
      // none; children under 10 never): the walks, idle and sit asked for (PHONE_FROM; a pool's other clips go by its
      // first) get their phone variants baked too (the long standing and seated ones at a quarter of the frame rate), and the
      // people take a phone out by themselves (phOn: per person, from p.seed, how often and for how long, texting or a
      // call), the variant of what they play faded in in step and the phone fading into the hand
      const pAge = ((lib.people || []).find((x) => x.id === id) || {}).age;
      const phShare = o.phones === false || (pAge > 0 && pAge < 10) ? 0 : o.phones === undefined || o.phones === true ? 1 : Math.max(0, Math.min(1, +o.phones || 0));
      const phVar = {};
      if (phShare > 0) {
        const head = {};
        Object.keys(poolOf).forEach((k) => poolOf[k].forEach((x) => { if (!head[x]) head[x] = k; }));
        bakeN.slice().forEach((n) => {
          const b = n.replace(/~m$/, ''), src = PHONE_FROM.test(b) ? b : head[b] && PHONE_FROM.test(head[b]) ? head[b] : null;
          if (!src || !rawOfName(src) || !isLoop(n)) return;
          const v = {};
          PHONE_MODES.forEach((m) => { const pn = phoneOf(src, m); if (pn) { addN(pn); v[m] = pn; if (rawOfName(pn).duration > 3) F.fpsK[pn] = 0.25; } });
          if (v.text || v.call) phVar[n] = v;
        });
      }
      const phAny = Object.keys(phVar).length > 0;
      const B = t.bakes[bk + (phAny ? '+p' : '')] || (t.bakes[bk + (phAny ? '+p' : '')] = bake(t, bakeN, fps, F));
      const max = o.max || 256;
      const lod = o.lod || 'md';
      const geo = t.lods[lod].clone();
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      const animB = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      // (1.10) the playback rate rides in hfFade's w, as WebGL allows a mesh only 16 attributes (games add their own)
      const fadeA = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).map((v, k) => (k % 4 === 3 ? 1 : 0)), 4);
      const rate = { getX: (i) => fadeA.getW(i), setX: (i, v) => fadeA.setW(i, v) };
      geo.setAttribute('hfAnim', anim);
      geo.setAttribute('hfAnimB', animB);
      geo.setAttribute('hfFade', fadeA);
      const pose = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      geo.setAttribute('hfPose', pose);
      // (1.12) each person's own way of walking: two texels a person (by gl_InstanceID), 1024 a row
      const perRows = Math.max(1, Math.ceil(max * 2 / 1024)), per = new Float32Array(1024 * perRows * 4);
      const perTex = new THREE.DataTexture(per, 1024, perRows, THREE.RGBAFormat, THREE.FloatType);
      perTex.magFilter = perTex.minFilter = THREE.NearestFilter; perTex.generateMipmaps = false; perTex.flipY = false; perTex.needsUpdate = true;
      const LO = looseOf(t, lod, B, { shirts: o.loose !== false });
      const U = { hfBones: { value: B.tex }, hfTime: { value: 0 }, hfRole: { value: B.role }, nb: B.nb, X: B.X,
        hfPer: { value: perTex }, hfLoose: { value: LO.tex }, hfEye: { value: new THREE.Vector3() }, hfFar: { value: new THREE.Vector4() }, hfFarS: { value: new THREE.Vector2() }, hfStep: { value: new THREE.Vector4() },
        hfCullR: { value: o.cull === false ? 0 : +o.cull > 0 ? +o.cull : 2.6 } };   // (1.18) see HF_CULL
      U.sway = o.sway !== false && LO.any; // (1.12) the sway's code only in crowds with something loose
      // (1.14) loose tops and the wind ({ loose: false }: as 1.13); the weight shifts of standers ({ shift: false })
      U.loose14 = o.loose !== false; U.hfWind = { value: WIND };
      U.shift = o.shift !== false;
      U.life = o.glance !== false;   // (1.16) glances about ({ glance: false }: none)
      U.hfShY = { value: new THREE.Vector2(0.09 * B.rest.hip, B.rest.hip) };
      const mat = patch(o.material || material(t), U);
      const mesh = new THREE.InstancedMesh(geo, mat, max);
      mesh.name = 'forge_crowd_' + id;
      mesh.frustumCulled = false;
      mesh.castShadow = !!o.castShadow;
      mesh.receiveShadow = !!o.receiveShadow;
      if (mesh.castShadow) mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t.tex, alphaTest: 0.5 }), U);
      mesh.count = 0;
      // (1.17) the phones: one more instanced mesh (one more draw call), its people the crowd's (the same instance
      // matrices and clip attributes), rigid on the right hand through the crowd's own skinning (so the look, the ground
      // and each person's own carriage move it with the hand); hfPh per person: holding one now (x) and before the last
      // change of clip (y), the phone growing in or out of the hand over the clip's fade
      let phA = null, phM = null;
      if (phAny) {
        const r0 = rig(t), hb = r0.bones.findIndex((b) => b.name === 'hand_r'), mb = r0.bones.find((b) => b.name === 'middle_01_r');
        if (hb >= 0) {
          const H = HOLDAT.phone, hl = mb ? mb.position.length() : 0.1;
          const xf = new THREE.Matrix4().fromArray(t.ibm, hb * 16).invert().multiply(new THREE.Matrix4().compose(
            new THREE.Vector3(H.p[0], H.p[1], H.p[2]).multiplyScalar(hl), new THREE.Quaternion(H.q[0], H.q[1], H.q[2], H.q[3]).normalize(), new THREE.Vector3(1, 1, 1)));
          const pg = phoneGeo(xf), nv = pg.attributes.position.count;
          pg.setAttribute('skinIndex', new THREE.Float32BufferAttribute(new Float32Array(nv * 4).map((v, k) => (k % 4 === 0 ? hb : 0)), 4));
          pg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(nv * 4).map((v, k) => (k % 4 === 0 ? 1 : 0)), 4));
          ['hfAnim', 'hfAnimB', 'hfFade', 'hfPose'].forEach((k) => pg.setAttribute(k, geo.attributes[k]));
          phA = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
          pg.setAttribute('hfPh', phA);
          const U2 = Object.assign({}, U, { sway: false, hfPC: { value: new THREE.Vector3().setFromMatrixPosition(xf) } });
          const pm = patch(phoneMat('c' + U.nb), U2), pb = pm.onBeforeCompile;
          pm.onBeforeCompile = function (sh, r) {
            pb.call(this, sh, r);
            sh.uniforms.hfPC = U2.hfPC;
            sh.vertexShader = 'attribute vec2 hfPh;\nuniform vec3 hfPC;\n' + sh.vertexShader.replace('vec3 hfP0 = transformed;',
              '{ float hfK2 = hfFade.z > 0.0 ? clamp((hfTime - hfFade.y) / hfFade.z, 0.0, 1.0) : 1.0; transformed = hfPC + (transformed - hfPC) * mix(hfPh.y, hfPh.x, hfK2 * hfK2 * (3.0 - 2.0 * hfK2)); }\nvec3 hfP0 = transformed;');
          };
          phM = new THREE.InstancedMesh(pg, pm, max);
          phM.instanceMatrix = mesh.instanceMatrix;
          phM.name = 'forge_phones_' + id;
          phM.frustumCulled = false;
          phM.count = 0;
          phM.onBeforeRender = function () { phM.count = mesh.count; };
          mesh.add(phM);
        }
      }
      // (1.12) where the camera is, for the far people's savings: the one drawing the crowd (not a shadow's), or the one
      // forge.update(dt, camera) is given
      let eyeOK = false;
      const prevBR = mesh.onBeforeRender;
      mesh.onBeforeRender = function (r, s, cam) {
        if (cam && cam.matrixWorld) { const e = cam.matrixWorld.elements; U.hfEye.value.set(e[12], e[13], e[14]); eyeOK = true; }
        if (prevBR) prevBR.apply(this, arguments);
      };
      // every instance starts white, so tint() works whenever it is first called
      if (o.tint !== false) { mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); }
      const slots = [];
      const free = [];
      const scales = new Float32Array(max).fill(1);
      const _c = new THREE.Color();
      const heads = new Float32Array(max);   // each person's heading, for the ground's slope in their own frame
      const at3 = new Float32Array(max * 3); // and where they stand, for look() (NaN x: placed by a matrix or tilted)
      const looks = new Map();               // person -> { at, max, y, p } while they look at something or ease back
      const eye = (t.height || 1.75) * 0.93; // eye height at scale 1 (m)
      const _li = new THREE.Matrix4(), _lv = new THREE.Vector3(), _fv = new THREE.Vector3(), tgM = new Map(), tgV = [];
      // (1.12) far away, less work (metres from the camera): the look and the ground ease out over far.adjust (past it
      // the shader skips them, look() is not eased and anim() cuts instead of fading), each person's own walk over
      // far.style, the sway over far.sway, and past far.step (0: never) the animation steps at far.fps (no blending
      // between baked frames)
      const far = { adjust: [30, 40], style: [15, 25], sway: [12, 20], step: 0, fps: 15 };
      const setFar = (f) => {
        Object.assign(far, f);
        const a0 = Math.min(far.adjust[0], 1e6), a1 = Math.min(Math.max(far.adjust[1], a0 + 0.01), 1e6 + 1);
        const s0 = Math.min(far.sway[0], 1e6), s1 = Math.min(Math.max(far.sway[1], s0 + 0.01), 1e6 + 1);
        U.hfFar.value.set(a0, a1, s0, s1);
        const w0 = Math.min(far.style[0], 1e6);
        U.hfFarS.value.set(w0, Math.min(Math.max(far.style[1], w0 + 0.01), 1e6 + 1));
        U.hfStep.value.x = far.step > 0 && isFinite(far.step) ? far.step : 0;
        U.hfStep.value.y = Math.max(1, Math.round(fps / (far.fps || fps))) * (far.smooth === false ? 1 : -1);   // (1.15) - : smooth
      };
      setFar(o.far || {});
      const styleK = o.style === undefined || o.style === true ? 1 : +o.style || 0;
      U.hfStep.value.z = styleK > 0 ? 1 : 0;
      U.hfStep.value.w = U.sway ? 1 : 0;
      const farOf = (i) => {
        // person i's distance from the camera, as the shader works it out (a metre up from their feet)
        if (!eyeOK) return 0;
        if (isNaN(at3[i * 3])) { matOf(i, _m); _fv.set(0, 1, 0).applyMatrix4(_m); }
        else _fv.set(at3[i * 3], at3[i * 3 + 1] + scales[i], at3[i * 3 + 2]);
        return _fv.applyMatrix4(mesh.matrixWorld).distanceTo(U.hfEye.value);
      };
      // (1.12) each person's own way of walking, from a seed (p.seed, a number or a string; else their slot): arm swing
      // and bob x 1 +- about a quarter and a third, a lean of +-2.5 degrees, the neck carried forward or back, the chin,
      // the shoulders rolled and raised, the arms held out, all within a few degrees (o.style scales them; 0 none)
      const seeds = new Array(max);
      const ST = STYLE_KEYS;
      const setStyle = (i, v) => { for (let k = 0; k < 8; k++) per[i * 8 + k] = v[k]; perTex.needsUpdate = true; };
      const _sv = new Float32Array(8);
      const styleOf = (i, seed) => { styleFor(id, seed, styleK, _sv); setStyle(i, _sv); };
      // the ground's rise per metre along person i's own x and z, from the crowd's ground(x, z) (or p.slope, world x, z)
      const G2v = [0, 0], G2 = (a, b) => { G2v[0] = a; G2v[1] = b; return G2v; };
      const slopeOf = (i, p, px, pz, ph) => {
        // a lean of a few degrees keeps it; lying or falling (over 20 degrees) does not
        if (p.ground === false || Math.abs(p.tilt || 0) > 0.35 || Math.abs(p.roll || 0) > 0.35 || p.matrix) return G2(0, 0);
        let gx, gz;
        if (p.slope) [gx, gz] = p.slope;
        else if (c.ground) {
          const x = px === undefined ? p.x || 0 : px, z = pz === undefined ? p.z || 0 : pz, d = 0.3 * (p.scale || 1);
          const h = (a, b) => { const y = c.ground(a, b); return typeof y === 'number' && isFinite(y) ? y : null; };
          const e = h(x + d, z), w = h(x - d, z), n = h(x, z + d), so = h(x, z - d);
          if (e === null || w === null || n === null || so === null) return G2(0, 0);
          gx = (e - w) / (2 * d); gz = (n - so) / (2 * d);
        } else return G2(0, 0);
        const hd = ph === undefined ? p.heading || 0 : ph, ch = Math.cos(hd), sh = Math.sin(hd);
        const lim = (v) => Math.max(-0.6, Math.min(0.6, v));
        // under 1 in 100 counts as flat (the shader's extra work skipped)
        const lx = lim(gx * ch - gz * sh), lz = lim(gx * sh + gz * ch);
        return Math.abs(lx) + Math.abs(lz) < 0.01 ? G2(0, 0) : G2(lx, lz);
      };
      // playback rate: speed as given (0 stands still), or pace (m/s) over the clip's ground speed for this person's size
      // (1.11) o.variety (0.07): a clip that goes nowhere (idle, talk, clap, sit...) and is given no speed, pace or
      // offset plays a little faster or slower per person (1 +- variety), so a crowd doesn't move in step
      const vary = o.variety === undefined ? 0.07 : o.variety;
      const rateOf = (i, name, p) => {
        if (p.pace !== undefined && info[name] && info[name].speed) return p.pace / (info[name].speed * (t.hip / refHip) * scales[i]);
        if (p.speed !== undefined) return p.speed;
        if (vary && p.offset === undefined && !p.restart && !(info[name] && info[name].speed)) {
          const h = Math.sin((i + 1) * 12.9898 + (id.length || 0) * 78.233) * 43758.5453;
          return 1 + vary * (2 * (h - Math.floor(h)) - 1);
        }
        return 1;
      };
      // (1.13) close-ups (forge.closeups) and making way (c.makeWay): nothing of either is made or done until used
      const useed = new Array(max);   // p.seed as the game gave it (close-ups and making way know people again by it)
      // (1.16) each person's variety, from their p.seed (else their slot): mirrored or not, which of a pool's clips, when
      // they fidget. asked: the clip the game asked for (clipOf), the person playing their own pick of it
      const asked = new Array(max);
      const h32 = (i, salt) => {
        const sd = useed[i] !== undefined ? useed[i] : i;
        let a = 0x811c9dc5 ^ salt;
        const str = typeof sd === 'string' ? sd : String(sd);
        for (let k = 0; k < str.length; k++) a = Math.imul(a ^ str.charCodeAt(k), 16777619);
        a ^= a >>> 15; a = Math.imul(a, 0x2c1b3c6d); a ^= a >>> 12; a = Math.imul(a, 0x297a2d39); a ^= a >>> 15;
        return (a >>> 0) / 4294967296;
      };
      const saltOf = (n) => { let a = 7; for (let k = 0; k < n.length; k++) a = Math.imul(a ^ n.charCodeAt(k), 31) | 0; return a; };
      const mirrored = (i) => share > 0 && h32(i, 0x5bd1e995) < share;
      // (1.17) whether person i has a phone out at time T (0 no, 1 texting, 2 a call): each their own habit (a cycle of
      // 40 s for the keenest to 3 minutes), in each cycle one spell of 8 to 50 s at a time of its own, a call about one
      // time in four; the same seed, the same spells
      const phCur = phA ? new Uint8Array(max) : null;
      const phOn = (i, T) => {
        if (!phCur || h32(i, 0x50484f4e) >= phShare) return 0;
        const per = 40 + 140 * h32(i, 0x48414254), T2 = T / per + 9 * h32(i, 0x50484f31), cy = Math.floor(T2), f = (T2 - cy) * per;
        const u = (k) => h32(i, (0x50480000 + Math.imul(cy, 0x9e3779b1) + k) | 0);
        const dur = Math.min(per * 0.8, 8 + 42 * u(1)), at = (per - dur) * u(2);
        return f >= at && f < at + dur ? (u(3) < 0.74 ? 1 : 2) : 0;
      };
      // what person i plays for a clip asked: their pick of it, its phone variant while they have a phone out
      const pickNow = (i, name) => {
        const n = pick(i, name);
        if (!phCur) return n;
        const m = phOn(i, U.hfTime.value), v = m && phVar[n];
        return (v && v[PHONE_MODES[m - 1]]) || n;
      };
      let phNext = 0;
      function phTick() {
        const now = U.hfTime.value;
        if (now < phNext) return;
        phNext = now + 0.25;
        for (let i = 0, n = mesh.count; i < n; i++) {
          if (!slots[i] || asked[i] === undefined || (fidEnd && fidEnd[i])) continue;
          const want = phOn(i, now);
          if (want === phCur[i]) continue;
          const nm = pickNow(i, asked[i]);
          if (nm === c.playing(i)) continue;
          play(i, nm, { fade: 0.5, offset: anim.getW(i), speed: W ? W.grate[i] : rate.getX(i) });
        }
      }
      const pick = (i, name) => {
        const v = poolOf[name];
        let n = v ? v[Math.floor(h32(i, saltOf(name)) * v.length) % v.length] : name;
        if (mirrored(i) && B.at[n + '~m']) n += '~m';
        return n;
      };
      // (1.16) fidgets: when person i next plays one (hfTime; 0 never) and when the one playing ends (0 none)
      const fidAt = fidgets.length ? new Float32Array(max) : null, fidEnd = fidgets.length ? new Float32Array(max) : null;
      const fidPlan = (i) => { if (fidAt) { fidEnd[i] = 0; fidAt[i] = asked[i] === 'idle' ? U.hfTime.value + 40 + 70 * Math.random() : 0; } };
      let hid = null, kept = null;    // people a close-up's hero draws meanwhile: their matrix kept here, the instance's 0
      const matOf = (i, m) => (hid && hid[i] ? m.fromArray(kept, i * 16) : mesh.getMatrixAt(i, m));
      const putM = (i, m) => { if (hid && hid[i]) m.toArray(kept, i * 16); else mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true; };
      const hide = (i) => {
        if (!hid) { hid = new Uint8Array(max); kept = new Float32Array(max * 16); }
        if (hid[i]) return;
        const a = mesh.instanceMatrix.array;
        for (let k = 0; k < 16; k++) { kept[i * 16 + k] = a[i * 16 + k]; a[i * 16 + k] = k === 15 ? 1 : 0; }
        hid[i] = 1; mesh.instanceMatrix.needsUpdate = true;
      };
      const unhide = (i) => {
        if (!hid || !hid[i]) return;
        const a = mesh.instanceMatrix.array;
        for (let k = 0; k < 16; k++) a[i * 16 + k] = kept[i * 16 + k];
        hid[i] = 0; mesh.instanceMatrix.needsUpdate = true;
      };
      const hk = { add: null, remove: null, clear: null, dispose: null }; // a close-up set's hooks
      const byStart = {};
      Object.keys(B.at).forEach((n) => { byStart[B.at[n].start] = n; });
      // (1.13) making way: obstacles (W.obs: { of, only, radius, ease, look }), resolved each frame into up to 8 points
      // (W.pts, in the crowd's own space, with their velocity), and up to 64 people at a time stepping aside (W.recs: each
      // their slot, or their p.seed while a game that repacks its crowd re-adds them). raw: where the game placed each
      // person (x, y, z, heading, scale, tilt, roll, ground off, slope x, z), the offset going on top in place().
      const WAY = { radius: 1.2, ease: 3, look: true };
      let W = null;
      const _wi = new THREE.Matrix4(), _wv = new THREE.Vector3(), _wq = new THREE.Quaternion(), _we = new THREE.Euler();
      const way = () => {
        if (W) return W;
        const recs = [], pts = [];
        for (let k = 0; k < 64; k++) recs.push({ used: false, slot: -1, seed: undefined, orphan: 0, lat: 0, lag: 0, back: 0, bx: 0, bz: 0,
          ox: 0, oz: 0, side: 0, dh: 0, k: 1, kk: 1, mode: 0, hold: 0, idle: 0, vx: 0, vz: 0, px: 0, pz: 0, pv: false, lk: null, L: null });
        for (let k = 0; k < 8; k++) pts.push({ w: new THREE.Vector3(), x: 0, z: 0, vx: 0, vz: 0, seen: false, e: null, R: 1.2, E: 3, look: true });
        W = { recs, pts, np: 0, used: 0, orphans: 0, obs: [], scanT: 0, rec: new Int16Array(max).fill(-1), raw: new Float32Array(max * 10),
          rawOK: new Uint8Array(max), grate: new Float32Array(max), sl: [0, 0],
          pp: { x: 0, y: 0, z: 0, heading: 0, scale: 1, tilt: 0, roll: 0, ground: undefined, slope: undefined } };
        // people placed before: from where they stand (not those placed by a matrix or tilted)
        for (let i = 0; i < mesh.count; i++) {
          W.grate[i] = rate.getX(i);
          if (!slots[i] || isNaN(at3[i * 3])) continue;
          const o = i * 10;
          W.raw[o] = at3[i * 3]; W.raw[o + 1] = at3[i * 3 + 1]; W.raw[o + 2] = at3[i * 3 + 2]; W.raw[o + 3] = heads[i]; W.raw[o + 4] = scales[i];
          W.raw[o + 8] = NaN; W.rawOK[i] = 1;
        }
        return W;
      };
      const wayStore = (i, p) => {
        const o = i * 10, R = W.raw;
        R[o] = p.x || 0; R[o + 1] = p.y || 0; R[o + 2] = p.z || 0; R[o + 3] = p.heading || 0; R[o + 4] = p.scale || 1;
        R[o + 5] = p.tilt || 0; R[o + 6] = p.roll || 0; R[o + 7] = p.ground === false ? 1 : 0;
        if (p.slope) { R[o + 8] = p.slope[0]; R[o + 9] = p.slope[1]; } else R[o + 8] = NaN;
        W.rawOK[i] = 1;
      };
      // place person i where the game put them plus their offset (and heading eased into the side step)
      const wayPut = (i, r) => {
        const o = i * 10, R = W.raw;
        const x0 = R[o], z0 = R[o + 2], x = x0 + r.ox, z = z0 + r.oz, hd = R[o + 3] + r.dh, sc = R[o + 4], tl = R[o + 5], rl = R[o + 6];
        let y = R[o + 1];
        if (c.ground && !R[o + 7] && (r.ox || r.oz)) {
          const a = c.ground(x0, z0), b = c.ground(x, z);
          if (typeof a === 'number' && typeof b === 'number' && isFinite(a) && isFinite(b)) y += b - a;
        }
        _wq.setFromAxisAngle(_up, hd);
        if (tl || rl) _wq.multiply(_q.setFromEuler(_we.set(tl, 0, rl, 'XYZ')));
        _p.set(x, y, z); _s.set(sc, sc, sc);
        _m.compose(_p, _wq, _s);
        putM(i, _m);
        scales[i] = sc; heads[i] = hd;
        at3[i * 3] = tl || rl ? NaN : x; at3[i * 3 + 1] = y; at3[i * 3 + 2] = z;
        const pp = W.pp;
        pp.scale = sc; pp.tilt = tl; pp.roll = rl; pp.ground = R[o + 7] ? false : undefined;
        if (isNaN(R[o + 8])) pp.slope = undefined; else { W.sl[0] = R[o + 8]; W.sl[1] = R[o + 9]; pp.slope = W.sl; }
        const g = slopeOf(i, pp, x, z, hd);
        if (g[0] !== pose.getZ(i) || g[1] !== pose.getW(i)) { pose.setZ(i, g[0]); pose.setW(i, g[1]); pose.needsUpdate = true; }
      };
      // a new playback factor for someone slowing to pass (their place in the clip kept)
      const wayRate = (i, r, k) => {
        r.k = k;
        const old = rate.getX(i), sp = W.grate[i] * k;
        if (Math.abs(old - sp) < 1e-4) return;
        anim.setW(i, anim.getW(i) + U.hfTime.value * (old - sp));
        rate.setX(i, sp);
        anim.needsUpdate = fadeA.needsUpdate = true;
      };
      const wayFree = (r, put) => {
        const i = r.slot;
        if (i >= 0) {
          if (r.lk) { const L = looks.get(i); if (L && L.at === r.lk) c.look(i, null, { ease: 3 }); }
          if (r.k !== 1) wayRate(i, r, 1);
          W.rec[i] = -1;
          if (put && W.rawOK[i]) { r.ox = r.oz = r.dh = 0; wayPut(i, r); }
        } else W.orphans--;
        r.used = false; r.slot = -1; r.lk = null; r.L = null; W.used--;
      };
      const wayAttach = (i) => {
        const rs = W.recs;
        for (let q = 0; q < rs.length; q++) {
          const r = rs[q];
          if (r.used) continue;
          r.used = true; r.slot = i; r.seed = useed[i]; r.orphan = 0; r.lat = r.lag = r.back = r.ox = r.oz = r.dh = 0;
          r.side = 0; r.k = r.kk = 1; r.mode = 0; r.hold = 0; r.idle = 0; r.pv = false; r.lk = null; r.L = null;
          W.rec[i] = q; W.used++;
          return r;
        }
        return null;
      };
      // a game that repacks its crowd: the one re-added with the same p.seed takes their record back
      const wayAdd = (i, p) => {
        W.rec[i] = -1; W.rawOK[i] = 0; W.grate[i] = 1;
        if (!W.orphans || !p || p.seed === undefined) return;
        const rs = W.recs;
        for (let q = 0; q < rs.length; q++) {
          const r = rs[q];
          if (r.used && r.slot < 0 && r.seed === p.seed) { r.slot = i; r.orphan = 0; W.rec[i] = q; W.orphans--; return; }
        }
      };
      const wayAt = (P, s, e, dt) => {
        if (s.isObject3D) s.getWorldPosition(P.w); else P.w.set(s.x || 0, s.y || 0, s.z || 0);
        _wv.copy(P.w).applyMatrix4(_wi);
        if (P.seen && P.e === e && dt > 0) {
          const vx = (_wv.x - P.x) / dt, vz = (_wv.z - P.z) / dt;
          if (vx * vx + vz * vz < 2500) { const k = ease(dt, 10); P.vx += (vx - P.vx) * k; P.vz += (vz - P.vz) * k; } else P.vx = P.vz = 0;
        } else if (!(P.seen && P.e === e)) P.vx = P.vz = 0;
        P.x = _wv.x; P.z = _wv.z; P.seen = true; P.e = e;
        P.R = e.radius !== undefined ? e.radius : WAY.radius; P.E = e.ease !== undefined ? e.ease : WAY.ease; P.look = e.look !== undefined ? e.look : WAY.look;
      };
      const wayLook = (i, r, P, on) => {
        if (on) {
          if (!P.look) return;
          const L = looks.get(i);
          if (L && L.at && L.at !== P.w) return;   // the game's own look comes first
          c.look(i, P.w, { ease: 3 });
          r.lk = P.w; r.L = looks.get(i) || null;
        } else if (r.lk) {
          const L = looks.get(i);
          if (L && L.at === r.lk) c.look(i, null, { ease: 3 });
          r.lk = null; r.L = null;
        }
      };
      const wayTick = (dt, camera) => {
        const pts = W.pts;
        mesh.updateMatrixWorld();
        _wi.copy(mesh.matrixWorld).invert();
        let np = 0;
        for (let q = 0; q < W.obs.length; q++) {
          const e = W.obs[q];
          let s = e.of;
          if (s === 'camera') s = camera && camera.isObject3D ? camera : eyeOK ? U.hfEye.value : null;
          else if (typeof s === 'function') s = s();
          if (!s) continue;
          if (Array.isArray(s)) { for (let k = 0; k < s.length && np < 8; k++) if (s[k]) wayAt(pts[np++], s[k], e, dt); }
          else if (np < 8) wayAt(pts[np++], s, e, dt);
        }
        for (let k = np; k < 8; k++) pts[k].seen = false;
        W.np = np;
        // who is near enough to matter: a few times a second
        W.scanT -= dt;
        if (W.scanT <= 0 && np) {
          W.scanT = 0.2;
          const n = mesh.count, R = W.raw;
          for (let i = 0; i < n && W.used < 64; i++) {
            if (!slots[i] || W.rec[i] >= 0 || !W.rawOK[i]) continue;
            const x = R[i * 10], z = R[i * 10 + 2];
            for (let k = 0; k < np; k++) {
              const P = pts[k];
              if (P.e.only >= 0 && P.e.only !== i) continue;
              const reach = P.R + 0.6 + 2.5 * (1.6 + Math.sqrt(P.vx * P.vx + P.vz * P.vz)), dx = x - P.x, dz = z - P.z;
              if (dx * dx + dz * dz < reach * reach) { wayAttach(i); break; }
            }
          }
        }
        if (!W.used) return;
        const rs = W.recs, R = W.raw, hipK = t.hip / refHip;
        for (let q = 0; q < rs.length; q++) {
          const r = rs[q];
          if (!r.used) continue;
          const i = r.slot;
          if (i < 0) { r.orphan += dt; if (r.orphan > 0.5) wayFree(r, false); continue; }
          if (!W.rawOK[i] || !slots[i]) { wayFree(r, false); continue; }
          const o = i * 10, x = R[o], z = R[o + 2], hd = R[o + 3];
          // how the game moves them (m/s, eased), or the clip's own pace
          const cn = byStart[anim.getX(i)], cs = (cn && info[cn] && info[cn].speed) || 0;
          if (r.pv && dt > 0) {
            const vx = (x - r.px) / dt, vz = (z - r.pz) / dt;
            if (vx * vx + vz * vz < 100) { const k = ease(dt, 8); r.vx += (vx - r.vx) * k; r.vz += (vz - r.vz) * k; }
          } else if (!r.pv) { const v = cs * hipK * scales[i] * W.grate[i]; r.vx = Math.sin(hd) * v; r.vz = Math.cos(hd) * v; }
          r.px = x; r.pz = z; r.pv = true;
          const sp = Math.sqrt(r.vx * r.vx + r.vz * r.vz);
          const walking = sp > 0.3 || (cs > 0 && W.grate[i] > 0.05);
          const v = sp > 0.3 ? sp : cs * hipK * scales[i] * W.grate[i];
          const dx = sp > 0.3 ? r.vx / sp : Math.sin(hd), dz = sp > 0.3 ? r.vz / sp : Math.cos(hd);
          // the nearest obstacle on their way (walking: where it will be nearest, from both their motions)
          let best = null, bd = 1e9, latc = 0, dist = 0, tcB = 0, rx = 0, rz = 0;
          for (let k = 0; k < W.np; k++) {
            const P = pts[k];
            if (P.e.only >= 0 && P.e.only !== i) continue;
            const ax = P.x - x, az = P.z - z;
            // (standing: from its motion alone)
            const vrx = P.vx - (walking ? dx * v : 0), vrz = P.vz - (walking ? dz * v : 0), vv = vrx * vrx + vrz * vrz;
            const tc = vv > 1e-4 ? clamp(-(ax * vrx + az * vrz) / vv, 0, 3) : 0;
            const cx = ax + vrx * tc, cz = az + vrz * tc;
            const dc = Math.sqrt(cx * cx + cz * cz);
            if (dc - P.R < bd) {
              bd = dc - P.R; best = P; tcB = tc; rx = ax; rz = az;
              latc = cx * dz - cz * dx; dist = Math.sqrt(ax * ax + az * az);
            }
          }
          const Rb = best ? best.R : WAY.radius, E = best ? best.E : WAY.ease;
          // walking: a step aside, the side away from it chosen once and kept, slowing to 80 % while passing
          let wantLat = 0, wantBack = 0;
          if (walking && best && bd < 0 && tcB < 2.5 && (tcB > 0 || dist < Rb)) {
            if (r.mode !== 1) {
              wayLook(i, r, best, true);
              r.mode = 1; r.side = latc > 0.05 ? -1 : latc < -0.05 ? 1 : (i & 1 ? 1 : -1);
            }
            r.hold = 0.4;
          } else if (r.mode === 1) r.hold -= dt;
          if (r.mode === 1 && r.hold > 0) wantLat = r.side * Math.min(Rb + 0.3, Math.max(0, Rb + 0.3 + r.side * latc));
          // standing: a half step back from something coming by at over 1 m/s within radius (or about to: 0.6 s), back
          // and out of its way (mostly square to its path, a little away from it)
          const os = best ? Math.sqrt(best.vx * best.vx + best.vz * best.vz) : 0;
          if (!walking && best && os > 1 && bd < 0 && tcB > 0 && (dist < Rb || tcB < 0.6)) {
            if (r.mode !== 2) {
              wayLook(i, r, best, true);
              r.mode = 2;
              let nx = -best.vz / os, nz = best.vx / os, s = -(nx * rx + nz * rz);
              if (Math.abs(s) < 0.05) s = i & 1 ? 1 : -1;
              if (s < 0) { nx = -nx; nz = -nz; }
              const ax = dist > 1e-3 ? -rx / dist : -Math.sin(hd), az = dist > 1e-3 ? -rz / dist : -Math.cos(hd);
              const bx = 0.9 * nx + 0.45 * ax, bz = 0.9 * nz + 0.45 * az, bl = Math.sqrt(bx * bx + bz * bz) || 1;
              r.bx = bx / bl; r.bz = bz / bl;
            }
            r.hold = 1;
          } else if (r.mode === 2 && (!best || dist > Rb + 0.3 || tcB === 0)) r.hold -= dt;
          if (r.mode === 2 && r.hold > 0) wantBack = 0.3;
          const e = ease(dt, E), lat0 = r.lat;
          r.lat += (wantLat - r.lat) * e;
          r.back += (wantBack - r.back) * e;
          const kT = wantLat ? 0.8 : r.lag > 0.01 ? 1.2 : 1;
          r.kk += (kT - r.kk) * ease(dt, 4);
          if (kT === 1 && Math.abs(r.kk - 1) < 0.01) r.kk = 1;
          r.lag = Math.max(0, r.lag + (1 - r.kk) * v * dt);
          if (Math.abs(r.kk - r.k) > 0.01 || (r.kk === 1 && r.k !== 1)) wayRate(i, r, r.kk);
          const lv = dt > 0 ? (r.lat - lat0) / dt : 0;
          const dhT = walking ? clamp(Math.atan2(lv, Math.max(v, 0.5)), -0.35, 0.35) : 0;
          r.dh += (dhT - r.dh) * ease(dt, 6);
          r.ox = dz * r.lat - dx * r.lag + r.bx * r.back;
          r.oz = -dx * r.lat - dz * r.lag + r.bz * r.back;
          // done: looked away, eased back, and nothing near any more
          const settled = Math.abs(r.lat) < 0.005 && r.lag < 0.005 && r.back < 0.005 && Math.abs(r.dh) < 0.002 && r.k === 1;
          if (r.mode && !wantLat && !wantBack && settled) { r.mode = 0; wayLook(i, r, null, false); }
          if (!r.mode && settled) { r.idle += dt; if (r.idle > 0.5 && (!best || dist > Rb + 4)) { wayFree(r, true); continue; } } else r.idle = 0;
          // a repacked crowd lost its look on clear(): put it back where it had got to
          if (r.lk && r.L && looks.get(i) !== r.L) { looks.set(i, r.L); pose.setX(i, r.L.y); pose.setY(i, r.L.p); }
          wayPut(i, r);
        }
      };
      const c = {
        id, object: mesh, type: t, max, clips: B.at,
        get count() { return mesh.count; },
        /* add a person; returns a handle (a number) or -1 when full */
        add(p) {
          let i = free.length ? free.pop() : mesh.count < max ? mesh.count++ : -1;
          if (i < 0) return -1;
          slots[i] = true;
          if (styleK > 0) { const sd = p && p.seed !== undefined ? p.seed : i; if (seeds[i] !== sd) { seeds[i] = sd; styleOf(i, sd); } }
          useed[i] = p ? p.seed : undefined;
          if (W) wayAdd(i, p);
          c.place(i, p || {});
          c.anim(i, (p && p.clip) || names[0], Object.assign({}, p, { fade: 0 }));
          if (hk.add) hk.add(i, p || {});
          return i;
        },
        remove(i) {
          if (hk.remove) hk.remove(i);
          if (hid) hid[i] = 0;
          if (W) { if (W.rec[i] >= 0) wayFree(W.recs[W.rec[i]], false); W.rawOK[i] = 0; }
          slots[i] = false; asked[i] = undefined;
          if (fidAt) fidAt[i] = fidEnd[i] = 0;
          looks.delete(i); pose.setXYZW(i, 0, 0, 0, 0); pose.needsUpdate = true;
          _m.makeScale(0, 0, 0);
          mesh.setMatrixAt(i, _m);
          mesh.instanceMatrix.needsUpdate = true;
          free.push(i);
          // trailing free slots leave the draw altogether
          while (mesh.count > 0 && !slots[mesh.count - 1]) { const k = free.indexOf(mesh.count - 1); if (k >= 0) free.splice(k, 1); mesh.count--; }
        },
        /* everyone out at once (for games that repack who is in view every frame: clear(), then add() each) */
        clear() {
          if (hk.clear) hk.clear();
          if (hid) hid.fill(0);
          if (W && W.used) {
            // (1.13) making way: those re-added with the same p.seed take up where they were (the rest let go)
            const rs = W.recs;
            for (let q = 0; q < rs.length; q++) {
              const r = rs[q];
              if (!r.used || r.slot < 0) continue;
              if (r.seed === undefined) wayFree(r, false); else { W.rec[r.slot] = -1; r.slot = -1; r.orphan = 0; W.orphans++; }
            }
          }
          if (W) W.rawOK.fill(0);
          if (fidAt) { fidAt.fill(0); fidEnd.fill(0); }
          slots.length = 0; free.length = 0; mesh.count = 0; looks.clear(); pose.array.fill(0); pose.needsUpdate = true;
        },
        /* (1.10) the ground's height (y) at x, z, in place()'s own coordinates (or null): set, people standing on a slope
           get their feet on it (the downhill leg reaching, the uphill one bending, the planted sole tilted), as heroes'
           ground does but in the shader; sitting, lying and driving clips keep off it by themselves. place() samples it
           four times per call; a game that knows its slope passes p.slope = [rise per metre along x, along z] instead,
           and p.ground = false keeps one person off it */
        ground: o.ground || null,
        /* (1.10) person i turns head, neck and chest toward at (a world Vector3, an Object3D, or null to ease back):
           p.max radians round (70 degrees), let go beyond 120 degrees behind them; p.ease per second (4) */
        look(i, at, p) {
          p = p || {};
          const L = looks.get(i) || { y: pose.getX(i), p: pose.getY(i) };
          L.at = at || null; L.max = p.max || 1.22; L.ease = p.ease || 4;
          if (!at && !looks.has(i) && !pose.getX(i) && !pose.getY(i)) return;
          looks.set(i, L);
        },
        /* (1.10) person i's head, neck and chest turned now by yaw (radians, + to their left) and pitch (+ down), no
           easing: for games that ease it themselves or fill the crowd afresh every frame (look() keeps to the slot) */
        turn(i, yaw, pitch) {
          looks.delete(i);
          if (pose.getX(i) !== yaw || pose.getY(i) !== (pitch || 0)) { pose.setX(i, yaw); pose.setY(i, pitch || 0); pose.needsUpdate = true; }
        },
        /* p: x, y, z, heading (about +y), scale; tilt (radians about the person's own left-right axis: -PI/2 lays them
           on their back), roll (about their facing); or matrix (a Matrix4, used as is) */
        place(i, p) {
          if (styleK > 0 && p.seed !== undefined && seeds[i] !== p.seed) { seeds[i] = p.seed; styleOf(i, p.seed); }
          if (p.seed !== undefined) useed[i] = p.seed;
          if (p.matrix) { if (W) W.rawOK[i] = 0; at3[i * 3] = NaN; putM(i, p.matrix); scales[i] = p.scale || new THREE.Vector3().setFromMatrixScale(p.matrix).y; return; }
          // (1.13) making way: where the game put them is kept, the step aside goes on top
          if (W) { wayStore(i, p); if (W.rec[i] >= 0) { wayPut(i, W.recs[W.rec[i]]); return; } }
          const sc = p.scale || 1;
          scales[i] = sc;
          _q.setFromAxisAngle(_up, p.heading || 0);
          if (p.tilt || p.roll) _q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tilt || 0, 0, p.roll || 0, 'XYZ')));
          _p.set(p.x || 0, p.y || 0, p.z || 0);
          _s.set(sc, sc, sc);
          _m.compose(_p, _q, _s);
          putM(i, _m);
          heads[i] = p.heading || 0;
          at3[i * 3] = p.tilt || p.roll ? NaN : _p.x; at3[i * 3 + 1] = _p.y; at3[i * 3 + 2] = _p.z;
          const g = slopeOf(i, p), gx = g[0], gz = g[1];
          if (gx !== pose.getZ(i) || gz !== pose.getW(i)) { pose.setZ(i, gx); pose.setW(i, gz); pose.needsUpdate = true; }
        },
        /* a colour multiplied over person i (a THREE.Color, hex number or css string; white clears it) */
        tint(i, col) {
          if (!mesh.instanceColor) return;
          _c.set(col);
          mesh.setColorAt(i, _c);
          mesh.instanceColor.needsUpdate = true;
        },
        /* clip by name; p.phase 0..1 or p.offset seconds, p.speed playback rate (or p.pace in m/s for walk / run);
           (1.9) from another clip it fades over p.fade seconds (0.25; 0 cuts) */
        anim(i, name, p) {
          p = p || {};
          if (!B.at[name]) throw new Error('Human Forge: crowd ' + id + ' has no clip ' + name + ' (baked: ' + names.join(', ') + ')');
          asked[i] = name;
          fidPlan(i);
          play(i, pickNow(i, name), p);
        },
        /* (1.16) the clip person i is playing now: their own pick of what was asked (a pool's, mirrored: name~m) */
        playing(i) { const s0 = anim.getX(i); for (const n in B.at) if (B.at[n].start === s0) return n; return null; },
        /* (1.16) the clip a game asked person i to play (variety picks the one they play: playing(i)) */
        clipOf(i) { return asked[i] !== undefined ? asked[i] : c.playing(i); },
        /* (1.16) a person's variety: { mirrored, pick (the clip they would play for name) } */
        varietyOf(i, name) { return { mirrored: mirrored(i), pick: pick(i, name || asked[i] || names[0]) }; }
      };
      // (1.16) fidgets: a person in the idle pool now and then plays one of the fidgets once, then their idle again
      function fidTick() {
        const now = U.hfTime.value, n = mesh.count;
        for (let i = 0; i < n; i++) {
          if (!slots[i]) continue;
          if (fidEnd[i]) {
            if (now < fidEnd[i]) continue;
            fidEnd[i] = 0; fidAt[i] = now + 40 + 70 * Math.random();
            play(i, pickNow(i, asked[i]), { fade: 0.45 });
          } else if (fidAt[i] && now >= fidAt[i] && !(phCur && phCur[i])) {
            let f = fidgets[Math.floor(Math.random() * fidgets.length)];
            if (mirrored(i) && B.at[f + '~m']) f += '~m';
            const A = B.at[f];
            if (!A) { fidAt[i] = 0; continue; }
            play(i, f, { fade: 0.45, restart: true, speed: 1 });
            fidEnd[i] = now + Math.max(0.5, A.duration - 0.45);
          }
        }
      }
      // the part of anim() that sets the instance going on baked clip name (after the pick)
      function play(i, name, p) {
          const A = B.at[name];
          let fd = p.fade === undefined ? 0.25 : p.fade;
          if (fd > 0 && far.adjust[1] < 1e6 && farOf(i) > far.adjust[1]) fd = 0; // (1.12) too far for a fade to show
          if (fd > 0 && anim.getY(i) > 0 && anim.getX(i) !== A.start) {
            animB.setXYZW(i, anim.getX(i), anim.getY(i), anim.getZ(i), anim.getW(i));
            fadeA.setXYZW(i, rate.getX(i), U.hfTime.value, fd, rate.getX(i));
          } else fadeA.setXYZW(i, 0, 0, 0, rate.getX(i));
          animB.needsUpdate = fadeA.needsUpdate = true;
          let sp = rateOf(i, name, p);
          // restart: the clip's first frame now; otherwise a phase (0..1) or an offset (s), random by default
          let off = p.restart ? -U.hfTime.value * sp : p.offset !== undefined ? p.offset : (p.phase !== undefined ? p.phase : Math.random()) * A.duration;
          if (W) {
            // (1.13) someone slowing to make way keeps slowing, from the place in the clip the game asked for
            W.grate[i] = sp;
            const r = W.rec[i] >= 0 ? W.recs[W.rec[i]] : null;
            if (r && r.k !== 1) { off += U.hfTime.value * sp * (1 - r.k); sp *= r.k; }
          }
          anim.setXYZW(i, A.start, A.frames, A.fps, off);
          if (phA) {
            // (1.17) the phone in hand or not, faded with the clip
            const rw = rawOfName(name), m = rw && rw.phone ? (rw.phone === 'call' ? 2 : 1) : 0;
            phA.setXY(i, m ? 1 : 0, fd > 0 ? phA.getX(i) : m ? 1 : 0); phA.needsUpdate = true;
            phCur[i] = m;
          }
          rate.setX(i, sp);
          anim.needsUpdate = fadeA.needsUpdate = true;
      }
      Object.defineProperties(c, Object.getOwnPropertyDescriptors({
        /* a new playback rate (or pace, m/s) for person i, keeping their place in the clip */
        rate(i, p) {
          const n = c.playing(i);
          let sp = rateOf(i, n, p);
          if (W) { W.grate[i] = sp; if (W.rec[i] >= 0) sp *= W.recs[W.rec[i]].k; }
          const old = rate.getX(i);
          if (Math.abs(old - sp) < 1e-3) return;
          anim.setW(i, anim.getW(i) + U.hfTime.value * (old - sp));
          rate.setX(i, sp);
          anim.needsUpdate = fadeA.needsUpdate = true;
        },
        /* the prop's world matrix for person i (a shovel or bag the game draws), into out (a Matrix4) */
        propAt(i, out) {
          const row = Math.floor(anim.getX(i) + ((U.hfTime.value * rate.getX(i) + anim.getW(i)) * anim.getZ(i)) % anim.getY(i));
          out.fromArray(B.propM, row * 16);
          // on a slope the body is lowered by the lower foot's ground, the prop with it
          const gx = pose.getZ(i), gz = pose.getW(i), a = B.ank, k = row * 5;
          if (gx || gz) {
            const cl = (v) => Math.max(-0.25, Math.min(0.25, v)) * a[k + 4];
            out.elements[13] += Math.min(cl(gx * a[k] + gz * a[k + 1]), cl(gx * a[k + 2] + gz * a[k + 3]));
          }
          matOf(i, _m);
          return out.premultiply(_m).premultiply(mesh.matrixWorld);
        },
        /* (1.12) person i's own way of walking: { swing, bob (over the clip's: 0.2 is a fifth more), lean, neck, chin,
           roll, raise, out (radians) }, any left out 0; or a seed (a number or string) as p.seed; null: back to their
           slot's. Applies to walks and runs (clips with a ground speed); legs and feet stay as the clip has them */
        style(i, v) {
          if (v === null || v === undefined) { seeds[i] = i; styleOf(i, i); return; }
          if (typeof v !== 'object') { seeds[i] = v; styleOf(i, v); return; }
          seeds[i] = NaN;
          for (let k = 0; k < 8; k++) _sv[k] = +v[ST[k][0]] || 0;
          setStyle(i, _sv);
        },
        /* (1.12) the far people's savings (see crowd()'s o.far): read, or set any of adjust, sway, step, fps */
        get far() { return far; },
        set far(f) { setFar(f || {}); },
        /* (1.18) people out of view skipped in the shader: the radius tried round each person (metres; 0 or false: none) */
        get cull() { return U.hfCullR.value; },
        set cull(v) { U.hfCullR.value = v === false ? 0 : v === true ? 2.6 : Math.max(0, +v || 0); },
        time: 0,
        update(dt, camera) {
          U.hfTime.value += dt;
          if (camera && camera.matrixWorld) { const e = camera.matrixWorld.elements; U.hfEye.value.set(e[12], e[13], e[14]); eyeOK = true; }
          if (W && (W.obs.length || W.used)) wayTick(dt, camera);
          if (fidAt) fidTick();
          if (phCur) { phTick(); phM.count = mesh.count; }
          if (!looks.size) return;
          mesh.updateMatrixWorld();
          _li.copy(mesh.matrixWorld).invert();
          const tg = tgM; tg.clear(); // each target once a frame, in the crowd's own space
          let tgN = 0;
          const lim = far.adjust[1] < 1e6 ? far.adjust[1] : 0;
          looks.forEach((L, i) => {
            if (lim && farOf(i) > lim) return; // (1.12) past far.adjust the shader ignores the look: not eased either
            let y = 0, pt = 0;
            if (L.at) {
              let q = tg.get(L.at);
              if (!q) { q = tgV[tgN] || (tgV[tgN] = new THREE.Vector3()); tgN++; (L.at.isObject3D ? L.at.getWorldPosition(q) : q.copy(L.at)).applyMatrix4(_li); tg.set(L.at, q); }
              const k = i * 3;
              if (isNaN(at3[k])) { matOf(i, _m); _lv.copy(q).applyMatrix4(_m.invert()); }
              else {
                // into the person's own frame: less their place, turned back by their heading, over their scale
                const dx = q.x - at3[k], dz = q.z - at3[k + 2], ch = Math.cos(heads[i]), sh = Math.sin(heads[i]), sc = scales[i] || 1;
                _lv.set((dx * ch - dz * sh) / sc, (q.y - at3[k + 1]) / sc, (dx * sh + dz * ch) / sc);
              }
              const yaw = Math.atan2(_lv.x, _lv.z);
              if (Math.abs(yaw) < 2.1) {
                y = Math.max(-L.max, Math.min(L.max, yaw));
                pt = Math.max(-0.6, Math.min(0.6, Math.atan2(eye - _lv.y, Math.max(0.3, Math.hypot(_lv.x, _lv.z)))));
              }
            }
            const e = Math.min(1, dt * L.ease);
            L.y += (y - L.y) * e; L.p += (pt - L.p) * e;
            if (!L.at && Math.abs(L.y) < 0.004 && Math.abs(L.p) < 0.004) { L.y = L.p = 0; looks.delete(i); }
            pose.setX(i, L.y); pose.setY(i, L.p);
          });
          pose.needsUpdate = true;
        },
        /* (1.13) making way: walking people whose path brings them within p.radius (1.2 m) of obstacle step aside on top
           of where the game places them (up to radius + 0.3 m, away from it, the side chosen once and kept), turn a
           little into the step (up to 20 degrees), slow to 80 % while passing (catching up after) and glance at it; those
           standing take a half step back (0.3 m) from it coming at them at over 1 m/s. i: only person i, null: everyone.
           obstacle: a Vector3 or Object3D in the world, 'camera' (the camera forge.update is given: the player), a
           function returning one or an array of them (8 points at most), or null to stop (those stepped aside ease
           back). p.ease (3, per second), p.look (true). crowd(id, { makeWay: { of, radius, ease, look } }) is
           c.makeWay(null, of || 'camera', ...). A game that clear()s and re-add()s its crowd every frame must pass
           p.seed for people to keep their step aside. */
        makeWay(i, obstacle, p) {
          p = p || {};
          way();
          const only = i === null || i === undefined ? -1 : i;
          for (let k = W.obs.length - 1; k >= 0; k--) if (W.obs[k].only === only && (!obstacle || W.obs[k].of === obstacle)) W.obs.splice(k, 1);
          if (obstacle) W.obs.push({ of: obstacle, only, radius: p.radius, ease: p.ease, look: p.look });
          return c;
        },
        /* (1.13) makeWay()'s defaults ({ radius: 1.2, ease: 3, look: true }), for obstacles given none of their own */
        get clearance() { return WAY; },
        set clearance(v) { Object.assign(WAY, v || {}); },
        /* (1.13) how far person i stands from where the game placed them, making way (crowd space, metres; y 0) */
        offsetOf(i, out) {
          const r = W && W.rec[i] >= 0 ? W.recs[W.rec[i]] : null;
          return (out || new THREE.Vector3()).set(r ? r.ox : 0, 0, r ? r.oz : 0);
        },
        /* (1.13) where bone `name` of person i is now, in the world (the baked pose between frames and any fade; without
           the look, the ground and their own walk laid over it in the shader), into out (a Vector3) */
        boneAt(i, name, out) {
          out = out || new THREE.Vector3();
          const j = bix(name);
          if (j < 0) return null;
          const D = B.tex.image.data, cols = B.cols, bp = bpos[j], T = U.hfTime.value;
          _bo[0] = _bo[1] = _bo[2] = 0;
          const at = (s0, fr, fps, off, rt, w) => {
            const f = (T * rt + off) * fps, fi = Math.floor(f), k = f - fi;
            const ra = s0 + (((fi % fr) + fr) % fr), rb = s0 + ((((fi + 1) % fr) + fr) % fr);
            for (let e = 0; e < 3; e++) {
              const a = (ra * cols + j * 4) * 4, b = (rb * cols + j * 4) * 4;
              const pa = D[a + e] * bp.x + D[a + 4 + e] * bp.y + D[a + 8 + e] * bp.z + D[a + 12 + e];
              const pb = D[b + e] * bp.x + D[b + 4 + e] * bp.y + D[b + 8 + e] * bp.z + D[b + 12 + e];
              _bo[e] += w * (pa * (1 - k) + pb * k);
            }
          };
          const fk = fadeA.getZ(i) > 0 ? clamp((T - fadeA.getY(i)) / fadeA.getZ(i), 0, 1) : 1, kf = fk * fk * (3 - 2 * fk);
          at(anim.getX(i), anim.getY(i), anim.getZ(i), anim.getW(i), rate.getX(i), kf);
          if (kf < 1) at(animB.getX(i), animB.getY(i), animB.getZ(i), animB.getW(i), fadeA.getX(i), 1 - kf);
          matOf(i, _m);
          return out.set(_bo[0], _bo[1], _bo[2]).applyMatrix4(_m).applyMatrix4(mesh.matrixWorld);
        },
        dispose() { if (hk.dispose) hk.dispose(); crowds.delete(c); geo.dispose(); mat.dispose(); perTex.dispose(); mesh.removeFromParent && mesh.removeFromParent(); }
      }));
      // boneAt's bones: their index by name and their rest place (from the inverse bind matrices), once asked
      const _bo = [0, 0, 0], bpos = {};
      const bix = (name) => {
        const j = t.jointIdx.findIndex((n) => t.J.nodes[n].name === name);
        if (j >= 0 && !bpos[j]) { const m = new THREE.Matrix4().fromArray(t.ibm, j * 16); bpos[j] = new THREE.Vector3().setFromMatrixPosition(m.invert ? m.invert() : new THREE.Matrix4().getInverse(m)); }
        return j;
      };
      if (o.makeWay) {
        if (typeof o.makeWay === 'object') ['radius', 'ease', 'look'].forEach((k) => { if (o.makeWay[k] !== undefined) WAY[k] = o.makeWay[k]; });
        c.makeWay(null, (o.makeWay.of || o.makeWay.obstacle) || 'camera');
      }
      CI.set(c, { mesh, anim, animB, fadeA, pose, looks, U, matOf, hide, unhide, hk, at3, scales, slots, useed, byStart, names, eye,
        // (1.14) the shader's weight shift for slot i now (-1..1, + toward the person's left), for a close-up to take up
        shiftOf: (i) => (U.shift ? shiftAt(i, U.hfTime.value) : 0),
        styleOf: (i) => (styleK > 0 ? per.subarray(i * 8, i * 8 + 8) : false),
        get hid() { return hid; } });
      crowds.add(c);
      return c;
    }

    // ---------------------------------------------------------------- close-ups (1.13)
    // forge.closeups(crowd, o): the o.count people of the crowd nearest the camera (within o.near m; let go past o.far)
    // drawn by heroes, the crowd's instance hidden meanwhile (its matrix kept: the slot keeps all its data). Each frame
    // the hero mirrors its slot: where and how it stands (the instance matrix), its clip and place in it (the crowd's
    // clock, so the swap is seamless; a clip change a cross-fade), its look (look()'s target, or turn()'s yaw and pitch
    // as a point), the ground and the tint. A slot with a clip of ground speed that the game moves walks by move() at
    // the speed measured (so the start and stop steps play); the face, blinks, breathing and turn steps are the hero's
    // own. Heroes come from a pool per close-up set (never more than count + 1 alive); until one is ready the crowd
    // person stays drawn. A game that clear()s and re-add()s its crowd each frame keeps its close-ups by p.seed (else the
    // one re-added within 0.5 m with the same clip).
    const MATS = new WeakMap();
    function closeups(c, o) {
      o = o || {};
      const X = CI.get(c);
      if (!X) throw new Error('Human Forge: closeups() wants a crowd from forge.crowd()');
      if (X.hk.dispose) X.hk.dispose();
      const mesh = X.mesh, t = c.type;
      let count = clamp(o.count === undefined ? 2 : o.count | 0, 0, 8), loading = 0, dead = false, broken = 0, scanT = 0, pend = 0, nWant = 0;
      const pool = [], list = [], enter = [], leave = [];
      const want = new Int32Array(9), cs = new Int32Array(9), cd = new Float32Array(9);
      const _ci = new THREE.Matrix4(), _cm = new THREE.Matrix4(), _ce = new THREE.Vector3(), _cv = new THREE.Vector3(), _gw = new THREE.Vector3();
      // (1.13.1) the face add-on rigs only the hi and ultra meshes: with it loaded and a face wanted, close-ups default to hi
      const lodName = o.lod || (o.ultra ? 'ultra' : o.face !== false && root.HumanForgeFace ? 'hi' : 'md');
      const mod = (a, d) => ((a % d) + d) % d;
      const hipK = t.hip / refHip;
      // person i's distance (squared, world metres) from the eye, a metre up from their feet as the shader measures it
      const d2 = (i) => {
        X.matOf(i, _cm);
        const e = _cm.elements;
        _cv.set(e[12] + e[4], e[13] + e[5], e[14] + e[6]).applyMatrix4(mesh.matrixWorld);
        return _cv.distanceToSquared(_ce);
      };
      const eyeOf = (cam) => {
        if (cam && cam.matrixWorld) { const e = cam.matrixWorld.elements; _ce.set(e[12], e[13], e[14]); return true; }
        const v = X.U.hfEye.value;
        if (v.x || v.y || v.z) { _ce.copy(v); return true; }
        return false;
      };
      function scan(cam) {
        if (!eyeOf(cam)) return;
        const n2 = S.near * S.near, f2 = S.far * S.far;
        for (let k = list.length - 1; k >= 0; k--) { const e = list[k]; e.d2 = d2(e.slot); if (e.d2 > f2) release(e, false); }
        // the nearest `count` not held, within near (kept sorted, nearest first)
        let m = 0;
        const hid = X.hid, n = mesh.count;
        for (let i = 0; i < n && count; i++) {
          if (!X.slots[i] || (hid && hid[i])) continue;
          const d = d2(i);
          if (d > n2 || (m === count && d >= cd[m - 1])) continue;
          let k = m < count ? m++ : m - 1;
          while (k > 0 && cd[k - 1] > d) { cd[k] = cd[k - 1]; cs[k] = cs[k - 1]; k--; }
          cd[k] = d; cs[k] = i;
        }
        nWant = 0;
        let free = count - list.length;
        for (let k = 0; k < m; k++) {
          if (free > 0) { want[nWant++] = cs[k]; free--; continue; }
          // all taken: one held past near gives way to someone over a metre nearer
          let fe = null;
          for (let q = 0; q < list.length; q++) { const e = list[q]; if (e.d2 > n2 && (!fe || e.d2 > fe.d2)) fe = e; }
          if (!fe || Math.sqrt(cd[k]) + 1 > Math.sqrt(fe.d2)) break;
          release(fe, false);
          want[nWant++] = cs[k];
        }
      }
      function load() {
        loading++;
        hero(c.id, Object.assign({ clip: 'idle', lod: lodName, ultra: !!o.ultra, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow },
          o.face === false ? { face: false } : o.face && o.face !== true ? { face: o.face } : {}, o.hero || {})).then((h) => {
          loading--;
          heroes.delete(h);
          h.auto = false;
          const mats = [];
          h.object.traverse((q) => { if (q.material && mats.indexOf(q.material) < 0) mats.push(q.material); });
          MATS.set(h, mats);
          if (dead) { drop(h); return; }
          pool.push(h);
          trim();
        }).catch((err) => { loading--; broken++; console.warn('Human Forge: close-up hero', err); });
      }
      function drop(h) {
        h.dispose();
        (MATS.get(h) || []).forEach((m) => m.dispose());
      }
      function trim() {
        while (list.length > count) {
          let fe = list[0];
          for (let q = 1; q < list.length; q++) if ((list[q].d2 || 0) > (fe.d2 || 0)) fe = list[q];
          release(fe, false);
        }
        while (pool.length && list.length + pool.length + loading > count + (count > 0 ? 1 : 0)) drop(pool.pop());   // (1.13.2) none kept at count 0
      }
      function take(i, h, dt) {
        const e = {
          crowd: c, slot: i, hero: h, seed: X.useed[i], clip: null, row: -1, mode: -1, v: 0, vm: -1, mv: null, px: 0, pz: 0, d2: 0,
          tr: 1, tg: 1, tb: 1, look: null, lv: new THREE.Vector3(),
          /* a passing reaction ('happy', 'surprise', 'wince', 'sad', 'angry'), as hero.react() */
          react(kind, s) { h.react(kind, s); return e; },
          /* talking (true, 0..1, false, null), as hero.talk() */
          talk(v) { h.talk(v); return e; }
        };
        e.ground = (x, z) => {
          const g = c.ground;
          if (!g) return null;
          _gw.set(x, 0, z).applyMatrix4(_ci);
          const y = g(_gw.x, _gw.z);
          if (typeof y !== 'number' || !isFinite(y)) return null;
          _gw.y = y;
          return _gw.applyMatrix4(mesh.matrixWorld).y;
        };
        const B = HB.get(h);
        if (B) { B.heading = null; B.wYaw = 0; B.pitch = 0; }
        h.lod(lodName);
        h.object.traverse((q) => { if (q.isMesh) { q.castShadow = mesh.castShadow; q.receiveShadow = mesh.receiveShadow; } });
        h.object.visible = true;
        mesh.add(h.object);
        heroes.add(h);
        mirror(e, dt, true);
        if (B && B.shiftSet && B.shiftOn && X.shiftOf && X.U.shift) { const sv = X.shiftOf(i); if (sv) B.shiftSet(sv); }   // (1.14)
        if (X.styleOf) h.style(X.styleOf(i));   // (1.16) the slot's own carriage (none if the crowd has none)
        X.hide(i);
        list.push(e);
        for (let k = 0; k < enter.length; k++) enter[k](e);
      }
      function release(e, gone) {
        const h = e.hero, k = list.indexOf(e);
        if (k < 0) return;
        list.splice(k, 1);
        if (!gone && e.slot >= 0) X.unhide(e.slot);
        h.look(null); h.talk(null); h.ground = null;
        if (e.tr !== 1 || e.tg !== 1 || e.tb !== 1) (MATS.get(h) || []).forEach((m) => m.color && m.color.setRGB(1, 1, 1));
        h.object.removeFromParent ? h.object.removeFromParent() : h.object.parent && h.object.parent.remove(h.object);
        heroes.delete(h);
        for (let q = 0; q < leave.length; q++) leave[q](e);
        e.slot = -1;
        if (dead) drop(h); else { pool.push(h); trim(); }
      }
      // the hero as its slot stands now (the crowd's clock already moved on this frame; the hero's mixer moves after)
      function mirror(e, dt, first) {
        const i = e.slot, h = e.hero, ob = h.object;
        X.matOf(i, _cm);
        _cm.decompose(ob.position, ob.quaternion, ob.scale);
        const row = X.anim.getX(i), fresh = row !== e.row;
        if (fresh) { e.row = row; e.clip = X.byStart[row]; }
        const name = e.clip, A = c.clips[name], a = h.actions[name];
        if (!A || !a) return;
        const rt = X.fadeA.getW(i), T = X.U.hfTime.value, dur = A.duration;
        const tc = mod(T * rt + X.anim.getW(i), dur);
        const ci = info[name] || {};
        const moving = ci.speed > 0 && !ci.prop && h.actions.idle && h.actions.run ? 1 : 0;
        // how fast the game moves them (crowd space, m/s; over half a metre in a frame is a placement)
        if (first) e.v = moving ? ci.speed * hipK * ob.scale.y * rt : 0;
        else if (dt > 0) {
          const dx = ob.position.x - e.px, dz = ob.position.z - e.pz, d = Math.sqrt(dx * dx + dz * dz);
          if (d < 0.5) e.v += (d / dt - e.v) * ease(dt, 6);
        }
        e.px = ob.position.x; e.pz = ob.position.z;
        const wk = moving ? (name === 'run' ? 'walk' : name) : null;
        if (first || fresh) {
          if (!(moving && e.mode === 1 && !first && wk === e.mv.walk)) {
            const fz = X.fadeA.getZ(i);
            h.play(name, { fade: first ? 0 : fz > 0 ? fz : 0.25, time: tc });
          }
          e.mode = moving;
          if (moving) {
            if (!e.mv || e.mv.walk !== wk) e.mv = { walk: wk };
            e.mv.now = first;
            h.move(e.v, e.mv);
            e.mv.now = false; e.vm = e.v;
          } else a.setEffectiveTimeScale(rt);
          // the hero's mixer moves on by dt after this: from the crowd's place in the clip now, less that
          if (first || !moving) a.time = mod(tc - dt * rt, dur);
        } else if (moving) {
          if (Math.abs(e.v - e.vm) > 0.01) { h.move(e.v, e.mv); e.vm = e.v; }
          // kept in step with the crowd's clock while the clip leads at full weight (the crowd takes over again in step)
          const B = HB.get(h);
          if (B && B.loco && B.lead === a && !B.loco.stop && a.getEffectiveWeight() > 0.9) {
            let d = tc - a.time;
            d -= dur * Math.round(d / dur);
            a.time = mod(a.time + d * Math.min(1, 3 * dt), dur);
          }
        } else {
          if (a.getEffectiveTimeScale() !== rt) a.setEffectiveTimeScale(rt);
          a.time = mod(tc - dt * rt, dur);
        }
        // the look: look()'s target, or turn()'s yaw and pitch as a point 3 m off at eye height
        const L = X.looks.get(i);
        let tg = null;
        const yaw = X.pose.getX(i), pit = X.pose.getY(i);
        if (L && L.at) tg = L.at;
        else if (Math.abs(yaw) + Math.abs(pit) > 0.01) {
          tg = e.lv.set(Math.sin(yaw) * Math.cos(pit) * 3, X.eye - Math.sin(pit) * 3, Math.cos(yaw) * Math.cos(pit) * 3).applyMatrix4(_cm).applyMatrix4(mesh.matrixWorld);
        }
        if (tg !== e.look) {
          h.look(tg); e.look = tg;
          const B = HB.get(h);
          if (first && tg && B) { B.wYaw = yaw; B.pitch = -pit; }
        }
        h.ground = c.ground ? e.ground : null;
        // the tint
        const ic = mesh.instanceColor;
        if (ic) {
          const q = ic.array, r = q[i * 3], g = q[i * 3 + 1], b = q[i * 3 + 2];
          if (r !== e.tr || g !== e.tg || b !== e.tb) {
            e.tr = r; e.tg = g; e.tb = b;
            const ms = MATS.get(h) || [];
            for (let k = 0; k < ms.length; k++) if (ms[k].color) ms[k].color.setRGB(r, g, b);
          }
        }
      }
      function tick(dt, camera) {
        if (dead) return;
        mesh.updateMatrixWorld();
        _ci.copy(mesh.matrixWorld).invert();
        // removed, or not re-added after clear(): over
        for (let k = list.length - 1; k >= 0; k--) if (list[k].slot < 0) release(list[k], true);
        pend = 0;
        for (let k = 0; k < list.length; k++) mirror(list[k], dt, false);
        scanT -= dt;
        if (scanT <= 0) { scanT = o.every || 0.25; scan(S.camera || camera); }
        let need = 0;
        for (let k = 0; k < nWant; k++) {
          const i = want[k];
          if (i < 0) continue;
          if (!X.slots[i] || (X.hid && X.hid[i]) || list.length >= count) { want[k] = -1; continue; }
          if (pool.length) { want[k] = -1; take(i, pool.pop(), dt); } else need++;
        }
        while (broken < 3 && need > loading && list.length + pool.length + loading < count + (count > 0 ? 1 : 0)) load();
      }
      const S = {
        /* the close-ups now: { crowd, slot, hero, react(kind, s), talk(v) } */
        list,
        near: o.near || 6, far: Math.max(o.far || 8, o.near || 6), camera: o.camera || null,
        get count() { return count; },
        set count(n) { count = clamp(n | 0, 0, 8); trim(); },
        /* fn(closeup) as someone becomes a close-up (to make them react or say something), or stops being one */
        onenter(fn) { enter.push(fn); return S; },
        onleave(fn) { leave.push(fn); return S; },
        dispose() {
          if (dead) return;
          dead = true;
          for (let k = list.length - 1; k >= 0; k--) release(list[k], false);
          while (pool.length) drop(pool.pop());
          X.hk.add = X.hk.remove = X.hk.clear = X.hk.dispose = null;
          cuTicks.delete(tick);
        }
      };
      X.hk.add = (i, p) => {
        if (!pend) return;
        let best = null, bd = 0.25;
        for (let k = 0; k < list.length; k++) {
          const e = list[k];
          if (e.slot >= 0) continue;
          if (e.seed !== undefined || p.seed !== undefined) { if (e.seed === p.seed) { best = e; break; } continue; }
          if ((p.clip || X.names[0]) !== e.clip) continue;
          const dx = (p.x || 0) - e.px, dz = (p.z || 0) - e.pz, d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = e; }
        }
        if (best) { best.slot = i; X.hide(i); pend--; }
      };
      X.hk.remove = (i) => { for (let k = 0; k < list.length; k++) if (list[k].slot === i) list[k].slot = -1; };
      X.hk.clear = () => {
        for (let k = 0; k < list.length; k++) { list[k].slot = -1; pend++; }
        if (nWant) { nWant = 0; scanT = 0; }
      };
      X.hk.dispose = S.dispose;
      cuTicks.add(tick);
      return S;
    }

    // the LOD for every hero, by distance from the camera (metres)
    const lodAt = Object.assign({ ultra: 6, hi: 12, md: 35 }, opts.lodAt);
    const _w = new THREE.Vector3();
    function update(dt, camera) {
      // (1.13) the crowds first, then the close-ups mirror their slots into heroes, then the heroes move
      crowds.forEach((c) => c.update(dt, camera));
      if (cuTicks.size) cuTicks.forEach((f) => f(dt, camera));
      heroes.forEach((h) => {
        h.update(dt);
        if (camera && h.auto) {
          h.object.getWorldPosition(_w);
          const d = _w.distanceTo(camera.position);
          h.lod(h.ultra && d < lodAt.ultra ? 'ultra' : d < lodAt.hi ? 'hi' : d < lodAt.md ? 'md' : 'lo');
        }
      });
    }

    if (opts.packs) await Promise.all((opts.packs === true ? Object.keys(lib.packs || {}) : opts.packs).map(pack));
    // (1.16) packs library.json marks auto (mocap_idle: the idle pools' clips, small) load with the library wherever a
    // game has them wired; load(THREE, base, { autoPacks: false }) leaves them to forge.pack()
    if (opts.autoPacks !== false) await Promise.all(Object.keys(lib.packs || {}).filter((n) => lib.packs[n].auto).map((n) => pack(n).catch((e) => console.warn('Human Forge: pack ' + n, e))));

    return {
      version: VERSION, library: lib, base, clips: info, people: lib.people,
      ids(tag) { return lib.people.filter((p) => !tag || (p.tags || []).indexOf(tag) >= 0).map((p) => p.id); },
      preload: (ids) => Promise.all(ids.map(type)),
      /* a person's texture, for a game that builds its own material (pass it as { material } to hero or crowd) */
      texture: async (id) => (await type(id)).tex,
      hero, crowd, update, closeups,
      /* (1.14) the wind loose clothes and hair move in: forge.wind(vec) (world, m/s; a THREE.Vector3 or { x, y, z }, null
         calm), forge.wind() what it is */
      wind(v) { if (v === undefined) return WIND.clone(); if (!v) WIND.set(0, 0, 0); else WIND.set(+v.x || 0, +v.y || 0, +v.z || 0); return WIND.clone(); },
      /* clip packs (1.7): the names library.json offers, and pack(name) to load one (resolves to its clip names) */
      packs: Object.keys(lib.packs || {}), pack,
      /* (1.17) a clip's phone variant ('text': looking at it in the right hand; 'call': at the right ear), made if need
         be and joining forge.clips; heroes made after have it (h.phone(mode) makes and plays it). null: no such clip */
      phoneOf, phone: () => phoneMesh(),
      /* where the drive clip's hands are: the steering wheel's middle, radius and tilt from a seated person's origin */
      wheel: lib.anims && lib.anims.wheel, bars: lib.anims && lib.anims.bars, seat: lib.anims && lib.anims.seat,
      driveSeat: (lib.anims && lib.anims.drive_seat) || 0.36
    };
  }

  const HF = { load, parseGLB, hair, strands, skin, cloth, fuzz, fabricOf, fabrics: FAB, version: VERSION };
  root.HumanForge = HF;
  if (typeof module !== 'undefined' && module.exports) module.exports = HF;
})(typeof window !== 'undefined' ? window : globalThis);
