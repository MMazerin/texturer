[Français](xNormal-et-Bitmap2Material.md) · [English](study.en.md)

# xNormal et Bitmap2Material en production 3D

Étude documentaire du 20 décembre 2026, Europe/Paris. Les réglages de départ et les essais proposés ci-dessous restent à valider sur le poste. Aucun logiciel installé, aucun fichier de production utilisé.

## Quelle information possède-t-on au départ ?

| Source disponible | Outil pertinent | Résultat et limite |
|---|---|---|
| Sculpture détaillée et modèle optimisé avec UV | xNormal ou Cycles | La projection retrouve les orientations et les creux du modèle détaillé. La silhouette reste celle du modèle optimisé. |
| Scan texturé puis décimé et redéplié | xNormal | Reprojection de la couleur et de la géométrie sur les nouveaux UV. Les ombres de la photo restent dans la couleur si elles ne sont pas corrigées. |
| Photo de sol, bois, pierre, tissu | Bitmap2Material, Sampler ou Materialize | Matière répétable et réglable. Le relief et la rugosité sont estimés. |
| Objet sculpté recouvert d’une matière répétée | Les deux méthodes | Séparer la forme propre à l’objet et le grain réutilisable. |
| Photo d’un objet entier en perspective | Aucune de ces deux méthodes ne suffit | Les faces cachées, la géométrie complète et les dimensions réelles restent inconnues. |

## 1. xNormal, de la géométrie à la texture

### État et versions

Le [site de xNormal](https://xnormal.net/) propose gratuitement l’utilitaire et un sélecteur de téléchargement. Il annonce 4 Go de RAM, un processeur x86-64, un GPU compatible DirectX 10 et Windows 7 ou ultérieur. Ce minimum historique ne prédit ni le temps de calcul ni la mémoire requise pour un scan dense. La présence d’un GPU compatible ne garantit pas une accélération de chaque calcul.

La référence la mieux documentée est **3.19.3c**. Le [Smithsonian, projet Cook](https://smithsonian.github.io/dpo-cook/tools/xnormal/) recommande 3.19.3.c et donne le numéro interne 3.19.3.39669. Le [paquet historique de 2018](https://community.chocolatey.org/packages/xnormal) cite également l’installeur 3.19.3c. Le numéro en pied du site ne suffit pas à identifier le binaire. Les [discussions sur xNormal 4](https://polycount.com/discussion/50374/xnormal-4-0-features/p3) ne prouvent pas la disponibilité d’une version stable. Pas de date de maintenance récente confirmée.

Gratuit ne signifie pas automatiquement libre. Un [inventaire tiers](https://github.com/TMHSDigital/Free-Game-Dev-Assets/blob/main/catalog/tools/xnormal.md) rapporte une autorisation d’usage commercial dans le fichier xNormal_legal_unified.rtf. Je n’ai pas vérifié ce fichier dans l’installeur. Relire le texte livré avant redistribution ou intégration à un produit. La licence du script Python tiers est indépendante.

### Comment la projection fonctionne

Le maillage cible fournit les UV. Chaque échantillon de la texture correspond à une position sur un triangle de cette cible. Le calcul cherche une surface source le long d’une direction de projection. Une intersection fournit par exemple une normale ou une couleur. Une intersection sur la mauvaise pièce peut donner un pixel parfaitement valide mais faux. Une carte des échecs seule ne détecte donc pas toutes les erreurs.

- **High definition meshes** reçoit les sources détaillées. Des UV sur la source sont utiles pour lire une texture existante. Une projection de normales à partir de la seule géométrie peut s’en passer.
- **Low definition meshes** reçoit le modèle final avec ses UV et ses normales de sommets. Une modification ultérieure des triangles, des UV ou du lissage peut changer le rendu.
- **Baking options** regroupe la destination, les dimensions, l’anticrénelage, la marge autour des îlots et les cartes demandées.
- **Tools et visionneuse 3D** servent notamment à estimer les distances et à inspecter la cage. Le [manuel historique de xNormal 3, copie en ligne, section 2.4.1](https://www.scribd.com/document/700007487/xNormalHelp) détaille les distances avant et arrière. Les libellés peuvent varier avec la version.

### Cartes et usage

| Carte | Usage | Piège |
|---|---|---|
| Normal en espace tangent | Reporter les orientations sur un modèle animé ou statique | Garder une base tangente cohérente au rendu |
| Normal en espace objet | Encoder des directions dans le repère du modèle | Ne pas la brancher comme une normale tangente |
| Height | Représenter les écarts de surface selon la projection | Conserver la plage de conversion et le niveau neutre |
| Bake base texture | Transférer une couleur existante vers de nouveaux UV | Ne retire pas automatiquement la lumière photographiée |
| Ambient occlusion | Estimer l’occultation géométrique | Les pièces voisines et la portée influencent le résultat |
| Bent normal | Estimer la direction moyenne dégagée | Nécessite un shader qui exploite cette direction |
| Curvature, convexity, cavity | Sélectionner arêtes, bosses et creux | Une arête convexe n’est pas nécessairement usée |
| Thickness, proximity, translucency | Produire des masques pour des effets de matière | La géométrie ouverte fragilise l’interprétation de l’épaisseur |
| Wireframe et ray fails | Repérer la topologie et les projections manquées | Inspecter aussi les projections sur la mauvaise pièce |

La [liste communautaire des cartes](https://polycount.com/discussion/175588/xnormal-which-maps-to-use) mentionne aussi direction, dérivées, PRTpn et radiosité. Vérifier leur présence dans la version utilisée et le mode de décodage du shader avant de les produire. Une normale ne contient ni la couleur du matériau ni sa rugosité.

### Première passe proposée

1. Sur des copies, aligner source et cible dans le même repère. Vérifier l’échelle avec une dimension connue. Pour un premier échange statique, essayer OBJ en conservant UV et normales. Tester FBX séparément si les tangentes importées sont nécessaires.
2. Figer la triangulation de la cible. Éviter les UV superposés pendant le diagnostic. Séparer les UV sur les arêtes à normales discontinues et prévoir de la place pour la dilation des bords. Une couture UV ne nécessite pas systématiquement une arête dure.
3. Charger les deux niveaux. Conserver les normales exportées si elles constituent la référence. Vérifier la base tangente des deux côtés, notamment [MikkTSpace](https://github.com/mmikk/MikkTSpace) et le traitement des bitangentes. Le [guide Epic pour UE 4.27](https://dev.epicgames.com/documentation/en-us/unreal-engine/normal-map-creation-guide?application_version=4.27) est un exemple historique de chaîne synchronisée. Ses options d’import ne constituent pas une prescription pour UE 5.9.
4. Estimer les distances avant et arrière avec Ray Distance Calculator. Les réduire autant que possible sans perdre les détails. Si les écarts varient beaucoup, utiliser une cage issue de la cible, avec la même topologie et le même ordre de sommets. L’ajuster autour des volumes sans traverser les pièces adjacentes.
5. Commencer à 512 px avec normales et erreurs de projection. Sur une poignée proche d’une porte, isoler les deux pièces si la porte se retrouve imprimée sur la poignée. Pour une AO de contact, recalculer la passe avec les pièces assemblées.
6. Après validation, essayer 2 048 px, 16 px de marge si l’espace UV le permet et 128 rayons pour l’AO. Comparer à 256 sur une petite zone bruitée. Ce sont des valeurs d’essai, pas des constantes. Vérifier les niveaux de détail à distance.
7. Conserver les réglages, les maillages exacts, la convention de normale et les sorties sans perte. Pour une hauteur, préférer au moins 16 bits si la chaîne les préserve. Convertir après validation.

### Traitement par lots

Le [module Python communautaire](https://github.com/orangeduck/Python-xNormal) génère des configurations XML pour les sources, cibles et options de calcul. Sa compatibilité avec le Python installé reste à vérifier. Le plus simple pour étudier un lot est d’enregistrer deux configurations depuis la même version de xNormal en ne modifiant qu’un paramètre, puis de comparer les XML.

Exemple documenté par [Cook, tâche BakeMaps](https://smithsonian.github.io/dpo-cook/tasks/bake-maps/) — taille 2 048, 128 rayons AO, test de projection optionnel. Point important, **tangentSpaceNormals vaut false par défaut dans cette tâche**. L’activer explicitement si le matériau attend une normale tangente. La distance 0,001 de cet exemple dépend de l’échelle. Ces valeurs appartiennent à Cook. Pour un lot, contrôler la date, les dimensions, les cartes absentes ou uniformes et les erreurs avant de remplacer des textures validées.

## 2. Bitmap2Material, de la photo au matériau

### Histoire, licences et succession

Allegorithmic a lancé Bitmap2Material en 2010. La [synthèse Adobe du 12 novembre 2026](https://helpx.adobe.com/substance-3d-b2m/desktop/home.html) résume les évolutions jusqu’en 2014, puis la filiation Designer, Alchemist et Sampler. Il existe pourtant une [annonce de la 3.1 datée du 9 septembre 2015](https://www.cgchannel.com/2015/09/allegorithmic-releases-bitmap2material-3-1/1000/) avec, entre autres, l’émission et l’opacité. La date de 2014 ne permet donc pas de dater le dernier correctif. Je n’ai pas confirmé le dernier numéro de compilation.

**Adobe a arrêté le support de B2M autonome.** Le [guide B2M 3 du 24 mai 2023](https://helpx.adobe.com/substance-3d-b2m/desktop/substance-3d-b2m.html) est archivé. Je n’ai pas identifié d’offre officielle actuelle de nouvelle licence autonome. Pour une ancienne licence, conserver les justificatifs, l’installeur d’origine, les préréglages et les cartes exportées. La réactivation sur une machine neuve reste à vérifier.

La [documentation historique des intégrations](https://helpx.adobe.com/substance-3d-b2m/desktop/b2m-inside-substance-compatible-tools/b2m-inside-substance-compatible-tools.html) réserve l’emploi dans les logiciels hôtes à la licence Pro. Elle distingue Bitmap2Material_3-X.sbsar, une variante Legacy pour d’anciens moteurs Substance et une variante UE4 allégée. Les exemples incluent 3ds Max, Maya, Modo, Unity, UDK et UE4. Rien ici ne garantit que ces anciens graphes fonctionnent dans UE 5.9. Pour pérenniser le matériau, garder aussi des images classiques. Les droits sur les photos et leur redistribution restent à contrôler séparément.

Dans [Sampler, filtre Image to Material, documentation du 7 avril 2026](https://experienceleague.adobe.com/en/docs/substance-3d-sampler/using/filters/tools/image-to-material), deux méthodes coexistent.

- **B2M** emploie des traitements procéduraux pour calculer plusieurs canaux à partir de l’image.
- **AI Powered** utilise un réseau entraîné pour interpréter les formes, estimer normale, hauteur et rugosité et atténuer ombres et reflets. Adobe recommande de travailler à résolution réduite pour accélérer les ajustements. Le [tutoriel Adobe](https://www.adobe.com/learn/substance-3d-sampler/web/image-to-material) montre la comparaison.

Aucune de ces méthodes ne détermine de façon unique les propriétés physiques d’une surface à partir d’une seule photo. Une rayure blanche peut être un reflet, de la peinture ou une entaille. Le jugement visuel et les informations sur le matériau restent déterminants.

### Les 15 sorties de B2M 3

Le [tableau Adobe des sorties](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/outputs.html) précise qu’il faut activer les sorties souhaitées dans **Outputs**.

| Famille | Canaux | Utilisation |
|---|---|---|
| PBR métal et rugosité | Base Color, Metallic, Roughness | Point de départ pour Unreal et Principled BSDF |
| PBR spéculaire | Diffuse, Specular, Glossiness | Autre convention de matériau. Éviter de mélanger les deux jeux sans conversion. |
| Relief | Normal, Detail Normal, Height, Bump, Displacement | Distinguer pente, hauteur scalaire et déplacement effectif. Éviter de reproduire deux fois le même relief. |
| Masques | Ambient Occlusion, Curvature | Creux et changements de pente déduits du relief estimé |
| Effets | Emissive, Opacity | Contrôler les zones concernées et choisir un mode de rendu adapté |

### Réglages à explorer dans l’ordre

1. **Acquisition.** Prendre une vue de face, nette et sans saturation, avec une référence de taille. Corriger la perspective, la balance des blancs et les distorsions. Préférer une lumière diffuse pour la couleur. Si une direction d’éclairage lisible révèle le relief, la noter. Éviter les ombres d’objets hors champ.
2. **Extraction.** Avec *Slope Based*, indiquer la direction par *Light Angle*. Avec *Luminance Based*, l’intensité sert d’indice de relief et *Light Equalizer* aide à compenser les variations d’éclairage. Comparer les deux sur un bord identifiable. Une inscription imprimée sur un carton plat ne doit pas devenir une gravure.
3. **Couleur.** Régler *Light Cancellation*, puis les corrections d’ombres et de hautes lumières séparément. Observer uniquement la Base Color. Une zone brûlée ne contient plus le détail nécessaire à une restitution fidèle.
4. **Relief.** *Invert Relief* modifie le relief généré et les cartes qui en dépendent. *Normal Format* choisit DirectX ou OpenGL. Ces deux réglages corrigent des problèmes différents. *Relief Balance* agit sur la netteté, *Normal Intensity* sur la force. Si une hauteur ou normale fiable existe déjà, l’utiliser en entrée optionnelle et contrôler le mélange.
5. **Matière.** Commencer par une rugosité constante, puis introduire des variations par courbes ou sélection de couleur. Pour pierre, bois, tissu ou peinture opaque ordinaire, partir de Metallic = 0. Sur du métal peint écaillé, isoler le métal nu. La brillance d’un vernis ne prouve pas qu’il s’agit de métal. Une carte métallique externe peut remplacer une sélection ambiguë.
6. **Occlusion.** Régler rayon, niveaux et débruitage. L’AO déduite d’une photo ignore les volumes voisins. Inspecter son effet sans ombres déjà inscrites dans la couleur.
7. **Raccords et variations.** Choisir la méthode selon le motif, vérifier toutes les cartes sur une mosaïque 4 × 4, puis sauvegarder image source, réglages et variante. Conserver la même transformation spatiale sur tous les canaux.

Les noms de paramètres proviennent de la [référence détaillée Adobe](https://helpx.adobe.com/substance-3d-b2m/desktop/parameters.html). Leur présence et leur emplacement peuvent différer dans Sampler.

### Les cinq méthodes de raccord

| Make It Tile | Premier essai conseillé |
|---|---|
| Edges Quincunx | Pierre ou enduit irrégulier. Le masque s’adapte à l’image. |
| Edges Linear | Motifs géométriques après redressement. Vérifier la continuité des joints. |
| Edges Linear X | Raccord horizontal seul, par exemple une frise. |
| Edges Linear Y | Raccord vertical seul, par exemple un montant. |
| Random | Sol granuleux ou matière sans direction dominante. Éviter sur des lettres et des lignes continues. |

Adobe décrit le [réglage de précision des transitions](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/make-your-image-tile.html) et la [variation en mode Random](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/randomize.html). Un raccord invisible peut encore produire une répétition flagrante si une tache unique revient tous les mètres. Les [15 masques Grunge ou une image en niveaux de gris](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/grunge-maps.html) servent à ajouter patine ou fissures. Les désactiver pendant le diagnostic.

## 3. Application commune dans Blender et Unreal

### Exemple de panneau métallique peint

Un panneau de 2 × 1 m porte un logo embouti et des chanfreins. La photo de peinture représente 25 × 25 cm. Les reliefs propres au panneau vont sur ses UV uniques. Le grain se répète **8 fois en largeur et 4 fois en hauteur** si le panneau occupe le carré UV entier. Avec des UV déjà à l’échelle, ajuster le facteur en conséquence.

- xNormal fournit la normale de forme, l’AO de l’objet et éventuellement un masque de courbure. Conserver en géométrie les découpes et les profils visibles en silhouette.
- B2M fournit la couleur, la rugosité et une normale de détail répétable. La peinture intacte reste diélectrique. Un masque séparé détermine où le métal apparaît.
- Combiner les deux normales par une méthode de réorientation telle que RNM ou une fonction adaptée comme BlendAngleCorrectedNormals dans Unreal. Éviter la simple addition des couleurs RVB. Contrôler que les deux normales utilisent un repère compatible, surtout si les UV du détail sont tournés.
- Si l’une des couches est une hauteur, on peut dans Blender fournir la normale principale à l’entrée Normal du nœud Bump et la hauteur fine à Height. Garder la force du grain réglable séparément.
- Ne pas regrouper dans une même texture des canaux nécessitant des fréquences UV différentes sans prévoir des lectures distinctes. Ainsi, l’AO unique de l’objet et la rugosité répétée ne peuvent pas partager un unique échantillonnage.

### Conventions d’échange proposées

| Donnée | Blender | Unreal |
|---|---|---|
| Base Color classique en PNG sRGB | Image sRGB vers Base Color | sRGB activé |
| Normale tangente | OpenGL +Y, Non-Color, nœud Normal Map | DirectX −Y, compression Normalmap, sRGB désactivé |
| Roughness, Metallic, AO, Height | Non-Color | Données linéaires, sRGB désactivé |
| Masques ORM si mêmes UV | Séparer R, G, B | R = AO, G = Roughness, B = Metallic, compression Masks |

ORM est une convention choisie pour ce flux. Une texture lisse de type Smoothness se convertit généralement par 1 − Smoothness si la définition de brillance est complémentaire et les données sont linéaires. Pour le passage +Y vers −Y, inverser le vert **une seule fois**. En valeur normalisée cela donne G′ = 1 − G. Une inversion complète de hauteur est une opération différente.

Références de contrôle — [nœud Normal Map de Blender](https://docs.blender.org/manual/en/4.2/render/shader_nodes/vector/normal_map.html), [éditeur de textures d’Unreal](https://dev.epicgames.com/documentation/unreal-engine/texture-asset-editor-in-unreal-engine) et [réglages d’import Interchange](https://dev.epicgames.com/documentation/unreal-engine/interchange-import-reference-in-unreal-engine?lang=en-US). Vérifier les réglages réellement détectés après import.

### Diagnostic rapide

| Symptôme | Contrôle discriminant | Première correction à essayer |
|---|---|---|
| Taches ou détails absents | Examiner Ray Fails, puis masquer les pièces voisines | Ajuster la cage, les distances ou isoler les pièces |
| Couture en pleine lumière | Comparer le même maillage triangulé avec une normale neutre | Vérifier normales de sommets, tangentes et UV |
| Halo seulement à distance | Comparer les mipmaps | Augmenter la marge et l’espace entre îlots |
| Lumière inversée sur un axe | Éclairer depuis le haut puis depuis la droite | Vérifier le canal vert et les conversions déjà appliquées |
| Tous les creux sont en bosse | Examiner directement la hauteur | Corriger le sens du relief |
| Ombre immobile quand la lampe tourne | Afficher uniquement la couleur | Reprendre la suppression d’éclairage ou refaire la photo |
| Sol répétitif malgré des bords continus | Regarder une grille 4 × 4 en petit | Retirer les repères trop distinctifs, varier la matière à grande échelle |
| Scintillement en travelling | Désactiver successivement normale de détail et rugosité | Réduire les hautes fréquences, contrôler filtrage et mipmaps |

### Essai comparatif hors production, non exécuté

1. Préparer un objet étalon de 1 m avec chanfrein, encoche et deux pièces proches. Vérifier 100 cm à l’arrivée dans Unreal. Garder les mêmes triangles et le même cadrage pour comparer xNormal et [Cycles, Selected to Active](https://docs.blender.org/manual/en/5.0/render/cycles/baking.html).
2. Photographier une surface mate imprimée et une matière en relief. La première révèle les faux reliefs liés à la couleur. La seconde permet de juger les bosses et les creux. Comparer les deux méthodes de B2M, puis Sampler ou [Materialize](https://boundingboxsoftware.com/materialize/) si disponibles. Ce dernier dispose d’un [code source GPL-3.0](https://github.com/BoundingBoxSoftware/Materialize).
3. Rendre quatre états à exposition fixe, couleur seule, normale de forme seule, grain seul et assemblage. Tourner une lumière rasante et observer de face, de biais puis en mouvement depuis la caméra de diffusion.
4. Consigner version, machine, résolution, temps de calcul, temps de retouche, erreurs de projection, raccords visibles et stabilité à distance. Retenir la solution qui satisfait ces contrôles avec le moins de retouches. Aucun classement de vitesse ne peut être déduit de cette recherche seule.

**Choix proposé pour une nouvelle chaîne locale** — commencer avec Cycles et Materialize si la priorité est le logiciel libre. Évaluer xNormal pour la reprojection en lot et les cartes spécialisées. Si Sampler est déjà disponible, comparer directement B2M et AI Powered sur la même photo. Conserver l’ancien B2M autonome surtout pour reproduire des matériaux existants.
