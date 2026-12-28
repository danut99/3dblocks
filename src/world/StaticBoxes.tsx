import { createContext, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three'
import type { Group } from 'three'

export const batchBoxes = createContext(false)

/** One draw per model for fixed, solid boxes. Leave moving parts outside this group. */
export function StaticBoxes({ children, roughness, shadows = false }: {
  children: ReactNode; roughness: number; shadows?: boolean
}) {
  const root = useRef<Group>(null)
  useLayoutEffect(() => {
    const group = root.current!
    group.updateWorldMatrix(true, true)
    const inverse = new Matrix4().copy(group.matrixWorld).invert()
    const boxes: Group[] = []
    group.traverse(object => {
      if (object.userData.boxColor) boxes.push(object as Group)
    })
    if (!boxes.length) return
    const geometry = new BoxGeometry()
    const material = new MeshStandardMaterial({ roughness })
    const mesh = new InstancedMesh(geometry, material, boxes.length)
    mesh.castShadow = mesh.receiveShadow = shadows
    const transform = new Matrix4()
    const color = new Color()
    boxes.forEach((box, i) => {
      mesh.setMatrixAt(i, transform.multiplyMatrices(inverse, box.matrixWorld))
      mesh.setColorAt(i, color.set(box.userData.boxColor))
    })
    group.add(mesh)
    return () => {
      group.remove(mesh)
      mesh.dispose()
      geometry.dispose()
      material.dispose()
    }
  }, [children, roughness, shadows])
  return <batchBoxes.Provider value={true}><group ref={root}>{children}</group></batchBoxes.Provider>
}
