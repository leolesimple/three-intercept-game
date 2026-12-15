import * as THREE from 'three'
import { canvasTexture } from './utils.js'
import { buildDetails } from './details.js'
import {
    ROOM, RACK, AISLE_HALF_WIDTH, LENGTH, CENTER_Z, CENTER_X, RACK_STEP,
    ROW_START_Z, ROW_END_Z, RACKS_PER_ROW, aisleXs, rows, PANEL_WIDTH, FLOOR_TILE_SIZE
} from './layout.js'

export { ROOM } from './layout.js'

/**
 * Hall de datacenter : sol, murs, plafond, racks, éclairage. Les détails (câbles,
 * panneaux, EXIT, tuyaux) sont dans details.js, les cotes dans layout.js.
 */

/**
 * Mur : blanc cassé lisse avec un joint vertical fin tous les PANEL_WIDTH mètres
 * (rendu de panneau de cloison isolé ou de plaque de plâtre peinte)
 */
const makeWallTexture = () => canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#e9ebee'
    g.fillRect(0, 0, w, h)
    for (const x of [0, w / 2]) {
        g.fillStyle = '#aab0ba'
        g.fillRect(x - 2, 0, 4, h)
        g.fillStyle = '#ffffff'
        g.fillRect(x + 2, 0, 2, h)
    }
})

/**
 * Porte de rack : tôle noire perforée (trous en quinconce)
 */
const makePerforatedTexture = () => canvasTexture(512, 1024, (g, w, h) => {
    g.fillStyle = '#15171b'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#050607'
    for (let y = 6; y < h; y += 12) {
        for (let x = ((y / 12) % 2) * 6 + 6; x < w; x += 12) {
            g.beginPath()
            g.arc(x, y, 2.6, 0, Math.PI * 2)
            g.fill()
        }
    }
})

const makePlane = (width, height, material) => new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)

const buildWalls = (room) => {
    const wallTexture = makeWallTexture()

    const makeMaterial = (lengthInMeters, heightInMeters = ROOM.height) => {
        const map = wallTexture.clone()
        map.needsUpdate = true
        map.repeat.set(lengthInMeters / (PANEL_WIDTH * 2), heightInMeters / (PANEL_WIDTH * 2))
        return new THREE.MeshStandardMaterial({ map, roughness: 0.85 })
    }

    // Mur du fond en trois morceaux autour de l'ouverture de la porte de sortie (au bout de l'allée de la caméra)
    const addBackPiece = (width, height, x, y) => {
        const piece = makePlane(width, height, makeMaterial(width, height))
        piece.position.set(x, y, ROOM.backZ)
        room.add(piece)
    }
    const doorLeft = -EXIT_DOOR.width / 2
    const doorRight = EXIT_DOOR.width / 2
    addBackPiece(doorLeft - ROOM.xMin, ROOM.height, (ROOM.xMin + doorLeft) / 2, ROOM.height / 2)
    addBackPiece(ROOM.xMax - doorRight, ROOM.height, (doorRight + ROOM.xMax) / 2, ROOM.height / 2)
    addBackPiece(EXIT_DOOR.width, ROOM.height - EXIT_DOOR.height, 0, (EXIT_DOOR.height + ROOM.height) / 2)

    // Mur derrière la caméra
    const front = makePlane(ROOM.width, ROOM.height, makeMaterial(ROOM.width))
    front.rotation.y = Math.PI
    front.position.set(CENTER_X, ROOM.height / 2, ROOM.frontZ)
    room.add(front)

    // Murs latéraux
    const left = makePlane(LENGTH, ROOM.height, makeMaterial(LENGTH))
    left.rotation.y = Math.PI / 2
    left.position.set(ROOM.xMin, ROOM.height / 2, CENTER_Z)
    room.add(left)

    const right = makePlane(LENGTH, ROOM.height, makeMaterial(LENGTH))
    right.rotation.y = -Math.PI / 2
    right.position.set(ROOM.xMax, ROOM.height / 2, CENTER_Z)
    room.add(right)
}

// Ouverture de la porte de sortie dans le mur du fond
const EXIT_DOOR = { width: 1.2, height: 2.1 }

/**
 * Porte au bout de l'allée : c'est là que les objets "passent" (game over).
 * Elle est ouverte vers l'extérieur : le vantail est rabattu dehors et on voit la lumière du jour.
 * Le bloc EXIT au-dessus est dans details.js
 */
const buildExitDoor = (room) => {
    const metal = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.6 })
    const z = ROOM.backZ

    // Cadre : deux montants et un linteau
    const jambGeometry = new THREE.BoxGeometry(0.08, EXIT_DOOR.height, 0.16)
    for (const x of [-EXIT_DOOR.width / 2 - 0.04, EXIT_DOOR.width / 2 + 0.04]) {
        const jamb = new THREE.Mesh(jambGeometry, metal)
        jamb.position.set(x, EXIT_DOOR.height / 2, z)
        room.add(jamb)
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(EXIT_DOOR.width + 0.16, 0.08, 0.16), metal)
    lintel.position.set(0, EXIT_DOOR.height + 0.04, z)
    room.add(lintel)

    // Vantail ouvert vers l'extérieur (z négatif), charnière côté gauche
    const hinge = new THREE.Group()
    hinge.position.set(-EXIT_DOOR.width / 2, 0, z - 0.02)
    hinge.rotation.y = Math.PI * 0.6
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(EXIT_DOOR.width, EXIT_DOOR.height, 0.05), metal)
    leaf.position.set(EXIT_DOOR.width / 2, EXIT_DOOR.height / 2, 0)
    hinge.add(leaf)
    room.add(hinge)

    // Dehors : sol, ciel clair en toile de fond
    const ground = makePlane(14, 14, new THREE.MeshStandardMaterial({ color: 0x8a8d93, roughness: 0.95 }))
    ground.rotation.x = -Math.PI / 2
    ground.position.set(0, 0, z - 7)
    room.add(ground)

    const skyTexture = canvasTexture(8, 256, (g, w, h) => {
        const gradient = g.createLinearGradient(0, 0, 0, h)
        gradient.addColorStop(0, '#9cc8f0')
        gradient.addColorStop(0.7, '#e6f1fb')
        gradient.addColorStop(1, '#fff7e6')
        g.fillStyle = gradient
        g.fillRect(0, 0, w, h)
    })
    skyTexture.wrapS = skyTexture.wrapT = THREE.ClampToEdgeWrapping
    const sky = makePlane(24, 10, new THREE.MeshBasicMaterial({ map: skyTexture, toneMapped: false }))
    sky.position.set(0, 5, z - 12)
    room.add(sky)

    // Lumière du jour qui entre dans l'allée par la porte
    const daylight = new THREE.PointLight(0xfff0d8, 14, 14, 2)
    daylight.position.set(0, 1.6, z - 1.5)
    room.add(daylight)
}

const buildCeiling = (room) => {
    const ceiling = makePlane(ROOM.width, LENGTH, new THREE.MeshStandardMaterial({ color: 0xf1f2f4, roughness: 0.9 }))
    ceiling.rotation.x = Math.PI / 2
    ceiling.position.set(CENTER_X, ROOM.height, CENTER_Z)
    room.add(ceiling)
}

/**
 * Sol : dalles Tiles040 (ambientCG, CC0), couleur + normale
 */
const buildFloor = (room) => {
    const loader = new THREE.TextureLoader()
    const color = loader.load('/textures/floor-color.jpg')
    const normal = loader.load('/textures/floor-normal.jpg')
    color.colorSpace = THREE.SRGBColorSpace

    for (const texture of [color, normal]) {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping
        texture.repeat.set(ROOM.width / FLOOR_TILE_SIZE, LENGTH / FLOOR_TILE_SIZE)
        texture.anisotropy = 8
    }

    const floor = makePlane(ROOM.width, LENGTH, new THREE.MeshStandardMaterial({
        map: color,
        normalMap: normal,
        roughness: 0.5
    }))
    floor.rotation.x = -Math.PI / 2
    floor.position.set(CENTER_X, 0, CENTER_Z)
    room.add(floor)
}

/**
 * Les 12 rangées de racks, en instances (corps, portes perforées, LED)
 */
const buildRacks = (room) => {
    const total = rows.length * RACKS_PER_ROW

    const bodies = new THREE.InstancedMesh(
        new THREE.BoxGeometry(RACK.depth, RACK.height, RACK.width),
        new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.6 }),
        total
    )
    const doorMaterial = new THREE.MeshStandardMaterial({ map: makePerforatedTexture(), roughness: 0.5, side: THREE.DoubleSide })
    const doorGeometry = new THREE.PlaneGeometry(RACK.width - 0.05, RACK.height - 0.1)
    const doors = new THREE.InstancedMesh(doorGeometry, doorMaterial, total)
    const leds = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.02, 0.03, 0.03),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        total * 6
    )

    const matrix = new THREE.Matrix4()
    const quaternion = new THREE.Quaternion()
    const position = new THREE.Vector3()
    const unit = new THREE.Vector3(1, 1, 1)
    const color = new THREE.Color()
    const up = new THREE.Vector3(0, 1, 0)

    let index = 0
    let ledIndex = 0
    // Racks de l'allée de la caméra : ce sont eux qui laissent sortir les cibles
    const slots = []
    const doorMatrices = []

    for (const row of rows) {
        // La porte regarde l'axe de l'allée : rotation y de -side * 90°
        quaternion.setFromAxisAngle(up, -row.side * Math.PI / 2)
        const doorX = row.aisleX + row.side * AISLE_HALF_WIDTH

        for (let i = 0; i < RACKS_PER_ROW; i++) {
            const z = ROW_START_Z - RACK.width / 2 - i * RACK_STEP

            bodies.setMatrixAt(index, matrix.makeTranslation(row.x, RACK.height / 2, z))

            position.set(doorX - row.side * 0.002, RACK.height / 2, z)
            doors.setMatrixAt(index, matrix.compose(position, quaternion, unit))
            doorMatrices[index] = matrix.clone()
            if (Math.abs(row.aisleX) < 1e-6) {
                slots.push({ index, side: row.side, aisleX: row.aisleX, doorX, z })
            }
            index++

            // 6 LED sur le bord de la porte, alternance bleu / vert
            for (let k = 0; k < 6; k++) {
                matrix.makeTranslation(doorX - row.side * 0.01, 0.5 + k * 0.28, z + RACK.width / 2 - 0.08)
                leds.setMatrixAt(ledIndex, matrix)
                leds.setColorAt(ledIndex, color.set((i + k) % 3 === 0 ? 0x3cff7a : 0x35d4ff))
                ledIndex++
            }
        }
    }

    room.add(bodies, doors, leds)

    return {
        ledBlinker: buildLedBlinker(leds),
        rackDoors: buildRackDoors(room, doors, doorMatrices, doorGeometry, doorMaterial, slots),
        slots
    }
}

// Ouverture maximale d'une porte de rack (radians)
const DOOR_MAX_ANGLE = Math.PI * 0.55

/**
 * Portes de racks qui s'ouvrent : la porte instanciée du rack est masquée pendant l'ouverture
 * et remplacée par une porte à charnière (créée à la demande, une par rack utilisé).
 * @returns {function(object, number): void} setOpen(slot, amount) avec amount de 0 (fermée) à 1 (ouverte)
 */
const buildRackDoors = (room, doors, doorMatrices, geometry, material, slots) => {
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0)
    const swingDoors = new Map()
    const width = RACK.width - 0.05

    const getSwingDoor = (slot) => {
        let pivot = swingDoors.get(slot.index)
        if (!pivot) {
            pivot = new THREE.Group()
            // Charnière sur le bord du rack côté fond de salle, la porte s'ouvre vers l'allée
            pivot.position.set(slot.doorX - slot.side * 0.004, RACK.height / 2, slot.z + width / 2)
            const mesh = new THREE.Mesh(geometry, material)
            mesh.rotation.y = -slot.side * Math.PI / 2
            mesh.position.z = -width / 2
            pivot.add(mesh)
            room.add(pivot)
            swingDoors.set(slot.index, pivot)
        }
        return pivot
    }

    return (slot, amount) => {
        const pivot = getSwingDoor(slot)
        const open = amount > 0
        pivot.visible = open
        pivot.rotation.y = slot.side * DOOR_MAX_ANGLE * amount
        doors.setMatrixAt(slot.index, open ? hidden : doorMatrices[slot.index])
        doors.instanceMatrix.needsUpdate = true
    }
}

// Couleurs des LED de port RJ45 : lien vert, activité orange, éteinte
const LED_COLORS = {
    link: new THREE.Color(0x3cff7a),
    activity: new THREE.Color(0xffa826),
    // Coupure : lien en alarme rouge, activité réseau à peine visible
    // Rouge à 50 % de la luminosité du vert
    alarm: new THREE.Color(0xff2a2a).multiplyScalar(0.5),
    faint: new THREE.Color(0xffa826).multiplyScalar(0.22),
    off: new THREE.Color(0x07110b)
}

// Pseudo-aléatoire déterministe (0 à 1) à partir de deux entiers
const hash = (a, b) => {
    const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return x - Math.floor(x)
}

/**
 * Fait clignoter les LED comme des ports RJ45 : une LED de lien verte quasi fixe
 * (micro-coupures rares) et une LED d'activité orange qui scintille par rafales,
 * chacune à son propre rythme. Pendant la coupure, le lien passe au rouge clignotant et
 * l'activité réseau s'éteint, avec quelques scintillements très faibles. Quand le courant
 * revient, des racks se rallument un par un (restored de 0 à 1) avant le retour complet.
 * Au moment de la coupure, chaque serveur bascule avec 0,05 s de retard sur le précédent dans
 * sa rangée (micro latence des onduleurs), et son clignotement garde ce décalage.
 * @returns {{update: function(number, number, number, number): void}} update(elapsedTime, blackout, restored, outageSince)
 */
const buildLedBlinker = (leds) => {
    const count = leds.count
    const rates = Float32Array.from({ length: count }, (_, i) => 4 + hash(i, 1) * 10)

    return {
        update: (elapsedTime, blackout, restored, outageSince) => {
            for (let i = 0; i < count; i++) {
                const rack = Math.floor(i / 6)
                const isLink = i % 2 === 0
                const tick = Math.floor(elapsedTime * rates[i])

                // Retard de coupure de ce serveur : 0,05 s par place dans la rangée
                const delay = (rack % RACKS_PER_ROW) * 0.05
                const stillOnBattery = blackout >= 0.5 && elapsedTime - outageSince < delay
                const powered = blackout < 0.5 || stillOnBattery || hash(rack, 21) < restored
                let color = LED_COLORS.off

                if (powered) {
                    if (isLink) {
                        color = hash(i, tick) > 0.04 ? LED_COLORS.link : LED_COLORS.off
                    } else {
                        // Rafales : l'activité alterne entre phases calmes et phases denses
                        const burst = hash(i, Math.floor(elapsedTime * 0.6) + 7) > 0.45
                        color = hash(i, tick + 99) < (burst ? 0.7 : 0.12) ? LED_COLORS.activity : LED_COLORS.off
                    }
                } else if (isLink) {
                    // Alarme : clignotement rouge, décalé de 0,05 s d'un serveur au suivant
                    color = ((elapsedTime - delay) * 0.9) % 1 < 0.5 ? LED_COLORS.alarm : LED_COLORS.off
                } else {
                    color = hash(i, tick + 7) < 0.035 ? LED_COLORS.faint : LED_COLORS.off
                }
                leds.setColorAt(i, color)
            }
            leds.instanceColor.needsUpdate = true
        }
    }
}

/**
 * Chemins de câbles métalliques au-dessus de chaque rangée, comme sur la photo de référence
 */
const buildCableTrays = (room) => {
    const material = new THREE.MeshStandardMaterial({ color: 0x9aa1ab, metalness: 0.6, roughness: 0.5 })
    const length = ROW_START_Z - ROW_END_Z

    for (const row of rows) {
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, length), material)
        tray.position.set(row.x, ROOM.height - 0.6, (ROW_START_Z + ROW_END_Z) / 2)
        room.add(tray)
    }
}

/**
 * Néons au-dessus de chaque allée + quelques lumières douces
 * (loin du plafond pour éviter une tache surexposée)
 */
// Intensités des lumières du hall : secteur présent / coupure de courant
const LIGHT_LEVELS = { hemisphere: 1.2, point: 4, hemisphereOutage: 0.04 }

const buildLights = (room) => {
    const hemisphere = new THREE.HemisphereLight(0xffffff, 0x99a0ad, LIGHT_LEVELS.hemisphere)
    room.add(hemisphere)

    const tubeGeometry = new THREE.BoxGeometry(0.1, 0.05, 2.4)
    const tubeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })

    // Un néon de l'allée de la caméra reste allumé en mode dégradé pendant la coupure (matériau à part)
    const degradedMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
    const DEGRADED_Z = -6

    for (const x of aisleXs) {
        for (let z = ROOM.frontZ - 2; z > ROOM.backZ; z -= 4) {
            const isDegraded = x === 0 && z === DEGRADED_Z
            const tube = new THREE.Mesh(tubeGeometry, isDegraded ? degradedMaterial : tubeMaterial)
            tube.position.set(x, ROOM.height - 0.04, z)
            room.add(tube)
        }
    }

    // Lumières douces : deux dans l'allée de la caméra, une par allée voisine
    const lightSpots = [[0, 0], [0, -7], ...aisleXs.filter((x) => x !== 0).map((x) => [x, -3])]
    const points = lightSpots.map(([x, z]) => {
        const light = new THREE.PointLight(0xffffff, LIGHT_LEVELS.point, 0, 2)
        light.position.set(x, 2, z)
        room.add(light)
        return light
    })

    const degradedLight = new THREE.PointLight(0xdfe9ff, 0, 9, 2)
    degradedLight.position.set(0, ROOM.height - 0.5, DEGRADED_Z)
    room.add(degradedLight)

    return { hemisphere, points, tubeMaterial, degradedMaterial, degradedLight }
}

/**
 * Construit la salle et la renvoie sous forme de groupe
 * @returns {THREE.Group}
 */
export const buildRoom = () => {
    const room = new THREE.Group()
    buildFloor(room)
    buildWalls(room)
    buildCeiling(room)
    const { ledBlinker, rackDoors, slots } = buildRacks(room)
    buildExitDoor(room)
    buildCableTrays(room)
    const lights = buildLights(room)
    const details = buildDetails(room)

    // Racks de l'allée et ouverture de leurs portes, utilisés par le lanceur de cibles
    room.userData.rackSlots = slots
    room.userData.setRackDoor = rackDoors

    // État du courant : blackout de 0 (secteur) à 1 (coupure), hint de 0 à 1 juste avant le retour du courant
    const power = { blackout: 0, hint: 0, outageSince: 0 }
    const darkTube = new THREE.Color(0x20232a)
    const lightTube = new THREE.Color(0xffffff)

    /**
     * Règle le courant de la salle
     * @param {number} blackout - 0 : secteur présent, 1 : coupure complète
     * @param {number} hint - 0 à 1 : annonce du retour du courant (lumières qui vacillent, racks qui se rallument)
     */
    room.userData.setPower = (blackout, hint = 0) => {
        power.blackout = blackout
        power.hint = hint
    }

    let wasBlackout = false

    /**
     * À appeler à chaque image : met à jour l'éclairage, les BAES et les LED des racks
     * @param {number} elapsedTime - temps écoulé en secondes
     */
    room.userData.update = (elapsedTime) => {
        const { blackout, hint } = power

        // On note l'instant où la coupure commence (pour décaler les serveurs)
        if (blackout >= 0.5 && !wasBlackout) power.outageSince = elapsedTime
        wasBlackout = blackout >= 0.5

        // Lumières : coupées pendant la coupure, elles vacillent un peu quand le courant va revenir
        const flicker = 0.65 + 0.35 * hash(Math.floor(elapsedTime * 14), 3)
        const lightFactor = THREE.MathUtils.clamp((1 - blackout) + blackout * hint * 0.35 * flicker, 0, 1)

        lights.hemisphere.intensity = LIGHT_LEVELS.hemisphereOutage + (LIGHT_LEVELS.hemisphere - LIGHT_LEVELS.hemisphereOutage) * lightFactor
        lights.points.forEach((light) => { light.intensity = LIGHT_LEVELS.point * lightFactor })
        lights.tubeMaterial.color.copy(darkTube).lerp(lightTube, lightFactor)

        // Néon dégradé : toujours allumé, avec des à-coups pendant la coupure
        const degraded = hash(Math.floor(elapsedTime * 9), 11) > 0.15 ? 1 : 0.25
        const degradedLevel = Math.max(lightFactor, blackout * (0.45 + 0.3 * degraded))
        lights.degradedMaterial.color.copy(darkTube).lerp(lightTube, degradedLevel)
        lights.degradedLight.intensity = 2.2 * degradedLevel

        details.setEmergency(THREE.MathUtils.clamp(1 - lightFactor, 0, 1))
        ledBlinker.update(elapsedTime, blackout, hint, power.outageSince)
    }

    return room
}
