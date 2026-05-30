import type { Room } from "./types";
import { PROMPTS } from "./prompts";

export function pickRoomPrompt(roundNo = 1) {
  return PROMPTS[(roundNo + Math.floor(Math.random() * PROMPTS.length)) % PROMPTS.length];
}

export function currentRoomRound(room: Room) {
  return room.rounds.find((round) => round.roundNo === room.currentRound) ?? room.rounds.at(-1);
}

export function roomLeaderboard(room: Room) {
  const scores = new Map<
    string,
    { userId: string; ownerName: string; ownerAvatarUrl: string; total: number; best: number }
  >();

  for (const round of room.rounds) {
    for (const submission of round.submissions) {
      const existing =
        scores.get(submission.userId) ??
        {
          userId: submission.userId,
          ownerName: submission.ownerName,
          ownerAvatarUrl: submission.ownerAvatarUrl,
          total: 0,
          best: 0,
        };
      existing.ownerName = submission.ownerName;
      existing.ownerAvatarUrl = submission.ownerAvatarUrl;
      existing.total += submission.price;
      existing.best = Math.max(existing.best, submission.price);
      scores.set(submission.userId, existing);
    }
  }

  return [...scores.values()].sort((a, b) => b.total - a.total || b.best - a.best);
}
