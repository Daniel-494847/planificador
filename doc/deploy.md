npm run build
git status
git add .
git commit -m "Actualizar planificador"
git push origin main
firebase deploy --only hosting

Cada `push` a `main` publica automáticamente el build más reciente en GitHub Pages.
`firebase deploy --only hosting` ejecuta primero `npm run build`, por lo que también
publica el código actual aunque no se haya generado previamente la carpeta `dist`.