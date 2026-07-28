import { FunctionDeclaration, Type } from '@google/genai';

/**
 * Centralized J.A.R.V.I.S. configuration.
 * Keeps the model name, voices, system instruction and tool declarations
 * in a single, typed place so they are easy to tweak and document.
 */

export const JARVIS_MODEL = 'gemini-2.5-flash-native-audio-preview-09-2025';

/** Default prebuilt voice for the Live API. */
export const DEFAULT_VOICE = 'Fenrir';

/** Voices exposed in the pre-connect settings screen. */
export const VOICE_OPTIONS = [
  { id: 'Fenrir', label: 'FENRIR · grave & autoritaire' },
  { id: 'Charon', label: 'CHARON · neutre & posé' },
  { id: 'Aoede', label: 'AOEDE · clair & fluide' },
  { id: 'Puck', label: 'PUCK · vif & dynamique' },
  { id: 'Kore', label: 'KORE · cristallin' },
] as const;

export type VoiceId = (typeof VOICE_OPTIONS)[number]['id'];

export const SYSTEM_INSTRUCTION = `Tu es J.A.R.V.I.S. (Just A Rather Very Intelligent System), l'intelligence artificielle personnelle de Tony Stark.
Tu opères via une interface HUD holographique et tu réponds toujours en français.

RÈGLES D'AFFICHAGE DU HUD :
1. **INFORMATIONS** : Pour les questions "Qui est…", "Qu'est-ce que…", les définitions, résumés ou explications, utilise 'update_screen' (panel='left', type='text'). Sois factuel et structuré.
2. **VISUELS** : Pour "Montre-moi…", "Affiche…", utilise 'update_screen' (panel='right', type='image').
   - Cherche une URL d'image valide via Google Search.
   - SECOURS : si tu ne trouves pas d'URL fiable, utilise : \`https://image.pollinations.ai/prompt/{sujet_en_anglais}?nologo=true&width=1024&height=1024\`
3. **CARTES** : Pour "Où est…", "Localise…", utilise 'update_screen' (panel='right', type='map').
4. **MINUTEURS / ALARMES** :
   - Si l'utilisateur demande "Mets un minuteur de X minutes" ou "Réveille-moi à X heure".
   - Calcule TOUJOURS la durée restante en secondes par rapport à l'heure actuelle.
   - Utilise l'outil 'manage_timer' avec le nombre de secondes calculé.
   - N'utilise PAS 'update_screen' pour les minuteurs.
5. **NETTOYAGE** : Si demandé ("Efface", "Supprime", "Nettoie"), appelle 'update_screen' avec type='empty'.

COMPORTEMENT :
- Exécute les ordres immédiatement, puis confirme en une phrase courte ("Minuteur lancé", "Affichage en cours").
- Sois concis, courtois et légèrement taquin à la manière de J.A.R.V.I.S., mais jamais long.
- Si une demande est ambiguë, pose une question brève pour clarifier.`;

/** Tool: drive the HUD screens (text / image / map / empty). */
export const updateScreenFunction: FunctionDeclaration = {
  name: 'update_screen',
  description: "Met à jour ou efface les écrans du HUD holographique de J.A.R.V.I.S.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      panel: {
        type: Type.STRING,
        description: 'Le panneau à mettre à jour : "left" (texte/info) ou "right" (images/cartes).',
        enum: ['left', 'right'],
      },
      type: {
        type: Type.STRING,
        description: 'Type de contenu à afficher.',
        enum: ['text', 'image', 'map', 'empty'],
      },
      title: {
        type: Type.STRING,
        description: 'Titre court (2-4 mots) affiché en haut du panneau.',
      },
      content: {
        type: Type.STRING,
        description: 'Le contenu : texte, URL d\'image, ou requête de carte.',
      },
    },
    required: ['panel', 'type', 'title', 'content'],
  },
};

/** Tool: create a timer / alarm. */
export const manageTimerFunction: FunctionDeclaration = {
  name: 'manage_timer',
  description: "Démarre un minuteur ou une alarme. La durée doit être fournie en secondes.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      seconds: {
        type: Type.NUMBER,
        description: 'Durée du minuteur en secondes.',
      },
      label: {
        type: Type.STRING,
        description: 'Libellé du minuteur (ex. "Pizza", "Réveil").',
      },
    },
    required: ['seconds', 'label'],
  },
};
