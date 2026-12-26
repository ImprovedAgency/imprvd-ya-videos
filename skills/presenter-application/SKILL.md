---
name: presenter-application
description: Fabriquer la vidéo qui présente une application, un site ou un outil - méthode, captures d'écran, histoire d'un seul utilisateur, version longue pour l'équipe et version courte pour les réseaux. À utiliser pour « une vidéo de démonstration de mon application », « présente mon site », « un film pour expliquer l'outil à l'équipe », « un Reel pour montrer l'appli ». Ne sert pas à monter une vidéo déjà filmée.
---

# Présenter une application

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier.

Deux films possibles ; demander lequel :
- **Expliquer** (1 à 3 minutes, 16:9) : l'équipe et le client comprennent comment l'outil fonctionne du début à la fin.
- **Donner envie** (30 à 45 secondes, 9:16) : pour les réseaux, compris sans le son.

## 1. Voir avant d'écrire
Ouvrir l'application et s'en servir comme un client, puis comme un employé. Le film raconte ce qu'on a vu marcher. Ce qui manque et changerait le film se demande en une seule fois : qui regarde, ce qui n'est pas encore en service, les images filmées disponibles.

## 2. Raconter un seul cas
Un utilisateur avec un prénom : il arrive, il choisit, sa demande part, l'équipe la reçoit, il est prévenu. Le même prénom, le même montant, la même commande dans toutes les scènes. Ton de quelqu'un de la maison qui explique, phrases courtes, gestes concrets ; la technique reste hors du film.

La version courte commence par le résultat (« Trois boutiques dans un téléphone »), affiche les mots clés, et finit sur une question ou une action.

## 3. Faire les captures
- Écran de téléphone : 390 × 844 points, pris à une échelle de 2 ou 3. Écran d'ordinateur : 1440 × 900.
- Données d'exemple cohérentes, jamais de vraies données de clients.
- Retirer ce qui gêne : bandeau de test, menu qui coupe un bouton, notification.
- Lancer l'application avec des services factices (messagerie, paiement) pour ne rien envoyer à de vraies personnes.

## 4. Choisir la forme avec la personne
- **Démo application** (style simple 3, `demo-application`) : téléphone animé, écrans, conversations, chiffres. Le plus direct. Scènes utiles : `ecran`, `message`, `etapes`, `chiffre`, `fin`.
- **Collage vivant** (F1) : une personne présente l'outil, `appareil = telephone` fait passer l'image dans l'écran.
- **Montage détaillé** (`imprvd-montage`) : captures en vidéo, voix, composants de `imprvd-motion`. Pour le film d'explication.

Les couleurs, la police et la matière viennent de l'application et de son métier. Chercher l'objet, le geste ou le son de ce métier : un film réussi ne pourrait pas être celui d'une autre entreprise.

## 5. Régler
- Varier les cadres : du très gros plan sur un bouton au plan large. Une scène commence sur quelque chose qui bouge déjà.
- Laisser une seconde de calme après une information importante.
- Un chiffre géant et l'écran montrent la même valeur.
- Contrôler sur la planche : texte sur le téléphone, scène vide à l'ouverture, mot coupé, chiffre qui contredit l'écran.

## Ce qui reste vrai
Montrer ce que l'application fait aujourd'hui ; annoncer la suite comme telle. Noms, prix et chiffres à l'écran sont des exemples et le film le dit. Demander l'accord du client avant de publier.
