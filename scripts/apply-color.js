#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, '../styles/cv.css');

// Récupérer la couleur depuis les arguments
const newColor = process.argv[2];

if (!newColor) {
    console.error('❌ Veuillez spécifier une couleur');
    console.log('Usage: node scripts/apply-color.js #2563eb');
    process.exit(1);
}

// Valider le format de la couleur
if (!/^#[0-9a-fA-F]{6}$/.test(newColor)) {
    console.error('❌ Format de couleur invalide. Utilisez le format #RRGGBB (ex: #2563eb)');
    process.exit(1);
}

try {
    // Lire le fichier CSS
    let css = fs.readFileSync(cssPath, 'utf8');

    // Trouver l'ancienne couleur
    const match = css.match(/--accent:\s*(#[0-9a-fA-F]{6});/);
    const oldColor = match ? match[1] : 'inconnue';

    // Remplacer la couleur
    css = css.replace(/--accent:\s*#[0-9a-fA-F]{6};/, `--accent: ${newColor};`);

    // Écrire le fichier
    fs.writeFileSync(cssPath, css, 'utf8');

    console.log(`✅ Couleur mise à jour dans ${cssPath}`);
    console.log(`   Ancienne couleur : ${oldColor}`);
    console.log(`   Nouvelle couleur : ${newColor}`);
    console.log('');
    console.log('💡 Générez le PDF avec : npm run pdf');

} catch (error) {
    console.error('❌ Erreur lors de la mise à jour :', error.message);
    process.exit(1);
}
