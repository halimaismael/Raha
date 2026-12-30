# Raha Drive (app chauffeur)

App Expo (SDK 51) pour les chauffeurs, distincte de l'app Raha (usagers). Elle utilise le même serveur
(`backend/`, routes `/api/drive/*` pour la candidature et `/api/rides/driver/*` pour les courses).

## Première installation
```
cd drive
npm install
eas init            # crée le projet Expo « raha-drive » et écrit son identifiant dans app.json
eas update:configure
eas build --platform android --profile preview
```

## Ensuite
Toute modification du code : `eas update --branch preview --message "..."` (aucun nouveau build).
