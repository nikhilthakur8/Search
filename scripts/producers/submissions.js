import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { askLeetCode, send } from "../lib/leetcode.js";
import { log, sleep } from "../lib/log.js";
import { pushSlowly, redis } from "../lib/queue.js";

const PRODUCER = "submissions";
const POSITION_KEY = "leetsearch:checkpoint:submissions";
const TOKEN_FILE = `${homedir()}/leetcode-token.txt`;
const MOST_PER_MINUTE = 60;
const MINUTE = 60_000;
const EMPTY_TRIES = 3;
const LOGIN_WAIT = 60_000;
const FIRST_WAIT = 30_000;
const LONGEST_WAIT = 30 * 60_000;
const LOG_EVERY = 10;
const POPULAR = ["two-sum", "palindrome-number", "valid-parentheses"];

const getCookie = async () => {
	const token = (await readFile(TOKEN_FILE, "utf8").catch(() => "")).trim();
	return token && `LEETCODE_SESSION=${token.replace(/^LEETCODE_SESSION=/, "")}`;
};

const waitForLogin = async () => {
	while (true) {
		const cookie = await getCookie();
		if (cookie) {
			const { data } = await askLeetCode("query { userStatus { isSignedIn } }", {}, cookie);
			if (data.userStatus?.isSignedIn) return;
		}
		log("no working login in", TOKEN_FILE, "| checking again in 1 minute");
		await sleep(LOGIN_WAIT);
	}
};

const getCurrentNumber = async () => {
	const solutions = POPULAR.map(
		(slug, index) => `q${index}: ugcArticleSolutionArticles(
			questionSlug: "${slug}", orderBy: MOST_RECENT, skip: 0, first: 30
		) { edges { node { author { userName } } } }`
	);
	const { data } = await askLeetCode(`query { ${solutions.join("\n")} }`);
	const writers = Object.values(data)
		.flatMap((page) => page?.edges ?? [])
		.map(({ node }) => node.author?.userName)
		.filter(Boolean);
	const recent = [...new Set(writers)]
		.slice(0, MOST_PER_MINUTE)
		.map((name, i) => `u${i}: recentAcSubmissionList(username: ${JSON.stringify(name)}, limit: 1) { id }`);
	const { data: lists } = await askLeetCode(`query { ${recent.join("\n")} }`);
	return Math.max(...Object.values(lists).flatMap((list) => list ?? []).map(({ id }) => Number(id)));
};

const readSubmissions = async (numbers) => {
	const parts = numbers.map(
		(number, index) => `s${index}: submissionDetails(submissionId: ${number}) { user { username } }`
	);
	for (let wait = FIRST_WAIT; ; wait = Math.min(wait * 2, LONGEST_WAIT)) {
		try {
			const started = Date.now();
			const { data, errors = [] } = await send(`query { ${parts.join("\n")} }`, {}, await getCookie());
			if (errors.length > 0)
				log(`${errors.length} not answered in ${Date.now() - started} ms:`, errors[0].message?.slice(0, 150));
			return numbers.map((_, index) => data[`s${index}`]?.user?.username);
		} catch (error) {
			log(error.message, "| trying again in", wait / 1000, "s");
			await sleep(wait);
		}
	}
};

let emptyTries = 0;

const getNextNumber = async (next, usernames) => {
	const lastFound = usernames.findLastIndex(Boolean);
	if (lastFound >= 0) {
		emptyTries = 0;
		return next + lastFound + 1;
	}
	await waitForLogin();
	emptyTries += 1;
	if (emptyTries < EMPTY_TRIES) return next;
	emptyTries = 0;
	const isGap = (await getCurrentNumber()) >= next + MOST_PER_MINUTE;
	return isGap ? next + MOST_PER_MINUTE : next;
};

await waitForLogin();
let next = Number(await redis.get(POSITION_KEY)) || (await getCurrentNumber());
let batches = 0;
let found = 0;
const people = new Set();
log("starting from submission", next);

while (true) {
	const start = next;
	const numbers = Array.from({ length: MOST_PER_MINUTE }, (_, index) => start + index);
	const results = await readSubmissions(numbers);
	const usernames = results.filter(Boolean);
	next = await getNextNumber(start, results);

	await pushSlowly({ producer: PRODUCER, type: "username", values: [...new Set(usernames)] });
	await redis.set(POSITION_KEY, next);

	batches += 1;
	found += usernames.length;
	usernames.forEach((username) => people.add(username));
	if (batches % LOG_EVERY === 0) {
		log(`now at ${next} | found ${found} | different people ${people.size}`);
		found = 0;
		people.clear();
	}
	await sleep(MINUTE);
}
