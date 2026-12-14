import type { Def } from './Gear'

// Silhouettes are drawn in a shared 96-unit view box. Etched marks follow the selected upgrade level.
const shapes = [
  'M17 84L12 79 31 60 19 47 23 43 36 54 78 11 87 8 84 20 42 62 52 75 48 78 36 67Z M40 58L79 17',
  'M14 82L10 78 53 35 39 21 52 8 88 44 75 57 61 43Z M48 15L81 48 M56 22L74 40 M28 62L33 67',
  'M7 36H25L34 29H69L73 34H89V44H64L58 55H42L34 70H20L25 48H7Z M34 39H68 M39 29V23H58V29 M10 42H22',
  'M9 31H76L86 36V48H53L46 60H35L30 76H13L21 47H9Z M22 40H74 M34 49H42L38 56H31',
  'M11 86L8 83 58 30 54 21 88 7 72 42 64 37Z M61 33L83 13 M21 72L25 76',
  'M17 40L24 22 39 12H57L72 22 79 40 74 66 57 79H39L22 66Z M23 38L48 43 73 38 67 50 48 55 29 50Z M43 69H53 M32 21L41 34',
  'M36 15L48 21 60 15 81 24 71 46 66 74 48 84 30 74 25 46 15 24Z M28 35L48 46 68 35 M29 52L48 61 67 52 M45 28L48 32 51 28 M48 61V80',
  'M27 77L21 56 10 41 18 34 28 43V17L37 15 39 34V10H48L50 34 53 13 62 15 61 38 67 24 75 29 71 56 65 77Z M31 54L47 44 63 54 46 66Z M28 72H66',
  'M29 12H63L57 48 72 58 85 66 81 80H12V64L21 49Z M15 70H82 M25 30L59 36 M24 42L57 48 M45 57L56 63',
  'M24 39L32 22 48 10 64 22 72 39 53 30V62L64 66 69 53 78 50 76 71 61 84H35L20 71 18 50 27 53 32 66 43 62V30Z M48 17V44',
  'M48 8L80 27V67L48 86 16 67V27Z M48 20L66 47 48 73 30 47Z M16 27L30 47 16 67 M80 27L66 47 80 67',
  'M23 14H73V82H23Z M34 25H62V53H34Z M34 64H62 M34 72H52 M13 29H23 M13 47H23 M73 30H83 M73 48H83',
  'M32 11H64V27L75 39V77L66 85H30L21 77V39L32 27Z M32 21H64 M43 40H53V51H64V61H53V72H43V61H32V51H43Z',
]
export function sketch(d: Def, plus: number) {
  const pattern = shapes[d.weapon ?? 4 + d.slot]
  return (
    '<svg class="schematic r' +
    d.rarity +
    '" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="40" stroke-dasharray="2 5" stroke="currentColor" fill="none"/><path d="' +
    pattern +
    '" fill="currentColor" fill-opacity=".19" stroke-width="2" stroke-linejoin="round" stroke="currentColor"/>' +
    Array.from(
      { length: plus },
      (_, i) => '<rect x="' + (14 + 7 * i) + '" y="91" width="5" height="3" fill="currentColor"/>',
    ).join('') +
    '</svg>'
  )
}
