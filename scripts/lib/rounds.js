import { getCheckpoint, saveCheckpoint } from "./checkpoint.js";
import { log, sleep } from "./log.js";

const DAY = 24 * 60 * 60_000;
const roundKey = (producer) => `${producer}-round-start`;

export const waitForNextRound = async (producer, days) => {
	const nextRound = ((await getCheckpoint(roundKey(producer))) ?? 0) + days * DAY;
	const wait = nextRound - Date.now();
	if (wait <= 0) return;
	log("resting, next round starts", new Date(nextRound).toISOString());
	await sleep(wait);
};

export const saveRoundStart = (producer) => saveCheckpoint(roundKey(producer), Date.now());
