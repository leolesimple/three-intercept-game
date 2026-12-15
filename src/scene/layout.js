/**
 * Plan du hall de datacenter : 12 rangées de racks côte à côte dans la largeur,
 * groupées par paires face à face (6 allées froides de 2,6 m, séparées par 1,2 m
 * entre deux dos de racks). La caméra est à l'entrée d'une allée et regarde vers -z :
 * elle ne voit que les deux rangées de son allée, les autres sont masquées derrière.
 * Unités : mètres. Les rangées de racks courent le long de z.
 */

// Rack : armoire noire à porte perforée, porte tournée vers l'allée
export const RACK = { width: 0.6, height: 2.2, depth: 1.0, gap: 0.05 }
// Distance entre l'axe de l'allée et la porte d'un rack (allée de 2,6 m)
export const AISLE_HALF_WIDTH = 1.3
// Espace entre deux dos de racks de paires voisines
export const HOT_AISLE = 1.2
// Marge entre les derniers racks et les murs latéraux
const SIDE_MARGIN = 1.5
// Allée transversale entre le bout des rangées et le mur du fond
export const CROSS_AISLE = 4

const ROWS = 12
export const PAIRS = ROWS / 2
// Index de la paire dont l'allée est centrée sur la caméra (x = 0)
const CAMERA_PAIR = 3
// Distance entre les axes de deux allées voisines
const PAIR_PITCH = 2 * AISLE_HALF_WIDTH + 2 * RACK.depth + HOT_AISLE

// Dimensions du hall : les allées vont de frontZ (caméra) au mur du fond (backZ)
const X_MIN = -CAMERA_PAIR * PAIR_PITCH - (AISLE_HALF_WIDTH + RACK.depth) - SIDE_MARGIN
const X_MAX = (PAIRS - 1 - CAMERA_PAIR) * PAIR_PITCH + (AISLE_HALF_WIDTH + RACK.depth) + SIDE_MARGIN

export const ROOM = {
    height: 4,
    frontZ: 4,
    backZ: -14,
    rows: ROWS,
    xMin: X_MIN,
    xMax: X_MAX,
    width: X_MAX - X_MIN
}

// Un panneau de cloison fait 1 m de large, la texture en couvre 2
export const PANEL_WIDTH = 1
// Taille réelle couverte par une répétition de la texture du sol : 4x4 dalles, soit des dalles de 0,6 m
export const FLOOR_TILE_SIZE = 2.4

export const LENGTH = ROOM.frontZ - ROOM.backZ
export const CENTER_Z = (ROOM.frontZ + ROOM.backZ) / 2
export const CENTER_X = (ROOM.xMin + ROOM.xMax) / 2

// Les rangées commencent à 1 m de la caméra et s'arrêtent avant l'allée transversale
export const RACK_STEP = RACK.width + RACK.gap
export const ROW_START_Z = ROOM.frontZ - 1
export const ROW_END_Z = ROOM.backZ + CROSS_AISLE
export const RACKS_PER_ROW = Math.floor((ROW_START_Z - ROW_END_Z) / RACK_STEP)

/**
 * Axes des allées : une par paire de rangées
 */
export const aisleXs = Array.from({ length: PAIRS }, (_, pair) => (pair - CAMERA_PAIR) * PAIR_PITCH)

/**
 * Rangées de racks : position x du centre du rack, côté (-1 : gauche de l'allée, +1 : droite)
 */
export const rows = aisleXs.flatMap((aisleX) => [-1, 1].map((side) => ({
    side,
    aisleX,
    x: aisleX + side * (AISLE_HALF_WIDTH + RACK.depth / 2)
})))
