// templates/app-template/scripts/ui.js
// The thin app shell. The shared engine draws the whole story; this file only
// says which app it is, which questions to ask, and which accent color to use.
//
// Rule: import ONLY from '../../shared/index.js' (never from a single shared module)
// and from files inside this folder.
import { createStoryController } from '../../shared/index.js';
import { questions } from './questions.js';

// The app id becomes part of every localStorage key: wbg_{appId}_{sessionId}_{suffix}.
// CHANGE THIS to something unique. It must never match another app's id
// ('weekly-log' and 'handover-pack' are taken), or the two apps would share data.
const APP_ID = 'my-new-app';

// Accent color name. The shared theme knows 'orange' and 'purple'.
// Your style.css can add more (see the comment there).
const ACCENT = 'orange';

// A fixed session id keeps one story session per app.
const SESSION_ID = 'wbg_my_new_app_story';

// Starts the story inside the #story element. Takes nothing, returns nothing.
// Side effect: draws the page and, as the user types, saves under this app's keys.
function start() {
  const container = document.getElementById('story');
  createStoryController(container, {
    appId: APP_ID,
    sessionId: SESSION_ID,
    questions,
    accent: ACCENT,
  });
}

start();
