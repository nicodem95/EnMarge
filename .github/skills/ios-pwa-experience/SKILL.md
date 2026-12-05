---
name: ios-pwa-experience
description: Concevoir, adapter et valider En Marge en iPhone First, avec une PWA proche d'une application iOS native. Utiliser pour l'installation Safari, l'ergonomie mobile, l'agenda, les notifications Web Push, le partage et les tests iPhone.
---

# En Marge : expérience iPhone First

## Priorité et méthode

- L'utilisatrice principale possède un iPhone : concevoir d'abord pour iPhone, puis adapter aux autres smartphones, tablettes et ordinateurs.
- Rechercher une expérience aussi proche que possible d'une application iOS native.
- Examiner l'existant et réutiliser les composants, conventions et mécanismes du projet.
- Préserver les parcours existants et vérifier chaque exigence applicable, pas seulement son implémentation.
- Ne jamais considérer l'application comme finalisée avant validation des parcours principaux sur un véritable iPhone, dans Safari et en PWA installée.
- Si aucun iPhone de test n'est accessible, signaler la validation réelle comme bloquée ; les simulations ne constituent pas une validation iPhone.

## Installation PWA

- Permettre l'installation depuis Safari sur l'écran d'accueil.
- Fournir une icône professionnelle dédiée à En Marge et une Apple Touch Icon de 180 × 180 pixels.
- Fournir un manifest complet : identité, nom court, identifiant stable, URL de démarrage, périmètre, icônes avec leurs dimensions et types, couleurs de fond et de thème, et affichage `standalone`.
- Maintenir une identité visuelle cohérente pendant le lancement et dans l'application.
- Fournir un guide spécifique à Safari sur iPhone : menu Partager, puis Ajouter à l'écran d'accueil. Ne pas dépendre d'un événement d'installation propre aux autres navigateurs.
- Détecter le mode installé avec `display-mode: standalone` et le mécanisme iOS `navigator.standalone` lorsqu'il est disponible ; observer les changements pertinents.
- Ne plus afficher les instructions d'installation lorsque l'application fonctionne en mode installé.

## Ergonomie iOS

- Définir `viewport-fit=cover` dans la balise viewport, sans désactiver le zoom utilisateur.
- Respecter les quatre safe areas avec `env(safe-area-inset-*)`, notamment pour les en-têtes, la navigation basse, les actions fixes et les bottom sheets.
- Utiliser les unités de hauteur dynamiques, notamment `dvh`, avec un repli adapté si nécessaire.
- Garantir des zones tactiles d'au moins 44 × 44 pixels CSS.
- Utiliser une taille de police minimale de 16 px dans les champs de saisie pour éviter le zoom automatique de Safari.
- Placer les actions principales à portée du pouce.
- Utiliser des bottom sheets pour les créations et modifications rapides.
- Préserver l'accessibilité des bottom sheets : nom accessible, gestion du focus, fermeture explicite, restitution du focus et prise en compte du clavier.
- Gérer l'apparition et la disparition du clavier virtuel : champ actif visible, validation accessible, dimensions adaptées et absence de décalage résiduel après fermeture.
- Éviter les doubles zones de défilement ; privilégier un seul conteneur de défilement actif par vue et empêcher le défilement du fond lorsqu'une feuille modale est ouverte.
- Ne jamais dépendre du survol de la souris.
- Ne pas rendre le glisser-déposer indispensable ; fournir des alternatives tactiles simples à chaque interaction complexe.
- Vérifier les petits écrans, les orientations et le mode sombre, sans dégrader les autres formats.

## Agenda mobile

- Ne jamais afficher sept colonnes étroites sur iPhone.
- Afficher une synthèse visuelle compacte de la semaine.
- Permettre de sélectionner facilement chaque journée et montrer les tâches du jour sélectionné.
- Permettre de cocher une tâche en un geste et de la reporter rapidement.
- Maintenir un accès permanent à l'ajout rapide, y compris en tenant compte des safe areas et du clavier.
- Afficher les prochains rendus sans défilement excessif.
- Fournir une sélection des dates utilisable au toucher, sans interaction réservée au bureau.

## Notifications iOS

- Implémenter Web Push avec service worker et VAPID ; conserver les clés privées exclusivement côté serveur.
- Prendre en compte la compatibilité à partir d'iOS 16.4 pour les applications web installées ; vérifier aussi les API disponibles au moment de l'usage.
- Expliquer les avantages des notifications avant de demander l'autorisation.
- Demander les permissions uniquement après une action volontaire de l'utilisateur, jamais au chargement.
- Prévoir un centre de notifications interne en complément.
- Traiter explicitement les permissions refusées, sans demandes répétées ; expliquer les possibilités de réactivation et maintenir le centre interne utilisable.
- Gérer les abonnements expirés, leur renouvellement et la suppression côté serveur des abonnements invalides, notamment après les réponses Push 404/410.
- Ne pas dépendre de JavaScript exécuté en arrière-plan, de minuteurs dans une page ouverte ou d'un service worker maintenu actif pour planifier les rappels.
- Planifier et envoyer les rappels côté serveur. Vérifier les limites actuelles des tâches planifiées pour l'offre Vercel effectivement utilisée : fréquence, délais, durée d'exécution et garanties disponibles.
- Sécuriser les points d'entrée de planification et éviter les envois en double.
- Tester la réception lorsque l'application est fermée et l'iPhone verrouillé ; vérifier aussi l'ouverture de la bonne destination après toucher de la notification.

## Partage

- Utiliser la Web Share API lorsqu'elle est disponible, après une action de l'utilisateur.
- Permettre de générer et partager une représentation de la semaine sous forme d'image, avec les données réellement affichées.
- Vérifier la prise en charge du partage de fichiers avec `navigator.canShare` lorsqu'il est disponible.
- Fournir une alternative de téléchargement lorsque le partage n'est pas pris en charge.
- Permettre l'enregistrement du planning et son partage avec des amies.
- Ne pas traiter une annulation volontaire du partage comme un échec ; signaler les véritables erreurs.

## Résilience et mises à jour

- Vérifier la persistance de session entre navigation, fermeture, relancement et mise en veille.
- Prévoir une expérience explicite en cas de perte de connexion, sans afficher un succès fictif ni perdre silencieusement des modifications.
- Ne pas mettre en cache des données privées d'une autre session ni exposer des secrets dans les caches.
- Vérifier la reprise après mise en veille et le retour de la connexion.
- Gérer les mises à jour du service worker sans interrompre un formulaire en cours ni provoquer de boucle de rechargement ; indiquer lorsqu'une mise à jour est disponible.

## Tests obligatoires et preuve de validation

Utiliser les tests automatisés existants et, si approprié, Playwright avec WebKit. Ils sont utiles mais ne remplacent jamais un véritable iPhone.

Exécuter les parcours suivants à la fois dans Safari iOS et dans la PWA installée, en indiquant « non applicable » avec justification lorsqu'une capacité n'existe que dans le mode installé :

| Parcours | Vérifications |
| --- | --- |
| Installation | Guide Safari, icônes, écran d'accueil, lancement standalone, disparition des instructions en mode installé. |
| Connexion | Connexion, persistance de session, relancement et absence de mélange entre comptes. |
| Navigation | Actions accessibles au pouce, retours, destinations et alternatives tactiles. |
| Safe areas | Haut, bas, côtés, orientation et actions fixes non masquées. |
| Clavier virtuel | Ouverture, fermeture, champ visible, validation accessible et absence de zoom automatique. |
| Défilement | Un seul défilement actif, bottom sheets et absence de contenu inaccessible. |
| Formulaires | Création, modification, validation, erreurs et conservation de la saisie. |
| Dates et agenda | Sélection des journées et dates, tâches du jour, coche en un geste, report rapide, ajout permanent et prochains rendus. |
| Notifications | Explication préalable, consentement volontaire, refus, abonnement expiré, centre interne, réception application fermée et iPhone verrouillé. |
| Partage | Image de semaine correcte, partage natif, annulation, téléchargement et enregistrement. |
| Mode sombre | Lisibilité, contrastes et cohérence des écrans, feuilles et lancement. |
| Mise en veille | Reprise, session, données et interactions toujours fonctionnelles. |
| Perte de connexion | État explicite, absence de perte silencieuse et récupération au retour du réseau. |
| Service worker | Installation initiale, nouvelle version, notification de mise à jour et préservation des saisies. |

Consigner les résultats dans le compte rendu de validation ou le support déjà utilisé par le projet :

- Modèle d'iPhone, version d'iOS, date, version de l'application et mode testé.
- Pour chaque parcours : étapes, résultat attendu, résultat observé et statut réussi/échoué/bloqué/non applicable.
- Séparer clairement les résultats automatisés, les simulations et les observations sur appareil réel.
- Signaler les limites connues et les tests impossibles à effectuer.
- Ne déclarer la finalisation qu'après réussite des parcours principaux sur un véritable iPhone ; tant qu'ils ne sont pas validés, annoncer explicitement que la validation iPhone reste à effectuer.
