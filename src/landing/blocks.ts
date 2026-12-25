import { defaultGateSign } from '../brand'
import * as Blockly from 'blockly/core'
import * as En from 'blockly/msg/en'
import type { PlaceId } from '../world/places'
import { placeById, places } from '../world/places'

export type CategoryId = 'learn' | 'community' | 'life'
export type TimeOfDay = 'day' | 'sunset' | 'night'
export type PlaceOptions = { text: string; color: string; count: number; flag: boolean }
export type IslandModel = {
  places: Partial<Record<PlaceId, { blockId: string; options: PlaceOptions }>>
  life: { friends: number; butterflies: boolean; time: TimeOfDay; used: boolean }
  loose: number
}

export const colors = { page: '#2f6b4f', learn: '#3f7fe0', community: '#e0603a', life: '#4f9e2c' }
const outlines = { page: '#15301f', learn: '#1d4a99', community: '#9c3714', life: '#25600e' }
export const paints: Record<string, string> = {
  rainbow: '#f0703f', lime: '#8fd14f', coral: '#ff8a5b', sky: '#4f8ff0', sun: '#f2b632', lilac: '#a58bff',
}
const paint = (...names: string[]) => names.map((name) => [name, name])

export const paintChoices = {
  workshop: ['rainbow', 'lime', 'sky', 'lilac'],
  arena: ['sun', 'coral', 'sky', 'lilac'],
  cafe: ['coral', 'lime', 'sky', 'sun'],
  portal: ['lime', 'sky', 'coral', 'lilac'],
}

type FieldDef = Record<string, unknown>
const placeFields: Record<PlaceId, { message: string; field: FieldDef }> = {
  gate: { message: 'build Welcome Gate with sign %1', field: { type: 'field_input', name: 'TEXT', text: defaultGateSign } },
  workshop: { message: 'build Block Workshop painted %1', field: { type: 'field_dropdown', name: 'COLOR', options: paint(...paintChoices.workshop) } },
  lab: { message: 'build Atelier with %1 prototypes', field: { type: 'field_dropdown', name: 'COUNT', options: [['2', '2'], ['1', '1'], ['3', '3']] } },
  arena: { message: 'build Quest Arena with %1 flags', field: { type: 'field_dropdown', name: 'COLOR', options: paint(...paintChoices.arena) } },
  school: { message: `build ${placeById.school.title} · ring bell %1`, field: { type: 'field_checkbox', name: 'FLAG', checked: true } },
  cafe: { message: `build ${placeById.cafe.title} with %1 awning`, field: { type: 'field_dropdown', name: 'COLOR', options: paint(...paintChoices.cafe) } },
  park: { message: 'build Showcase Park · fountain %1', field: { type: 'field_checkbox', name: 'FLAG', checked: true } },
  portal: { message: 'open Meadow Portal glowing %1', field: { type: 'field_dropdown', name: 'COLOR', options: paint(...paintChoices.portal) } },
}
const typeOf = (id: PlaceId) => `pl_${id}`
export const placeOfType = (type: string) => (type.startsWith('pl_') ? (type.slice(3) as PlaceId) : null)
export const typeOfPlace = typeOf

let registered = false

export function registerBlocks() {
  if (registered) return
  registered = true
  Blockly.setLocale(En as unknown as { [key: string]: string })
  // Forgiving drops: newcomers rarely land a block exactly on its connection.
  Blockly.config.snapRadius = 48
  Blockly.config.connectingSnapRadius = 68
  Blockly.common.defineBlocksWithJsonArray([
    {
      type: 'tour_slot', message0: 'Drop your block here', previousStatement: 'place', nextStatement: 'place',
      style: 'page_blocks',
    },
    {
      type: 'guide_slot', message0: 'Drop the blue Welcome Gate block here', previousStatement: 'place', nextStatement: 'place',
      style: 'page_blocks',
    },
    {
      type: 'is_island', message0: 'when the island wakes up %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'PLACES', check: 'place' }],
      style: 'page_blocks', tooltip: 'Everything snapped in here appears on the island.',
    },
    ...places.map((place) => ({
      type: typeOf(place.id), message0: placeFields[place.id].message, args0: [placeFields[place.id].field],
      previousStatement: 'place', nextStatement: 'place', style: `${place.group}_blocks`, tooltip: place.teaser,
    })),
    {
      type: 'lf_friends', message0: 'invite %1 friends to the island', args0: [{ type: 'field_dropdown', name: 'COUNT', options: [['4', '4'], ['2', '2'], ['6', '6'], ['0', '0']] }],
      previousStatement: 'place', nextStatement: 'place', style: 'life_blocks', tooltip: 'Little explorers who wander around.',
    },
    {
      type: 'lf_butterflies', message0: 'release butterflies %1', args0: [{ type: 'field_checkbox', name: 'FLAG', checked: true }],
      previousStatement: 'place', nextStatement: 'place', style: 'life_blocks', tooltip: 'Flutter, flutter.',
    },
    {
      type: 'lf_time', message0: 'set the time to %1', args0: [{ type: 'field_dropdown', name: 'TIME', options: [['sunset', 'sunset'], ['night', 'night'], ['day', 'day']] }],
      previousStatement: 'place', nextStatement: 'place', style: 'life_blocks', tooltip: 'Change the sky over the island.',
    },
  ])
}

/** Blokvale's toy look for any Blockly workspace: each palette entry becomes a `<name>_blocks` style with a dark outline. */
export function makeTheme(name: string, palette: Record<string, string>, ink: Record<string, string>) {
  return Blockly.Theme.defineTheme(name, {
    name,
    base: Blockly.Themes.Classic,
    blockStyles: Object.fromEntries(Object.entries(palette).map(([key, colour]) => [`${key}_blocks`, {
      colourPrimary: colour, colourSecondary: colour, colourTertiary: ink[key] ?? '#1b211d',
    }])),
    categoryStyles: Object.fromEntries(Object.entries(palette).map(([key, colour]) => [key, { colour }])),
    componentStyles: {
      workspaceBackgroundColour: '#fbf6e9',
      toolboxBackgroundColour: '#fbf6e9',
      toolboxForegroundColour: '#1b211d',
      flyoutBackgroundColour: '#f1e9d2',
      flyoutForegroundColour: '#1b211d',
      flyoutOpacity: 0.98,
      scrollbarColour: '#1b211d',
      scrollbarOpacity: 0.25,
      insertionMarkerColour: '#1b211d',
      insertionMarkerOpacity: 0.3,
    },
    fontStyle: { family: "'Bricolage Grotesque Variable', 'DM Sans Variable', sans-serif", weight: '700', size: 12 },
    startHats: true,
  })
}

export const blokvaleTheme = () => makeTheme('blokvale', colors, outlines)

export const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    { kind: 'category', name: 'Learn', toolboxitemid: 'learn', categorystyle: 'learn',
      contents: places.filter((place) => place.group === 'learn').map((place) => ({ kind: 'block', type: typeOf(place.id) })) },
    { kind: 'category', name: 'Community', toolboxitemid: 'community', categorystyle: 'community',
      contents: places.filter((place) => place.group === 'community').map((place) => ({ kind: 'block', type: typeOf(place.id) })) },
    { kind: 'category', name: 'Life', toolboxitemid: 'life', categorystyle: 'life',
      contents: [{ kind: 'block', type: 'lf_friends' }, { kind: 'block', type: 'lf_butterflies' }, { kind: 'block', type: 'lf_time' }] },
  ],
}

type BlockState = { id?: string; type: string; fields?: Record<string, unknown>; next?: { block: BlockState } }

function chain(blocks: BlockState[]): { block: BlockState } | undefined {
  if (blocks.length === 0) return undefined
  const [first, ...rest] = blocks
  const next = chain(rest)
  return { block: next ? { ...first, next } : first }
}

/** The whole island as build frames: each frame adds one block, in tour order. */
export function buildSequence(): { blocks: BlockState[]; added: string; place: PlaceId | null }[] {
  const all: { block: BlockState; place: PlaceId | null }[] = [
    ...places.map((place) => ({ block: { id: `w-${place.id}`, type: typeOf(place.id) }, place: place.id })),
    { block: { id: 'w-friends', type: 'lf_friends' }, place: null },
    { block: { id: 'w-butterflies', type: 'lf_butterflies' }, place: null },
  ]
  return all.map((entry, index) => ({ blocks: all.slice(0, index + 1).map((item) => item.block), added: entry.block.id!, place: entry.place }))
}

export function workspaceState(blocks: BlockState[]) {
  const input = chain(blocks)
  return {
    blocks: {
      languageVersion: 0,
      blocks: [{ id: 'island', type: 'is_island', x: 30, y: 30, deletable: false, ...(input ? { inputs: { PLACES: input } } : {}) }],
    },
  }
}

export const emptyIsland = (): IslandModel => ({ places: {}, life: { friends: 0, butterflies: false, time: 'day', used: false }, loose: 0 })

export function readModel(workspace: Blockly.Workspace): IslandModel {
  const model = emptyIsland()
  model.loose = workspace.getTopBlocks(false).filter((block) => block.type !== 'is_island' && !block.isInsertionMarker()).length
  const root = workspace.getBlocksByType('is_island', false)[0]
  if (!root) return model
  for (let block = root.getInputTargetBlock('PLACES'); block; block = block.getNextBlock()) {
    if (!block.isEnabled() || block.isInsertionMarker()) continue
    const place = placeOfType(block.type)
    if (place && !model.places[place]) {
      model.places[place] = {
        blockId: block.id,
        options: {
          text: String(block.getField('TEXT') ? block.getFieldValue('TEXT') : '').trim(),
          color: block.getField('COLOR') ? block.getFieldValue('COLOR') : '',
          count: block.getField('COUNT') ? Number(block.getFieldValue('COUNT')) : 0,
          flag: block.getField('FLAG') ? block.getFieldValue('FLAG') === 'TRUE' : false,
        },
      }
    } else if (block.type === 'lf_friends') {
      model.life.friends = Number(block.getFieldValue('COUNT')); model.life.used = true
    } else if (block.type === 'lf_butterflies') {
      model.life.butterflies = block.getFieldValue('FLAG') === 'TRUE'; model.life.used = true
    } else if (block.type === 'lf_time') {
      model.life.time = block.getFieldValue('TIME'); model.life.used = true
    }
  }
  return model
}

/** Maps any block id to the place it builds, if any. */
export function placeOfBlock(workspace: Blockly.Workspace, id: string | null) {
  const block = id ? workspace.getBlockById(id) : null
  return block ? placeOfType(block.type) : null
}

export const goals = (model: IslandModel) => places.map((place) => ({
  id: place.id, label: place.title, done: !!model.places[place.id], category: place.group as CategoryId,
  hint: `Next stop: the ${place.title}. Snap its block from ${place.group === 'learn' ? 'Learn' : 'Community'} into the island.`,
}))
