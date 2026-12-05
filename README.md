# En Marge

Organise tes semaines. Vis le reste.

L'interface adopte une direction de carnet éditorial : rose porcelaine, sélections poudrées, framboise et prune, avec Instrument Serif pour les titres et Plus Jakarta Sans pour les informations. Le prochain rendu est mis en avant dans un aplat framboise ; les dates et les filets de marge se retrouvent dans l'agenda, les rendus et leurs fiches. Sur iPhone, les sept jours occupent deux rangées sans défilement horizontal ; sur ordinateur, la semaine tient sur une rangée et le prochain rendu accompagne les tâches en deux colonnes. Les palettes déjà choisies et les couleurs personnalisées restent disponibles.

## Premier jalon : démonstration connectée

Cette première version propose une semaine et plusieurs rendus fictifs, sans emploi du temps obligatoire. Il est possible de créer et colorer des matières, puis de les sélectionner lors de la création d'un rendu ; les matières peuvent aussi être modifiées ou archivées. Il est possible de conserver des consignes et des liens, ajouter et planifier des étapes, puis distinguer travail terminé et dépôt déclaré. Le bouton « Personnaliser » propose un aperçu de l'agenda, des ambiances prédéfinies, deux couleurs au choix et un mode clair, sombre ou automatique. Le mode automatique suit les réglages de l'appareil, y compris sa programmation éventuelle ; l'application ne définit pas ses propres horaires. Les couleurs choisies sont adaptées pour préserver la lisibilité.

Les rendus et leurs étapes peuvent être modifiés ou supprimés après confirmation. Dans la fiche, saisir une « Nouvelle étape », puis valider avec « Ajouter l’étape » ou la touche Entrée. Chaque étape peut recevoir une durée estimée facultative (15, 30, 45, 60 minutes ou une durée personnalisée). Les cases de la semaine et le détail du jour utilisent le même calcul : somme des durées des étapes à faire et nombre d'étapes sans estimation. Une journée avec seulement une étape non estimée affiche « 1 étape sans durée », pas « Libre ». Cocher une étape l'exclut de la charge restante sans la masquer ; la décocher la réintègre.

Le bouton visible « Reporter » ouvre la date de l'étape directement dans l'agenda. Le départ et l'arrivée sont actualisés immédiatement, même entre semaines. Seule la date de l'étape est enregistrée : sa durée, son statut, son devoir et l'échéance de dépôt ne changent pas. Le même enregistrement est utilisé dans la fiche et pour la suggestion de rééquilibrage. Contrairement aux autres modifications conservées hors connexion, un report doit être confirmé par le serveur : en cas d'échec, le planning précédent est rétabli sur cet appareil et un message permet de réessayer. La date optimiste n'est pas conservée pour une synchronisation ultérieure. Les autres modifications du planning attendent la fin du report ; la navigation reste disponible. Si la connexion est interrompue après l'enregistrement serveur mais avant sa confirmation, recharger pour retrouver l'état confirmé.

Pour une journée d'au moins une heure de travail estimé, l'agenda peut proposer de déplacer une étape vers un autre jour de la semaine afin de réduire l'écart de charge. La proposition exclut les jours passés ou postérieurs au rendu et respecte l'ordre des étapes datées. Elle n'est affichée que si les charges des deux jours sont entièrement estimées ; elle indique les totaux avant et après et nécessite une confirmation. Elle ne tient pas compte des disponibilités personnelles.

Les échéances non déposées sont signalées à partir de 72 heures avant la date limite ou lorsqu'elle est dépassée. Une autre répartition facultative propose des dates pour les étapes non terminées et non planifiées : de la date actuelle jusqu'à la veille de l'échéance, ou le jour même si elle est aujourd'hui. Les dates existantes restent inchangées ; la proposition doit être vérifiée et confirmée, car elle ne tient pas compte des disponibilités ni des autres tâches.

Sur iPhone, pour que l'apparence change le soir, activer « Automatique » dans Réglages > Luminosité et affichage, puis choisir les horaires souhaités.

Les matières, rendus et étapes sont enregistrés dans Neon. La démonstration fonctionne sans compte avec une session anonyme de navigateur. Un nouveau compte Google commence vide et permet de retrouver ses propres données sur ses appareils : les données de la session invitée ne sont pas importées, et restent accessibles dans ce navigateur après déconnexion. Les comptes existants ne sont pas modifiés automatiquement. L'action « Effacer mes données », sous le nom du compte, permet de supprimer ses matières, rendus et étapes après confirmation. Une copie locale permet de garder les modifications si la base est temporairement inaccessible ; les changements non synchronisés d'une autre session restent conservés sur l'appareil. Le thème reste enregistré localement. Ne pas utiliser cette démonstration pour des données importantes ou confidentielles.

L'installation PWA et les rappels de dépôt sont implémentés. Les autres fonctionnalités du cahier des charges restent à réaliser ; il ne s'agit pas encore de la version complète. La validation sur un véritable iPhone reste à effectuer.

La navigation propose Agenda, ajout rapide, Rendus et Profil. Les matières et leurs couleurs se gèrent dans Profil > Mes matières. À l'ouverture d'un compte sans matière, une fenêtre propose d'en créer une ; « Plus tard » conserve ce choix sur cet appareil pour ce compte. Il reste possible de créer une matière depuis le formulaire d'un rendu, sans perdre sa saisie. Les matières restent facultatives.

Dans un rendu, l'ordre des étapes peut être modifié avec une poignée de glisser-déposer (appui long sur mobile) ou les boutons Monter/Descendre. Au clavier, utiliser Espace sur la poignée, les flèches puis Espace pour déposer, ou Échap pour annuler. L'ordre est sauvegardé ; les dates, durées et cases cochées restent inchangées. La réorganisation ne replanifie pas automatiquement le travail.

Le réordonnancement à la souris, au clavier et avec les boutons est testé sur Chromium et WebKit, ainsi que sa persistance. Le geste tactile est simulé sur Chromium ; la construction d'événements Touch n'est pas prise en charge par WebKit Playwright dans cet environnement. L'appui long, le défilement pendant le déplacement et l'annulation restent à vérifier sur un véritable iPhone.

## Installation sur iPhone et rappels

Dans Safari, ouvrir En Marge, toucher **Partager > Ajouter à l'écran d'accueil**, activer **Ouvrir comme app web** si proposé, puis **Ajouter**. L'icône framboise est dédiée à En Marge, avec une Apple Touch Icon de 180 px et des icônes PWA de 192 et 512 px. Le guide se trouve dans Profil et disparaît lorsque le carnet est ouvert en mode installé.

Sur iOS 16.4 ou supérieur, ouvrir le carnet depuis cette icône, se connecter à Google, puis choisir **Profil > Activer les rappels sur cet appareil**. La permission n'est demandée qu'après cet appui. En cas de refus, le centre de rappels reste disponible ; la réactivation se fait dans les réglages de notifications de l'iPhone. L'activation et la désactivation sont propres à chaque appareil. Les abonnements expirés sont renouvelés lorsque le navigateur le permet, ou réactivables depuis Profil.

Le résumé quotidien concerne les rendus non déposés du jour et du lendemain, même lorsque le travail est marqué terminé. Aucun envoi n'a lieu sans échéance correspondante. Le traitement serveur s'exécute à 08:00 UTC, soit le matin entre 9 h et 11 h environ à Paris/Bruxelles selon la saison et le délai de Vercel Hobby. Il ne garantit ni une heure précise ni un rappel 24 h ou 2 h avant chaque rendu. Un rendu ajouté après le traitement ne déclenche pas de notification immédiate. Les titres ne figurent pas dans le push ; toucher la notification ouvre le premier rendu concerné si celui-ci appartient toujours à la session actuelle.

Les abonnements sont associés au compte et à sa session Auth.js : une déconnexion ou l'expiration de la session arrête les envois de cet appareil. Le serveur supprime les abonnements signalés expirés par le fournisseur (404/410). Une réservation unique par appareil et par jour empêche les doubles envois concurrents. Les résultats incertains, notamment après un timeout, ne sont pas renvoyés automatiquement pour éviter un doublon ; les erreurs sont signalées dans les logs et par une réponse 503 du traitement.

Le service worker ne met pas en cache les pages privées ni les réponses d'API. Une interruption pendant l'utilisation conserve le mécanisme de copie locale existant ; un lancement sans connexion affiche une page explicite de reprise, pas une copie de l'espace d'un autre compte. Une nouvelle version est proposée sans rechargement automatique ; l'application demande de terminer les saisies avant de confirmer la mise à jour.

Après la migration Drizzle, configurer ces variables sur le serveur, sans publier leurs valeurs :

```dotenv
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<clé publique VAPID>
VAPID_PRIVATE_KEY=<clé privée VAPID, exclusivement côté serveur>
VAPID_SUBJECT=https://<domaine de l'application>
CRON_SECRET=<secret aléatoire pour le traitement planifié>
```

Générer une paire VAPID avec `web-push.generateVAPIDKeys()` et la conserver : une rotation exige de réabonner les appareils. Le traitement déclaré dans `vercel.json` est compatible avec l'offre Hobby vérifiée ; il s'active sur le déploiement de production. L'endpoint `/api/cron/reminders` exige `Authorization: Bearer <CRON_SECRET>`. Ne pas exposer le secret dans une URL ou côté client.

### Validation PWA

Les tests automatisés couvrent les icônes et le manifest, l'installation simulée, la disparition du guide, la reprise hors connexion, les destinations de notifications, l'activation/désactivation simulée, le refus volontaire, l'isolation entre comptes et les envois concurrents/expirés/incertains sur une branche Neon isolée. Le transport Web Push est simulé dans les tests serveur ; il ne constitue pas une réception sur appareil réel.

Vérifications de cette livraison : lint, typage et build réussis ; 21 tests unitaires/serveur et 53 scénarios Chromium/WebKit validés après corrections ciblées. Un scénario tactile WebKit reste ignoré pour la limite de construction d'événements Touch déjà documentée. Le Profil est inspecté à 390 px et sur ordinateur, sans débordement horizontal.

Validation iPhone réelle : **bloquée, aucun appareil de test accessible**. Il reste à relever le modèle, la version d'iOS et la date, puis vérifier dans Safari et dans la PWA installée : installation et icône, connexion et relancement, safe areas et orientations, clavier/formulaires, appui long/report, mode sombre, reprise après veille, perte de connexion et mise à jour avec une saisie ouverte. Pour les notifications, vérifier accord/refus, réception app fermée et iPhone verrouillé, puis ouverture du bon rendu. Les notifications dans Safari non installé sont non applicables sur iPhone ; aucune validation réelle n'est revendiquée.

## Développement

Node.js et npm sont nécessaires.

```powershell
npm.cmd ci
npm.cmd run dev
```

Ouvrir `http://localhost:3000`. Sous Windows, `npm.cmd` évite la restriction d'exécution de `npm.ps1`.

## Connexion Google et configuration

L'authentification utilise Auth.js et son adaptateur Drizzle, comme Mon Élan. Pour le développement, créer `.env.local` avec les variables suivantes :

```dotenv
DATABASE_URL=<URL Neon avec pooler pour l'application>
DATABASE_URL_UNPOOLED=<URL Neon directe pour les migrations>
AUTH_SECRET=<secret aléatoire de session Auth.js>
AUTH_GOOGLE_ID=<identifiant du client OAuth Google>
AUTH_GOOGLE_SECRET=<secret du client OAuth Google>
```

Dans Google Cloud, créer un client OAuth de type **Application Web** et ajouter `http://localhost:3000/api/auth/callback/google` aux URI de redirection autorisées. Ajouter également `https://<domaine-vercel>/api/auth/callback/google` pour l'adresse de production. Si l'application Google est en mode test, ajouter les comptes autorisés comme utilisateurs test.

Générer un secret aléatoire propre à En Marge (par exemple avec `npx.cmd auth secret`) et conserver les secrets hors du dépôt. Dans Vercel, renseigner `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID` et `AUTH_GOOGLE_SECRET` dans les variables d'environnement du projet, puis redéployer. Les identifiants Google ne sont pas à configurer dans Neon Auth.

Après avoir configuré les variables locales, redémarrer le serveur de développement. Les migrations utilisent `DATABASE_URL_UNPOOLED` ; appliquer les migrations avec `npm.cmd run db:migrate`.

## Vérifications

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npx.cmd playwright install chromium webkit
npm.cmd run test:e2e
npm.cmd run build
```

Si le serveur de développement tourne déjà sur `localhost:3000`, les tests navigateur peuvent l'utiliser sans lancer un second serveur :

```powershell
$env:PLAYWRIGHT_BASE_URL = 'http://localhost:3000'
npm.cmd run test:e2e
```

Les tests WebKit simulés ne remplacent pas la validation des parcours sur un véritable iPhone, dans Safari et en PWA installée.

Les tests de connexion simulée nécessitent une base Neon **isolée** : définir `AUTH_TEST_DATABASE_URL` et `DATABASE_URL` avec son URL, ainsi que des valeurs de test pour `AUTH_SECRET`, `AUTH_GOOGLE_ID` et `AUTH_GOOGLE_SECRET`. Ils ne réalisent pas de connexion réelle auprès de Google.

Les tests serveur de rappels utilisent également cette base isolée, avec `DATABASE_URL` strictement égale à `AUTH_TEST_DATABASE_URL`. Sans cette configuration, ils sont ignorés. Les tests navigateur d'abonnement nécessitent les variables VAPID et `CRON_SECRET` ; utiliser une paire VAPID de test, jamais des abonnements d'utilisatrices réelles.

### Validation de la charge et du report

Le scénario connecté crée un rendu avec dépôt le 20 décembre 2026 à 19 h 10, planifie 75 + 45 minutes le lundi et 30 minutes le mardi, puis reporte les 45 minutes : les cases et le détail affichent tous deux 1 h 15. Les tests vérifient aussi l'étape sans durée seule, la coche/décoche, un report à la semaine suivante et sa persistance après rechargement, sans modification de l'échéance, de la durée ou du statut. La connexion utilise un compte synthétique sur une base Neon isolée, pas un parcours OAuth Google réel.

Les coupures réseau vérifient la restauration du planning, le réessai et l'absence de resynchronisation automatique du report échoué. Une sauvegarde antérieure en attente ne doit pas annuler un report confirmé. Les dates impossibles, les reports périmés et les changements de session sont refusés.

Validation : 11 tests métier et 14 scénarios ciblés Chromium/WebKit réussis après reprises ciblées ; lint, typage et build réussis. Inspection visuelle à 390 × 844 px et 1280 × 900 px, avec bouton « Reporter » de 64 × 44 px, jours libres et durées inconnues ; les tests contrôlent aussi les titres longs et les contrastes existants. Il s'agit de fenêtres de simulation : **la validation sur un véritable iPhone, dans Safari et dans la PWA installée, reste bloquée faute d'appareil**.
