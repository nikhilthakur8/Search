import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { askLeetCode } from "../lib/leetcode.js";
import { log, sleep } from "../lib/log.js";
import { pushJobs, waitForSpace } from "../lib/queue.js";

const PRODUCER = "contests";
const PAUSE = 1_000;
const LOG_EVERY = 25;
const EMPTY_PAGES_AT_END = 5;
const CHINA = "CN";
const QUERY = `query ($page: Int!) {
	globalRanking(page: $page) {
		totalUsers
		userPerPage
		rankingNodes { dataRegion user { username } }
	}
}`;

let page = (await getCheckpoint(PRODUCER)) ?? 1;
let emptyPages = 0;
log("starting from page", page);

while (true) {
	await waitForSpace();
	const { data } = await askLeetCode(QUERY, { page });
	const { totalUsers, userPerPage, rankingNodes } = data.globalRanking;
	const usernames = rankingNodes
		.filter(({ dataRegion, user }) => dataRegion !== CHINA && user?.username)
		.map(({ user }) => user.username);

	const totalPages = Math.ceil(totalUsers / userPerPage);
	emptyPages = rankingNodes.length > 0 ? 0 : emptyPages + 1;
	const isLastPage = page >= totalPages || emptyPages >= EMPTY_PAGES_AT_END;
	const nextPage = isLastPage ? 1 : page + 1;

	await pushJobs({ producer: PRODUCER, type: "username", values: usernames });
	await saveCheckpoint(PRODUCER, nextPage);
	if (page % LOG_EVERY === 0) log("page", page, "of", totalPages);
	if (isLastPage) {
		log("all pages done, starting again");
		emptyPages = 0;
	}
	page = nextPage;
	await sleep(PAUSE);
}
