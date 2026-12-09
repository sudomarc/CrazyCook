# CrazyCook

CrazyCook est un **modèle de site vitrine de restaurant** conçu par Sudomarc. Le dépôt publie une démonstration statique, pas un restaurant réel et pas un service de commande.

## Fonctionnalités de démonstration

- Direction artistique éditoriale et animations progressives.
- Navigation mobile, menu sticky et indicateur de progression.
- Carte consultable avec recherche, catégories, favoris et panier local.
- Parcours de commande et options de paiement simulés, sans transmission ni débit.
- Préparation d’un message de demande prérempli dans WhatsApp (`wa.me`), envoyé uniquement après confirmation manuelle de l’utilisateur.
- Galerie avec aperçu plein écran.
- Thème clair/sombre.
- SEO technique : titre, description, URL canonique, Open Graph, Twitter Cards, JSON-LD `WebSite`, robots.txt et sitemap.xml.
- Préférences de mouvement réduit et interactions utilisables au clavier.

Les plats, visuels et prix sont des exemples de présentation. Le panier est local : aucune commande ni aucun paiement n’est transmis. Le lien WhatsApp ouvre un brouillon destiné au numéro configuré dans l’attribut `data-whatsapp-phone` du `body` ; l’utilisateur doit vérifier puis envoyer le message lui-même.

## Développement local

Node.js 20 est utilisé par le workflow GitHub Actions.

```bash
npm ci
npm run build
npm test
```

Le build génère le site final dans `dist/`. Pour consulter le résultat après compilation :

```bash
npx http-server dist -p 8080
```

## Vérification responsive

Le test `tests/responsive.spec.js` contrôle 20 profils de viewport courants, des petits téléphones aux grands écrans. Il vérifie l’absence de débordement horizontal et le fonctionnement de la navigation mobile. Cette matrice représente des dimensions d’écran de test ; elle ne prétend pas constituer un classement mondial des vingt appareils les plus vendus.

## Déploiement

Le seul pipeline de production est `.github/workflows/static.yml` :

1. installation reproductible avec `npm ci` ;
2. génération de `dist/` ;
3. génération des icônes PNG et de l’image Open Graph ;
4. minification ;
5. audit Playwright de l’artefact final ;
6. publication GitHub Pages uniquement après un push sur `main`.

Ne pas créer de second workflow de publication ou de second gestionnaire de dépendances pour ce site.

## Personnalisation commerciale

Avant d’adapter le template à un établissement réel, remplacer les contenus d’exemple et vérifier les informations fournies par l’exploitant. Configurer séparément un service d’envoi de formulaire, une solution de commande, les règles de livraison et un prestataire de paiement si ces fonctions sont requises. Ne jamais présenter une simulation comme une transaction réelle.
