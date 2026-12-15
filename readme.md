# Three Intercept Game

## Setup
Use Node/Vite [Node.js](https://nodejs.org/en/download/).


``` bash
# Install dependencies
npm install

# Run the local server at localhost:8080
npm run dev

# Build for production in the dist/ directory
npm run build
```

## Crédits des modèles 3D

Modèles récupérés sur [Poly Pizza](https://poly.pizza), sous licence [Creative Commons Attribution](https://creativecommons.org/licenses/by/3.0/) (CC BY). Fichiers dans `static/models/`.

| Fichier | Titre | Auteur | Source |
|---|---|---|---|
| `server-rack.glb` | server rack | Jeremy Eyring | https://poly.pizza/m/6ijQclm8jxw |
| `modern-router.glb` | Modern Router | J-Toastie | https://poly.pizza/m/6UHtXKKQJy |
| `drive.glb` | Drive | Poly by Google | https://poly.pizza/m/1bjSnR2uT-q |
| `thumb-drive.glb` | Thumb drive | Poly by Google | https://poly.pizza/m/8DhBCSmGQ2I |

Les modèles sont utilisés tels quels, sans modification (format GLB téléchargé depuis le site).

## Crédits des textures

Textures issues de [ambientCG](https://ambientcg.com), licence [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (crédit facultatif). Fichiers dans `static/textures/`.

| Fichiers | Source | Usage |
|---|---|---|
| `floor-color.jpg`, `floor-normal.jpg` | [Tiles040](https://ambientcg.com/a/Tiles040) (1K JPG, cartes couleur et normale OpenGL) | Sol de la salle |

## Crédits des panneaux de sortie

Panneaux ISO 7010 bilingues français/anglais "SORTIE / EXIT", par The Navigators, [Wikimedia Commons](https://commons.wikimedia.org), domaine public. Fichiers dans `static/textures/`.

| Fichier | Source |
|---|---|
| `exit-down.png` | [ISO 7010 - Exit Down - FR EN.svg](https://commons.wikimedia.org/wiki/File:ISO_7010_-_Exit_Down_-_FR_EN.svg) |
| `exit-up.png` | [ISO 7010 - Exit Up - FR EN.svg](https://commons.wikimedia.org/wiki/File:ISO_7010_-_Exit_Up_-_FR_EN.svg) |

## Nombre d'objets : choix par rapport au sujet

Le sujet donne 5 objets à 10 points, 2 objets à 50 points et 1 objet à 100 points. Ces quantités sont respectées : ce sont les objets qui existent dans le niveau 1 (le « stock »).

Par contre, ils ne sortent pas tous en même temps. Au niveau 1, seuls 3 objets au maximum sont en jeu simultanément, et le jeu en autorise un de plus toutes les 5 secondes (1 au début, puis 2, puis 3). Le but est d'avoir un début calme pour laisser le temps de comprendre la coupure de courant et de viser. Un objet détruit ou évadé retourne dans le stock et peut ressortir plus tard d'un autre rack.

Ce nombre augmente ensuite avec les niveaux (voir `getLevelConfig` dans `src/script.js`) :

| Niveau | Vitesse | Objets en même temps (max) | Stock |
|---|---|---|---|
| 1 | x1 | 3 | 5 / 2 / 1 |
| 2 | x1,3 | 3 | 5 / 2 / 1 |
| 3 | x1,3 | 5 | 10 / 4 / 2 |
| 4 | x1,6 | 5 | 10 / 4 / 2 |
| 5 | x1,6 | 7 | 15 / 6 / 3 |

Les niveaux pairs accélèrent les objets, les niveaux impairs (à partir du 3) en ajoutent.
