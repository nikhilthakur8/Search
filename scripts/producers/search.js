import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { send } from "../lib/leetcode.js";
import { log, sleep } from "../lib/log.js";
import { getSearchWords, removeKnown } from "../lib/people.js";
import { pushSlowly, redis } from "../lib/queue.js";

const PRODUCER = "search";
const POSITION_KEY = "leetsearch:checkpoint:search";
const WORDS_KEY = "leetsearch:search:words";
const BUILT_KEY = "leetsearch:search:built";
const DONE_KEY = "leetsearch:search:done";
const TOKEN_FILE = `${homedir()}/leetcode-search-token.txt`;
const PAGE_SIZE = 100;
const MOST_RESULTS = 10_000;
const PAUSE = 5_000;
const TOKEN_WAIT = 60_000;
const FIRST_WAIT = 60_000;
const LONGEST_WAIT = 60 * 60_000;
const DAY = 24 * 60 * 60_000;
const ROUND_REST = 7 * DAY;
const ADD_BATCH = 1_000;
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

const buildWords = async () => {
	const words = await getSearchWords();
	const done = new Set(await redis.smembers(DONE_KEY));
	const left = words.filter((word) => !done.has(word));
	const transaction = redis.multi().del(WORDS_KEY);
	for (let start = 0; start < left.length; start += ADD_BATCH)
		transaction.rpush(WORDS_KEY, ...left.slice(start, start + ADD_BATCH));
	transaction.set(BUILT_KEY, Date.now());
	await transaction.exec();
	log("words from the database", words.length, "| left to search", left.length);
};

const getWord = async () => {
	const position = JSON.parse((await redis.get(POSITION_KEY)) ?? "{}");
	const word = await redis.lindex(WORDS_KEY, 0);
	if (word && position.word === word) return position;
	const isOld = Date.now() - Number(await redis.get(BUILT_KEY)) > DAY;
	if (word && !isOld) return { word, offset: 0 };
	await buildWords();
	return { word: await redis.lindex(WORDS_KEY, 0), offset: 0 };
};

const savePosition = ({ word, offset }, page) => {
	const next = offset + page.users.length;
	const hasNext = page.hasMore && page.users.length > 0 && next + PAGE_SIZE < MOST_RESULTS;
	return hasNext
		? redis.set(POSITION_KEY, JSON.stringify({ word, offset: next }))
		: redis.multi().lpop(WORDS_KEY).sadd(DONE_KEY, word).del(POSITION_KEY).exec();
};

let wait = FIRST_WAIT;

while (true) {
	const token = await getToken();
	if (!token) {
		log("waiting for the token file");
		await sleep(TOKEN_WAIT);
		continue;
	}

	const position = await getWord();
	const { word, offset } = position;
	if (!word) {
		log("all words done, resting for 7 days");
		await sleep(ROUND_REST);
		await redis.del(DONE_KEY, BUILT_KEY);
		continue;
	}

	let page;
	try {
		page = await getPage(word, offset, token);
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

	const done = await redis.scard(DONE_KEY);
	const left = await redis.llen(WORDS_KEY);
	log(`word ${done + 1} of ${done + left} | ${word} ${offset} | people ${unknown.length} | found ${found.length}`);
	await savePosition(position, page);
	await sleep(PAUSE);
}
