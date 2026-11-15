# Règles métier applicables à Vasco Web

## Source de vérité

Les règles métier sont communes au backend, au mobile et au web. Le document complet de référence reste celui du produit Vasco. Ce document synthétise ce que le client web doit respecter sans redéfinir les règles côté interface.

Le backend est la source de vérité des droits, projections de dates, récurrences, partages, propriété et entitlements. Le web affiche et accompagne ces décisions, mais ne les sécurise jamais seul.

## Principes transverses

- Toute mutation sensible ou destructive est confirmée explicitement.
- Une fonctionnalité Premium reste visible et expliquée ; elle n’est pas simplement masquée ou désactivée.
- Les erreurs métier sont présentées dans un langage compréhensible sans exposer de détails techniques.
- Les données saisies sont conservées après une erreur ou un retour dans un parcours.
- Les accès à une ressource sont filtrés et contrôlés côté backend, même si l’UI masque l’action.

## Premium

Sont Premium : statistiques, création et gestion des groupes, création intelligente et notes vocales. Les documents médicaux et le suivi corporel suivent les entitlements définis par le backend.

Un membre Gratuit d’un groupe actif peut accepter/refuser une invitation, consulter le groupe, proposer ses propres animaux et contribuer selon les permissions métier. La création et la gestion du groupe restent Premium.

L’achat d’un abonnement est réalisé sur le site marchand WordPress, jamais par le client web. Après authentification Firebase et confirmation du paiement, seul le serveur marchand appelle l’API d’administration avec une clé conservée côté serveur, le Firebase UID dans `X-Vasco-Firebase-Uid` et un SKU connu du backend. Les clients n’envoient ni niveau arbitraire ni dates. Un renouvellement du même niveau prolonge l’échéance existante ; un changement de niveau repart du jour de l’achat. La date de fin n’est affichée dans le profil que lorsqu’un abonnement commercial actif en possède une.

## Animaux

- Le créateur d’un animal en est le propriétaire direct.
- Seul le propriétaire peut modifier, supprimer ou enrichir l’animal.
- Un membre autorisé peut consulter un animal partagé via un groupe actif.
- Un animal partagé expose sa provenance et reste identifiable comme partagé.
- Les photos, historiques et documents privés nécessitent un contrôle d’accès avant signature.
- Le dossier médical retient les soins et rendez-vous éligibles, sans dupliquer les occurrences récurrentes.
- Le suivi corporel autorise au plus une photo par animal et mois, dans la fenêtre temporelle définie, avec contrôle concurrent côté backend.
- Les listes d’animaux suivent l’ordre fourni par le backend : espèce, puis nom, puis identifiant comme départage stable.
- Un compte `Free` peut posséder au maximum trois animaux ; les animaux partagés ne consomment pas ce quota.
- Les comptes `Premium` et `Pioneer` restent illimités. `Pioneer` désigne les comptes présents avant l’entrée en vigueur du quota et ne donne aucun autre droit Premium.
- FastAPI reste l’autorité du quota et renvoie `QUOTA_EXCEEDED` si une création concurrente ou un cache périmé contourne le verrou anticipé du navigateur.

## Événements

- Un événement peut concerner un animal possédé ou accessible via un groupe actif.
- L’auteur contrôle modification, duplication et suppression selon les règles backend.
- Pour les types compatibles avec la récurrence, une nouvelle création propose « tous les jours » par défaut ; l’utilisateur peut toujours choisir aucune récurrence.
- Une série réellement récurrente exige un scope explicite pour modifier ou supprimer une occurrence. Une valeur absente ou `none`, ainsi que les types non récurrents comme Dépense, restent des événements uniques et ne déclenchent jamais ce choix.
- L’état initial dépend de la date mais peut être explicitement remplacé.
- Le partage n’est possible qu’avec les groupes contenant tous les animaux sélectionnés.
- Un animal reçu par partage ne peut pas être repartagé indirectement vers un autre groupe.
- Les documents sont limités aux formats autorisés et contrôlés par entitlement et accès.
- Les anniversaires et rappels annuels proviennent de `/events/highlights` ; le web ne les recalcule pas.
- L’attribution « réalisé par » est calculée par le backend à partir des droits de partage. Le web n’affiche jamais l’email du réalisateur et accepte une attribution nominative, anonymisée (« membre autorisé » ou « ancien membre ») ou absente.

## Groupes

- Le créateur Premium devient gestionnaire.
- Un groupe est actif tant que son gestionnaire conserve un Premium actif.
- Une invitation n’accorde aucun accès avant acceptation.
- Un membre peut quitter un groupe et retirer son propre animal selon les règles métier, même s’il est Gratuit.
- Seuls les animaux possédés directement peuvent être proposés.
- Les propositions en attente et les animaux acceptés restent distincts.
- Le retrait d’un partage supprime les liens du groupe, jamais les données originales de l’animal.

## Objectifs

- Un objectif appartient à son utilisateur et peut viser des animaux accessibles.
- Au moins une sous-étape utile est requise.
- Les sous-étapes vides ne sont pas persistées.
- L’état d’une sous-étape se met à jour par la route dédiée.
- La duplication crée une nouvelle entité sans réutiliser les identifiants techniques.
- Un objectif est terminé uniquement lorsque toutes ses sous-étapes sont validées.
- Un objectif est en cours uniquement s’il reste au moins une sous-étape non validée et si sa date de fin n’est pas passée ; la date du jour est encore active.
- Un objectif incomplet dont la date de fin est passée est expiré. Il reste consultable mais ne doit apparaître ni comme « en cours » ni comme « terminé ».

## Notes, souhaits et contacts

- Chaque entité est isolée par propriétaire.
- Les notes utilisent le format courant défini par le backend et conservent les métadonnées historiques nullables.
- La note vocale est Premium et sa transcription reste un brouillon à confirmer avant création.
- Un souhait peut contenir les métadonnées et l’image autorisées par le contrat.
- Les champs de contact ne donnent jamais accès à une ressource appartenant à un tiers par simple connaissance de son identifiant.

## Notifications

- Les notifications persistantes sont la source d’affichage dans l’application.
- Lecture individuelle, lecture globale et suppression utilisent les routes backend.
- Le badge correspond aux notifications non lues fournies par le backend.
- `dailyReminderEnabled` active ou désactive les notifications quotidiennes de l’utilisateur ; cette préférence est gérée depuis la page Compte et enregistrée immédiatement via le backend.
- Une préférence utilisateur ne remplace pas les obligations fonctionnelles ou de sécurité.

## Statistiques

- La période initiale du web est le mois calendaire courant, du premier jour du mois à aujourd’hui.
- Les raccourcis 1 mois, 3 mois et 1 an couvrent des mois calendaires jusqu’à aujourd’hui et leur état sélectionné reste visible et accessible.

## Fichiers

- Le web demande un ticket d’upload avant tout transfert.
- La finalisation confirme au backend qu’un upload a abouti.
- Les fichiers ne sont téléchargeables qu’après vérification de la ressource associée.
- HTML, SVG actif et MIME non autorisés sont refusés.
- Une suppression de fichier est liée à la mutation métier concernée et confirmée lorsqu’elle entraîne une perte.

## Vascor

- Le backend est l’unique autorité sur l’éligibilité, les montants, les plafonds, les boosts et le bonus Premium. Le web n’embarque aucune règle de calcul.
- Le navigateur exécute la mutation métier normale. Après succès, il rafraîchit le résumé et l’historique Vascor ; aucune seconde requête ne demande si l’action mérite une récompense.
- L’ouverture quotidienne utilise la mutation idempotente dédiée. Le backend applique le fuseau du compte et garantit un seul gain par jour local.
- Le grade dépend du total historique gagné, et non du solde dépensable. Une future dépense ne pourra donc pas faire perdre un grade.
- Les opportunités et les défis affichés proviennent intégralement du résumé backend. Un défi Premium reste visible et explique son verrou.
- La boutique n’expose aucun article ni débit tant qu’un catalogue et une mutation atomique de dépense n’ont pas été validés côté backend.

## Évolution

Toute nouvelle règle est d’abord définie dans la documentation produit commune et sécurisée dans le backend. Les clients web et mobile sont ensuite alignés, avec des interactions propres à leur plateforme.
- Le suivi GPS et la préparation d’itinéraire sont réservés aux comptes Premium et aux événements de type Balade.
- L’auteur peut enregistrer un seul itinéraire préparé par balade ; le supprimer ne supprime jamais le tracé GPS réellement effectué.
- Le parcours préparé peut être une vraie boucle, un aller simple avec destination nommée ou un aller-retour de secours explicitement signalé ; toute session GPS existante rend ensuite ce parcours immuable.
- Une vraie boucle reste à ±20 % de la distance demandée et ne doit pas reposer principalement sur des portions parcourues dans les deux sens.
- Le web peut préparer l’itinéraire et consulter ou supprimer le tracé final, mais l’enregistrement GPS reste exclusivement mobile.
- Un itinéraire préparé peut être personnalisé par ajout d’un point de passage ou retrait d’une portion ; le backend recalcule toujours le parcours praticable, ses métriques, son taux de voies automobiles et sa source avant sauvegarde.
- Quand l’utilisateur demande peu de route, une variante par canal ou chemin proche est recherchée automatiquement et les propositions sont ordonnées par taux de voies automobiles sans masquer les autres possibilités.
