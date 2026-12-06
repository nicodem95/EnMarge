# En Marge

Organise tes semaines. Vis le reste.

L'interface adopte une direction de carnet éditorial : rose porcelaine, sélections poudrées, framboise et prune, avec Instrument Serif pour les titres et Plus Jakarta Sans pour les informations. Le prochain rendu est mis en avant dans un aplat framboise ; les dates et les filets de marge se retrouvent dans l'agenda, les rendus et leurs fiches. Sur iPhone, les sept jours occupent deux rangées sans défilement horizontal ; sur ordinateur, la semaine tient sur une rangée et le prochain rendu accompagne les tâches en deux colonnes. Les palettes déjà choisies et les couleurs personnalisées restent disponibles.

## Premier jalon : démonstration connectée

Cette première version propose une semaine et plusieurs rendus fictifs, sans emploi du temps obligatoire. Il est possible de créer et colorer des matières, puis de les sélectionner lors de la création d'un rendu ; les matières peuvent aussi être modifiées ou archivées. Il est possible de conserver des consignes et des liens, ajouter et planifier des étapes, puis distinguer travail terminé et dépôt déclaré. Dans Profil, le bouton « Apparence » ouvre une galerie de mini-agendas Cerise, Lavande, Bleu électrique, Sauge et « Mes couleurs » ; le raccourci « Personnaliser » est retiré de l'en-tête. Sur iPhone, la galerie se parcourt horizontalement au-dessus d'un aperçu stable « Analyse filmique » ; sur ordinateur, les thèmes et l'aperçu occupent deux colonnes. Le fond, le jour sélectionné et le prochain rendu reprennent les mêmes variables que l'agenda. La sélection utilise des radios natives, une bordure et une coche ; le focus clavier révèle la carte entière. « Mes couleurs » est la seule option qui affiche les deux sélecteurs, et conserve ses teintes lorsque l'on revient à un thème prédéfini. Clair, Sombre et Automatique partagent un contrôle compact. Le mode automatique suit les réglages de l'appareil, y compris sa programmation éventuelle ; l'application ne définit pas ses propres horaires. Les couleurs choisies sont adaptées pour préserver la lisibilité. « Terminé » reste hors du conteneur défilant, avec la zone de sécurité iOS, sans masquer les derniers réglages. La sauvegarde locale existante est conservée.

Les rendus et leurs étapes peuvent être modifiés ou supprimés après confirmation. Dans la fiche, saisir une « Nouvelle étape », puis valider avec « Ajouter l’étape » ou la touche Entrée. Chaque étape peut recevoir une durée estimée facultative (15, 30, 45, 60 minutes ou une durée personnalisée). Les cases de la semaine et le détail du jour utilisent le même calcul : somme des durées des étapes à faire et nombre d'étapes sans estimation. Une journée avec seulement une étape non estimée affiche « 1 étape sans durée », pas « Libre ». Cocher une étape l'exclut de la charge restante sans la masquer ; la décocher la réintègre.

Le bouton visible « Reporter » ouvre la date de l'étape directement dans l'agenda. Le départ et l'arrivée sont actualisés immédiatement, même entre semaines. Seule la date de l'étape est enregistrée : sa durée, son statut, son devoir et l'échéance de dépôt ne changent pas. Le même enregistrement est utilisé dans la fiche et pour la suggestion de rééquilibrage. Contrairement aux autres modifications conservées hors connexion, un report doit être confirmé par le serveur : en cas d'échec, le planning précédent est rétabli sur cet appareil et un message permet de réessayer. La date optimiste n'est pas conservée pour une synchronisation ultérieure. Les autres modifications du planning attendent la fin du report ; la navigation reste disponible. Si la connexion est interrompue après l'enregistrement serveur mais avant sa confirmation, recharger pour retrouver l'état confirmé.

Pour une journée d'au moins une heure de travail estimé, l'agenda peut proposer de déplacer une étape vers un autre jour de la semaine afin de réduire l'écart de charge. La proposition exclut les jours passés ou postérieurs au rendu et respecte l'ordre des étapes datées. Elle n'est affichée que si les charges des deux jours sont entièrement estimées ; elle indique les totaux avant et après et nécessite une confirmation. Elle ne tient pas compte des disponibilités personnelles.

Les échéances non déposées sont signalées à partir de 72 heures avant la date limite ou lorsqu'elle est dépassée. Dans la fiche d'un rendu, « Proposer une répartition » se trouve juste au-dessus de la liste des étapes. Cette répartition facultative propose des dates pour les étapes non terminées et non planifiées : de la date actuelle jusqu'à la veille de l'échéance, ou le jour même si elle est aujourd'hui. Les dates existantes restent inchangées ; la proposition doit être vérifiée et confirmée, car elle ne tient pas compte des disponibilités ni des autres tâches.

Sur iPhone, pour que l'apparence change le soir, activer « Automatique » dans Réglages > Luminosité et affichage, puis choisir les horaires souhaités.

Les matières, rendus et étapes sont enregistrés dans Neon. La démonstration fonctionne sans compte avec une session anonyme de navigateur. Un nouveau compte Google commence vide et permet de retrouver ses propres données sur ses appareils : les données de la session invitée ne sont pas importées, et restent accessibles dans ce navigateur après déconnexion. Les comptes existants ne sont pas modifiés automatiquement. L'action « Effacer mes données » se trouve uniquement dans Profil > Gestion des données. Une fenêtre rappelle le compte concerné et le nombre de matières, rendus et étapes ; saisir EFFACER est obligatoire pour activer la confirmation irréversible. Les comptes Google/En Marge et le thème sont conservés. L'effacement attend les sauvegardes précédentes, vérifie la session et exige une confirmation serveur avant de vider l'interface. En cas d'échec, les données restent affichées et aucun effacement n'est mis en attente pour le retour du réseau ; recharger permet de vérifier un éventuel résultat serveur incertain. La réinitialisation de la démonstration est aussi rangée dans Profil, avec sa confirmation existante. Une copie locale permet de garder les modifications ordinaires si la base est temporairement inaccessible ; les changements non synchronisés d'une autre session restent conservés sur l'appareil. Le thème reste enregistré localement. Ne pas utiliser cette démonstration pour des données importantes ou confidentielles.

L'installation PWA, le programme quotidien et les rappels de dépôt sont implémentés. Les autres fonctionnalités du cahier des charges restent à réaliser ; il ne s'agit pas encore de la version complète. La validation sur un véritable iPhone reste à effectuer.

La navigation propose Agenda, ajout rapide, Rendus et Profil. Les matières et leurs couleurs se gèrent dans Profil > Mes matières. Douze couleurs nommées se choisissent directement au toucher : Framboise, Bleu, Sauge, Ocre, Violet, Rose, Corail, Turquoise, Indigo, Olive, Bordeaux et Gris. Une teinte encore inutilisée est présélectionnée pour chaque nouvelle matière ; lorsque toute la palette est utilisée, une teinte est proposée à nouveau sans limiter le nombre de matières. La sélection est indiquée par une coche et un contour ; « Autre couleur » ouvre le sélecteur personnalisé. Les couleurs existantes sont conservées, y compris hors palette, et restent modifiables. Le même choix est proposé lors de la première matière et depuis un rendu. À l'ouverture d'un compte sans matière, une fenêtre propose d'en créer une ; « Plus tard » conserve ce choix sur cet appareil pour ce compte. Il reste possible de créer une matière depuis le formulaire d'un rendu, sans perdre sa saisie. Les matières restent facultatives.

Dans un rendu, l'ordre des étapes peut être modifié avec une poignée de glisser-déposer (appui long sur mobile) ou les boutons Monter/Descendre. Au clavier, utiliser Espace sur la poignée, les flèches puis Espace pour déposer, ou Échap pour annuler. L'ordre est sauvegardé ; les dates, durées et cases cochées restent inchangées. La réorganisation ne replanifie pas automatiquement le travail.

Le réordonnancement à la souris, au clavier et avec les boutons est testé sur Chromium et WebKit, ainsi que sa persistance. Le geste tactile est simulé sur Chromium ; la construction d'événements Touch n'est pas prise en charge par WebKit Playwright dans cet environnement. L'appui long, le défilement pendant le déplacement et l'annulation restent à vérifier sur un véritable iPhone.

## Installation sur iPhone et rappels

Dans Safari, ouvrir En Marge, toucher **Partager > Ajouter à l'écran d'accueil**, activer **Ouvrir comme app web** si proposé, puis **Ajouter**. L'icône framboise est dédiée à En Marge, avec une Apple Touch Icon de 180 px et des icônes PWA de 192 et 512 px. Le guide se trouve dans Profil et disparaît lorsque le carnet est ouvert en mode installé.

Sur iOS 16.4 ou supérieur, ouvrir le carnet depuis cette icône, se connecter à Google, puis choisir **Profil > Activer les rappels sur cet appareil**. La permission n'est demandée qu'après cet appui. En cas de refus, le centre de rappels reste disponible ; la réactivation se fait dans les réglages de notifications de l'iPhone. L'activation et la désactivation sont propres à chaque appareil. Les abonnements expirés sont renouvelés lorsque le navigateur le permet, ou réactivables depuis Profil.

Le programme quotidien est prévu vers 9 h, heure de Paris/Bruxelles. Il compte les étapes à faire planifiées aujourd'hui, leurs durées connues et les étapes sans estimation avec le même calcul que l'agenda. Il inclut aussi les rendus non déposés du jour et du lendemain, même lorsque le travail est marqué terminé ; les échéances du jour déjà dépassées sont distinguées. Aucun programme push n'est envoyé si rien n'est prévu. Le programme du jour est également consultable dans Profil, sans autoriser les notifications.

Chaque rendu non déposé reçoit un rappel la veille vers 18 h, puis environ 2 h avant son échéance. Il n'y a aucun envoi serveur entre 22 h et 8 h : un rappel rapproché qui tomberait la nuit est avancé à la veille au soir ; les rappels trop proches de 22 h sont avancés à 21 h 30. Les dates sont interprétées en Europe/Paris, avec les changements d'heure ; pour une heure répétée à l'automne, le rappel précède sa première occurrence. Les heures inexistantes au printemps sont signalées dans les logs, sans interrompre les autres rendus.

La planification utilise **Vercel Schedules (bêta)** plutôt que les anciens Cron Jobs : un passage toutes les 15 minutes entre 8 h et 22 h, avec le jitter de 15 minutes imposé sur Hobby. Un rappel peut donc avoir jusqu'à environ 30 minutes de retard en fonctionnement normal ; la minute exacte et la réception sur l'appareil ne sont pas garanties. Les alertes de dépôt trop anciennes ou postérieures à leur échéance ne sont plus envoyées. Un ajout tardif après la fenêtre d'un rappel ne déclenche pas rétroactivement ce rappel. Une échéance modifiée ou un dépôt effectué actualise les prochains passages ; un message déjà accepté par le fournisseur ne peut pas être rappelé.

Les titres des devoirs et étapes restent privés dans les notifications. Le programme ouvre l'agenda lorsqu'il y a du travail ; les alertes de dépôt ouvrent la fiche concernée seulement si elle appartient toujours à la session actuelle. La durée de conservation chez le fournisseur est limitée à deux heures et, pour les alertes rapprochées, à l'échéance ou au début du silence nocturne. Les réglages de concentration et de notifications d'iOS peuvent encore retarder ou masquer l'affichage.

Les abonnements sont associés au compte et à sa session Auth.js : une déconnexion ou l'expiration de la session arrête les envois de cet appareil. Le serveur supprime les abonnements signalés expirés par le fournisseur (404/410). Une réservation unique par appareil, jour et événement empêche les doubles envois concurrents sans que le résumé bloque les alertes. La migration conserve les anciennes réservations du résumé sous la clé `daily`. Un refus serveur 5xx peut être réessayé après 15 minutes dans la fenêtre encore valide ; les envois acceptés et les résultats incertains, notamment après un timeout, ne sont jamais renvoyés automatiquement. Les erreurs sont signalées dans les logs et par une réponse 503 du traitement.

Le service worker ne met pas en cache les pages privées ni les réponses d'API. Une interruption pendant l'utilisation conserve le mécanisme de copie locale existant ; un lancement sans connexion affiche une page explicite de reprise, pas une copie de l'espace d'un autre compte. Une nouvelle version est proposée sans rechargement automatique ; l'application demande de terminer les saisies avant de confirmer la mise à jour.

Après la migration Drizzle, configurer ces variables sur le serveur, sans publier leurs valeurs :

```dotenv
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<clé publique VAPID>
VAPID_PRIVATE_KEY=<clé privée VAPID, exclusivement côté serveur>
VAPID_SUBJECT=https://<domaine de l'application>
CRON_SECRET=<secret aléatoire pour le traitement planifié>
```

Générer une paire VAPID avec `web-push.generateVAPIDKeys()` et la conserver : une rotation exige de réabonner les appareils. Aucun nouveau compte ni abonnement n'est nécessaire. Le schedule `en-marge-reminders` déclaré dans `vercel.json` remplace le cron quotidien ; la migration Drizzle doit être appliquée avant de publier ce code. Vercel conserve `CRON_SECRET` et envoie `Authorization: Bearer <CRON_SECRET>` à `/api/cron/reminders`. Ne pas exposer le secret dans une URL ou côté client.

Sur Hobby, ce projet prévoit 56 passages par jour, soit au plus 1 736 par mois, sous le quota de 5 000 exécutions par période de facturation partagé par l'équipe. Les autres projets et les exécutions manuelles consomment aussi ce quota ; s'il est dépassé, Vercel bloque les schedules plutôt que de facturer un abonnement automatiquement. La fonction utilise les quotas habituels de Vercel et de la base. Les nouveaux schedules Preview sont inactifs par défaut : ne pas les activer sur une base de production.

Après publication, vérifier `vercel schedules list --environment production` puis `vercel schedules inspect en-marge-reminders`. Le schedule doit être actif, avec la timezone Europe/Paris, un jitter de 15 minutes et l'ancienne entrée Cron Jobs retirée. Un test manuel utilise `vercel schedules invoke en-marge-reminders` ; hors des fenêtres utiles, le traitement peut ne rien envoyer. Documentation officielle : [limites Schedules](https://vercel.com/docs/schedules/limits), [migration des Cron Jobs](https://vercel.com/docs/schedules/migrate-from-cron-jobs) et [environnements](https://vercel.com/docs/schedules/concepts).

### Validation PWA

Les tests automatisés couvrent les icônes et le manifest, l'installation simulée, la disparition du guide, la reprise hors connexion, les destinations de notifications, l'activation/désactivation simulée, le refus volontaire, l'isolation entre comptes et les envois concurrents/expirés/incertains sur une branche Neon isolée. Le transport Web Push est simulé dans les tests serveur ; il ne constitue pas une réception sur appareil réel.

Vérifications de la première livraison PWA : lint, typage et build réussis ; 21 tests unitaires/serveur et 53 scénarios Chromium/WebKit validés après corrections ciblées. Un scénario tactile WebKit reste ignoré pour la limite de construction d'événements Touch déjà documentée. Le Profil est inspecté à 390 px et sur ordinateur, sans débordement horizontal.

Validation des rappels enrichis le 6 décembre 2026 : **32 tests unitaires/serveur et 8 scénarios PWA Chromium/WebKit réussis**, lint, typage et build Next.js réussis. Les tests vérifient le programme avec durée inconnue, la coche/décoche et l'ouverture du bon rendu, les trois événements indépendants, le silence nocturne, les changements d'heure, les modifications d'échéance et dépôts, le réessai d'un refus 5xx et les réservations historiques. Inspection visuelle du Profil à 390 × 844 px et 1280 × 900 px, sans débordement horizontal.

La migration `0005` a été validée sur la branche isolée, puis appliquée à la base principale avec vérification de la clé appareil/jour/événement ; elle reste compatible avec le serveur précédent. Le build local `vercel build` est bloqué par les permissions Windows de création de liens symboliques dans son cache de builders ; le build Next.js aboutit. La publication et l'activation du nouveau schedule restent à vérifier après déploiement : aucun nouveau schedule Production n'était actif lors de cette validation. Aucun push réel n'a été envoyé pour ces tests.

Validation iPhone réelle : **bloquée, aucun appareil de test accessible**. Il reste à relever le modèle, la version d'iOS et la date, puis vérifier dans Safari et dans la PWA installée : installation et icône, connexion et relancement, safe areas et orientations, clavier/formulaires, appui long/report, mode sombre, reprise après veille, perte de connexion et mise à jour avec une saisie ouverte. Pour les notifications, vérifier accord/refus, réception app fermée et iPhone verrouillé, puis ouverture du bon rendu. Les notifications dans Safari non installé sont non applicables sur iPhone ; aucune validation réelle n'est revendiquée.

## Mentions légales

La page publique `/mentions-legales`, accessible depuis Profil sans connexion, reprend l'identité rose d'En Marge avec des sections éditoriales et un retour à l'agenda. Elle présente Nicolas Millon comme éditeur personnel non professionnel et directeur de publication, avec le contact fourni. Deux sections distinguent l'application hébergée par Vercel et les comptes, sessions, données d'agenda et abonnements aux rappels hébergés chez Neon. Le lien de confidentialité de Neon redirige vers la notice officielle de Databricks. La page informe aussi sur les cookies techniques, le stockage local et les notifications facultatives. Aucun outil d'analytics n'est ajouté ni annoncé comme actif.

Les informations d'ENOTRIA ne sont pas reprises. L'adresse personnelle de l'éditeur n'est pas publiée : avant publication, vérifier que l'hébergeur détient ses éléments d'identification conformément au régime non professionnel de l'[article 1-1, II de la LCEN](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000049568614). L'adresse de Vercel est vérifiée dans sa [notice officielle](https://vercel.com/legal/privacy-notice). Ces informations doivent être actualisées si l'éditeur, le statut du service ou les outils utilisés changent.

Validation : deux scénarios Chromium/WebKit réussis pour l'accès public, le lien depuis Profil et le retour à l'agenda ; lint, typage et build réussis. La page est générée statiquement et inspectée à 390 × 844 px et 1280 × 900 px sans débordement horizontal. La simulation ne remplace pas une validation sur un véritable iPhone.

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

### Validation des couleurs de matières

La palette est vérifiée dans Profil, depuis un rendu et lors de la première matière d'un compte synthétique : proposition d'une teinte inutilisée au-delà des cinq premières couleurs, sélection au toucher et au clavier, sauvegarde/rechargement, modification et conservation d'une couleur personnalisée, archivage et absence de perte de saisie. Les tests métier couvrent également les codes couleur majuscules et l'épuisement de la palette sans limite de matières. Les 13 tests métier et 8 scénarios ciblés Chromium/WebKit réussissent, avec lint, typage et build validés. Les cibles de palette dépassent 44 × 44 px ; les parcours sont testés à 320 et 390 px et inspectés à 390 × 844 px et 1280 × 900 px. Ce sont des simulations, pas une validation sur un véritable iPhone.

### Validation de la charge et du report

Dans « Ma semaine », le jour sélectionné porte une coche et « Affiché », tandis qu'« Aujourd’hui » reste un repère distinct. Les jours avec du travail restant ont un filet renforcé et un résumé plus lisible ; les étapes sans estimation occupent une seconde ligne, avec le libellé complet dans le détail et le nom accessible du jour. Le calcul de charge est inchangé. Une journée sans travail restant propose « Voir [jour] · [nombre] étapes » vers le prochain jour travaillé de la semaine affichée, sans masquer les étapes terminées. Le repère des rendus reste présent. L'heure de la carte « Prochain rendu » est affichée en blanc renforcé, à 16 px, au format « 19 h 10 » ; la plage de dates et l'avancement sont aussi agrandis.

Validation de ces retouches : **16 scénarios ciblés Chromium/WebKit réussis après reprise ciblée d'une erreur réseau ECONNRESET**, dont le report connecté entre semaines avec échéance inchangée, le rétablissement après échec et la synchronisation des sauvegardes antérieures. À 390 × 844 px et 1280 × 900 px : sept jours sans défilement horizontal, jour libre sélectionné, deux étapes sans durée le dimanche, charge mixte, deux rendus dans la semaine, titre long non tronqué, lien vers le bon jour, étape terminée conservée et absence de lien hors de la semaine. Inspection visuelle Cerise clair aux deux formats. **Simulation uniquement ; Safari et PWA sur un véritable iPhone restent à vérifier.**

Le scénario connecté crée un rendu avec dépôt le 20 décembre 2026 à 19 h 10, planifie 75 + 45 minutes le lundi et 30 minutes le mardi, puis reporte les 45 minutes : les cases et le détail affichent tous deux 1 h 15. Les tests vérifient aussi l'étape sans durée seule, la coche/décoche, un report à la semaine suivante et sa persistance après rechargement, sans modification de l'échéance, de la durée ou du statut. La connexion utilise un compte synthétique sur une base Neon isolée, pas un parcours OAuth Google réel.

Les coupures réseau vérifient la restauration du planning, le réessai et l'absence de resynchronisation automatique du report échoué. Une sauvegarde antérieure en attente ne doit pas annuler un report confirmé. Les dates impossibles, les reports périmés et les changements de session sont refusés.

Validation : 11 tests métier et 14 scénarios ciblés Chromium/WebKit réussis après reprises ciblées ; lint, typage et build réussis. Inspection visuelle à 390 × 844 px et 1280 × 900 px, avec bouton « Reporter » de 64 × 44 px, jours libres et durées inconnues ; les tests contrôlent aussi les titres longs et les contrastes existants. Il s'agit de fenêtres de simulation : **la validation sur un véritable iPhone, dans Safari et dans la PWA installée, reste bloquée faute d'appareil**.

## Effacement sécurisé dans Profil

L'effacement du planning est réservé à Profil > Gestion des données. Le compte doit être vérifié et chargé ; l'écran de récupération propose seulement « Recharger », jamais une réinitialisation d'un compte incomplet.

Validation automatisée ciblée : confirmation EFFACER, mot incorrect, annulation, échec hors ligne sans effacement différé, succès conservé après rechargement, isolation des autres comptes et de la session invitée, récupération avec copie locale illisible et API indisponible, confirmation de réinitialisation invitée. Les tests Chromium et WebKit contrôlent à 390 × 844 px des actions d'au moins 44 px et un champ d'au moins 16 px, sans débordement horizontal. Les mentions légales restent accessibles sans compte. **La validation sur un véritable iPhone reste à effectuer ; ces contrôles sont des simulations.**

## Écran d'ouverture

L'ouverture reprend l'icône existante, le logo et « Organise tes semaines. Vis le reste. », centrés avec les safe areas et la hauteur dynamique de l'écran. Le message « Ouverture de ton espace… » convient au compte connecté comme à la démonstration. Les points animés indiquent le chargement sans pourcentage fictif ni délai ajouté ; l'animation s'arrête si la réduction des mouvements est activée. Le thème enregistré est conservé. En cas d'erreur, le message reste explicite et la récupération par « Recharger » est préservée.

Validation ciblée Chromium/WebKit : centrage sans débordement à 320, 390 et 1280 px, icône chargée, mode sombre automatique, réduction des mouvements, arrivée dans l'agenda et récupération après erreur. Contrôles en simulation, pas sur un véritable iPhone.

## Validation de la personnalisation

Après retrait du raccourci d'en-tête, les tests passent par Profil > Apparence. Treize scénarios ciblés ont réussi après adaptation des contrôles de contraste au Profil et à l'aperçu ; l'accès à 390 px est visible et mesure au moins 44 px de haut sur Chromium et WebKit. Le scénario complet WebKit à 1280 px reste bloqué par un timeout après ouverture du Profil, sans cause confirmée ; il n'est pas compté comme réussi. Lint, typage et build réussis. La fenêtre et la sauvegarde des préférences sont inchangées.

La galerie et l'aperçu ont été validés par **14 scénarios Chromium/WebKit et 4 tests unitaires de thème**, avec lint, typage et build réussis. Les contrôles couvrent Cerise vers Lavande au clavier, bordure et coche de sélection, mode sombre et automatique, contraste des palettes et de l'aperçu, couleurs personnelles conservées après un retour aux thèmes prédéfinis et un rechargement, anciennes préférences et erreur de sauvegarde explicite.

Les parcours complets utilisent des contextes distincts à 390 × 664 px et 1280 × 900 px. Ils vérifient l'ordre galerie/aperçu/mode sur mobile, les deux colonnes sur ordinateur, l'absence de débordement horizontal, l'aperçu visible et « Terminé » accessible avec une hauteur d'au moins 44 px, sans masquer l'aide finale. Un contrôle supplémentaire couvre 320 px. Inspection visuelle à 390 × 844 px et 1280 × 900 px, en clair, sombre et couleurs personnelles. **Ce sont des simulations : la validation dans Safari et en PWA sur un véritable iPhone reste bloquée faute d'appareil de test.**
