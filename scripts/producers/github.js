import { log, sleep } from "../lib/log.js";
import { removeKnown } from "../lib/people.js";
import { pushSlowly, redis } from "../lib/queue.js";

const PRODUCER = "github";
const POSITION_KEY = "leetsearch:checkpoint:github";
const DONE = "done";
const SEARCH_URL = "https://api.github.com/search/repositories";
const SEARCH_WORD = "leetcode";
const FIRST_DAY = "2010-01-01";
const DAY = 24 * 60 * 60_000;
const PAGE_SIZE = 100;
const MOST_RESULTS = 1_000;
const GOOD_RESULTS = 700;
const LONGEST_RANGE = 365;
const PAUSE = 6_500;
const FIRST_WAIT = 60_000;
const LONGEST_WAIT = 30 * 60_000;
const LEETCODE_USERNAME = /^[\w-]+$/;

const toDate = (time) => new Date(time).toISOString().slice(0, 10);

const search = async (from, to, page) => {
	const query = `${SEARCH_WORD} created:${from}..${to}`;
	const params = new URLSearchParams({ q: query, per_page: PAGE_SIZE, page });
	for (let wait = FIRST_WAIT; ; wait = Math.min(wait * 2, LONGEST_WAIT)) {
		try {
			const response = await fetch(`${SEARCH_URL}?${params}`, { headers: { "user-agent": "node" } });
			if (!response.ok) throw new Error(`GitHub said ${response.status}`);
			const result = await response.json();
			await sleep(PAUSE);
			return result;
		} catch (error) {
			log("search error:", error.message, "| trying again in", wait / 1000, "s");
			await sleep(wait);
		}
	}
};

const firstDay = Date.parse(FIRST_DAY);
const position = (await redis.get(POSITION_KEY)) ?? toDate(Date.now() - DAY);
let last = position === DONE ? 0 : Date.parse(position);
let range = 1;
log("starting from", position);

while (last >= firstDay) {
	const from = toDate(Math.max(firstDay, last - (range - 1) * DAY));
	const to = toDate(last);
	const first = await search(from, to, 1);
	if (first.total_count > MOST_RESULTS && range > 1) {
		range = Math.max(1, Math.floor((range * GOOD_RESULTS) / first.total_count));
		continue;
	}

	const repos = [...first.items];
	const pages = Math.ceil(Math.min(first.total_count, MOST_RESULTS) / PAGE_SIZE);
	for (let page = 2; page <= pages; page++) repos.push(...(await search(from, to, page)).items);

	const owners = repos.filter(({ owner }) => owner?.type === "User").map(({ owner }) => owner.login);
	const found = [...new Set(owners)].filter((username) => LEETCODE_USERNAME.test(username));
	const unknown = await removeKnown(found);
	await pushSlowly({ producer: PRODUCER, type: "username", values: unknown });
	log(`days ${from} to ${to} | people ${unknown.length} | found ${found.length} | projects ${first.total_count}`);

	last = Date.parse(from) - DAY;
	await redis.set(POSITION_KEY, toDate(last));
	range = Math.min(
		LONGEST_RANGE,
		Math.max(1, Math.floor((range * GOOD_RESULTS) / Math.max(first.total_count, 1)))
	);
}

await redis.set(POSITION_KEY, DONE);
log("all projects done");
process.exit(0);
