// Export builder for the Weekly Log. No DOM, no localStorage, no Date.
// Everything that touches the outside world is passed in through `deps`.

// Returns the vows of one session as [{ sessionId, text, resolution }].
// Takes a session handle and deps (appId, detectVows, readResolvedVows).
// Resolution is "kept" or "released" from saved records, else "unresolved".
export function vowsForSession(handle, deps) {
  const saved = deps.readResolvedVows(deps.appId, handle.sessionId);
  return deps.detectVows(handle.responses, []).map((text) => {
    const record = saved.find((r) => r.text === text);
    return { sessionId: handle.sessionId, text, resolution: record ? record.resolution : 'unresolved' };
  });
}

// Builds the export object from completed session handles.
// deps: { appId, today, assembleSummary, getGlossary, detectVows,
//         readResolvedVows, honestyNote }.
// Returns { exportedAt, sessions, glossary, vows, honestyNote }. No side effects.
export function buildExportObject(completedHandles, deps) {
  const sessions = completedHandles.map((h) => ({
    sessionId: h.sessionId,
    summary: deps.assembleSummary(h),
  }));
  const vows = completedHandles.flatMap((h) => vowsForSession(h, deps));
  return {
    exportedAt: deps.today,
    sessions,
    glossary: deps.getGlossary(),
    vows,
    honestyNote: deps.honestyNote,
  };
}
