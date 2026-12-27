import type { Gear } from '../world/Avatar'
import type { WorldId } from './levels'
import type { ArenaWorld } from './arena'

export type Theme<Id extends WorldId | ArenaWorld = WorldId | ArenaWorld> = {
  id: Id
  name: string
  tagline: string
  sky: string
  fog: string
  hemi: [string, string, number]
  sun: [string, number]
  ground: string
  rim: string
  cliff: [string, string]
  tiles: [string, string]
  plate: string
  water: string
  gear: Gear
  clouds: boolean
}

export const themes: Record<WorldId, Theme<WorldId>> = {
  meadow: {
    id: 'meadow', name: 'Meadow', tagline: 'Where every explorer takes their first steps.',
    sky: 'linear-gradient(180deg, #8fc4f2 0%, #bfe0f5 45%, #eef5e6 75%, #f7e3c9 100%)', fog: '#dcebf2',
    hemi: ['#fff3dc', '#8fb46a', 1.5], sun: ['#fff0d0', 2.5],
    ground: '#7cc35c', rim: '#6fae4c', cliff: ['#a8774c', '#8f603d'], tiles: ['#9fd86f', '#8fcd60'], plate: '#e9dcb8', water: '#3fa9e0',
    gear: 'none', clouds: true,
  },
  beach: {
    id: 'beach', name: 'Sunny Beach', tagline: 'Waves, shells and flowers — over and over again.',
    sky: 'linear-gradient(180deg, #5bc0f0 0%, #9ee0f7 45%, #e8f7f5 75%, #fff1cf 100%)', fog: '#bfe9f5',
    hemi: ['#fff7e0', '#e8d39a', 1.6], sun: ['#fff4d6', 2.7],
    ground: '#f2dfa7', rim: '#e6cf8d', cliff: ['#d9b77a', '#c49a5c'], tiles: ['#f7e7bb', '#efdca9'], plate: '#e3c98a', water: '#29b6c9',
    gear: 'sunhat', clouds: true,
  },
  lab: {
    id: 'lab', name: 'Robot Lab', tagline: 'Sensors, lasers and smart decisions.',
    sky: 'linear-gradient(180deg, #6d5bd0 0%, #a99af0 45%, #e3ddfb 78%, #f3eefe 100%)', fog: '#d9d2f6',
    hemi: ['#f1edff', '#8d86b8', 1.45], sun: ['#ffffff', 2.4],
    ground: '#c9cfe0', rim: '#a7aec5', cliff: ['#7c839e', '#5f6680'], tiles: ['#e7ebf4', '#d8deeb'], plate: '#9aa3bd', water: '#4fd1a5',
    gear: 'goggles', clouds: false,
  },
  night: {
    id: 'night', name: 'Night Forest', tagline: 'In the dark, you react to what happens.',
    sky: 'linear-gradient(180deg, #0b1230 0%, #1b2a5e 50%, #3b4d8a 100%)', fog: '#1b2a5e',
    hemi: ['#7c8fd6', '#1f3324', 0.55], sun: ['#a9c4ff', 0.6],
    ground: '#2f5a3c', rim: '#244a30', cliff: ['#4a3a2c', '#382b20'], tiles: ['#3d7049', '#356340'], plate: '#22402b', water: '#2d4f8a',
    gear: 'lantern', clouds: false,
  },
  farm: {
    id: 'farm', name: 'Harvest Farm', tagline: 'Count it, remember it, report it.',
    sky: 'linear-gradient(180deg, #7ec3f0 0%, #b8e1f5 45%, #fbefd0 80%, #ffd9a8 100%)', fog: '#f5e6c8',
    hemi: ['#fff3dc', '#9fb46a', 1.55], sun: ['#ffe8b8', 2.6],
    ground: '#8fcd60', rim: '#78b44c', cliff: ['#a8774c', '#8f603d'], tiles: ['#b98a5a', '#a87c4f'], plate: '#7d5a36', water: '#3fa9e0',
    gear: 'straw', clouds: true,
  },
  snow: {
    id: 'snow', name: 'Snowy Peaks', tagline: 'Teach your explorer brand-new moves.',
    sky: 'linear-gradient(180deg, #9cc8ef 0%, #cfe4f7 50%, #f4f9fd 100%)', fog: '#e8f1f9',
    hemi: ['#ffffff', '#b9cde0', 1.6], sun: ['#ffffff', 2.2],
    ground: '#f4f8fb', rim: '#dde8f1', cliff: ['#8a97a8', '#6d7a8c'], tiles: ['#ffffff', '#eef4f9'], plate: '#c9d8e6', water: '#8fd0f0',
    gear: 'scarf', clouds: true,
  },
  space: {
    id: 'space', name: 'Space Station', tagline: 'Where blocks become real Python.',
    sky: 'radial-gradient(ellipse at 50% 30%, #2a2f6b 0%, #141838 55%, #070a1c 100%)', fog: '#0b0f26',
    hemi: ['#b9c4ff', '#2b2350', 1.1], sun: ['#e8ecff', 2.4],
    ground: '#454c72', rim: '#363c5e', cliff: ['#2c3150', '#20243e'], tiles: ['#5a6390', '#505885'], plate: '#2c3150', water: '#090c1f',
    gear: 'helmet', clouds: false,
  },
}

export const arenaThemes: Record<ArenaWorld, Theme<ArenaWorld> & { accent: string }> = {
  'sky-foundry': {
    id: 'sky-foundry', name: 'Sky Foundry', tagline: 'Bridge the gaps between drifting decks.',
    accent: '#ffc16a', sky: 'linear-gradient(180deg, #42334d 0%, #a34a55 52%, #ffb86f 100%)', fog: '#e18a65',
    hemi: ['#ffdaaa', '#8a5872', 1.5], sun: ['#ffc797', 2.8],
    ground: '#75463d', rim: '#ec904e', cliff: ['#372936', '#593745'], tiles: ['#bf7758', '#9d5645'],
    plate: '#482f38', water: '#945469', gear: 'none', clouds: true,
  },
  'mirror-observatory': {
    id: 'mirror-observatory', name: 'Mirror Observatory', tagline: 'Warp between matching violet and teal pads.',
    accent: '#c4afff', sky: 'radial-gradient(ellipse at 60% 20%, #414273 0%, #242748 48%, #111329 100%)', fog: '#32365d',
    hemi: ['#d4d7ff', '#555288', 1.3], sun: ['#ded9ff', 2.2],
    ground: '#4c4a79', rim: '#8f80e2', cliff: ['#2b2d53', '#3f3965'], tiles: ['#787fb0', '#6a679a'],
    plate: '#312c55', water: '#344967', gear: 'none', clouds: false,
  },
  'prism-caverns': {
    id: 'prism-caverns', name: 'Prism Caverns', tagline: 'Find clear sightlines and light the crystals.',
    accent: '#78edbc', sky: 'radial-gradient(ellipse at 57% 86%, #285c58 0%, #1c3b4b 44%, #101925 100%)', fog: '#263b4e',
    hemi: ['#b2ffdb', '#474468', 1.2], sun: ['#c5f7df', 2],
    ground: '#384957', rim: '#427c79', cliff: ['#1e2b44', '#233d46'], tiles: ['#557b79', '#486366'],
    plate: '#233443', water: '#315f63', gear: 'none', clouds: false,
  },
}

export const arenaPuzzleThemes = {
  ...arenaThemes,
  meadow: { ...themes.meadow, id: 'meadow' as const, accent: '#a8d975', tagline: 'Return to the lessons’ grassy island for a tougher trail.' },
}

export const stormlightTheme: Theme<ArenaWorld> & { accent: string } = {
  ...arenaThemes['sky-foundry'],
  name: 'Stormlight Docks',
  accent: '#6be6d6',
  sky: 'radial-gradient(ellipse at 68% 23%, #476d81, #202f50 46%, #111a31 85%)',
  fog: '#45647e',
  hemi: ['#bbeaff', '#425577', 1.65], sun: ['#c5ecff', 2.45],
  rim: '#42979c', cliff: ['#192539', '#304660'], tiles: ['#598a9c', '#426879'],
}

export const isArenaWorld = (id: Theme['id']): id is ArenaWorld => Object.hasOwn(arenaThemes, id)
