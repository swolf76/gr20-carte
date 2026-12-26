# Carte GR20

- `dist/GR20_carte.html` : la carte en un seul fichier, à ouvrir sur ordinateur.
- `dist/site/` : la même carte à héberger en https. C'est cette version qui apporte le hors connexion, la position GPS et l'icône sur l'écran d'accueil.

## Mettre en ligne (GitHub Pages)
1. Sur GitHub, créer un dépôt **public** vide nommé `gr20-carte`, sans README.
2. Dans ce dossier, en remplaçant `TON_COMPTE` :

       git init -b master
       git add .
       git commit -m "Carte GR20"
       git remote add origin https://github.com/TON_COMPTE/gr20-carte.git
       git push -u origin master

3. Dans le dépôt : Settings > Pages > Source : **GitHub Actions**.
4. Onglet Actions > « Tests et mise en ligne » > Run workflow. Ensuite, chaque envoi teste et publie tout seul.
5. Ouvrir `https://TON_COMPTE.github.io/gr20-carte/` sur le téléphone, puis Partager > Sur l'écran d'accueil (iPhone).
6. Onglet Réglages > Enregistrer la carte, en Wi-Fi. Vérifier ensuite en mode avion.

La page est publique. Notes, réservations, temps réels et téléphone du proche restent dans le navigateur. Le rythme par défaut reproduit les durées du Parc : aucune donnée personnelle n'est publiée.

Les GPX d'origine (`data/gpx`) ne sont pas envoyés : leur dépôt source n'indique pas de licence. Le site n'en a pas besoin, car `src/data.js` est déjà construit. Garde-les en local pour reconstruire les données.

## Modifier
| Quoi | Où |
|---|---|
| Arrêts, lieux, eau, échappatoires, transports, variantes, contacts, tables, rythme de référence, plans types | `data/gr20.config.json` |
| Calculs (dénivelés, équilibrage, soleil, GPX) | `src/core.js` |
| Interface | `src/app.js`, `src/index.html`, `src/style.css` |

    python3 data/build_data.py data/gr20.config.json   # GPX -> src/data.js (numpy)
    node tests/core.test.js                            # tests des calculs
    python3 build.py                                   # src -> dist
    npm install --no-save playwright && npx playwright install chromium && node tests/ui.test.js   # tests d'écran

Les tests portent sur les chiffres du GR20 : les adapter après un changement de données.

**Autre itinéraire** : ajouter ses GPX dans `data/gpx` et écrire un fichier de configuration sur le même modèle.

**Altitudes corrigées** : le kit `gr20_alti` produit `profils.csv`. Le lancer avec `--gpx gr-20-corcega-track-completo.gpx --reverse`, puis ajouter à la trace `principale` : `"ele_csv": "profils.csv", "ele_col": "RGE ALTI"`.

## Sources
Traces : dépôt GitHub badsyntax/gr-20. Fonds : IGN Géoplateforme, OpenTopoMap. Relief : Mapterhorn. Points d'eau : contributeurs de Refuges.info (CC BY-SA 2.0). Météo : Open-Meteo (CC BY 4.0, usage non commercial). Moteur : MapLibre GL JS 5.24.2 (licence dans `vendor/`).
