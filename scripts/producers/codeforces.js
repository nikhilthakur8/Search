import { once } from "node:events";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { log } from "../lib/log.js";
import { removeKnown } from "../lib/people.js";
import { pushJobs, waitForSpace } from "../lib/queue.js";
import { saveRoundStart, waitForNextRound } from "../lib/rounds.js";

const PRODUCER = "codeforces";
const LIST_URL = "https://codeforces.com/api/user.ratedList?activeOnly=false&includeRetired=true";
const LIST_FILE = `${tmpdir()}/codeforces-usernames.txt`;
const USERNAME = /"handle":"([^"]+)"/g;
const LEETCODE_USERNAME = /^[\w-]+$/;
const LONGEST_MATCH = 200;
const BATCH = 500;
const QUEUE_LIMIT = 2_000;
const ROUND_DAYS = 30;

const downloadList = async () => {
	const response = await fetch(LIST_URL);
	if (!response.ok) throw new Error(`Codeforces said ${response.status}`);
	const file = createWriteStream(`${LIST_FILE}.part`);
	const decoder = new TextDecoder();
	let text = "";
	let count = 0;
	for await (const chunk of response.body) {
		text += decoder.decode(chunk, { stream: true });
		let end = 0;
		const usernames = [];
		for (const match of text.matchAll(USERNAME)) {
			if (LEETCODE_USERNAME.test(match[1])) usernames.push(`${match[1]}\n`);
			end = match.index + match[0].length;
		}
		text = text.slice(Math.max(end, text.length - LONGEST_MATCH));
		count += usernames.length;
		if (!file.write(usernames.join(""))) await once(file, "drain");
	}
	file.end();
	await once(file, "finish");
	await rename(`${LIST_FILE}.part`, LIST_FILE);
	log("downloaded", count, "usernames");
};

const pushBatch = async (usernames, last) => {
	const unknown = await removeKnown(usernames);
	await waitForSpace(QUEUE_LIMIT);
	if (unknown.length > 0) await pushJobs({ producer: PRODUCER, type: "username", values: unknown });
	await saveCheckpoint(PRODUCER, last);
	log("name", last, "| pushed", unknown.length);
};

while (true) {
	const done = (await getCheckpoint(PRODUCER)) ?? 0;
	if (done === 0) await waitForNextRound(PRODUCER, ROUND_DAYS);
	if (!existsSync(LIST_FILE)) await downloadList();
	if (done === 0) await saveRoundStart(PRODUCER);
	log("starting after name", done);

	let count = 0;
	let batch = [];
	for await (const username of createInterface({ input: createReadStream(LIST_FILE) })) {
		count += 1;
		if (count <= done) continue;
		batch.push(username);
		if (batch.length < BATCH) continue;
		await pushBatch(batch, count);
		batch = [];
	}
	if (batch.length > 0) await pushBatch(batch, count);
	log("all names done");
	await rm(LIST_FILE);
	await saveCheckpoint(PRODUCER, 0);
}
