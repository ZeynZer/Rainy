# Rainy 💧

> Une goutte. Un long voyage.

**Rainy** est un jeu PWA d'arcade chill, jouable à une main. Tu es une goutte de pluie qui se détache d'un nuage et tombe à travers le cycle de l'eau : nuages, canopée, grottes, cristaux… puis tout recommence, à l'heure dorée, puis de nuit.

![Aperçu](docs/preview.jpg)

## Jouer

- **Mobile** : glisse ton doigt n'importe où sur l'écran pour guider la goutte (contrôle relatif, le doigt ne cache jamais la goutte).
- **Ordinateur** : souris, ou flèches ← → / A-D. `Espace` pour jouer ou rejouer, `Échap` pour mettre en pause.
- **Double-tap (ou double-clic / touche `S`)** : la goutte **se divise en deux**. Chaque goutte se pilote séparément, avec deux doigts : le doigt posé à gauche prend la goutte de gauche, l'autre la droite. Au clavier, ← → pour celle de gauche et A/D (Q/D) pour celle de droite. **Le score monte deux fois plus vite** (badge ×2). Si l'une éclate, l'autre continue. Double-tape encore pour les refusionner, ou colle-les l'une à l'autre.
- **Cascades** (dans la jungle) : glisse-toi dedans pour te reposer. L'eau te porte toute seule, tu es invincible et tu ramasses les gouttelettes au passage. Donne un coup de doigt franc sur le côté pour en sortir plus tôt.
- **Chemins** : les obstacles proposent des choix, par exemple un petit trou risqué qui contient des gouttelettes, ou un grand passage plus sûr. Tu croiseras aussi des fourches, des zigzags, des entonnoirs, des couloirs de lianes qui se balancent, des champs d'obstacles flottants, des nuées d'oiseaux et des éclairs (repère le scintillement avant qu'ils frappent).
- Évite les branches, les lianes, les oiseaux, les nuages d'orage, les stalactites et les cristaux.
- **Gouttelettes** : attrape-les pour **grossir**. Une grosse goutte encaisse un choc (elle rétrécit au lieu d'éclater), mais elle est plus dure à faufiler. À toi de doser le risque.
- Passe **au ras** d'un obstacle pour un petit *whoosh* étincelant.
- Le but : aller le plus loin possible, en kilomètres.

## Contenu

| Biome | Ambiance | Obstacles |
|---|---|---|
| Les Nuages | ciel menthe, nuages crème | nuages d'orage, grêle, oiseaux |
| La Canopée | jungle tropicale dense, monsteras, palmiers, fougères, hibiscus, nuées de lucioles, cascades | branches moussues, troncs, palmes, lianes fleuries, toiles d'araignée, oiseaux, toucans |
| *Le Sol* | transition : vise le trou dans la terre | |
| Les Grottes | sarcelle profonde, champignons bioluminescents, lucioles | corniches, champignons-étagères, stalactites, rochers, piliers, racines, chauves-souris |
| Les Cristaux | turquoise et lavande lumineux | amas de cristaux, éclats en orbite, colonnes, géodes |
| *La Source* | la lumière revient, nouveau cycle | |

- **Cycles** : jour → heure dorée → nuit, avec une vitesse et une difficulté qui augmentent.
- **6 gouttes à débloquer** (Rosée, Menthe, Pétale, Miel, Aurore irisée, Encre) selon ton record.
- **Collection** : biomes découverts et statistiques.
- Musique générative et sons synthétisés en temps réel (Web Audio, aucun fichier audio), retour haptique sur Android.
- FR / EN automatique.
- Le score est égal à la distance multipliée par le nombre de gouttes. Le record et les déblocages utilisent le score.

### Mode admin

Réglages → **Mode admin**. Une pastille `ADMIN` apparaît en haut à gauche pendant la partie et ouvre un panneau avec :
- invincibilité, affichage des hitbox, compteur FPS ;
- vitesse ×0 / ½ / 1 / 2 / 4. À ×0, glisse verticalement pour te balader dans le décor ;
- téléportation vers les Nuages, la Canopée, une Cascade, le Sol, les Grottes, les Cristaux, la Source, l'heure dorée ou la nuit ;
- outils : faire apparaître une cascade, +10 gouttelettes, diviser / fusionner.

Les parties où l'invincibilité, la vitesse modifiée ou la téléportation ont servi ne comptent pas pour le record.

## Technique

- **WebGL2 pur**, zéro dépendance et zéro étape de build : les fichiers sont servis tels quels.
- **Tout l'art est procédural**, peint au Canvas2D dans un **Web Worker** (OffscreenCanvas) pour ne jamais faire saccader la partie, puis envoyé au GPU sous forme de textures et d'atlas.
- La goutte est un **shader de réfraction** : SDF en forme de larme, effet lentille inversée, aberration chromatique, Fresnel et reflets spéculaires. Elle s'étire selon la vitesse et s'incline dans les virages.
- Les obstacles dangereux ont un **contour** calculé dans le shader (couleur selon le biome) pour qu'on les distingue du décor. Les cascades ont leur propre shader : filets d'eau animés, écume sur les bords et brume en bas.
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
