# RAINY — Direction artistique et transitions

Claude, applique ces améliorations dans la PWA existante. Garde la palette, le logo, les commandes, les distances de progression et le rythme calme du jeu. Conserve les cascades, les choix de trajectoire et les obstacles déjà intégrés. Applique les principes de lisibilité aux variantes existantes. Les planches illustrent des intentions visuelles. Conserve les couches animées et l’interface du jeu. La goutte est agrandie sur la première planche pour montrer ses reflets.

## 1. Une descente continue entre tous les biomes
![Du ciel à la canopée](01-transition.png)

De gauche à droite, observe comment la végétation apparaît. Sur plusieurs hauteurs d’écran, fais apparaître les premiers signes du biome suivant au loin avant de retirer les derniers éléments du précédent. Du ciel à la canopée, laisse émerger quelques cimes dans la brume sous les nuages. Les nuages se dissipent, les arbres gagnent en contraste, puis les premières branches entrent par les côtés. Fais évoluer ensemble lumière, palette, brouillard et ambiance sonore si elle existe. Pilote cette transition par la distance parcourue avec une interpolation douce. Maintiens le défilement et la parallaxe sans réinitialiser les couches. Applique ce principe à chaque frontière, y compris vers le biome inférieur. Laisse une courte respiration au moment où le nom apparaît.

## 2. Des textures douces et continues
Corrige les troncs qui se terminent en rectangles dans le vide. Prolonge-les hors champ ou perds-les dans la brume. Utilise des dégradés souples, des silhouettes irrégulières et quelques nervures discrètes. Vérifie les raccords des décors pendant le défilement. Évite les motifs répétés, le grain marqué et les feuillages flous qui masquent la trajectoire. Adoucis le nuage d’orage avec des volumes gris-bleu et un éclair interne discret, toujours identifiable.

## 3. Des obstacles naturels et variés
![Rameau, liane et feuille](02-obstacles.png)

 Alterne rameaux effilés, lianes souples et feuilles arquées. Varie courbure, longueur, côté et disposition des feuilles avec modération. Ancre chaque obstacle à un support plausible ou hors champ. Évite les répétitions immédiates. Alterne passages guidés et zones dégagées. Garde toujours une issue atteignable à la vitesse courante. Les obstacles sont nets et plus contrastés que le décor. Fais suivre les collisions à leur silhouette, sans rectangle invisible dans le creux d’une liane.

## 4. La goutte doit rester le premier point de repère
Reflet blanc décentré, fin liseré pétrole à la base, légère réfraction et déformation souple au déplacement. Atténue le halo des gouttelettes à collecter et dispose-les en courbes naturelles qui suggèrent une voie sûre. Préserve la lisibilité du compteur sur les branches. À la collision, laisse voir une petite éclaboussure avant le flou. En français, affiche les distances avec une virgule. Vérifie la zone sûre sur iPhone en mode installé.

## Vérification
Teste chaque frontière à vitesse normale et élevée, y compris celle du dernier biome. Vérifie les raccords, la fluidité sur mobile, les collisions et la lisibilité sur fond clair et sombre. Indique les changements effectués et les tests restant à faire.
