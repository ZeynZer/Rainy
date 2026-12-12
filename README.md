# Rainy 💧

> Une goutte. Un long voyage.

**Rainy** est un jeu PWA d'arcade chill, jouable à une main. Tu es une goutte de pluie qui se détache d'un nuage et tombe à travers le cycle de l'eau : nuages, canopée, grottes, cristaux… puis tout recommence, à l'heure dorée, puis de nuit.

![Aperçu](docs/preview.jpg)

## Jouer

- **Mobile** : glisse ton doigt n'importe où sur l'écran pour guider la goutte (contrôle relatif, le doigt ne cache jamais la goutte).
- **Ordinateur** : souris, ou flèches ← → / A-D. `Espace` pour jouer ou rejouer, `Échap` pour mettre en pause.
- Évite les branches, les lianes, les oiseaux, les nuages d'orage, les stalactites et les cristaux.
- **Gouttelettes** : attrape-les pour **grossir**. Une grosse goutte encaisse un choc (elle rétrécit au lieu d'éclater), mais elle est plus dure à faufiler. À toi de doser le risque.
- Passe **au ras** d'un obstacle pour un petit *whoosh* étincelant.
- Le but : aller le plus loin possible, en kilomètres.

## Contenu

| Biome | Ambiance | Obstacles |
|---|---|---|
| Les Nuages | ciel menthe, nuages crème | nuages d'orage, grêle, oiseaux |
| La Canopée | jungle vert pistache, rayons de lumière | branches, lianes qui se balancent, grandes feuilles, oiseaux |
| *Le Sol* | transition : vise le trou dans la terre | |
| Les Grottes | sarcelle profonde, champignons bioluminescents, lucioles | corniches à stalactites, piliers, racines, chauves-souris |
| Les Cristaux | turquoise et lavande lumineux | amas de cristaux, éclats en rotation, colonnes, géodes |
| *La Source* | la lumière revient, nouveau cycle | |

- **Cycles** : jour → heure dorée → nuit, avec une vitesse et une difficulté qui augmentent.
- **6 gouttes à débloquer** (Rosée, Menthe, Pétale, Miel, Aurore irisée, Encre) selon ton record.
- **Collection** : biomes découverts et statistiques.
- Musique générative et sons synthétisés en temps réel (Web Audio, aucun fichier audio), retour haptique sur Android.
- FR / EN automatique.

## Technique

- **WebGL2 pur**, zéro dépendance et zéro étape de build : les fichiers sont servis tels quels.
- **Tout l'art est procédural**, peint au Canvas2D dans un **Web Worker** (OffscreenCanvas) pour ne jamais faire saccader la partie, puis envoyé au GPU sous forme de textures et d'atlas.
- La goutte est un **shader de réfraction** : SDF en forme de larme, effet lentille inversée, aberration chromatique, Fresnel et reflets spéculaires. Elle s'étire selon la vitesse et s'incline dans les virages.
- Parallaxe sur 4 couches, brume animée, rayons de lumière (god rays), particules d'ambiance par biome, étalonnage des couleurs par cycle, vignette, grain, flou sur l'écran de fin.
- **Résolution adaptative** : si les images par seconde chutent, la résolution baisse automatiquement (réglage *Qualité* : Auto / Haute / Éco).
- **PWA hors-ligne** : service worker avec précache, manifest, installable, écran maintenu allumé pendant la partie (Wake Lock).

```
index.html, style.css      interface (verre dépoli, animations à ressort)
src/main.js                démarrage, entrées, boucle, qualité adaptative
src/game.js                états, goutte, caméra, collisions, effets
src/world.js               obstacles, motifs de niveau, transitions
src/renderer.js            pipeline WebGL2
src/shaders.js             GLSL
src/biomes.js              séquence des biomes, palettes, cycles
src/art/*.js               peintres procéduraux par biome
src/artworker.js           génération de l'art hors du thread principal
src/audio.js               musique générative + effets sonores
```

## Lancer en local

```bash
python3 -m http.server 8080
# puis ouvre http://localhost:8080
```

Le service worker ne s'active pas sur `localhost` (pour éviter les soucis de cache pendant le développement).

## Déploiement

Chaque push sur `main` déploie le jeu sur **GitHub Pages** via `.github/workflows/pages.yml`. Il faut activer une seule fois *Settings → Pages → Source : GitHub Actions*.

---

Police : [Quicksand](https://fonts.google.com/specimen/Quicksand) (SIL Open Font License).
