# Agents Claude Code du projet

Sous-agents repris du dépôt open source « everything-claude-code » (ECC, licence MIT,
https://github.com/affaan-m/everything-claude-code), choisis pour ce site (HTML/CSS/JS statique
+ fonction Node `api/devis.js` sur Vercel) :

| Agent | À quoi il sert ici |
|---|---|
| `security-reviewer` | Vérifier `api/devis.js` (validation, anti-spam, secrets, en-têtes) |
| `typescript-reviewer` | Relire le JavaScript (front et fonction serveur) |
| `silent-failure-hunter` | Repérer les erreurs avalées (envoi d'e-mail du devis, fetch du formulaire) |
| `seo-specialist` | Audit SEO : balises, données structurées, sitemap, robots |
| `a11y-architect` | Accessibilité WCAG 2.2 (formulaire de devis, contrastes, clavier) |
| `performance-optimizer` | Vitesse de chargement (page de 320 Ko, images, vidéos) |
| `marketing-agent` | Textes du site, campagnes, posts, scripts de vidéos courtes |

Utilisation : demander à Claude, par ex. « lance l'agent seo-specialist sur le site ».
Certains agents citent des skills ECC non installés : ils fonctionnent sans.
