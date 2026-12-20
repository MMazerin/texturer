# Texturer 0.2.0

**[Télécharger le fichier autonome depuis GitHub](https://github.com/MMazerin/texturer/releases/latest/download/Texturer.html)** puis l’ouvrir localement. Depuis la vue du code GitHub, le lien vers le fichier HTML affiche son contenu source.

Atelier de matériaux PBR en français, utilisable hors ligne. Ouvrir **[Texturer.html](Texturer.html)** dans un navigateur de bureau récent. Le fichier contient l’application, les dépendances et deux exemples générés localement. Pas de compte, de serveur ou d’installation pour l’utilisateur. Le navigateur doit autoriser JavaScript et les workers locaux. WebGL 2 sert à la vue 3D.

## Essai en une minute

1. Dans **Image**, manipuler le cube, tourner la lumière et changer la rugosité. Glisser une image sur la vignette ou cliquer pour choisir un fichier. Le recadrage centré conserve les proportions en coupant les bords du grand axe. Choisir **Étirer au carré** pour conserver tout le cadre. Les anciennes recettes sans indication de cadrage gardent le mode étiré.
2. Cliquer sur **Normale** puis choisir la répétition 4 × 4 pour examiner les raccords. Revenir à **Aperçu 3D**. Le choix de répétition en haut concerne seulement la prévisualisation.
3. Dans **Maillages**, l’exemple projette un médaillon sur un plan. Augmenter **Grain de l’image → Intensité** à 0,7 et appuyer sur **Calculer la projection**. La répétition du grain dans la colonne de gauche est inscrite dans le résultat.
4. **PNG** exporte la carte sélectionnée, encadrée en orange. **Exporter le pack** donne toutes les cartes et settings.json. **Sauver réglages** et **Charger** permettent de réutiliser les réglages dans le même onglet. Les images et OBJ restent à conserver séparément. Les données en mémoire sont perdues à la fermeture.

## Calcul 4K et inspection

Sélectionner **4096 · 4K** puis **Calculer en 4K**. Dans l’onglet Image, modifier les curseurs produit un aperçu 1 024 px et suspend l’export jusqu’au calcul final. Dans Maillages, relancer la projection après un changement. Pour une première passe, mettre les rayons d’occlusion à zéro puis augmenter si nécessaire. Une source trop petite ne gagnera pas de détails réels par agrandissement.

Les PNG sont calculés en 4 096 × 4 096 dans le worker, puis encodés un par un. Les aperçus 3D et la mosaïque sont limités à 1 024 px par carte en mode 4K. Dans **Carte 2D**, cliquer sur **1:1** puis glisser pour examiner le fichier complet. Recliquer pour retrouver la mosaïque. Le navigateur convertit la hauteur 16 bits pour l’écran. Le fichier téléchargé conserve ses 16 bits.

Le calcul 4K demande beaucoup de mémoire. À cette taille, dix cartes de travail RGBA seules représentent 640 Mio, avant les filtres, la géométrie, le grain, les fichiers et l’affichage. Fermer les onglets inutiles ou revenir à 2K en cas de manque de mémoire.

## Packs de sortie

Le champ **Fichiers** personnalise le préfixe du PNG et du ZIP. Les espaces et caractères spéciaux sont remplacés par des tirets bas. Le choix du pack affecte le contenu du ZIP et laisse les cartes consultables à l’écran. Chaque pack comprend aussi les réglages JSON.

| Choix | Cartes |
| --- | --- |
| Toutes les cartes | Toutes les cartes produites, y compris les diagnostics de projection |
| Couleur + Normale + ORM | BaseColor, Normal et ORM |
| PBR · Canaux séparés | BaseColor, Normal, Height16, AO, Metallic et Roughness |

## À partir d’une image

PNG, JPEG, WebP et BMP selon le décodeur du navigateur. Les préréglages pierre, bois, acier et peinture modifient la rugosité, le caractère métallique et la force des normales. La correction de lumière atténue les écarts de luminance à grande échelle. Le raccord fond symétriquement les bords. Il peut créer des doubles motifs. La hauteur est estimée depuis la luminance, la normale par différences centrées, la courbure par différences locales et l’occlusion par comparaison à deux voisinages. Ces estimations ne sont pas des mesures. L’opacité reprend l’alpha de l’image. Elle est exportée séparément et n’est pas appliquée au modèle de prévisualisation.

## À partir de deux OBJ

- Fournir **les deux fichiers**, en remplaçant les exemples. Même repère, même échelle, triangles et normales explicites recommandés. La cible simplifiée doit avoir des UV sans chevauchement dans 0–1. La source détaillée nécessite des UV seulement si une image couleur HD est fournie. Les MTL ne sont pas chargés.
- Les distances sont exprimées en pourcentage de la diagonale de la boîte de la cible. Depuis la distance avant, un rayon suit la normale interpolée en sens inverse jusqu’à la distance arrière. Le premier impact double face est retenu. Les tangentes de la cible utilisent le port JavaScript MikkTSpace de Three.js. L’occlusion lance des rayons hémisphériques depuis la surface source. Zéro rayon donne une AO blanche.
- Commencer à 256 ou 512 px. Les échecs apparaissent en rouge sur **Erreurs**. Les recouvrements sont comptés au centre des pixels, la première face gagne. Contrôler aussi les pièces voisines indûment projetées. La marge dilate les valeurs sur les texels UV libres. Les pixels manqués ne sont pas corrigés. Les PNG 16 bits de hauteur emploient zéro en dehors des zones renseignées.
- La hauteur géométrique est centrée à 0,5. Pour retrouver les unités du modèle, multiplier (2 × hauteur normalisée − 1) par la plus grande distance de projection exprimée dans ces unités. La carte **N. objet** représente la normale de la source dans le repère OBJ avec orientation vers le rayon incident.
- Le mode hybride réoriente la normale de détail sur la normale projetée et conserve une copie **Forme**. Il mélange couleur, rugosité et occlusion. Une couleur HD fournie garde la priorité. Le métal reste piloté par le curseur Maillages et la hauteur reste géométrique. La répétition utilise les UV de la cible, donc dépend de leur échelle.

## Formats et moteurs

Les résolutions vont de 256 à 4 096 px. Height16 est un PNG gris 16 bits calculé avant quantification de l’aperçu. Les autres cartes sont des PNG 8 bits par canal. Utiliser BaseColor en sRGB, les autres cartes comme données linéaires. ORM regroupe occlusion en rouge, rugosité en vert et métallique en bleu. Choisir OpenGL +Y pour Blender et DirectX −Y pour Unreal. Ne pas inverser à nouveau le vert après conversion. La prévisualisation compense ce choix.

## Portée de cette version

Implémentation indépendante couvrant les deux usages centraux. Pas de cage éditable, d’UDIM, de FBX, de correction de perspective, de détection IA des matériaux, de génération SBSAR ou de traitement par lots. La projection CPU dans un worker reste coûteuse sur les modèles denses et aux hautes résolutions. Les résultats Blender et Unreal restent à valider sur les assets réels. Voir [étude technique et sources](xNormal-et-Bitmap2Material.md).

## Développement

Node.js 26.15.1 utilisé pour les essais. Les versions sont verrouillées dans package-lock.json. Depuis le dossier du repo, lancer les commandes suivantes.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run check
npm run check:4k
```

Le test navigateur accepte aussi la variable CHROME_BIN pointant vers un exécutable Chromium déjà installé. Il ouvre le fichier en mode hors ligne, vérifie les imports, le pack, le rappel JSON, le mode hybride et l’annulation. Le test 4K traite les deux exemples, vérifie les dimensions des PNG et contrôle le mode 1:1. L’essai hybride utilise zéro rayon d’occlusion géométrique et une intensité de grain de 0,6. Les captures restent dans .qa/. Modifier src/ puis reconstruire Texturer.html avant commit.

Dépendances intégrées au fichier HTML — Three.js, three-mesh-bvh, fflate et le port MikkTSpace fourni par Three.js. Les mentions de licence sont conservées dans le fichier autonome.
