# Multisite Radar 2.1 — Refonte visuelle — Spécification de conception

- **Date** : 2026-12-04
- **Statut** : validée en conversation (maquettes du compagnon visuel), en attente de relecture écrite
- **Part de** : la recette de la 2.0.0-rc.4 en production (2026-12-04)
- **Spec de référence** : `docs/superpowers/specs/2026-10-01-multisite-radar-v2-design.md` (§ 6 Interface d'administration, § 9 Sécurité et confidentialité)
- **Version visée** : 2.1.0, après la publication de la 2.0.0
- **Maquettes** : `.superpowers/brainstorm/282366-1796408062/content/` (non versionnées) : `listes-illustrees.html` (option A retenue), `cockpit-v2.html`, `panneaux.html`

---

## 1. Contexte et objectifs

### 1.1 Point de départ

Après la recette de la rc.4, l'utilisateur juge l'interface fonctionnelle mais terne : on ne repère pas l'information d'un coup d'œil. Les écrans sont faits de texte et de chiffres, avec peu de couleur et beaucoup de vide. La Vue d'ensemble et le widget du tableau de bord ne donnent pas l'impression d'une vraie visibilité sur le réseau. Les panneaux de détail ont les bonnes données, mais en une longue liste « libellé : valeur ».

### 1.2 Décisions prises

| Sujet | Décision |
|---|---|
| Listes | Tableau illustré partout (option A) : une vignette devant chaque nom, des pastilles plus parlantes, une barre proportionnelle pour le nombre de sites. Pas de grille de cartes. |
| Vue d'ensemble | Cockpit (option A), enrichi de la carte du réseau (mosaïque de l'option B) et d'un aperçu « À traiter maintenant » (3 points). |
| Fil d'attention | Pas de nouvelle page : l'écran Alertes s'ouvre sur des cartes, une par règle, triées par gravité ; un clic filtre le tableau dessous. |
| Panneaux | En-tête illustré, trois tuiles de chiffres clés, détail rangé en sections. Même principe pour site, extension, thème et compte. |
| Images | Uniquement des sources déjà présentes, sans nouvel appel du serveur vers l'extérieur (§ 2). Sinon, initiales sur un aplat coloré stable. |
| Calendrier | En 2.1, après la 2.0.0. |

### 1.3 Critères de succès

- Sur chaque écran, ce qui demande de l'attention se voit en moins de trois secondes, par la couleur et la forme, jamais par la couleur seule.
- Chaque site, extension, thème et compte est reconnaissable à son image, ou à des initiales colorées stables.
- La Vue d'ensemble ne laisse plus de zone vide à 1440 px et résume tout le réseau, même à plusieurs milliers de sites.
- Aucune régression : tests verts, Plugin Check sans erreur ni avertissement, mêmes droits d'accès.

---

## 2. Sources des images

Le serveur ne fait aucune nouvelle requête vers l'extérieur. Le navigateur de l'administrateur charge les images comme le font déjà les écrans Extensions, Mises à jour et Comptes de WordPress.

| Élément | Source | Champ REST | Sans image |
|---|---|---|---|
| Extension | Transient de site `update_plugins` : entrées `response` et `no_update`, clés `icons` (préférence `svg`, puis `2x`, `1x`, `default`) et `banners` (`low`, puis `high`). Lu une fois par requête. | `icon_url`, `banner_url` (chaîne ou null) | Initiales |
| Thème | `wp_get_theme( $stylesheet )->get_screenshot()` (URL locale du thème installé) | `screenshot_url` (chaîne ou null) | Initiales |
| Compte | `get_avatar_url( $id, [ 'size' => 96 ] )` si l'option réseau `show_avatars` est active | `avatar_url` (chaîne ou null) | Initiales dans un rond |
| Site | Icône du site (`get_site_icon_url( 64 )`), relevée par l'analyse dans le contexte du site et gardée dans la nouvelle colonne `icon_url` de la table des sites (schéma 6) | `icon_url` (chaîne ou null) | Initiales |

- **Schéma 6** : ajoute la colonne `icon_url` (`varchar(255)`, chaîne vide par défaut) à la table des sites. La mise à niveau depuis le schéma 5 ne relance pas d'analyse complète : l'icône se remplit à l'analyse suivante de chaque site. `uninstall.php` n'a rien de plus à supprimer.
- **Couleur des initiales** : tirée d'un hachage stable du nom (ou de l'identifiant si le nom est vide), dans une palette de 8 couleurs dont le contraste avec le blanc atteint 4,5:1. Deux lettres au plus.
- **Confidentialité** : le texte suggéré (`Admin\Privacy`) et la section Privacy du `readme.txt` disent que les écrans du plugin affichent des icônes servies par WordPress.org et des avatars servis par Gravatar, chargés par le navigateur de l'administrateur, comme les écrans de WordPress.

---

## 3. Composants partagés

Nouveaux composants dans `src/components/`, chacun avec ses tests :

| Composant | Rôle |
|---|---|
| `Thumb` | Image ou initiales. Tailles 24, 36, 48 px ; carré arrondi (site, extension, thème) ou rond (compte). `alt=""`, `loading="lazy"`, `decoding="async"`. En cas d'erreur de chargement, bascule sur les initiales. |
| `PanelHeader` | Bannière facultative, vignette, nom, sous-titre (adresse, fichier, e-mail), pastilles d'état, boutons d'action. |
| `KpiTiles` | Trois chiffres clés avec leur libellé. |
| `PanelSection` | Section titrée d'un panneau. |
| `AttentionCard` | Carte du fil d'attention : bord de la couleur de la gravité, titre avec le nombre, phrase, action. Gravité aussi écrite en texte. |
| `Sparkline` | Mini-courbe SVG, avec un résumé texte (« de 38 à 42 sur 30 jours »). |
| `Donut` | Anneau SVG par gravité, avec la légende en texte. |
| `BarList` | Liste de barres horizontales avec vignette, libellé et valeur. |
| `SiteMap` | Mosaïque d'une case par site (§ 5.2). |

Les graphiques restent en SVG maison, comme `trend-chart.jsx` : aucune nouvelle bibliothèque. Les couleurs de gravité sont celles déjà en place (`msradar-badge--*`), et toutes les couleurs passent par des variables CSS.

---

## 4. Tableaux

- **Vignette devant le nom** (`Thumb` 36 px) : Sites et Alertes (icône du site), Extensions (icône), Thèmes (capture, au format 4:3 recadré), Comptes (avatar rond).
- **Colonne « Sites »** d'Extensions et de Thèmes : le nombre est précédé d'une barre proportionnelle au plus grand nombre de la page ; une extension inutilisée a une barre grise vide.
- **Pastilles** : texte toujours présent ; l'état d'une extension utilisée dit le nombre de sites (« Activée · 9 sites »), une mise à jour dit la version visée (« → 5.8 »).
- Le comportement des tableaux de la rc.2 ne change pas : clic sur la ligne, actions, filtres, tri, export.

---

## 5. Vue d'ensemble (cockpit)

### 5.1 Disposition

De haut en bas, à 1440 px (les rangées passent sur une colonne sous 782 px, le point de rupture de l'admin WordPress) :

1. **Cinq tuiles** avec icône : sites analysés, sites en erreur, sites à surveiller (avec `Sparkline` sur 30 jours, tirée de `GET /reports/trends`), mises à jour disponibles (extensions · thèmes), éléments inutilisés (extensions · thèmes). Chaque tuile mène à l'écran filtré correspondant.
2. **Deux encadrés côte à côte** : « À traiter maintenant » (les 3 cartes les plus graves du fil d'attention, § 6, et le lien « Tout voir (N) » vers Alertes) ; « Carte du réseau » (§ 5.2).
3. **Trois encadrés** : santé du réseau (`Donut` des sites par gravité la plus haute, part des sites sans alerte au centre) ; extensions les plus utilisées (`BarList`, 5 premières par nombre de sites, avec icône) ; derniers changements (5 derniers événements, avec une pastille par type).
4. **Ligne d'analyse** : dernière analyse complète, sites à rafraîchir, prochaine analyse en arrière-plan, bouton « Analyser tous les sites » et la progression existante.

Quand il n'y a pas encore d'historique, les tuiles gardent leur chiffre sans courbe. Quand une liste est vide, l'encadré le dit en une phrase (par exemple « Aucun point à traiter : tous les sites sont sans alerte. »).

### 5.2 Carte du réseau

- Route `GET /multisite-radar/v1/overview/map` (droit `msradar_view`) : `{ "sites": [ [ id, name, level ], … ], "total": N }`, triés par nom, `level` de 0 (sans alerte) à 3 (erreur). Au plus 2 000 sites ; au-delà, `total` dépasse la longueur de la liste et la carte affiche « + N sites ». Réponse en cache (groupe des sites, invalidée comme les autres résumés).
- Une case par site, colorée selon `level`, de taille adaptée au nombre de sites (entre 10 et 28 px). Survol et focus : nom du site et gravité. Clic ou Entrée : fiche du site (`Sites`, panneau ouvert).
- Accessibilité : la carte est une liste de boutons ; chaque case a pour nom « <site> : <gravité> » ; les flèches ne sont pas requises, la tabulation suffit, et un lien « Voir la liste des sites » précède la carte.

---

## 6. Alertes : fil d'attention

- En tête de l'écran, une grille de `AttentionCard`, une par règle qui a au moins un site concerné, triées par gravité puis par nombre de sites. Source : `GET /alerts/summary` (`by_rule`), déjà chargé par l'écran.
- Chaque carte : titre « <règle> · <nombre> », la phrase de la règle, et l'action « Voir les sites ». Un clic applique le filtre `rule` de la vue (le même que le filtre existant), affiche la pastille « <règle> ✕ » au-dessus du tableau et met la carte en surbrillance ; un second clic, ou la pastille, retire le filtre.
- La carte de la règle des mises à jour en attente (`UpdatesPendingRule`) propose en plus « Ouvrir Extensions », filtré sur les extensions qui ont une mise à jour.
- La Vue d'ensemble reprend les 3 premières cartes (§ 5.1) ; le widget aussi (§ 8).

---

## 7. Panneaux de détail

Ordre commun : `PanelHeader`, `KpiTiles`, puis le contenu en `PanelSection` (ou en onglets pour le site, qui en a déjà).

| Panneau | En-tête | Tuiles | Sections |
|---|---|---|---|
| Site | Icône, nom, adresse, pastilles (gravité la plus haute et sa règle, statut public), boutons Tableau de bord du site, Visiter, Réanalyser | Contenus publiés, comptes, dernière activité | Onglets existants ; le Résumé devient : Alertes (cartes courtes), Apparence (capture du thème actif), Stockage (jauge fichiers et base), Activité |
| Extension | Bannière et icône, nom, fichier et version, pastilles (état, mise à jour) | Sites, part du réseau, alertes liées | Sites qui l'utilisent, avec leur icône |
| Thème | Capture en bannière, nom, version, pastilles | Sites, part du réseau, thèmes enfants | Sites qui l'utilisent |
| Compte | Avatar rond, nom public, e-mail (si permis), pastilles (super-admin, rôles résumés) | Sites, contenus publiés, année d'inscription | Ses sites (icône, rôle, contenus publiés), puis la ligne « Sur d'autres sites (non membre) » livrée en 2.0.0 |

Les données affichées sont celles des panneaux actuels ; seules s'ajoutent les images (§ 2) et la part du réseau (calculée côté client).

---

## 8. Widget du tableau de bord réseau

Rendu PHP, sans JavaScript (comme en rc.2) : cinq tuiles avec icône (mêmes chiffres que le cockpit, sans courbe), puis « À traiter maintenant » (3 cartes), puis le lien « Ouvrir Multisite Radar ». Les styles restent en `wp_add_inline_style`.

---

## 9. Qualité et livraison

### 9.1 Tests

- **PHPUnit** : champs `icon_url`/`banner_url` (avec et sans entrée dans `update_plugins`, préférence de format), `screenshot_url` (avec et sans capture), `avatar_url` (avatars activés et désactivés), relevé de l'icône d'un site par l'analyse, migration au schéma 6 (sans analyse complète), route `overview/map` (droits, tri, plafond de 2 000, cache), widget (tuiles et cartes).
- **Vitest** : `Thumb` (image, erreur de chargement, initiales, couleur stable), `AttentionCard` et le filtre des Alertes, `Sparkline`, `Donut`, `BarList`, `SiteMap` (noms accessibles, plafond), panneaux.
- **Playwright** : clic sur une carte d'Alertes, le tableau se filtre puis se défiltre ; la carte du réseau ouvre la fiche d'un site ; captures des écrans relues à 1440 px et à 782 px.
- **Plugin Check** (paquet WordPress.org) : zéro erreur, zéro avertissement ; `readme.txt` à jour (confidentialité, journal).

### 9.2 Livraison

Version 2.1.0, publiée par `make release` après une recette en production. Captures d'écran WordPress.org régénérées (`npm run screenshots`) puisque l'interface change.

### 9.3 Hors périmètre

- Grille de cartes et bascule tableau/grille (option B/C des listes).
- Nouvelle page dédiée au fil d'attention.
- Capture d'écran des sites (service externe).
- Personnalisation du cockpit (déplacer, masquer des encadrés).
- Export des comptes (prévu en 2.1, mais hors de cette spec).
