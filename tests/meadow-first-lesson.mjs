import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
})

try {
  const { lessons } = await server.ssrLoadModule('/src/playground/levels.ts')
  const { createWorld, execute } = await server.ssrLoadModule('/src/playground/interpreter.ts')
  const lesson = lessons[0]
  const cases = [
    { moves: 1, expectedRows: [4], success: false },
    { moves: 3, expectedRows: [4, 3, 2], success: true },
    { moves: 4, expectedRows: [4, 3, 2, 1], success: false },
  ]

  for (const { moves, expectedRows, success } of cases) {
    const main = Array.from({ length: moves }, (_, i) => ({ op: 'move', id: `move-${i}` }))
    const steps = execute({ main, functions: {} }, createWorld(lesson.map), lesson.goals, lesson.finishProgram)
    const rows = []
    let next = steps.next()
    while (!next.done) {
      assert.equal(next.value.type, 'move')
      rows.push(next.value.y)
      next = steps.next()
    }
    assert.deepEqual(rows, expectedRows)
    assert.equal(next.value.success, success)
    if (moves === 4) assert.match(next.value.message, /walked past the flag/)
  }

  console.log('Passed Meadow first lesson with one, three and four moves.')
} finally {
  await server.close()
}
