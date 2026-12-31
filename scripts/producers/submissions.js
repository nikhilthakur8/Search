import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { askLeetCode, send } from "../lib/leetcode.js";
import { log, sleep } from "../lib/log.js";
import { pushSlowly, redis } from "../lib/queue.js";

const PRODUCER = "submissions";
const POSITION_KEY = "leetsearch:checkpoint:submissions";
const TOKEN_FILE = `${homedir()}/leetcode-token.txt`;
const BATCH_SIZE = 100;
const JUMP = 1_000;
const ONE_YEAR = 260_000_000;
const PAUSE = 2_000;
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
			if (data.userStatus?.isSignedIn) return cookie;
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
		.slice(0, BATCH_SIZE)
		.map((name, i) => `u${i}: recentAcSubmissionList(username: ${JSON.stringify(name)}, limit: 1) { id }`);
	const { data: lists } = await askLeetCode(`query { ${recent.join("\n")} }`);
	return Math.max(...Object.values(lists).flatMap((list) => list ?? []).map(({ id }) => Number(id)));
};

const readSubmissions = async (numbers, cookie) => {
	const parts = numbers.map(
		(number, index) => `s${index}: submissionDetails(submissionId: ${number}) { user { username } }`
	);
	for (let wait = FIRST_WAIT; ; wait = Math.min(wait * 2, LONGEST_WAIT)) {
		try {
			const { data } = await send(`query { ${parts.join("\n")} }`, {}, cookie);
			return Object.values(data).map((item) => item?.user?.username).filter(Boolean);
		} catch (error) {
			log(error.message, "| trying again in", wait / 1000, "s");
			await sleep(wait);
		}
	}
};

const savePosition = (position) => redis.set(POSITION_KEY, JSON.stringify(position));

const startRound = async () => {
	const start = await getCurrentNumber();
	log("current submission number", start);
	return { next: start, end: start - ONE_YEAR };
};

let cookie = await waitForLogin();
let position = JSON.parse(await redis.get(POSITION_KEY)) ?? (await startRound());
let batches = 0;
let found = 0;
const people = new Set();
log("starting from submission", position.next);

while (true) {
	if (position.next <= position.end) position = await startRound();
	const numbers = Array.from({ length: BATCH_SIZE }, (_, index) => position.next - index * JUMP);
	const usernames = await readSubmissions(numbers, cookie);
	await sleep(PAUSE);
	if (usernames.length === 0) {
		cookie = await waitForLogin();
	}

	await pushSlowly({ producer: PRODUCER, type: "username", values: [...new Set(usernames)] });
	position = { ...position, next: position.next - BATCH_SIZE * JUMP };
	await savePosition(position);

	batches += 1;
	found += usernames.length;
	usernames.forEach((username) => people.add(username));
	if (batches % LOG_EVERY === 0) {
		log(
			`now at ${position.next} | opened ${LOG_EVERY * BATCH_SIZE}`,
			`| found ${found} | different people ${people.size}`
		);
		found = 0;
		people.clear();
	}
}
