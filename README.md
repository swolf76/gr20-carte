# Carte GR20

Préparer et suivre la traversée de la Corse de Calenzana à Conca, en refuges, sans tente.

**En ligne : https://swolf76.github.io/gr20-carte/**

## Ce que fait la carte
- Carnet des étapes et détail de chaque journée : carte, profil, montées et descentes, durée estimée
- Découpage des étapes et variantes au choix
- Points d'eau, échappatoires, contacts des refuges, météo
- Suivi des temps réels, budget, sac
- Export des traces vers une montre Garmin

## Sur le téléphone
1. Ouvrir l'adresse ci-dessus, puis Partager > Sur l'écran d'accueil (iPhone).
2. Avant de partir, en Wi-Fi : Réglages > Enregistrer la carte. Vérifier ensuite en mode avion.

Notes, réservations, temps réels et téléphone du proche restent dans le navigateur de l'appareil.

## Modifier
| Quoi | Où |
|---|---|
| Arrêts, lieux, eau, échappatoires, transports, variantes, contacts, tables, rythme de référence, plans types | `data/gr20.config.json` |
| Calculs (dénivelés, équilibrage, soleil, GPX) | `src/core.js` |
| Interface | `src/app.js`, `src/index.html`, `src/style.css` |

    node tests/core.test.js     # tests des calculs
    python3 build.py            # src -> dist/site et dist/GR20_carte.html (fichier unique)
    npm install --no-save playwright && npx playwright install chromium && node tests/ui.test.js   # tests d'écran

Chaque envoi sur `master` lance les tests puis met le site en ligne.

Après un changement dans `data/`, reconstruire `src/data.js` :

    python3 data/build_data.py data/gr20.config.json

Cette commande demande numpy et les GPX d'origine dans `data/gpx`. Ils viennent du dépôt badsyntax/gr-20 et ne sont pas redistribués ici, faute de licence.

## Sources
Traces : dépôt GitHub badsyntax/gr-20. Fonds : IGN Géoplateforme, OpenTopoMap. Relief : Mapterhorn. Points d'eau : contributeurs de Refuges.info (CC BY-SA 2.0). Météo : Open-Meteo (CC BY 4.0, usage non commercial). Moteur : MapLibre GL JS 5.24.2 (licence dans `vendor/`).
