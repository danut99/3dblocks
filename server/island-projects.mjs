const themes = new Set(['lantern-marsh', 'cloudgarden'])
const characters = new Set(['guide', 'gardener', 'mechanic', 'traveler'])
const decorations = new Set(['tree', 'flowers', 'rocks'])
const kinds = new Set(['keeper', 'supply', 'lantern', 'beacon', 'vane', 'observatory', 'greenhouse', 'secret', 'sign', 'switch', ...decorations])
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const ranged = (value, min, max) => Number.isFinite(value) && value >= min && value <= max
const text = (value, max = 600) => typeof value === 'string' && value.length <= max
const id = (value) => text(value, 160) && value.length > 0
const list = (value, max) => Array.isArray(value) && value.length <= max
const point = (value) => record(value) && ranged(value.x, -42, 42) && ranged(value.z, -42, 42)
const copyPoint = ({ x, z }) => ({ x, z })

function validObject(value) {
  if (!point(value) || !id(value.id) || !kinds.has(value.kind) || !text(value.name, 60)) return false
  if (!text(value.text) || !text(value.result) || !text(value.action, 80)) return false
  if (value.locked !== undefined && !text(value.locked)) return false
  if (value.character !== undefined && (value.kind !== 'keeper' || !characters.has(value.character))) return false
  const choices = value.choices
  return choices === undefined || (record(choices) && list(choices.options, 3) && choices.options.length >= 2 &&
    choices.options.every((choice) => text(choice, 80)) && Number.isInteger(choices.answer) && ranged(choices.answer, 0, choices.options.length - 1))
}

export function islandProjectMap(map) {
  if (!record(map) || !themes.has(map.theme) || !characters.has(map.player) ||
      !text(map.intro) || !text(map.ending, 100) || !point(map.spawn)) return null
  if (!list(map.land, 32) || !list(map.bridges, 64) || !list(map.objects, 96) || !list(map.rules, 96)) return null
  if (!map.land.every((land) => point(land) && id(land.id) && ranged(land.rx, 2, 20) && ranged(land.rz, 2, 20))) return null
  if (!map.bridges.every((bridge) => record(bridge) && id(bridge.id) && text(bridge.name, 60) && point(bridge.from) && point(bridge.to))) return null
  if (!map.objects.every(validObject)) return null
  const triggers = new Set(map.objects.filter(({ kind }) => !decorations.has(kind)).map(({ id }) => id))
  const targets = new Set([...triggers, ...map.bridges.map(({ id }) => id)])
  const allIds = [...map.land, ...map.bridges, ...map.objects, ...map.rules].map((item) => item?.id)
  if (new Set(allIds).size !== allIds.length || !allIds.every(id)) return null
  if (!map.rules.every((rule) => record(rule) && (rule.kind === 'finish' ? rule.target === '' : rule.kind === 'unlock' && targets.has(rule.target)) &&
      list(rule.after, 2) && rule.after.length > 0 && rule.after.every((id) => triggers.has(id) && id !== rule.target))) return null
  return {
    theme: map.theme, player: map.player, intro: map.intro, ending: map.ending, spawn: copyPoint(map.spawn),
    land: map.land.map(({ id, x, z, rx, rz }) => ({ id, x, z, rx, rz })),
    bridges: map.bridges.map(({ id, name, from, to }) => ({ id, name, from: copyPoint(from), to: copyPoint(to) })),
    objects: map.objects.map(({ id, name, kind, x, z, text, action, result, locked, character, choices }) => ({
      id, name, kind, x, z, text, action, result, locked, character,
      choices: choices && { options: choices.options, answer: choices.answer },
    })),
    rules: map.rules.map(({ id, kind, target, after }) => ({ id, kind, target, after })),
  }
}
