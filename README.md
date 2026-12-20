<img src="src/mm.png" width="92" alt="mm.">

# Texturer 1.0.0

[Français](README.md) · [English](README.en.md) | [Installer sous Windows](https://github.com/MMazerin/texturer/releases/latest/download/Texturer-Setup.exe) | [Windows x64](https://github.com/MMazerin/texturer/releases/latest/download/Texturer.exe) · [HTML](https://github.com/MMazerin/texturer/releases/latest/download/Texturer.html)

Atelier local de création de matières PBR et de projection de maillages. Le bouton EN ou FR mémorise la langue. Ouvrir l’exécutable Windows non signé avec WebView2 x64 installé, ou télécharger le HTML autonome pour un navigateur récent avec JavaScript, workers et WebGL 2. Les deux utilisent le même moteur. Le logiciel Windows ajoute des menus et dialogues natifs.

![Aperçu de Texturer avec un calque de rouille et un masque procédural](docs/studio-fr.png)

## Guide 1.0

**Windows** — Choisir Texturer-Setup.exe pour installer dans `%LOCALAPPDATA%\Programs\mm.Texturer` et créer le raccourci du menu Démarrer. Pour une mise à jour, fermer l’application et lancer le nouvel installateur. Le menu Mises à jour ouvre GitHub sur demande. Pour désinstaller, retirer le raccourci et le dossier d’installation. Les données locales restent dans `%LOCALAPPDATA%\mm.Texturer`. Le fichier Texturer.exe fonctionne également sans installation. Windows peut avertir que les binaires ne sont pas signés.

**Exercice illustré** — Garder l’exemple terrazzo. Dans le panneau de droite, choisir Rouille puis + Effet. Sélectionner Bruit périodique comme masque, régler Répétition puis Seuil et Contraste. Une hausse du seuil réduit la surface couverte. Activer AO pour modifier l’occlusion de cette patine. Utiliser Exposition et Saturation pour corriger sa couleur. Cliquer sur le pinceau 3D pour révéler le masque, puis sur Gomme pour le retirer. L’historique concerne les calques.

**Aperçu et raccourcis** — Ouvrir ⚙ pour régler les lampes, la rotation HDRI et la parallaxe de prévisualisation. Les touches V, F, B, E, H, C et R commandent la vue 3D, la carte 2D, le pinceau, la gomme, le recentrage, la comparaison et le rendu. Réaffecter une lettre déjà utilisée échange les touches. Sur grand écran, ◫ détache les panneaux dans la fenêtre. Déplacer par la poignée, redimensionner par le coin puis double-cliquer sur la poignée pour ancrer. Les préférences sont locales. **Récupérer** ouvre le dernier enregistrement automatique et **Maj + clic** le précédent. Exporter aussi un projet portable avant de quitter.

**Projection par lot** — Dans Maillages → Projection avancée, choisir les options puis Exporter toutes les tuiles UDIM. Les triangles qui traversent plusieurs cases sont pris en compte. Sur la grille standard 1001–1999, chaque carte suit le modèle `Sol_Normal_GL.1001.png`. Le fichier udim.json indique les impacts par tuile. Le lot utilise les mêmes réglages et calques pour toutes les cases et limite le cumul des PNG à 512 Mio. Les importeurs fournis ciblent les packs classiques. L’anticrénelage 4× fonctionne jusqu’à 2048² en sortie et calcule quatre échantillons par pixel. Les statistiques comptent alors les échantillons. Réduire la résolution ou désactiver cette option pour travailler en 4K ou 8K.

**Précision** — Ouvrir accepte également TIFF, TGA et EXR. Sous Fichiers, choisir le format puis Exporter la carte pour la sélection active. Les ZIP restent en PNG. Les cartes couleur et données ordinaires utilisent 8 bits par canal. Le format EXR 32 stocke les valeurs normalisées sans conversion colorimétrique ni gain de précision. Limite de 4096² pour les EXR RGBA. L’entrée EXR de matière est ramenée à 0–1 en 8 bits, contrairement à l’éclairage HDRI. Un PNG gris 16 bits carré non entrelacé nommé `Sol_Height16.png` conserve sa précision à résolution identique. Pour cette carte, privilégier PNG ou TIFF 16 bits, ou EXR mono 32 bits. Le TGA reste en 8 bits.

**Conversion native Windows** — Le menu Hauteur → Normale calcule une normale périodique à partir d’une hauteur PNG ou TIFF avec un noyau C++ multithread. La force est fixée à 2. Le fichier de destination doit être nouveau. Les commandes `Texturer.exe --normal-gl Height16.png Normal_GL.png` et `Texturer.exe --normal-dx Height16.png Normal_DX.png` utilisent le même noyau. Le reste de l’atelier utilise WebView2, des workers et WebGL 2.

## Fonctions de l’atelier

- **Ctrl+O** ou glisser-déposer un OBJ, FBX, GLB ou glTF avec son .bin. Ajouter des PNG BaseColor, Normal_GL ou Normal_DX, Roughness, Metallic, AO, ORM et Height. Pour une projection, choisir deux modèles nommés _low et _high. Au-delà de 64 Mio, utiliser le bouton de l’atelier. L’export du modèle est un OBJ aplati avec MTL. Les animations et matériaux FBX ne sont pas conservés.
- **Répétition et décalage XY** inscrit les copies, décalages et miroirs de chaque axe dans les cartes image. Pour une frise, essayer X = 4, Y = 1 et désactiver le raccord Y. La répétition du viseur reste indépendante.
- Générer bois, métal, tissu, béton, marbre ou briques. Combiner peinture 3D, masques d’usure, groupes, historique de calques, filtres, HDRI et comparaison avant/après. L’estimation mémoire et le filtre LED demandent une vérification à la caméra.
- À 8K, dix cartes RGBA occupent déjà 2,5 Gio. Commencer à 512 px. La projection GPU peut revenir au CPU selon les options. L’AO géométrique reste CPU. Ajuster la cage, associer par nom et inspecter chaque tuile UDIM avant le lot. La réparation UV produit un atlas par triangles qui remplace les UV. Cartes supplémentaires disponibles — épaisseur approximative, normale courbée, position, normale monde et identifiant.
- Les réseaux locaux expérimentaux sont entraînés sur des motifs synthétiques. Contrôler relief et éclairage sur photo. Le regroupement des couleurs et le remplissage des trous sont heuristiques.

## Essai en une minute

1. Dans **Image**, manipuler le cube, tourner la lumière et changer la rugosité. Glisser une image sur la vignette ou cliquer pour choisir un fichier. Le recadrage centré conserve les proportions en coupant les bords du grand axe. Choisir **Étirer au carré** pour conserver tout le cadre. Les anciennes recettes sans indication de cadrage gardent le mode étiré.
2. Cliquer sur **Normale** puis choisir la répétition 4 × 4 pour examiner les raccords. Revenir à **Aperçu 3D**. Le choix de répétition en haut concerne seulement la prévisualisation.
3. Dans **Maillages**, l’exemple projette un médaillon sur un plan. Augmenter **Grain de l’image → Intensité** à 0,7 et appuyer sur **Calculer la projection**. La répétition du grain dans la colonne de gauche est inscrite dans le résultat.
4. **PNG** exporte la carte sélectionnée, encadrée en orange. **Exporter le pack** donne toutes les cartes et settings.json. **Sauver réglages** et **Charger** permettent de réutiliser les réglages dans le même onglet. Le JSON conserve les réglages de base. Pour conserver les sources et les calques, choisir **Bibliothèque et projets → Enregistrer le projet**.

## Composer une matière par calques

1. Dans **Calques** à droite, cliquer sur **＋** et nommer le calque. Sur petit écran, ouvrir et refermer le panneau avec **Calques** en haut.
2. Choisir une couleur ou importer une texture carrée. Ajuster sa répétition, son opacité et le mode de fusion. Normal, Produit, Écran et Incrustation agissent sur les couleurs encodées. L’alpha de la texture pondère aussi les autres canaux.
3. Activer les canaux indépendamment. Exemple pour un métal peint, partir d’une base métallique, superposer une couleur de peinture avec Métal activé et réglé à zéro, puis peindre son masque. Le canal Relief ajoute de la hauteur et ajuste la normale, sans recalculer l’occlusion 3D.
4. Le masque peut suivre la hauteur, les creux de l’AO ou la courbure du mode Image. **Peindre** ouvre une toile 1 024². Peindre en blanc pour révéler, en noir pour masquer. Les gris permettent des transitions. La peinture se multiplie avec le masque procédural avant inversion. Les textures de calque sont rééchantillonnées au carré jusqu’à 2 048 px.
5. Les flèches changent la priorité. Le calque supérieur est appliqué en dernier. Le bouton rond change sa visibilité. Le même empilement est partagé entre Image et Maillages. En mode Maillages, relancer le calcul pour intégrer les changements.

**Bibliothèque et projets** stocke les matières dans IndexedDB sur ce navigateur. Un changement de profil ou de chemin local et l’effacement des données du navigateur peuvent rendre les entrées indisponibles. Le fichier portable .texturer inclut les images, la géométrie importée, les calques, les masques et les réglages. Il peut être volumineux et contient les sources de travail. Ne le diffuser qu’avec les autorisations appropriées.

**Traiter des images par lot** applique successivement les paramètres de l’onglet Image et la pile aux fichiers choisis. Le ZIP contient un dossier par source. Limite de 512 Mio de PNG cumulés pour le lot. Fractionner les séries lourdes. Les fichiers sources restent inchangés.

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

PNG, JPEG, WebP et BMP selon le décodeur du navigateur. Les préréglages pierre, bois, acier et peinture modifient la rugosité, le caractère métallique et la force des normales. La correction de lumière atténue les écarts de luminance à grande échelle. Le raccord par fondu mélange symétriquement les bords. **Coupe adaptative** cherche un chemin de moindre différence entre bandes superposées, puis rééchantillonne la zone restante. Elle modifie donc l’échelle du motif et peut créer des artefacts sur un quadrillage. Mettre le raccord à zéro pour conserver le cadrage exact. **Normales GPU** confie le calcul des normales de l’image à WebGL 2 avec repli CPU. Le navigateur peut utiliser un pilote logiciel. Aucun gain de vitesse garanti. Il peut créer des doubles motifs. La hauteur est estimée depuis la luminance, la normale par différences centrées, la courbure par différences locales et l’occlusion par comparaison à deux voisinages. Ces estimations ne sont pas des mesures. L’opacité reprend l’alpha de l’image. Elle est exportée séparément et n’est pas appliquée au modèle de prévisualisation.

## À partir de deux maillages

OBJ, FBX, GLB et glTF statiques. Pour un glTF externe, sélectionner le .gltf et ses .bin ensemble. Les imports de scène fusionnent les maillages visibles avec leurs transformations. Appliquer rigs, instances et modificateurs au préalable. Éviter les extensions de compression. Les matériaux intégrés ne sont pas repris. Fournir une image couleur séparée pour la reprojection.

**Peindre la cage UV** règle localement le départ des rayons sur les UV de la cible. Noir donne 0, gris moyen 1 et blanc environ 2 fois la distance avant. La distance arrière reste inchangée. Le bouton de remise à zéro rétablit une cage uniforme. Cette cage est une carte de distances. Elle ne modifie ni la direction du rayon ni les sommets du modèle. La hauteur au-delà de la plage de projection nominale est écrêtée.

- Fournir **les deux fichiers**, en remplaçant les exemples. Même repère, même échelle, triangles et normales explicites recommandés. La cible simplifiée doit avoir des UV sans chevauchement dans 0–1. La source détaillée nécessite des UV seulement si une image couleur HD est fournie. Les MTL ne sont pas chargés.
- Les distances sont exprimées en pourcentage de la diagonale de la boîte de la cible. Depuis la distance avant, un rayon suit la normale interpolée en sens inverse jusqu’à la distance arrière. Le premier impact double face est retenu. Les tangentes de la cible utilisent le port JavaScript MikkTSpace de Three.js. L’occlusion lance des rayons hémisphériques depuis la surface source. Zéro rayon donne une AO blanche.
- Commencer à 256 ou 512 px. Les échecs apparaissent en rouge sur **Erreurs**. Les recouvrements sont comptés au centre des pixels, la première face gagne. Contrôler aussi les pièces voisines indûment projetées. La marge dilate les valeurs sur les texels UV libres. Les pixels manqués ne sont pas corrigés. Les PNG 16 bits de hauteur emploient zéro en dehors des zones renseignées.
- La hauteur géométrique est centrée à 0,5. Pour retrouver les unités du modèle, multiplier (2 × hauteur normalisée − 1) par la plus grande distance de projection exprimée dans ces unités. La carte **N. objet** représente la normale de la source dans le repère importé avec orientation vers le rayon incident.
- Le mode hybride réoriente la normale de détail sur la normale projetée et conserve une copie **Forme**. Il mélange couleur, rugosité et occlusion. Une couleur HD fournie garde la priorité. Le métal reste piloté par le curseur Maillages et la hauteur reste géométrique. La répétition utilise les UV de la cible, donc dépend de leur échelle.

## Formats et moteurs

Les résolutions vont de 256 à 8 192 px. Height16 est un PNG gris 16 bits calculé avant quantification de l’aperçu. Les autres cartes sont des PNG 8 bits par canal. Utiliser BaseColor en sRGB, les autres cartes comme données linéaires. ORM regroupe occlusion en rouge, rugosité en vert et métallique en bleu. Choisir OpenGL +Y pour Blender et DirectX −Y pour Unreal. Ne pas inverser à nouveau le vert après conversion. La prévisualisation compense ce choix.

## Import dans Blender et Unreal

Décompresser un pack dans son propre dossier. Y conserver une seule variante de normale GL ou DX. Les importeurs utilisent BaseColor, Normal et ORM ou les canaux séparés. Ils ne modifient pas les fichiers d’origine.

**Blender 5.3.1** · Exécuter [texturer_blender.py](integrations/texturer_blender.py) dans l’éditeur de texte de Blender ou installer le script comme extension classique. Choisir Fichier → Importer → Texturer PBR puis sélectionner le PNG BaseColor. Le nouveau matériau est ajouté aux emplacements du maillage actif sans réassigner les faces. La normale DirectX est convertie par inversion du vert. Le canal AO reste libre.

**Unreal Editor 5.9** · Avec Python Editor Script Plugin actif, ouvrir la console Python de l’éditeur et adapter les deux chemins de cet exemple. Cette commande crée et enregistre de nouveaux assets dans un dossier distinct sous /Game/Texturer. Elle ne les applique pas à la scène.

```python
import runpy
module = runpy.run_path("D:/Outils/texturer_unreal.py")
module["import_material"]("D:/Materiaux/Pierre_BaseColor.png")
```

[Importeur Unreal](integrations/texturer_unreal.py) · Les canaux AO, Roughness et Metallic sont raccordés. L’importeur active Flip Green Channel pour une normale GL. Test effectué en mode hors écran avec génération du graphe et demande de recompilation, sans sauvegarde. La persistance après réouverture et le rendu sur un décor réel restent à contrôler.

## Cinema 4D et Pixotope

Dans le gestionnaire de scripts de Cinema 4D, lancer [l’importeur Redshift](integrations/texturer_redshift.py) et sélectionner BaseColor du pack GL avec canaux séparés. Création du matériau vérifiée dans un document en mémoire sous Cinema 4D 2027.1.1. Le rendu et la réouverture restent à tester. Pour Pixotope, utiliser le pack DX et ORM hors antenne. Import vérifié dans Pixotope 26.2.1 (Unreal 5.7.4), hors antenne sur l’exemple Performance. L’importeur Unreal sélectionne Interchange directement quand le chemin du moteur contient « Pixotope ». Pour une installation renommée, passer `direct=True` à `import_material`. Le parcours standard via AssetTools a provoqué une erreur Slate en ligne de commande. Les deux packs GL et DX avec ORM ont été vérifiés sans sauvegarde. Aucun contrôle de la sortie antenne.

Pour reproduire les exports, lancer `node tests/profiles.js` après installation de Chromium. Ce test contrôle les fichiers des ZIP et extrait les entrées utiles dans .qa/Redshift et .qa/Pixotope. Lancer ensuite tests/redshift.py dans Cinema 4D et tests/unreal.py dans l’éditeur avec Python activé après check:studio. Les tests hôtes ne sauvegardent pas de matériau.

## MCP local

Après npm ci, adapter les chemins dans le client stdio. Utiliser un dossier dédié existant. L’outil texture lit un PNG carré de 256, 512, 1024 ou 2048 px ou génère un motif. project_obj lit deux OBJ. Noms simples, 16 Mio par entrée, nouveau dossier par résultat. Aucun enregistrement automatique du serveur.

```json
{"mcpServers":{"texturer":{"command":"node","args":["D:/texturer/mcp/server.mjs","D:/Textures"]}}}
```

Voir [l’étude technique et ses sources](xNormal-et-Bitmap2Material.md). Pas de génération SBSAR. Pour compiler Windows avec les outils C++ x64 Visual Studio 2022 et .NET Framework 4.8, exécuter desktop/build.ps1 après npm run build. Le résultat est dans .qa. Vérifier aussi npm run check:mcp, npm run check:pro après check:studio et npm run check:8k.

## Développement

Node.js 26.15.1 utilisé pour les essais. Les versions sont verrouillées dans package-lock.json. Depuis le dossier du repo, lancer les commandes suivantes.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run check
npm run check:4k
npm run check:release
node tests/recovery.js
node tests/dense.js
```

Le test navigateur accepte aussi la variable CHROME_BIN pointant vers un exécutable Chromium déjà installé. Il ouvre le fichier en mode hors ligne, vérifie les imports, le pack, le rappel JSON, le mode hybride et l’annulation. Le test 4K traite les deux exemples, vérifie les dimensions des PNG et contrôle le mode 1:1. L’essai hybride utilise zéro rayon d’occlusion géométrique et une intensité de grain de 0,6. Les captures restent dans .qa/. Modifier src/ puis reconstruire Texturer.html avant commit.

Pour les essais supplémentaires, exécuter Blender en arrière-plan avec --factory-startup --python tests/fixtures.py puis npm run check:studio. Ce parcours utilise les trois fichiers de plan produits localement, teste les calques, les projets et le lot et crée des PNG dans .qa/. Exécuter ensuite tests/blender.py en arrière-plan dans Blender et tests/unreal.py dans un éditeur Unreal de test avec Python et rendu activés. Aucun asset de production requis.

Dépendances intégrées au fichier HTML — Three.js, three-mesh-bvh, fflate et le port MikkTSpace fourni par Three.js. Les mentions de licence sont conservées dans le fichier autonome.
