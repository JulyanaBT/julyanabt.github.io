# Open BT250 Guyane Nihon — 6 décembre 2026

Site indépendant : https://julyanabt.fr/guyane-nihon-bt250-2026/

Site statique HTML/CSS/JavaScript publié par GitHub Pages depuis ce dossier. Base et historique indépendants dans le schéma `nihon_2026_private`. Les tables des tournois Suzini ne sont pas utilisées. Aucun service worker ni invitation à installer l’application.

## Organisation

Ouvrir `#organisation` et utiliser le compte administrateur JulyanaBT existant. Les droits sont contrôlés côté serveur via `public.organizers`. Aucune clé secrète n’est intégrée au site.

1. Ajouter les équipes ou importer un CSV par épreuve : `joueur1;joueur2;classement1;classement2`. Utiliser uniquement les noms d’affichage publics, prénoms et initiales conseillés. Pas de coordonnées privées.
2. Contrôler les poids de paires, puis publier la liste des équipes.
3. Régler la répartition des six terrains et les durées prévisionnelles.
4. Préparer le tirage (brouillon), le vérifier, puis le publier. Au-delà de 8 équipes, valider la formule de tableau élargi avec le juge-arbitre.
5. Dans Matchs / Scores, lancer les rencontres et saisir les résultats. Les scores et classements deviennent visibles au public si le tirage est publié.
6. Les corrections sont refusées lorsqu’un match dépendant a déjà commencé ou possède un résultat. Le même compte sur plusieurs appareils utilise un contrôle de révision pour empêcher l’écrasement des modifications.

La démo est locale à la session du navigateur, distincte du réel. Revenir au réel efface cette session de démo. Les sauvegardes JSON sont exportables ; l’historique des versions est conservé en base.

## Sport

4–5 équipes : poule unique. 6 : deux poules de trois et phases finales. 7 : TS1 exemptée, trois quarts et poule 5–7. 8 : quarts et tableaux de classement. Effectifs supérieurs : tableau complet élargi avec exemptions et matchs de classement, sans plafond d’inscription.

Format 3 hors finale ; format 4 pour une finale distincte. Prévision 25 minutes par match, minimum 45 minutes pour une finale, rotation 5 minutes, repos 30 minutes après format 3 et 60 après format 4. Les horaires ne sont pas des limites de durée ni des convocations officielles.

## Inscriptions

Les inscriptions et leur confirmation restent gérées par Guyane Nihon sur Google Form. Le site ne lit pas les réponses du formulaire et ne collecte aucun paiement.
