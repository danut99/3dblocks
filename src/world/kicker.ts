/** Where the explorer is while an island is being played, so props like the football can react to them. */
export const kicker = {
  active: false,
  x: 0,
  z: 0,
  /** Set by a prop when it gets kicked; the play scene turns it into a kick animation and clears it. */
  kicked: false,
}
