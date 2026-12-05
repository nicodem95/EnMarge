# En Marge

Organise tes semaines. Vis le reste.

L'interface adopte une direction de carnet éditorial : rose porcelaine, sélections poudrées, framboise et prune, avec Instrument Serif pour les titres et Plus Jakarta Sans pour les informations. Le prochain rendu est mis en avant dans un aplat framboise ; les dates et les filets de marge se retrouvent dans l'agenda, les rendus et leurs fiches. Sur iPhone, les sept jours occupent deux rangées sans défilement horizontal ; sur ordinateur, la semaine tient sur une rangée et le prochain rendu accompagne les tâches en deux colonnes. Les palettes déjà choisies et les couleurs personnalisées restent disponibles.

## Premier jalon : démonstration connectée

Cette première version propose une semaine et plusieurs rendus fictifs, sans emploi du temps obligatoire. Il est possible de créer et colorer des matières, puis de les sélectionner lors de la création d'un rendu ; les matières peuvent aussi être modifiées ou archivées. Il est possible de conserver des consignes et des liens, ajouter et planifier des étapes, puis distinguer travail terminé et dépôt déclaré. Le bouton « Personnaliser » propose un aperçu de l'agenda, des ambiances prédéfinies, deux couleurs au choix et un mode clair, sombre ou automatique. Le mode automatique suit les réglages de l'appareil, y compris sa programmation éventuelle ; l'application ne définit pas ses propres horaires. Les couleurs choisies sont adaptées pour préserver la lisibilité.

Les rendus et leurs étapes peuvent être modifiés ou supprimés après confirmation. Chaque étape peut recevoir une durée estimée facultative (15, 30, 45, 60 minutes ou une durée personnalisée). L'agenda affiche le temps restant et signale les étapes sans estimation ; cocher une étape actualise la charge. Une étape peut être déplacée directement depuis le jour affiché.

Pour une journée d'au moins une heure de travail estimé, l'agenda peut proposer de déplacer une étape vers un autre jour de la semaine afin de réduire l'écart de charge. La proposition exclut les jours passés ou postérieurs au rendu et respecte l'ordre des étapes datées. Elle n'est affichée que si les charges des deux jours sont entièrement estimées ; elle indique les totaux avant et après et nécessite une confirmation. Elle ne tient pas compte des disponibilités personnelles.

Les échéances non déposées sont signalées à partir de 72 heures avant la date limite ou lorsqu'elle est dépassée. Une autre répartition facultative propose des dates pour les étapes non terminées et non planifiées : de la date actuelle jusqu'à la veille de l'échéance, ou le jour même si elle est aujourd'hui. Les dates existantes restent inchangées ; la proposition doit être vérifiée et confirmée, car elle ne tient pas compte des disponibilités ni des autres tâches.

Sur iPhone, pour que l'apparence change le soir, activer « Automatique » dans Réglages > Luminosité et affichage, puis choisir les horaires souhaités.

Les matières, rendus et étapes sont enregistrés dans Neon. La démonstration fonctionne sans compte avec une session anonyme de navigateur. Un nouveau compte Google commence vide et permet de retrouver ses propres données sur ses appareils : les données de la session invitée ne sont pas importées, et restent accessibles dans ce navigateur après déconnexion. Les comptes existants ne sont pas modifiés automatiquement. L'action « Effacer mes données », sous le nom du compte, permet de supprimer ses matières, rendus et étapes après confirmation. Une copie locale permet de garder les modifications si la base est temporairement inaccessible ; les changements non synchronisés d'une autre session restent conservés sur l'appareil. Le thème reste enregistré localement. Ne pas utiliser cette démonstration pour des données importantes ou confidentielles.

Les autres vues et fonctionnalités du cahier des charges, ainsi que l'installation PWA et les notifications, restent à réaliser. Il ne s'agit pas encore de la version complète.

La navigation propose Agenda, ajout rapide, Rendus et Profil. Les matières et leurs couleurs se gèrent dans Profil > Mes matières. À l'ouverture d'un compte sans matière, une fenêtre propose d'en créer une ; « Plus tard » conserve ce choix sur cet appareil pour ce compte. Il reste possible de créer une matière depuis le formulaire d'un rendu, sans perdre sa saisie. Les matières restent facultatives.

Dans un rendu, l'ordre des étapes peut être modifié avec une poignée de glisser-déposer (appui long sur mobile) ou les boutons Monter/Descendre. Au clavier, utiliser Espace sur la poignée, les flèches puis Espace pour déposer, ou Échap pour annuler. L'ordre est sauvegardé ; les dates, durées et cases cochées restent inchangées. La réorganisation ne replanifie pas automatiquement le travail.

Le réordonnancement à la souris, au clavier et avec les boutons est testé sur Chromium et WebKit, ainsi que sa persistance. Le geste tactile est simulé sur Chromium ; la construction d'événements Touch n'est pas prise en charge par WebKit Playwright dans cet environnement. L'appui long, le défilement pendant le déplacement et l'annulation restent à vérifier sur un véritable iPhone.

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
