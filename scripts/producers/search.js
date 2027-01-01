import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { send } from "../lib/leetcode.js";
import { log, sleep } from "../lib/log.js";
import { removeKnown } from "../lib/people.js";
import { pushSlowly, redis } from "../lib/queue.js";
import words from "../data/searchWords.json" with { type: "json" };

const PRODUCER = "search";
const POSITION_KEY = "leetsearch:checkpoint:search";
const TOKEN_FILE = `${homedir()}/leetcode-search-token.txt`;
const PAGE_SIZE = 100;
const PAUSE = 5_000;
const TOKEN_WAIT = 60_000;
const FIRST_WAIT = 60_000;
const LONGEST_WAIT = 60 * 60_000;
const ROUND_REST = 7 * 24 * 60 * 60_000;
const QUERY = `query ($word: String!, $limit: Int!, $offset: Int!) {
	userSearchList(searchKeyword: $word, limit: $limit, offset: $offset) { hasMore users { username } }
}`;

const getToken = async () => {
	const text = await readFile(TOKEN_FILE, "utf8").catch(() => "");
	return text.trim().replace(/^LEETCODE_SESSION=/, "").replace(/;$/, "");
};

const getPage = async (word, offset, token) => {
	const { data, errors } = await send(
		QUERY,
		{ word, limit: PAGE_SIZE, offset },
		`LEETCODE_SESSION=${token}`
	);
	if (errors) throw new Error(errors[0].message);
	return data.userSearchList;
};

let position = JSON.parse((await redis.get(POSITION_KEY)) ?? "null") ?? { word: 0, offset: 0 };
let wait = FIRST_WAIT;
log("starting from word", position.word, "offset", position.offset);

while (true) {
	const token = await getToken();
	if (!token) {
		log("waiting for the token file");
		await sleep(TOKEN_WAIT);
		continue;
	}

	const word = words[position.word];
	let page;
	try {
		page = await getPage(word, position.offset, token);
		wait = FIRST_WAIT;
	} catch (error) {
		log("search error:", error.message, "| trying again in", wait / 1000, "s");
		await sleep(wait);
		wait = Math.min(wait * 2, LONGEST_WAIT);
		continue;
	}

	const found = [...new Set(page.users.map(({ username }) => username).filter(Boolean))];
	const unknown = await removeKnown(found);
	await pushSlowly({ producer: PRODUCER, type: "username", values: unknown });
	log(`word ${position.word + 1} of ${words.length} | ${word} ${position.offset} | people ${unknown.length} | found ${found.length}`);

	const isLastPage = !page.hasMore || page.users.length === 0;
	position = isLastPage
		? { word: position.word + 1, offset: 0 }
		: { ...position, offset: position.offset + page.users.length };
	const isEnd = position.word >= words.length;
	if (isEnd) position = { word: 0, offset: 0 };
	await redis.set(POSITION_KEY, JSON.stringify(position));
	if (isEnd) log("all words done, resting for 7 days");
	await sleep(isEnd ? ROUND_REST : PAUSE);
}
