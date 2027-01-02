import { hostname } from "node:os";
import { log, sleep } from "../lib/log.js";
import { countWaiting, createGroup, finishJobs, takeJobs } from "../lib/queue.js";
import { saveProfiles, saveTopProfiles } from "./profiles.js";

const HANDLERS = { username: saveProfiles, "top-username": saveTopProfiles };
const BATCH_SIZE = 50;
const PAUSE = 3_000;
const PROBLEM_PAUSE = 30_000;
const WORKER = `${hostname()}-${process.env.pm_id ?? process.pid}`;

const runJobs = async (type, jobs) => {
	const handler = HANDLERS[type];
	if (!handler) log("unknown type, skipping:", type);
	const result = await handler?.(jobs.map(({ value }) => value));
	await finishJobs(jobs);
	return result;
};

await createGroup();
log("worker ready", WORKER);

while (true) {
	try {
		const jobs = await takeJobs(WORKER, BATCH_SIZE);
		for (const [type, group] of Object.entries(Object.groupBy(jobs, (job) => job.type))) {
			const result = await runJobs(type, group);
			if (!result) continue;
			log(
				`took ${group.length} | saved ${result.saved} | missing ${result.missing} | skipped ${result.skipped}`,
				`| waiting ${await countWaiting()}`
			);
			if (result.saved + result.missing > 0) await sleep(PAUSE);
		}
	} catch (error) {
		log("problem:", error.message);
		await sleep(PROBLEM_PAUSE);
	}
}
