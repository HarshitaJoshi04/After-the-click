const entries = [
  ['In Quiet Company', 'WILDLIFE', 'A still reptile pauses beside weathered stone, caught between shadow and light.', '4 / 5'],
  ['Sunlit Pause', 'WILDLIFE', 'A watchful pause on a green afternoon, rendered in warm, natural color.', '1199 / 1600'],
  ['Amber Wings', 'WILDLIFE', 'A small wing catches a pool of golden light against the garden’s deep shade.', '1 / 1'],
  ['The Forest Keeps Its Light', 'NATURE', 'Sunlight threads through a dense canopy and disappears into the undergrowth.', '809 / 1439'],
  ['After the Rain', 'NATURE', 'Water gathers on a leaf, holding the surrounding greens in miniature.', '1600 / 1266'],
  ['Moon Over the City', 'NIGHT', 'A bright moon hangs above the dark outline of the city at night.', '1 / 1'],
  ['Soft Focus', 'ANIMAL PORTRAIT', 'In a quiet room, a pair of watchful eyes finds the camera.', '874 / 548'],
  ['By the Water', 'WILDLIFE', 'White birds drift together across a calm stretch of water.', '1 / 1'],
  ['Winged Visitor', 'WILDLIFE', 'A pale butterfly rests for a moment on a broad green leaf.', '1 / 1'],
  ['Garden Notes I', 'BOTANICAL', 'A small triptych gathers a quiet study of yellow blossoms.', '1079 / 1349'],
  ['Garden Notes II', 'BOTANICAL', 'Pink flowers and a sunlit garden, gathered like pages from a field journal.', '1079 / 1349'],
  ['Color in Bloom', 'BOTANICAL', 'Bright red and yellow blooms overlap in a vivid garden study.', '1079 / 1349'],
  ['Summer Rain', 'BOTANICAL', 'A cluster of pale pink flowers holds the softness of a summer shower.', '1079 / 1349'],
  ['Petal Study', 'BOTANICAL', 'One vivid pink blossom opens against a soft, cool background.', '1079 / 1349'],
  ['A Little Light', 'BOTANICAL', 'Small purple blossoms glow against a quiet pattern of light.', '1079 / 1349'],
]

const scatter = {desktop: [[-40, -30, -7], [-27, -12, 5], [-14, -34, -3], [-3, -16, 8], [10, -36, -6], [22, -18, 4], [34, -33, -5], [44, -10, 7], [-43, 4, 6], [-30, 18, -4], [-17, 2, 3], [15, 3, -7], [28, 15, 5], [40, 22, -3], [-6, -4, -5]], tablet: [[-38, -30, -7], [-22, -14, 5], [-8, -34, -3], [5, -14, 8], [20, -34, -6], [34, -16, 4], [-40, 4, 6], [-25, 20, -4], [-10, 4, 3], [10, 6, -7], [26, 5, 5], [40, 20, -3], [-2, 22, -5], [38, -38, -2], [-30, -40, 3]], mobile: [[-30, -34, -7], [0, -38, 4], [30, -32, -4], [-34, -14, 5], [-6, -18, -6], [26, -12, 7], [-28, 6, -4], [2, 2, 5], [32, 8, -6], [-33, 22, 6], [-2, 24, -3], [30, 26, 5], [-14, 12, -8], [16, -26, 3], [12, 16, -2]]}

// Width of each full-size source, used for the gallery's responsive srcset.
const fullWidths = [1024, 959, 640, 720, 1280, 1079, 874, 1079, 1079, 1024, 1024, 1024, 1024, 1024, 1024]

export const photos = entries.map(([title, category, description], index) => {
  const id = `harshita-${String(index + 1).padStart(2, '0')}`
  const position = Object.fromEntries(Object.entries(scatter).map(([k, v]) => [k, { x: v[index][0], y: v[index][1] }]))
  const rotation = Object.fromEntries(Object.entries(scatter).map(([k, v]) => [k, v[index][2]]))
  return {
    id, title, category, description,
    image: `/images/photos/${id}.webp`,
    fanImage: `/images/photos/${id}-fan.webp`,
    gridImage: `/images/photos/${id}-grid.webp`,
    fullWidth: fullWidths[index],
    alt: `${title}. ${description}`,
    aspectRatio: '4 / 5', // every print is cropped to the same frame; the viewer shows it uncropped
    fullRatio: entries[index][3],
    position, rotation,
  }
})
