/**
 * The 88 constellations of the IAU. The figures were drawn by us from the IAU's charts
 * (IAU and Sky & Telescope, CC BY 4.0): each line runs through stars given by their
 * Hipparcos numbers. A constellation with no lines has only its name, near the star given.
 */
export const CONSTELLATIONS: readonly (readonly [id: string, name: string, lines: string])[] = [
  ['Ori', 'Orion', '27989 26727 27366 24436 25930 25336 27989, 26727 26311 25930'],
];
