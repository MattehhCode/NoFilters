export const GAME_CONFIG = {
  minPlayers: 3,
  maxPlayers: 8,
  answerSeconds: 90,
  judgeOfflineSeconds: 45,
  heartbeatMs: 15_000,
  roundStatePollMs: 1_000,
  tvPollMs: 1_000,
  inactiveRoomHours: 24,
  roomCleanupCron: "*/15 * * * *",
  maxQuestionLength: 300,
  maxAnswerLength: 500,
  maxNicknameLength: 16,
} as const;
