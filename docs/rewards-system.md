# Système Vascor — intégration web

## Parcours

Le solde Vascor est visible dans la top bar à toutes les largeurs. Le médaillon affiche aussi la progression vers le grade suivant. Un clic ouvre `/rewards`, qui regroupe :

- les défis boostés du jour, de la semaine et du mois ;
- les actions encore récompensables sur le compte ;
- les grades et leurs seuils ;
- l’historique des gains ;
- une boutique explicitement annoncée comme indisponible tant qu’aucun catalogue n’est approuvé.

Le check-in quotidien est lancé une seule fois par session navigateur. Sa sécurité et son idempotence restent garanties par FastAPI, selon le fuseau IANA du compte.

## Contrat et synchronisation

Le web passe exclusivement par les Route Handlers `/api/rewards/*`. Les schémas Zod valident les réponses avant leur exposition au navigateur.

Les mutations métier récompensables ne calculent rien côté client. Après une création ou complétion éligible (animal, événement, mesure, photo corporelle, étape d’objectif), TanStack Query invalide `['rewards', 'summary']` et `['rewards', 'history']`. Le nouveau solde est alors relu depuis le backend et la top bar anime uniquement la différence positive constatée.

Cette approche conserve les propriétés du ledger backend : transaction métier et gain atomiques, idempotence par source, plafonds concurrents et version de règle centralisée.

## Accessibilité et mouvement

La progression possède un libellé accessible et n’est jamais communiquée uniquement par la couleur. Les grades, états verrouillés et défis réussis ont toujours un texte. L’animation de gain respecte `prefers-reduced-motion` et se réduit à une transition brève du compteur.
