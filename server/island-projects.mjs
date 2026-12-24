const themes = new Set(['lantern-marsh', 'cloudgarden'])
const shapes = new Set(['pebble', 'round', 'cove', 'jagged'])
const terrains = new Set(['plain', 'grass', 'meadow', 'flowers', 'forest', 'rocky'])
const amounts = new Set(['none', 'few', 'normal', 'lots'])
const sized = new Set(['pond', 'grove', 'blossoms', 'boulders', 'clearing'])
const coloured = new Set(['tree', 'grove', 'flowers', 'blossoms', 'rocks', 'boulders', 'trees', 'plants', 'stones'])
// Group blocks: the member kinds each may hold (trees and plants can also be 'mixed').
const groupTypes = {
  trees: ['tree', 'pine', 'palm', 'willow', 'cherry', 'mixed'], plants: ['flowers', 'bush', 'flowerbush', 'lilies', 'mixed'], stones: ['rocks'],
  row: ['fence', 'wall', 'hedge', 'posts', 'lamppost', 'groundlamp', 'torch'],
}
const layouts = new Set(['cluster', 'row', 'circle', 'grid'])
const styles = new Set(['main', 'cloudgarden', 'lantern-marsh', 'meadow', 'sand', 'snow'])
const optional = (value, allowed) => value === undefined || allowed.has(value)
const characters = new Set(['guide', 'gardener', 'mechanic', 'traveler'])
const buildings = new Set(['gate', 'workshop', 'atelier', 'arena', 'clubhouse', 'cafe', 'park', 'portal', 'bench', 'hedge', 'flowerbed',
  'football', 'tennis', 'playground', 'house', 'shop', 'lighthouse', 'windmill', 'gazebo'])
const decorations = new Set(['tree', 'flowers', 'rocks', 'pond', 'butterflies', 'grass', 'grove', 'blossoms', 'boulders', 'clearing', ...Object.keys(groupTypes), ...buildings])
// Buildings only take part in the story once they have a message.
const usable = ({ kind, text }) => !decorations.has(kind) || (buildings.has(kind) && text.trim() !== '')
const seatKinds = new Set(['bench', 'beanbag', 'stool', 'lounger', 'hammock'])
const kinds = new Set(['keeper', 'supply', 'lantern', 'beacon', 'vane', 'observatory', 'greenhouse', 'secret', 'sign', 'switch', ...decorations])
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const ranged = (value, min, max) => Number.isFinite(value) && value >= min && value <= max
const text = (value, max = 600) => typeof value === 'string' && value.length <= max
const id = (value) => text(value, 160) && value.length > 0
const list = (value, max) => Array.isArray(value) && value.length <= max
const point = (value) => record(value) && ranged(value.x, -100, 100) && ranged(value.z, -100, 100)
const copyPoint = ({ x, z }) => ({ x, z })

function validObject(value) {
  if (!point(value) || !id(value.id) || !kinds.has(value.kind) || !text(value.name, 60)) return false
  if (!text(value.text) || !text(value.result) || !text(value.action, 80)) return false
  if (value.locked !== undefined && !text(value.locked)) return false
  if (value.size !== undefined && (!sized.has(value.kind) || !ranged(value.size, 2, 10))) return false
  if (value.colour !== undefined && (!coloured.has(value.kind) || typeof value.colour !== 'string' || !/^#[0-9a-f]{6}$/i.test(value.colour))) return false
  if (value.turn !== undefined && (!(buildings.has(value.kind) || value.kind in groupTypes) || !ranged(value.turn, 0, 360))) return false
  const group = value.group
  if ((value.kind in groupTypes) !== (group !== undefined)) return false
  if (group !== undefined && !(record(group) && groupTypes[value.kind].includes(group.type) && Number.isInteger(group.count) && ranged(group.count, 1, 40) &&
      layouts.has(group.layout) && ranged(group.gap, 0, 10) && Number.isInteger(group.seed) && ranged(group.seed, 0, 99))) return false
  if (value.character !== undefined && (value.kind !== 'keeper' || !characters.has(value.character))) return false
  if (value.marker !== undefined && typeof value.marker !== 'boolean') return false
  const choices = value.choices
  return choices === undefined || (record(choices) && list(choices.options, 3) && choices.options.length >= 2 &&
    choices.options.every((choice) => text(choice, 80)) && Number.isInteger(choices.answer) && ranged(choices.answer, 0, choices.options.length - 1))
}

export function islandProjectMap(map) {
  if (!record(map) || !themes.has(map.theme) || !characters.has(map.player) ||
      !text(map.intro) || !text(map.ending, 100) || !point(map.spawn)) return null
  const rivers = map.rivers ?? []
  const roads = map.roads ?? []
  if (!list(map.land, 32) || !list(map.bridges, 64) || !list(rivers, 32) || !list(roads, 32) || !list(map.objects, 96) || !list(map.rules, 96)) return null
  if (!map.land.every((land) => point(land) && id(land.id) && ranged(land.rx, 2, 40) && ranged(land.rz, 2, 40) &&
      optional(land.shape, shapes) && optional(land.terrain, terrains) && optional(land.style, styles) &&
      optional(land.amount, amounts) && (land.variation === undefined || (Number.isInteger(land.variation) && ranged(land.variation, 0, 99))) &&
      (land.track === undefined || typeof land.track === 'boolean'))) return null
  if (!map.bridges.every((bridge) => record(bridge) && id(bridge.id) && text(bridge.name, 60) && point(bridge.from) && point(bridge.to))) return null
  if (!rivers.every((river) => record(river) && id(river.id) && text(river.name, 60) && point(river.from) && point(river.to) && ranged(river.width, 1, 8))) return null
  if (!roads.every((road) => record(road) && id(road.id) && text(road.name, 60) && point(road.from) && point(road.to) && ranged(road.width, 0.8, 4))) return null
  if (!map.objects.every(validObject)) return null
  const triggers = new Set(map.objects.filter(usable).map(({ id }) => id))
  const targets = new Set([...triggers, ...map.bridges.map(({ id }) => id)])
  const allIds = [...map.land, ...map.bridges, ...rivers, ...roads, ...map.objects, ...map.rules].map((item) => item?.id)
  if (new Set(allIds).size !== allIds.length || !allIds.every(id)) return null
  const seats = new Set(map.objects.filter(({ kind }) => seatKinds.has(kind)).map(({ id }) => id))
  if (!map.rules.every((rule) => record(rule) && (rule.kind === 'jump' ? rule.target === '' && list(rule.after, 0)
    : rule.kind === 'sit' ? seats.has(rule.target) && list(rule.after, 0)
    : (rule.kind === 'finish' ? rule.target === '' : rule.kind === 'unlock' && targets.has(rule.target)) &&
      list(rule.after, 2) && rule.after.length > 0 && rule.after.every((id) => triggers.has(id) && id !== rule.target)))) return null
  return {
    theme: map.theme, player: map.player, intro: map.intro, ending: map.ending, spawn: copyPoint(map.spawn),
    land: map.land.map(({ id, x, z, rx, rz, shape, terrain, style, amount, variation, track }) => ({ id, x, z, rx, rz, shape, terrain, style, amount, variation, ...(track ? { track } : {}) })),
    bridges: map.bridges.map(({ id, name, from, to }) => ({ id, name, from: copyPoint(from), to: copyPoint(to) })),
    rivers: rivers.map(({ id, name, from, to, width }) => ({ id, name, from: copyPoint(from), to: copyPoint(to), width })),
    roads: roads.map(({ id, name, from, to, width }) => ({ id, name, from: copyPoint(from), to: copyPoint(to), width })),
    objects: map.objects.map(({ id, name, kind, x, z, text, action, result, locked, character, choices, turn, size, colour, marker, group }) => ({
      id, name, kind, x, z, text, action, result, locked, character, turn, size, colour, ...(marker ? { marker } : {}),
      ...(group ? { group: { type: group.type, count: group.count, layout: group.layout, gap: group.gap, seed: group.seed } } : {}),
      choices: choices && { options: choices.options, answer: choices.answer },
    })),
    rules: map.rules.map(({ id, kind, target, after }) => ({ id, kind, target, after })),
  }
}
