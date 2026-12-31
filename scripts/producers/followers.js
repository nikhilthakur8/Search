import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { askInGroups, askSlowly } from "../lib/comments.js";
import { log } from "../lib/log.js";
import { getTopPeople, removeKnown } from "../lib/people.js";
import { pushSlowly, redis } from "../lib/queue.js";
import { saveRoundStart, waitForNextRound } from "../lib/rounds.js";

const PRODUCER = "followers";
const STACK = "leetsearch:followers:stack";
const SEEN = "leetsearch:followers:seen";
const LAST_RANK = 10_000;
const PEOPLE_PER_REQUEST = 200;
const PAGE_SIZE = 30;
const ROUND_DAYS = 7;
const LISTS = ["followers", "following"];

const toPart = ({ list, username, page }) =>
	`${list}(userSlug: ${JSON.stringify(username)}, pageNumber: ${page}, resultPerPage: ${PAGE_SIZE}) {
		allNum users { userSlug }
	}`;

const toNextPages = ({ allNum, users, ...item }) =>
	users.length === 0
		? []
		: Array.from({ length: Math.ceil(allNum / PAGE_SIZE) - 1 }, (_, index) => ({
				size: PAGE_SIZE,
				part: toPart({ ...item, page: index + 1 }),
			}));

const getConnections = async (usernames) => {
	const items = usernames.flatMap((username) => LISTS.map((list) => ({ list, username })));
	const answers = await askSlowly(items.map((item) => toPart({ ...item, page: 0 })));
	const firstPages = items.map((item, index) => ({
		...item,
		allNum: answers[index]?.allNum ?? 0,
		users: answers[index]?.users ?? [],
	}));
	const nextPages = await askInGroups(firstPages.flatMap(toNextPages));
	const users = [...firstPages, ...nextPages].flatMap((page) => page.users ?? []);
	return [...new Set(users.map(({ userSlug }) => userSlug).filter(Boolean))];
};

const removeSeen = async (usernames) => {
	if (usernames.length === 0) return [];
	const seen = await redis.smismember(SEEN, ...usernames);
	return usernames.filter((_, index) => !seen[index]);
};

const checkPeople = async (usernames, fromStack) => {
	const found = await getConnections(usernames);
	const unknown = await removeKnown(found);
	await pushSlowly({ producer: PRODUCER, type: "username", values: found });

	const next = (await removeSeen(found)).filter((username) => !usernames.includes(username));
	const transaction = redis.multi().sadd(SEEN, ...usernames, ...next);
	if (fromStack) transaction.ltrim(STACK, usernames.length, -1);
	if (next.length > 0) transaction.lpush(STACK, ...next);
	transaction.llen(STACK);
	const results = await transaction.exec();
	const failed = results.find(([error]) => error);
	if (failed) throw failed[0];
	return `checked ${usernames.length} | people ${found.length} | new ${unknown.length} | left ${results.at(-1)[1]}`;
};

let last = (await getCheckpoint(PRODUCER)) ?? 0;
log("starting after rank", last);

while (true) {
	const branch = await redis.lrange(STACK, 0, PEOPLE_PER_REQUEST - 1);
	if (branch.length > 0) {
		log("branch |", await checkPeople(branch, true));
		continue;
	}

	if (last === 0) await waitForNextRound(PRODUCER, ROUND_DAYS);
	const top = await getTopPeople(last, LAST_RANK, PEOPLE_PER_REQUEST);
	if (top.length === 0) {
		log("all ranks done");
		last = 0;
		await redis.del(SEEN);
		await saveCheckpoint(PRODUCER, last);
		continue;
	}
	const roots = await removeSeen(top.map(({ username }) => username));
	const isNewRound = last === 0;
	last = top.at(-1).ranking;
	if (roots.length > 0) log(`rank ${last} |`, await checkPeople(roots, false));
	await saveCheckpoint(PRODUCER, last);
	if (isNewRound) await saveRoundStart(PRODUCER);
}
