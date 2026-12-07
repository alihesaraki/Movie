// Login screen. A plain username becomes username@example.com (Supabase needs an email).
// The Supabase project URL and publishable key (and an optional OMDb key) are typed here, so none of them is stored in the source code.
import { $ } from '../core/dom.js';
import { getConnection, parseConnection } from '../services/connection.js';
import { signInWithPassword } from '../services/supabase.js';
import { saveOmdbKey } from '../services/user-settings.js';

const overlay = $('#loginOverlay');
const form = $('#loginForm');
const passwordInput = $('#passwordInput');
const omdbKeyInput = $('#omdbKeyInput');
const connectionDetails = $('#connectionDetails');
const errorElement = $('#loginError');
const submitButton = form.querySelector('button');

// Key fields are masked with CSS (see .secret-input). Where a browser cannot do that, keep type=password so the keys are never shown.
if (CSS.supports('-webkit-text-security', 'disc')) {
  for (const field of form.querySelectorAll('.secret-input')) field.type = 'text';
}

export function showLogin() {
  const saved = getConnection();
  $('#projectUrlInput').value = saved?.url ?? '';
  $('#publishableKeyInput').value = saved?.key ?? '';
  connectionDetails.open = !saved;
  overlay.hidden = false;
}

// onSignedIn runs after a successful manual sign-in.
export function initLogin(onSignedIn) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    errorElement.textContent = '';
    submitButton.disabled = true;
    try {
      let connection;
      try { connection = parseConnection($('#projectUrlInput').value, $('#publishableKeyInput').value); }
      catch (error) { connectionDetails.open = true; throw error; }

      const username = $('#usernameInput').value.trim().toLowerCase();
      await signInWithPassword(username.includes('@') ? username : username + '@example.com', passwordInput.value, connection);
      passwordInput.value = '';

      const omdbKey = omdbKeyInput.value.trim();
      if (omdbKey) {
        try { await saveOmdbKey(omdbKey); }
        catch (error) {
          // Signed in, but the key was not stored: stay on this screen so the problem is not hidden.
          errorElement.textContent = 'Signed in, but the OMDb key could not be saved (run db/supabase.sql first). ' + String(error.message).slice(0, 120);
          return;
        }
        omdbKeyInput.value = '';
      }
      overlay.hidden = true;
      onSignedIn();
    } catch (error) {
      errorElement.textContent = error.message;
    } finally {
      submitButton.disabled = false;
    }
  });
}
