import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { askInGroups, askSlowly } from "../lib/comments.js";
import { log } from "../lib/log.js";
import { getPeopleByRank, removeKnown } from "../lib/people.js";
import { pushSlowly, redis } from "../lib/queue.js";
import { saveRoundStart, waitForNextRound } from "../lib/rounds.js";

const PRODUCER = "followers";
const STACK = "leetsearch:followers:stack";
const SEEN = "leetsearch:followers:seen";
const START = { ranking: 0, id: "" };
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

const checkPeople = async (branch, roots) => {
	const usernames = [...branch, ...roots];
	const found = await getConnections(usernames);
	const unknown = await removeKnown(found);
	await pushSlowly({ producer: PRODUCER, type: "username", values: unknown });

	const next = (await removeSeen(unknown)).filter((username) => !usernames.includes(username));
	const transaction = redis.multi().ltrim(STACK, branch.length, -1);
	if (next.length > 0) transaction.sadd(SEEN, ...next).lpush(STACK, ...next);
	transaction.llen(STACK);
	const results = await transaction.exec();
	const failed = results.find(([error]) => error);
	if (failed) throw failed[0];
	return `checked ${usernames.length} | people ${found.length} | new ${unknown.length} | left ${results.at(-1)[1]}`;
};

let last = (await getCheckpoint(PRODUCER)) ?? START;
log("starting after rank", last.ranking);

while (true) {
	const branch = await redis.lrange(STACK, 0, PEOPLE_PER_REQUEST - 1);
	const isNewRound = last.ranking === 0;
	if (isNewRound && branch.length === 0) await waitForNextRound(PRODUCER, ROUND_DAYS);

	const room = PEOPLE_PER_REQUEST - branch.length;
	const people = room > 0 ? await getPeopleByRank(last, room) : [];
	if (branch.length + people.length === 0) {
		log("all ranks done");
		last = START;
		await redis.del(SEEN);
		await saveCheckpoint(PRODUCER, last);
		continue;
	}

	const roots = await removeSeen(people.map(({ username }) => username));
	const { ranking, id } = people.at(-1) ?? last;
	if (branch.length + roots.length > 0) log(`rank ${ranking} |`, await checkPeople(branch, roots));
	if (people.length === 0) continue;
	last = { ranking, id };
	await saveCheckpoint(PRODUCER, last);
	if (isNewRound) await saveRoundStart(PRODUCER);
}
