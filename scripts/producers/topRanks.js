import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { log, sleep } from "../lib/log.js";
import { getPeopleByRank } from "../lib/people.js";
import { pushJobs, waitForSpace } from "../lib/queue.js";
import { saveRoundStart, waitForNextRound } from "../lib/rounds.js";

const PRODUCER = "top-ranks";
const LAST_RANK = 100_000;
const BATCH_SIZE = 100;
const PAUSE = 2_500;
const QUEUE_LIMIT = 500;
const ROUND_DAYS = 1;
const LOG_EVERY = 50;
const START = { ranking: 0, id: "", pushed: 0 };

let last = (await getCheckpoint(PRODUCER)) ?? START;
log("starting after rank", last.ranking);

while (true) {
	if (last.ranking === 0) {
		await waitForNextRound(PRODUCER, ROUND_DAYS);
		await saveRoundStart(PRODUCER);
	}
	await waitForSpace(QUEUE_LIMIT);
	const people = (await getPeopleByRank(last, BATCH_SIZE)).filter(
		({ ranking }) => ranking <= LAST_RANK
	);
	if (people.length === 0) {
		log("all top ranks done | pushed", last.pushed);
		last = START;
		await saveCheckpoint(PRODUCER, last);
		continue;
	}
	await pushJobs({
		producer: PRODUCER,
		type: "top-username",
		values: people.map(({ username }) => username),
	});
	const { ranking, id } = people.at(-1);
	last = { ranking, id, pushed: last.pushed + people.length };
	await saveCheckpoint(PRODUCER, last);
	if ((last.pushed / BATCH_SIZE) % LOG_EVERY === 0) log("rank", ranking, "| pushed", last.pushed);
	await sleep(PAUSE);
}
