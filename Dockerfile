# Connecteur en ligne : tout ce qu'il faut pour fabriquer les vidéos, dans une seule image.
#   docker build -t imprvd .
#   docker run -d -p 8080:8080 -v imprvd-donnees:/donnees -e IMPRVD_JETON=... -e IMPRVD_ADRESSE=https://videos.mon-domaine.com imprvd
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-pip ffmpeg chromium ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV CHROME_PATH=/usr/bin/chromium IMPRVD_MODELES=/modeles HF_HOME=/modeles/hf IMPRVD_DONNEES=/donnees PORT=8080 PYTHONUNBUFFERED=1 PIP_BREAK_SYSTEM_PACKAGES=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY requirements.txt ./
RUN python3 -m pip install --no-cache-dir -r requirements.txt
COPY . .
# Moteur de dessin, puis modèles de détourage et de transcription : rien à télécharger au premier film.
RUN npm run motion \
 && python3 -c "from moteur import medias_film; medias_film.modele_detourage()" \
 && python3 -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')" \
 && mkdir -p /donnees && chown -R node:node /donnees /modeles
USER node
VOLUME /donnees
EXPOSE 8080
CMD ["python3", "serveur_mcp/enligne.py"]
