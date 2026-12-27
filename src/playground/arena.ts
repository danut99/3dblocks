import { parseMap } from './levels'
import type { Lesson } from './levels'

export type ArenaWorld = 'sky-foundry' | 'mirror-observatory' | 'prism-caverns'
export type ArenaChallenge<World = ArenaWorld | 'meadow'> = Lesson & { world: World; advanced?: boolean }

export const arenaBestKey = (id: string) => `sprout.arena.${id}.best`

const guestArenaChallengeIds = new Set(['cargo-crossing', 'gap-hopper'])

export function canPlayArenaChallenge(id: string, registered: boolean | undefined) {
  return registered === true || guestArenaChallengeIds.has(id)
}

export const arenaChallenges: ArenaChallenge[] = [
  {
    id: 'cargo-crossing', world: 'sky-foundry', title: 'Cargo Crossing', concept: 'Bridge building',
    intro: ['Deploy a bridge over the gap directly ahead. Cross both gaps to reach the flag.'],
    goals: { flag: true }, blocks: ['move', 'bridge', 'repeat'], par: 4, limit: 7,
    hint: 'Deploy a bridge, then move twice. Repeat those instructions at the second gap.',
    map: parseMap(['~~~~~~~', '~~~~~~~', '~..~~~~', '~>~.~F~', '~..~~~~', '~~~~~~~', '~~~~~~~']),
  },
  {
    id: 'gap-hopper', world: 'sky-foundry', title: 'Gap Hopper', concept: 'Jump two tiles',
    intro: ['Reach the flag across two gaps. Jump lands two tiles ahead. Move forward lands one tile ahead.'],
    goals: { flag: true }, finishProgram: true, blocks: ['move', 'jump'], par: 3, limit: 3,
    hint: 'Check the landing tile before each jump. There’s one safe step between the two jumps.',
    map: parseMap(['~~~~~~~', '~~~~~~~', '~~~~~~~', '~>~..~F', '~~~~~~~', '~~~~~~~', '~~~~~~~']),
  },
  {
    id: 'two-block-runway', world: 'sky-foundry', title: 'Two-Block Runway', concept: 'Repeat a move',
    intro: ['Reach the flag five tiles away. You only have room for two coding blocks.'],
    goals: { flag: true }, finishProgram: true, blocks: ['move', 'repeat'], par: 2, limit: 2,
    hint: 'Put one Move forward inside Repeat. Count the tiles to choose how many times it should run.',
    map: parseMap(['~~~~~~~', '~~~~~~~', '~~~~~~~', '~>....F', '~~~~~~~', '~~~~~~~', '~~~~~~~']),
  },
  {
    id: 'look-before-you-leap', world: 'sky-foundry', title: 'Look Before You Leap', concept: 'Choose with If / Else',
    intro: ['Use the same program on two maps. One has a gap ahead. On the other, jumping would overshoot the flag.'],
    goals: { flag: true }, finishProgram: true, blocks: ['move', 'jump', 'ifelse'], conditions: ['gap_ahead'], par: 3, limit: 3,
    hint: 'Use If / Else to check for a gap. Put the jump in the branch that runs when there’s a gap ahead.',
    map: parseMap(['~~~~~~~', '~~~~~~~', '~~~~~~~', '~~>~F~~', '~~~~~~~', '~~~~~~~', '~~~~~~~']),
    variants: [parseMap(['~~~~~~~', '~~~~~~~', '~~~~~~~', '~~>F~~~', '~~~~~~~', '~~~~~~~', '~~~~~~~'])],
  },
  {
    id: 'broken-skyway', world: 'sky-foundry', title: 'Broken Skyway', concept: 'One program, two routes',
    intro: ['The gaps and the starting direction change between maps. Write one program that crosses both routes.'],
    goals: { flag: true }, blocks: ['move', 'turn', 'bridge', 'if', 'ifelse', 'until'], conditions: ['gap_ahead', 'path_ahead'],
    par: 6, limit: 9,
    hint: 'Repeat until the flag. Bridge any gap ahead, then move if the path is clear. Otherwise, turn right.',
    map: parseMap(['~~~~~~~', '~...~~~', '~>~..R~', '~~~~~~~', '~~~~.~~', '~~~.F~~', '~~~~~~~']),
    variants: [parseMap(['~~~~~~~', '~~~~~R~', '~~~~~.F', '~~~~~~~', '~~~~..~', '~~~~.^~', '~~~~~~~'])],
  },
  {
    id: 'switchyard-relay', world: 'sky-foundry', advanced: true, title: 'Switchyard Relay', concept: 'Sensors, bridges and gate timing',
    intro: ['Open both gates and reach the flag on two versions of the switchyard. The gaps and floor switches move between routes.'],
    goals: { flag: true, gates: true },
    blocks: ['move', 'turn', 'bridge', 'flipSwitch', 'repeat', 'until', 'if'], conditions: ['switch_here', 'gap_ahead', 'path_ahead'],
    par: 13, limit: 18,
    hint: 'Move north six times, checking for a switch beneath you and a gap ahead before each step. Turn right and reuse those checks until the flag.',
    map: parseMap(['~~~~~~~~~', '~.a~.H.F~', '~.~...~~~', '~.~.R.~~~', '~J~...~~~', '~~~~~~~~~', '~b.~~~~~~', '~^.~~~~~~', '~~~~~~~~~']),
    variants: [parseMap(['~~~~~~~~~', '~..a~H.F~', '~.~~.~~~~', '~~~~.~~~~', '~J~~.~~~~', '~b~..~~~~', '~..~~~~~~', '~^.~~~~~~', '~~~~~~~~~'])],
  },
  {
    id: 'across-the-aperture', world: 'mirror-observatory', title: 'Across the Aperture', concept: 'Warp pads',
    intro: ['Stand on the violet pad and use Warp to reach its partner. Your explorer keeps facing the same way.'],
    goals: { flag: true }, blocks: ['move', 'warp'], par: 3, limit: 5,
    hint: 'Move onto the pad, warp, then move again to land on the flag.',
    map: parseMap(['~~~~~~~', '~..~..~', '~>o~oF~', '~..~..~', '~~~~~~~', '~~~~~~~', '~~~~~~~']),
  },
  {
    id: 'twin-signals', world: 'mirror-observatory', title: 'Twin Signals', concept: 'Two pairs of pads',
    intro: ['Follow the violet pair, then the teal pair. Figure out which way to turn after each warp.'],
    goals: { flag: true }, blocks: ['move', 'turn', 'repeat', 'warp'], par: 8, limit: 10,
    hint: 'After each warp, turn left. In the middle, walk two tiles north from the violet pad to the teal pad.',
    map: parseMap(['~Fu~~~~', '~..~~~~', '~~~~~~~', '~~~~.u~', '~~~~..~', '~~~~.o~', '~>o~~~~']),
  },
  {
    id: 'return-signal', world: 'mirror-observatory', advanced: true, title: 'Return Signal', concept: 'Round trips and reusable moves',
    intro: ['The two switches are on disconnected stations. Warp out to each station, flip its switch, and return to the main walkway before moving on.'],
    goals: { flag: true, gates: true }, blocks: ['move', 'turn', 'repeat', 'warp', 'flipSwitch', 'define', 'call'], par: 17, limit: 24,
    hint: 'Define one round trip from a warp pad: warp out, walk to the switch, flip it, turn around and return. Adjust your heading so you can keep walking north.',
    map: parseMap(['~~~~~~~~~~~', '~F~~~~~~~~~', '~J~~~~~~~~~', '~.~~~~~.b~~', '~u~~~~~.u~~', '~H~~~~~~~~~',
      '~.~~~~~~~~~', '~o~~.a~~~~~', '~^~~.o~~~~~', '~~~~~~~~~~~', '~~~~~~~~~~~']),
  },
  {
    id: 'wake-the-geode', world: 'prism-caverns', title: 'Wake the Geode', concept: 'Beams across gaps',
    intro: ['Light both crystals by facing them and firing a beam. A beam can cross a gap.'],
    goals: { crystals: true }, blocks: ['turn', 'beam'], par: 3, limit: 5,
    hint: 'The explorer starts facing the northern crystal. Turn left after lighting it to face the other one.',
    map: parseMap(['~~~.~~~', '~~.X.~~', '~~~~~~~', '~~~..~~', '~X~^.~~', '~~~..~~', '~~~~~~~']),
  },
  {
    id: 'three-beams', world: 'prism-caverns', title: 'Three Beams', concept: 'Find a clear line',
    intro: ['Light all three crystals. The rock blocks your beam, so find another angle on the northern crystal.'],
    goals: { crystals: true }, blocks: ['move', 'turn', 'repeat', 'beam'], par: 13,
    hint: 'Light the side crystals from the lower platform. Then walk around the rock and face the northern crystal from above it.',
    map: parseMap(['~~~X~~~', '~~...~~', '~~.R.~~', '~~...~~', '~X.^.X~', '~~...~~', '~~~~~~~']),
  },
  {
    id: 'kaleidoscope', world: 'prism-caverns', advanced: true, title: 'Kaleidoscope', concept: 'Rotate mirrors and chain reflections',
    intro: ['Light three crystals. One beam needs two reflections, and the central mirror starts pointed at a rock.'],
    goals: { crystals: true }, blocks: ['move', 'turn', 'repeat', 'beam', 'rotateMirror', 'if'], conditions: ['mirror_ahead'], par: 13,
    hint: 'Look west and east from the starting tile. For the third crystal, walk up to the central mirror and turn it before firing north.',
    map: parseMap(['~~~~~~~~~~~', '~~~~~~~~~~~', '~~~~~~~~~~~', '~~~~~~~.~~~', '~~~~~~~m~X~', '~~R~~n~~X~~',
      '~~~~...~~~~', '~~~~..~~~~~', '~~X~~^.m~~~', '~~~~..~~~~~', '~~~~~~~~~~~']),
  },
  {
    id: 'orchard-switchbacks', world: 'meadow', advanced: true, title: 'Orchard Switchbacks', concept: 'Nested decisions across two maps',
    intro: [
      'Collect every apple and reach the flag on both Meadow trails with the same program.',
      'The two trails wind in different directions. Check which way is clear at each bend.',
    ],
    goals: { flag: true, collect: true },
    blocks: ['move', 'turn', 'repeat', 'until', 'ifelse'], conditions: ['path_ahead', 'path_left', 'path_right'],
    par: 6, limit: 9,
    hint: 'Repeat until the flag. Move if the path ahead is clear. Otherwise, check the path to your left to decide which way to turn.',
    map: parseMap(['TRRTRRT', 'TTFA..R', 'RTRRW.R', 'RA..A.R', 'T.RRWRT', 'R..A.<R', 'TRTRTRT']),
    variants: [parseMap(['TRRTRRT', 'R.A..FT', 'T.WWWRR', 'RA..ART', 'TRRW.RT', 'R>..ART', 'TRTRTRT'])],
  },
]
