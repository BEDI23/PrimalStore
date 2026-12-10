# Journal des décisions

## 2026-12-10 22:37 — Snippet Meta Pixel collé dans `MetaPixel.tsx`

**Contexte.** Le snippet HTML officiel de Meta (`<script>…</script><noscript>…</noscript>`, ID `1377204062153413` en dur, `fbq('track','PageView')`) a été collé dans les enfants du composant `<Script>` de `components/client/MetaPixel.tsx`, à la suite du code déjà présent. Question : est-ce correct ?

**Analyse.** Non :
- Les enfants de `next/script` sont du JavaScript, pas du HTML. Les deux chaînes sont concaténées ; la balise `<script>` provoque une `SyntaxError` et tout le script échoue, y compris le code existant. Le pixel ne se charge plus.
- L'ID en dur double `NEXT_PUBLIC_META_PIXEL_ID` (double `init` si les deux tournaient).
- `fbq('track','PageView')` double le PageView envoyé par `onReady` et contourne le délai prévu pour le blocage des pages 18+ (`TrackingBlock`).
- Le `<noscript>` ne peut jamais servir : le composant est client et n'est rendu qu'après consentement via JavaScript. Il ignorerait aussi le consentement.

**Options.**
1. Supprimer le snippet collé (lignes 49–65) et renseigner `NEXT_PUBLIC_META_PIXEL_ID=1377204062153413` dans `.env.local` et dans les variables de build (CI / Dockerfile). Le composant existant fait déjà l'équivalent du snippet, avec consentement et suivi SPA.
2. Garder le snippet brut à la place du composant : perd le consentement cookies, le suivi des navigations SPA et le blocage 18+. Déconseillé.

**Recommandation.** Option 1.

**Décision finale.** Option 1. Le snippet collé a été retiré à la main (`MetaPixel.tsx` est revenu à son état commité). L'ID du pixel passe par `NEXT_PUBLIC_META_PIXEL_ID`, à déclarer en *Build Arg* dans Dokploy.

## 2026-12-10 22:51 — Commit du correctif Docker `EACCES` sur `.next/cache`

**Contexte.** En production, le conteneur affichait `EACCES: permission denied, mkdir '/usr/src/app/.next/cache/fetch-cache'`. Cause : dans l'étape `final` du `Dockerfile`, `COPY` crée `.next` au nom de `root` alors que `next start` tourne sous `USER node` et doit écrire son cache ISR dans `.next/cache`. Correctif : `COPY --from=build --chown=node:node … ./.next`. Docker Desktop n'était pas lancé : impossible de construire et de tester l'image en local.

**Options.**
1. Commiter tout de suite, sans test local de l'image.
2. Attendre de pouvoir lancer `docker build` puis vérifier `ls -ld .next` et `mkdir -p .next/cache/fetch-cache` dans le conteneur.

**Décision finale.** Option 1 : commit sans test local, sur la branche `feat/partage-reseaux`. Vérification à faire au prochain déploiement (nouveau tag sur `master`).

## 2026-12-10 23:52 — Variables `NEXT_PUBLIC_*` passées au build par le compose

**Contexte.** Après le déploiement de `v1.1.0`, le bandeau cookies n'apparaît pas en production. Le JavaScript servi contient `"META_PIXEL_ID",0,""` : l'ID du pixel est vide au build, donc `isPixelConfigured()` est faux. Cause : le front est déployé en **Dokploy Compose** ; `docker-compose.prod.yml` avait une section `build:` sans `args:`, donc les `ARG NEXT_PUBLIC_*` du `Dockerfile` restaient vides. Les autres variables ont des valeurs par défaut dans le code, ce qui masquait le problème. Le bloc `environment:` (commenté) n'aurait pas suffi : variables d'exécution, ignorées par le code navigateur.

**Options.**
1. Ajouter `build.args` dans `docker-compose.prod.yml`, valeurs lues dans l'onglet Environment de Dokploy.
2. Passer le front en « Application » Dokploy et utiliser ses *Build Args*.

**Décision finale.** Option 1 (« c'est en compose, fais la modif »), sur la branche `fix/build-args-compose`. `.github/CI-CD.md` mis à jour. À faire : `NEXT_PUBLIC_META_PIXEL_ID` renseigné dans l'Environment du compose Dokploy, puis nouveau tag (reconstruction).
