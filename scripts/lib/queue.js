import Redis from "ioredis";
import { log, sleep } from "./log.js";

const PREFIX = "leetsearch";
const QUEUE = `${PREFIX}:queue`;
const GROUP = "workers";
const PAUSE_KEY = `${PREFIX}:leetcode-pause`;
const MAX_WAITING = 20_000;
const FULL_QUEUE_WAIT = 5_000;
const SLOW_LIMIT = 100_000;
const SLOW_BATCH = 200;
const READ_WAIT = 5_000;
const LOST_JOB_AFTER = 10 * 60_000;

export const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null });
redis.on("error", (error) => log("redis problem:", error.message));

export const pushJobs = async ({ producer, type, values }) => {
	if (values.length === 0) return;
	const transaction = redis.multi();
	values.forEach((value) =>
		transaction.xadd(QUEUE, "*", "type", type, "value", value, "producer", producer)
	);
	const results = await transaction.exec();
	const failed = results.find(([error]) => error);
	if (failed) throw failed[0];
};

export const waitForSpace = async (limit = MAX_WAITING) => {
	while ((await redis.xlen(QUEUE)) >= limit) {
		await sleep(FULL_QUEUE_WAIT);
	}
};

export const pushSlowly = async ({ producer, type, values }) => {
	for (let start = 0; start < values.length; start += SLOW_BATCH) {
		await waitForSpace(SLOW_LIMIT);
		await pushJobs({ producer, type, values: values.slice(start, start + SLOW_BATCH) });
	}
};

export const createGroup = () =>
	redis.xgroup("CREATE", QUEUE, GROUP, "0", "MKSTREAM").catch((error) => {
		if (!error.message.includes("BUSYGROUP")) throw error;
	});

const toJob = ([id, fields]) => {
	const job = { id };
	for (let index = 0; index < fields.length; index += 2) job[fields[index]] = fields[index + 1];
	return job;
};

export const takeJobs = async (worker, count) => {
	const [, lost] = await redis.xautoclaim(
		QUEUE, GROUP, worker, LOST_JOB_AFTER, "0", "COUNT", count
	);
	const lostJobs = lost.filter((entry) => entry?.[1]);
	if (lostJobs.length > 0) return lostJobs.map(toJob);

	const streams = await redis.xreadgroup(
		"GROUP", GROUP, worker, "COUNT", count, "BLOCK", READ_WAIT, "STREAMS", QUEUE, ">"
	);
	return streams ? streams[0][1].map(toJob) : [];
};

export const finishJobs = async (jobs) => {
	const ids = jobs.map(({ id }) => id);
	await redis.multi().xack(QUEUE, GROUP, ...ids).xdel(QUEUE, ...ids).exec();
};

export const countWaiting = () => redis.xlen(QUEUE);

export const pauseEveryone = (ms) => redis.set(PAUSE_KEY, "1", "PX", ms);

export const waitForPause = async () => {
	const left = await redis.pttl(PAUSE_KEY);
	if (left > 0) await sleep(left);
};
