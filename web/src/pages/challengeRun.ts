import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CHALLENGE_INSIGHTS,
  CHALLENGE_LEVEL_COUNT,
  addChallengeBadge,
  readDraft,
  readStoredChildId,
  writeDraft,
  type GameId,
} from "../lib/challenges";

export interface LevelRecord {
  stars: number;
  score: number;
  attempts: number;
}

export async function reportRun(
  childId: number | null,
  payload: { gameId: GameId; level: number; completed: boolean; attempts: number; stars: number; score: number; insight: string | null },
): Promise<void> {
  if (!childId) return;
  try {
    await fetch("/api/games/runs", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId, ...payload }),
    });
  } catch {
    /* 免登录或离线时静默降级，不打断孩子玩 */
  }
}

export function useChallengeRun(gameId: GameId) {
  const childId = useMemo(() => readStoredChildId(), []);
  const [level, setLevelState] = useState(0);
  const [solved, setSolved] = useState<Record<string, LevelRecord>>({});
  const [attempts, setAttempts] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const draft = readDraft(gameId, childId);
    if (draft) {
      setLevelState(draft.level);
      setSolved(draft.solved);
    }
    setLoaded(true);
  }, [gameId, childId]);

  const setLevel = useCallback(
    (n: number) => {
      const clamped = Math.max(0, Math.min(CHALLENGE_LEVEL_COUNT - 1, n));
      setLevelState(clamped);
      setAttempts(0);
      setSolved((prev) => {
        writeDraft(gameId, childId, { level: clamped, solved: prev });
        return prev;
      });
    },
    [gameId, childId],
  );

  const countAttempt = useCallback(() => setAttempts((a) => a + 1), []);

  const markSolved = useCallback(
    (levelIdx: number, stars: number, score: number) => {
      if (solved[String(levelIdx)]) return;
      const next = { ...solved, [String(levelIdx)]: { stars, score, attempts: attempts + 1 } };
      const allDone = Object.keys(next).length >= CHALLENGE_LEVEL_COUNT;
      setSolved(next);
      writeDraft(gameId, childId, { level: levelIdx, solved: next });
      if (allDone) addChallengeBadge(gameId);
      void reportRun(childId, {
        gameId,
        level: levelIdx + 1,
        completed: true,
        attempts: attempts + 1,
        stars,
        score,
        insight: allDone ? CHALLENGE_INSIGHTS[gameId] : null,
      });
    },
    [solved, attempts, gameId, childId],
  );

  const markAllSolved = useCallback(
    (stars: number, score: number) => {
      const next: Record<string, LevelRecord> = {};
      let changed = false;
      for (let i = 0; i < CHALLENGE_LEVEL_COUNT; i++) {
        next[String(i)] = solved[String(i)] ?? { stars, score, attempts: attempts + 1 };
        if (!solved[String(i)]) changed = true;
      }
      if (!changed) return;
      setSolved(next);
      writeDraft(gameId, childId, { level: CHALLENGE_LEVEL_COUNT - 1, solved: next });
      addChallengeBadge(gameId);
      void reportRun(childId, {
        gameId,
        level: CHALLENGE_LEVEL_COUNT,
        completed: true,
        attempts: attempts + 1,
        stars,
        score,
        insight: CHALLENGE_INSIGHTS[gameId],
      });
    },
    [solved, attempts, gameId, childId],
  );

  const isSolved = useCallback((i: number) => Boolean(solved[String(i)]), [solved]);
  const solvedFlags = [0, 1, 2].map((i) => Boolean(solved[String(i)]));
  const allSolved = solvedFlags.every(Boolean);

  return { childId, level, setLevel, solved, solvedFlags, allSolved, attempts, countAttempt, markSolved, markAllSolved, isSolved, loaded };
}
