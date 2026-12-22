// Styles proposés au beatmaker pour sa pochette.
// Chaque style décrit une vraie technique (photo, impression, collage) : c'est
// ce qui évite le rendu lisse et néon des images générées par défaut.
export const COVER_STYLES = [
  {
    id: 'flash',
    label: 'Photo au flash',
    prompt:
      'Style: 35mm compact camera snapshot with direct flash, hard shadows, slight motion blur, dark background, film grain, 2000s rap mixtape energy.',
  },
  {
    id: 'nuit',
    label: 'Rue de nuit',
    prompt:
      'Style: documentary night street photography in a French city, sodium street lamps, wet asphalt, deep blacks, muted colours, pushed film grain.',
  },
  {
    id: 'noir-blanc',
    label: 'Noir et blanc',
    prompt:
      'Style: high contrast black and white darkroom print, coarse grain, tight framing, visible dust and scratches.',
  },
  {
    id: 'collage',
    label: 'Collage papier',
    prompt:
      'Style: handmade paper collage, torn edges, tape, photocopied halftone cutouts, two spot colours on off-white paper, scanned flat.',
  },
  {
    id: 'affiche',
    label: 'Affiche imprimée',
    prompt:
      'Style: two-colour screen printed street poster, misregistered flat inks, rough paper texture, bold simple silhouette.',
  },
  {
    id: 'objet',
    label: 'Nature morte',
    prompt:
      'Style: single everyday object still life, plain coloured backdrop, one hard light source, sharp shadow, large format photography.',
  },
  {
    id: 'peinture',
    label: 'Peinture',
    prompt:
      'Style: expressive oil painting on canvas, thick visible brush strokes, limited earthy palette with one strong accent.',
  },
] as const
