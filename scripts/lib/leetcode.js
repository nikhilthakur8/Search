import { log, sleep } from "./log.js";
import { pauseEveryone, waitForPause } from "./queue.js";

const FIRST_WAIT = 30_000;
const LONGEST_WAIT = 30 * 60_000;
const TIMEOUT = 30_000;
const BLOCKED = [403, 429];

export const send = async (query, variables, cookie) => {
	const response = await fetch("https://leetcode.com/graphql", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			referer: "https://leetcode.com",
			...(cookie && { cookie }),
		},
		body: JSON.stringify({ query, variables }),
		signal: AbortSignal.timeout(TIMEOUT),
	});
	if (!response.ok)
		throw Object.assign(new Error(`LeetCode said ${response.status}`), { status: response.status });
	const body = await response.json();
	if (!body.data) throw new Error(`no data: ${JSON.stringify(body.errors).slice(0, 200)}`);
	return body;
};

export const askLeetCode = async (query, variables, cookie) => {
	for (let wait = FIRST_WAIT; ; wait = Math.min(wait * 2, LONGEST_WAIT)) {
		await waitForPause();
		try {
			return await send(query, variables, cookie);
		} catch (error) {
			log(error.message, "| trying again in", wait / 1000, "s");
			if (BLOCKED.includes(error.status)) await pauseEveryone(wait);
			await sleep(wait);
		}
	}
};
