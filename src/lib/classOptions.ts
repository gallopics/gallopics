/** The Class dropdown's "All classes" */
export const ALL_CLASSES = ""

/**
 * Options of a Class dropdown, "2. 70 cm" before "10. 120 cm". The picked class
 * is always one of them, also when no photo is left in it.
 */
export function getClassOptions(
  classes: { name: string; count: number }[],
  picked: string
) {
  const listed =
    picked === ALL_CLASSES || classes.some(({ name }) => name === picked)
      ? classes
      : [...classes, { name: picked, count: 0 }]
  return [
    { label: "All classes", value: ALL_CLASSES },
    ...[...listed]
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true })
      )
      .map(({ name, count }) => ({ label: name, value: name, count })),
  ]
}
