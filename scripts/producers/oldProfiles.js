import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { log, sleep } from "../lib/log.js";
import { getOldPeople } from "../lib/people.js";
import { pushJobs, waitForSpace } from "../lib/queue.js";

const PRODUCER = "old-profiles";
const BATCH_SIZE = 100;
const PAUSE = 2_500;
const QUEUE_LIMIT = 500;
const REST = 60 * 60_000;
const LOG_EVERY = 50;
const START = "2000-01-01 00:00:00.000000";

let last = (await getCheckpoint(PRODUCER)) ?? START;
let pushed = 0;
let batches = 0;
log("starting after", last);

while (true) {
	await waitForSpace(QUEUE_LIMIT);
	const people = await getOldPeople(last, BATCH_SIZE);
	if (people.length === 0) {
		log("no more old profiles, resting for 1 hour");
		last = START;
		await saveCheckpoint(PRODUCER, last);
		await sleep(REST);
		continue;
	}
	await pushJobs({
		producer: PRODUCER,
		type: "username",
		values: people.map(({ username }) => username),
	});
	last = people.at(-1).updatedAt;
	await saveCheckpoint(PRODUCER, last);
	pushed += people.length;
	batches += 1;
	if (batches % LOG_EVERY === 0) log("pushed", pushed, "| now at", last);
	await sleep(PAUSE);
}
