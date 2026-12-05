# En Marge

Organise tes semaines. Vis le reste.

## Premier jalon : démonstration locale

Cette première version propose une semaine et plusieurs rendus fictifs, sans emploi du temps obligatoire. Il est possible de créer un rendu, conserver des consignes et des liens, ajouter et planifier des étapes, puis distinguer travail terminé et dépôt déclaré. Le bouton « Personnaliser » propose un aperçu de l'agenda, des ambiances prédéfinies, deux couleurs au choix et un mode clair, sombre ou automatique. Le mode automatique suit les réglages de l'appareil, y compris sa programmation éventuelle ; l'application ne définit pas ses propres horaires. Les couleurs choisies sont adaptées pour préserver la lisibilité.

Les rendus et leurs étapes peuvent être modifiés ou supprimés après confirmation. Les échéances non déposées sont signalées à partir de 72 heures avant la date limite ou lorsqu'elle est dépassée. Le nombre d'étapes restantes apparaît pour chaque jour de la semaine et une étape peut être reportée directement depuis l'agenda. Une répartition facultative propose des dates pour les étapes non terminées et non planifiées : de la date actuelle jusqu'à la veille de l'échéance, ou le jour même si elle est aujourd'hui. Les dates existantes restent inchangées ; la proposition doit être vérifiée et confirmée, car elle ne tient pas compte des disponibilités ni des autres tâches.

Sur iPhone, pour que l'apparence change le soir, activer « Automatique » dans Réglages > Luminosité et affichage, puis choisir les horaires souhaités.

Les données et les préférences graphiques sont enregistrées **uniquement dans le stockage de ce navigateur**, sans compte ni synchronisation. Elles peuvent disparaître si les données du navigateur sont effacées ; ne pas y conserver de données importantes ou confidentielles. La réinitialisation efface les modifications des rendus après confirmation, sans modifier le thème.

Les comptes, Neon, la synchronisation, les autres vues et fonctionnalités du cahier des charges, ainsi que l'installation PWA et les notifications, restent à réaliser. Il ne s'agit pas encore de la version complète.

## Développement

Node.js et npm sont nécessaires.

```powershell
npm.cmd ci
npm.cmd run dev
```

Ouvrir `http://localhost:3000`. Sous Windows, `npm.cmd` évite la restriction d'exécution de `npm.ps1`.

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
