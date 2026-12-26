# Ajouter le projet à une IA

Trois façons de s'en servir. Prendre la première qui convient.

| Votre IA | Ce qu'il faut faire | La vidéo se fabrique |
|---|---|---|
| Claude Code, Codex, Cursor, Gemini CLI | Donner le lien du dépôt | sur votre ordinateur |
| Claude Desktop, ChatGPT pour ordinateur | Installer le connecteur local | sur votre ordinateur |
| Claude ou ChatGPT, sur le web ou le téléphone | Ajouter le connecteur en ligne de votre équipe | sur votre serveur |
| Aucune IA, ou une IA sans outils | Ouvrir [l'atelier](https://improvedagency.github.io/imprvd-ya-videos/) | dans votre navigateur |

## 1. Donner le lien

À copier dans la conversation :

> Fabrique ma vidéo avec le projet https://github.com/ImprovedAgency/imprvd-ya-videos. Commence par lire le fichier llms.txt de ce dépôt.

L'IA doit pouvoir lancer des commandes. Dans une conversation web ordinaire, elle lit la méthode et écrit le film, mais ne peut pas fabriquer le MP4 : passer par le connecteur en ligne ou par l'atelier.

## 2. Le connecteur local

Il faut Python 3.10+, Node.js 22+, FFmpeg et Google Chrome sur l'ordinateur.

**Claude Desktop, en un clic.** `python scripts/empaqueter.py` écrit `dist/imprvd-ya-videos.mcpb`. Ouvrir ce fichier avec Claude Desktop et confirmer. Demander ensuite : « Vérifie l'installation d'imprvd. » L'outil `installation` dit ce qui manque et, avec votre accord, installe les dépendances du projet.

**Les autres.** Déclarer un serveur MCP « stdio » :

```json
{ "mcpServers": { "imprvd": { "command": "python", "args": ["/chemin/vers/imprvd-ya-videos/serveur_mcp/serveur.py"] } } }
```

Écrire `python3` si c'est le nom de la commande sur la machine.

## 3. Le connecteur en ligne

Un seul serveur suffit pour toute l'équipe. Il fabrique une vidéo à la fois. Essayé avec 4 processeurs et 16 Go de mémoire : un film de 10 secondes est rendu en 20 secondes environ. L'image Docker pèse 4,2 Go.

### L'installer

```
docker build -t imprvd .
docker run -d --name imprvd --restart unless-stopped -p 8080:8080 \
  -e IMPRVD_JETON="$(openssl rand -hex 24)" \
  -e IMPRVD_ADRESSE="https://video.votre-domaine.com" \
  -v imprvd-donnees:/donnees imprvd
docker exec imprvd printenv IMPRVD_JETON
```

- Placer devant un accès HTTPS (Caddy, Traefik, ou celui de votre hébergeur). Claude et ChatGPT refusent une adresse sans HTTPS.
- L'adresse à donner à l'IA est `https://video.votre-domaine.com/<jeton>/mcp`.
- Le jeton est un mot de passe : qui a l'adresse peut fabriquer des vidéos et voir celles du serveur. Le changer si l'adresse a circulé. 24 caractères au moins.
- `https://video.votre-domaine.com/sante` répond « ok » quand le serveur fonctionne.

### L'ajouter à Claude

1. Ouvrir https://claude.ai/customize/connectors, puis « + Add » et « Add custom connector ».
2. Coller l'adresse, continuer, vérifier le nom et la méthode de connexion (sans compte), ajouter.
3. Avec un compte Team ou Enterprise, un propriétaire l'ajoute pour l'organisation, puis chacun clique « Connect ».

Le compte gratuit accepte un connecteur personnalisé. Une fois ajouté, il sert aussi sur le téléphone.

### L'ajouter à ChatGPT

1. Ouvrir https://chatgpt.com/plugins, bouton plus, « Add custom MCP server ».
2. Donner un nom, coller l'adresse, choisir « sans authentification », cocher l'avertissement, créer.
3. Avec un compte Business, seuls les administrateurs peuvent le faire.

Les menus de ces services changent souvent ; ceux-ci ont été relevés le 26/12/2026.

### Ce qui se passe ensuite

La personne dit : « Fais une vidéo pour mon café. » L'IA pose ses questions, propose des styles, donne une page où déposer les vidéos, montre un aperçu, puis donne le lien du MP4.

Les fichiers déposés restent sur votre serveur, dans le volume `imprvd-donnees`. Les supprimer quand ils ne servent plus : `docker exec imprvd rm -r /donnees/<nom-du-film>`.

Le connecteur en ligne n'a pas accès au studio IA payant : aucune dépense n'est possible par ce chemin.
