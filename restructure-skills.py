import json

# Charger le JSON
with open('data/cv.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

# Mapping personnalisé des niveaux (tu peux ajuster)
skill_levels = {
    # Front-End
    "JavaScript": "Expert",
    "TypeScript": "Expert",
    "Vue.js": "Expert",
    "Nuxt": "Expert",
    "React": "Avancé",
    "Svelte": "Intermédiaire",
    "HTML5": "Expert",
    "CSS3": "Expert",
    "SASS": "Expert",
    # Tests
    "Vitest": "Avancé",
    "Cypress": "Expert",
    "Playwright": "Avancé",
    "Cucumber": "Avancé",
    # Back-End
    "Node.js": "Avancé",
    "Java": "Intermédiaire",
    "Spring": "Intermédiaire",
    "PHP": "Intermédiaire",
    "Symfony": "Intermédiaire",
    "SQL": "Intermédiaire",
    # DevOps
    "Git": "Expert",
    "GitLab CI": "Avancé",
    "GitHub Actions": "Avancé",
    "Docker": "Avancé",
    # Méthodologie
    "Agilité": "Expert",
    "Scrum": "Expert",
    "Code Review": "Expert",
    "Pair Programming": "Expert",
    "TDD": "Avancé",
    # Qualité
    "Qualité Web": "Expert",
    "Accessibilité": "Expert",
    "Performance": "Expert",
    "UX/UI": "Avancé"
}

# Créer la nouvelle structure
new_skills = []
for skill_name, level in skill_levels.items():
    new_skills.append({
        "name": skill_name,
        "level": level
    })

# Remplacer les compétences
data['skills'] = new_skills

# Sauvegarder
with open('data/cv.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print("✅ Compétences restructurées avec succès!")
print(f"📊 {len(new_skills)} compétences individuelles créées")
