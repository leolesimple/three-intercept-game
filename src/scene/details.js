import * as THREE from 'three'
import { canvasTexture } from './utils.js'
import { ROOM, RACK, LENGTH, CENTER_Z, ROW_START_Z, ROW_END_Z, RACK_STEP, aisleXs, rows } from './layout.js'

/**
 * Détails du hall : câbles, panneaux de rangées, panneaux EXIT, tuyaux incendie,
 * sprinklers, détecteurs de fumée et caméra de surveillance.
 */

// Hauteur des chemins de câbles (voir buildCableTrays dans room.js)
const TRAY_Y = ROOM.height - 0.6
const ROW_LENGTH = ROW_START_Z - ROW_END_Z
const ROW_CENTER_Z = (ROW_START_Z + ROW_END_Z) / 2

const CABLE_COLORS = [0xf2c200, 0x2a6cff, 0x1faa59, 0xe8601c, 0x2a2d33]

/**
 * Panneau de numéro de rangée : fond bleu foncé, "RANGÉE" et le numéro en grand
 */
const makeRowSignTexture = (number) => canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#0b3a6b'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 6
    g.strokeRect(6, 6, w - 12, h - 12)
    g.fillStyle = '#ffffff'
    g.textAlign = 'center'
    g.font = 'bold 26px sans-serif'
    g.fillText('RANGÉE', w / 2, 40)
    g.font = 'bold 66px sans-serif'
    g.fillText(String(number).padStart(2, '0'), w / 2, 106)
})

/**
 * Plan texturé d'un panneau (blanc non éclairé, lisible quelle que soit la lumière)
 */
const makeSignPlane = (texture, width, height) => new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
)

/**
 * Accroche un objet par deux tiges au plafond
 */
const hangObject = (room, object, width, height, x, y, z) => {
    object.position.set(x, y, z)
    room.add(object)

    const rodLength = ROOM.height - (y + height / 2)
    const rodGeometry = new THREE.CylinderGeometry(0.008, 0.008, rodLength, 6)
    const rodMaterial = new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.7, roughness: 0.4 })
    for (const dx of [-width / 2 + 0.06, width / 2 - 0.06]) {
        const rod = new THREE.Mesh(rodGeometry, rodMaterial)
        rod.position.set(x + dx, y + height / 2 + rodLength / 2, z)
        room.add(rod)
    }
}

/**
 * Numéros de rangées suspendus au plafond, deux par rangée (entrée et milieu de l'allée)
 */
const buildRowSigns = (room) => {
    rows.forEach((row, index) => {
        const texture = makeRowSignTexture(index + 1)
        for (const z of [ROW_START_Z - 0.4, -6]) {
            hangObject(room, makeSignPlane(texture, 0.7, 0.35), 0.7, 0.35, row.x, 3.0, z)
        }
    })
}

/**
 * Blocs EXIT : vrais panneaux ISO 7010 bilingues "SORTIE / EXIT" (Wikimedia Commons, domaine public),
 * montés dans un BAES (bloc autonome d'éclairage de sécurité) sur batterie, avec voyant vert de charge.
 * Secteur présent : face discrète, pas de halo. Coupure de courant : le BAES s'allume à fond
 * (face rétroéclairée, halo vert et petite lumière qui éclaire autour).
 */
const SIGN_RATIO = 325 / 1280
const BAES_DEPTH = 0.09
const BAES_FRAME = 0.03

const loadSignTexture = (file) => {
    const texture = new THREE.TextureLoader().load(file)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
}

// Halo vert doux autour des BAES (additif, comme un diffuseur lumineux)
const glowTexture = canvasTexture(128, 128, (g, w, h) => {
    const gradient = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,0.7)')
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.2)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
})

/**
 * Construit un BAES : boîtier blanc, face lumineuse (pas affectée par l'éclairage),
 * voyant de charge de la batterie et halo
 * @param {boolean} doubleSided - face lumineuse aussi à l'arrière (modèle suspendu)
 */
const makeBaes = (texture, width, doubleSided) => {
    const faceHeight = width * SIGN_RATIO
    const group = new THREE.Group()

    const housing = new THREE.Mesh(
        new THREE.BoxGeometry(width + BAES_FRAME * 2, faceHeight + BAES_FRAME * 2, BAES_DEPTH),
        new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.5 })
    )
    group.add(housing)

    // Face rétroéclairée : matériau non éclairé et non retouché par le tone mapping,
    // donc plus lumineux que le décor
    const faceMaterial = new THREE.MeshBasicMaterial({ map: texture, color: 0xcfcfcf, toneMapped: false })
    const front = new THREE.Mesh(new THREE.PlaneGeometry(width, faceHeight), faceMaterial)
    front.position.z = BAES_DEPTH / 2 + 0.001
    group.add(front)

    if (doubleSided) {
        const back = front.clone()
        back.rotation.y = Math.PI
        back.position.z = -BAES_DEPTH / 2 - 0.001
        group.add(back)
    }

    // Voyant vert : batterie chargée, dans le coin du cadre
    const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.011, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x4dff7a, toneMapped: false })
    )
    led.position.set(width / 2 + BAES_FRAME / 2, -faceHeight / 2 - BAES_FRAME / 2, BAES_DEPTH / 2 + 0.004)
    group.add(led)

    // Halo vert derrière et devant (visible à distance)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0x4dff9a,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    }))
    glow.scale.set(width * 1.5, faceHeight * 3, 1)
    glow.position.z = BAES_DEPTH / 2 + 0.02
    group.add(glow)

    // Lumière de secours : éclaire les surfaces proches, uniquement en cas de coupure
    const light = new THREE.PointLight(0x9dffc0, 0, 3, 2)
    light.position.z = 0.4
    group.add(light)

    // Niveau d'allumage de secours de 0 (secteur présent, discret) à 1 (coupure, à fond)
    const dimColor = new THREE.Color(0x858b88)
    const brightColor = new THREE.Color(0xdcdcdc)
    group.userData.setEmergency = (level) => {
        faceMaterial.color.copy(dimColor).lerp(brightColor, level)
        glow.material.opacity = 0.3 * level
        light.intensity = 0.9 * level
    }
    group.userData.setEmergency(0)

    return group
}

const buildExitSigns = (room) => {
    const baesList = []

    // Au-dessus de la porte du fond, flèche vers le bas
    const wallWidth = 1.1
    const wallBaes = makeBaes(loadSignTexture('/textures/exit-down.png'), wallWidth, false)
    wallBaes.position.set(0, 2.45, ROOM.backZ + BAES_DEPTH / 2)
    room.add(wallBaes)
    baesList.push(wallBaes)

    // Suspendu dans l'allée, flèche tout droit
    const hangingWidth = 1.0
    const hangingHeight = hangingWidth * SIGN_RATIO + BAES_FRAME * 2
    const hangingBaes = makeBaes(loadSignTexture('/textures/exit-up.png'), hangingWidth, true)
    hangObject(room, hangingBaes, hangingWidth, hangingHeight, 0, 3.1, -4)
    baesList.push(hangingBaes)

    return baesList
}

/**
 * Câbles : brins colorés posés sur les chemins de câbles, auges jaunes de fibre au-dessus
 * des allées et faisceaux qui descendent des chemins vers le haut des racks
 */
const buildCables = (room) => {
    // Brins posés sur chaque chemin de câbles
    for (const row of rows) {
        CABLE_COLORS.slice(0, 3).forEach((color, i) => {
            const strand = new THREE.Mesh(
                new THREE.BoxGeometry(0.04, 0.04, ROW_LENGTH),
                new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
            )
            strand.position.set(row.x + (i - 1) * 0.11, TRAY_Y + 0.05, ROW_CENTER_Z)
            room.add(strand)
        })
    }

    // Auge jaune de fibre au-dessus de chaque allée, à côté des néons
    const troughMaterial = new THREE.MeshStandardMaterial({ color: 0xf2b800, roughness: 0.5 })
    for (const aisleX of aisleXs) {
        const trough = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, ROW_LENGTH + 2), troughMaterial)
        trough.position.set(aisleX + 0.8, ROOM.height - 0.35, ROW_CENTER_Z)
        room.add(trough)
    }

    // Faisceaux : une courbe verticale avec une légère ondulation, instanciée sur chaque rack
    const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.04, -0.3, 0.05),
        new THREE.Vector3(-0.04, -0.65, 0.08),
        new THREE.Vector3(0, -1, 0)
    ])
    const dropLength = TRAY_Y - RACK.height
    const perRack = 2
    const bundles = new THREE.InstancedMesh(
        new THREE.TubeGeometry(curve, 16, 0.02, 6),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
        rows.length * Math.round(ROW_LENGTH / RACK_STEP) * perRack
    )

    const matrix = new THREE.Matrix4()
    const quaternion = new THREE.Quaternion()
    const position = new THREE.Vector3()
    const scale = new THREE.Vector3(1, dropLength, 1)
    const color = new THREE.Color()
    let index = 0

    for (const row of rows) {
        for (let z = ROW_START_Z - RACK.width / 2; z > ROW_END_Z && index < bundles.count; z -= RACK_STEP) {
            for (let k = 0; k < perRack && index < bundles.count; k++) {
                position.set(row.x + (k - 0.5) * 0.3, TRAY_Y, z)
                bundles.setMatrixAt(index, matrix.compose(position, quaternion, scale))
                bundles.setColorAt(index, color.setHex(CABLE_COLORS[(index * 7 + k) % CABLE_COLORS.length]))
                index++
            }
        }
    }
    bundles.count = index
    room.add(bundles)
}

/**
 * Tuyau rouge d'extinction au-dessus de chaque allée, avec sprinklers tous les 3 m,
 * et détecteurs de fumée au plafond
 */
const buildCeilingEquipment = (room) => {
    const pipeMaterial = new THREE.MeshStandardMaterial({ color: 0xc8261f, roughness: 0.5 })
    const pipeGeometry = new THREE.CylinderGeometry(0.04, 0.04, LENGTH - 1, 10)
    pipeGeometry.rotateX(Math.PI / 2)

    const sprinklerSpots = []
    const detectorSpots = []

    for (const aisleX of aisleXs) {
        const pipe = new THREE.Mesh(pipeGeometry, pipeMaterial)
        pipe.position.set(aisleX - 0.8, ROOM.height - 0.3, CENTER_Z)
        room.add(pipe)

        for (let z = ROOM.frontZ - 1.5; z > ROOM.backZ + 0.5; z -= 3) {
            sprinklerSpots.push([aisleX - 0.8, ROOM.height - 0.38, z])
        }
        for (let z = ROOM.frontZ - 3; z > ROOM.backZ + 1; z -= 6) {
            detectorSpots.push([aisleX + 0.5, ROOM.height - 0.02, z])
        }
    }

    const sprinklers = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8),
        new THREE.MeshStandardMaterial({ color: 0xd9b25a, metalness: 0.6, roughness: 0.4 }),
        sprinklerSpots.length
    )
    sprinklerSpots.forEach((spot, i) => sprinklers.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...spot)))
    room.add(sprinklers)

    const detectors = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16),
        new THREE.MeshStandardMaterial({ color: 0xf6f6f6, roughness: 0.6 }),
        detectorSpots.length
    )
    detectorSpots.forEach((spot, i) => detectors.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...spot)))
    room.add(detectors)
}

/**
 * Caméra de surveillance en dôme près de la porte du fond
 */
const buildSecurityCamera = (room) => {
    const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.4 })
    )
    dome.rotation.x = Math.PI
    dome.position.set(1.4, ROOM.height - 0.04, ROOM.backZ + 1.2)
    room.add(dome)

    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0x0b0d12 }))
    lens.position.set(1.4, ROOM.height - 0.13, ROOM.backZ + 1.27)
    room.add(lens)
}

/**
 * Ajoute tous les détails au hall
 * @returns {{setEmergency: function(number): void}} niveau d'allumage des BAES, de 0 (secteur) à 1 (coupure)
 */
export const buildDetails = (room) => {
    buildRowSigns(room)
    const baesList = buildExitSigns(room)
    buildCables(room)
    buildCeilingEquipment(room)
    buildSecurityCamera(room)

    return {
        setEmergency: (level) => baesList.forEach((baes) => baes.userData.setEmergency(level))
    }
}
