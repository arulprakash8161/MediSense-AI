/**
 * Ephemeral in-memory session history store.
 * Keeps conversation context for the active session only; nothing is persisted to disk.
 */

const MAX_TURNS_PER_SESSION = 20;
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour inactivity cleanup

const sessions = new Map();

export function getSessionHistory(sessionId) {
  const entry = sessions.get(sessionId);
  if (!entry) return [];
  entry.updatedAt = Date.now();
  return entry.turns;
}

export function appendSessionTurn(sessionId, role, text) {
  let entry = sessions.get(sessionId);
  if (!entry) {
    entry = { turns: [], updatedAt: Date.now() };
    sessions.set(sessionId, entry);
  }
  entry.turns.push({ role, text });
  if (entry.turns.length > MAX_TURNS_PER_SESSION) {
    entry.turns = entry.turns.slice(-MAX_TURNS_PER_SESSION);
  }
  entry.updatedAt = Date.now();
}

export function clearSessionHistory(sessionId) {
  if (!sessionId) return;
  sessions.delete(sessionId);
}

export function pruneExpiredSessions() {
  const now = Date.now();
  for (const [id, entry] of sessions.entries()) {
    if (now - entry.updatedAt > SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }
}

// Periodically prune stale in-memory sessions without blocking process exit
const pruneTimer = setInterval(pruneExpiredSessions, 15 * 60 * 1000);
if (typeof pruneTimer.unref === 'function') {
  pruneTimer.unref();
}
