import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { askLeetCode } from "../lib/leetcode.js";
import { log, sleep } from "../lib/log.js";
import { pushJobs, waitForSpace } from "../lib/queue.js";

const PRODUCER = "contests";
const ROUND = "contests-round-start";
const ROUND_EVERY = 3.5 * 24 * 60 * 60_000;
const PAGES_PER_REQUEST = 20;
const PAUSE = 20_000;
const CHINA = "CN";
const FIELDS = `{ totalUsers userPerPage rankingNodes { dataRegion user { username } } }`;

const getPages = async (firstPage) => {
	const parts = Array.from(
		{ length: PAGES_PER_REQUEST },
		(_, index) => `p${index}: globalRanking(page: ${firstPage + index}) ${FIELDS}`
	);
	const { data, errors = [] } = await askLeetCode(`query { ${parts.join("\n")} }`);
	if (errors.length > 0) log("problem with", errors.length, "pages after", firstPage);
	return Object.values(data).filter(Boolean);
};

const waitForNextRound = async () => {
	const nextRound = ((await getCheckpoint(ROUND)) ?? 0) + ROUND_EVERY;
	const wait = nextRound - Date.now();
	if (wait <= 0) return;
	log("resting, next round starts", new Date(nextRound).toISOString());
	await sleep(wait);
};

let page = (await getCheckpoint(PRODUCER)) ?? 1;
log("starting from page", page);

while (true) {
	if (page === 1) await waitForNextRound();
	await waitForSpace();
	const pages = await getPages(page);
	if (pages.length === 0) {
		await sleep(PAUSE);
		continue;
	}
	const people = pages.flatMap(({ rankingNodes }) => rankingNodes);
	const usernames = people
		.filter(({ dataRegion, user }) => dataRegion !== CHINA && user?.username)
		.map(({ user }) => user.username);

	const totalPages = Math.ceil(pages[0].totalUsers / pages[0].userPerPage);
	const isEnd = page + PAGES_PER_REQUEST > totalPages || people.length === 0;
	const nextPage = isEnd ? 1 : page + PAGES_PER_REQUEST;

	await pushJobs({ producer: PRODUCER, type: "username", values: usernames });
	await saveCheckpoint(PRODUCER, nextPage);
	if (page === 1) await saveCheckpoint(ROUND, Date.now());
	log("page", page, "of", totalPages, "| pushed", usernames.length);
	if (isEnd) log("all pages done");
	page = nextPage;
	await sleep(PAUSE);
}
