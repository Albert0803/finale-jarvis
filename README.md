<div align="center">

# 🛰️ J.A.R.V.I.S. Interface

**Just A Rather Very Intelligent System** — une interface vocale holographique inspirée de l'HUD d'Iron Man, propulsée par l'API **Gemini Live** (audio temps réel).

</div>

## ✨ Fonctionnalités

- 🎙️ **Conversation vocale bidirectionnelle** avec Gemini Live (parole → audio, audio → parole).
- 💬 **Sous-titres en direct** : transcription en temps réel de votre voix et des réponses de J.A.R.V.I.S., avec journal de conversation dépliable.
- 🖥️ **Panneaux HUD dynamiques** pilotés par la voix :
  - **Texte / infos** (panneau gauche)
  - **Images** générées ou récupérées (panneau droit)
  - **Cartes** Google Maps (panneau droit)
  - **Minuteur / alarme** avec compte à rebours et **acquittement** de l'alarme
- 🔇 **Contrôles audio** : mute du micro, réglage du volume, choix de la voix et de la langue des sous-titres avant connexion.
- 📊 **Métriques système réelles** : uptime, latence estimée (parole → réponse), paquets reçus, niveau micro.
- 🎛️ **Déconnexion propre** (plus de rechargement de page) : redémarrage et reconnexion à chaud.

## 🏗️ Architecture

Le cœur applicatif est découpé en hooks React dédiés et testables :

```
App.tsx                      Composition + écran de démarrage (choix voix/langue)
config.ts                    Modèle, voix, instruction système, déclarations d'outils
types.ts                     Types partagés (panneaux, transcription, métriques…)
hooks/
  useJarvis.ts               Orchestrateur : session Live, état, dispatch des messages
  useAudioEngine.ts          Contextes Web Audio, micro, mute, volume, lecture PCM, alarme
  useJarvisTimer.ts          Logique du minuteur (compte à rebours + expiration/acquittement)
  useSystemMetrics.ts        Métriques temps réel (uptime, latence, paquets, niveau micro)
components/
  ArcReactor.tsx             Cœur animé du réacteur (états veille/écoute/parole/connexion)
  JarvisVisualizer.tsx       Visualiseur audio circulaire (canvas + AnalyserNode)
  HudPanel.tsx               Panneau holographique (texte/image/carte/minuteur)
  TranscriptPanel.tsx        Sous-titres en direct + journal
  ControlBar.tsx             Métriques + mute/volume/redémarrage
  Clock.tsx                  Horloge HUD
  HexagonBackground.tsx      Fond hexagonal
utils/audioUtils.ts          Conversion PCM ↔ base64, décodage audio
```

### Flux de données

1. `useAudioEngine` capture le micro (16 kHz PCM) → envoie chaque trame à la session Gemini via `sendRealtimeInput`.
2. Les réponses audio (24 kHz PCM) sont décodées et planifiées en lecture sans blanc (`AudioBufferSourceNode`), alimentant aussi l'`AnalyserNode` du visualiseur.
3. Les **appels d'outils** (`update_screen`, `manage_timer`) mettent à jour les panneaux et le minuteur.
4. Les **transcriptions** entrée/sortie alimentent le panneau de sous-titres.

## 🚀 Lancement

**Prérequis :** Node.js 18+

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Renseigner la clé Gemini dans [.env.local](.env.local) :
   ```
   GEMINI_API_KEY=ta_clé_ici
   ```
3. Démarrer en développement :
   ```bash
   npm run dev
   ```
   Puis ouvrir http://localhost:3000

Build de production : `npm run build` · Aperçu : `npm run preview`

## 🔧 Stack

- **React 19** + **TypeScript** (mode strict)
- **Vite 6**
- **Tailwind CSS** (via CDN)
- **`@google/genai`** — Gemini Live API

## ⚠️ Notes

- Le navigateur demandera l'accès au **microphone** (et éventuellement la caméra selon l'environnement).
- Une clé API Gemini valide est requise.
- La transcription suppose l'envoi de *deltas* de texte par l'API Live (comportement standard).
