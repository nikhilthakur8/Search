import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { askSlowly, getCommenters } from "../lib/comments.js";
import { log } from "../lib/log.js";
import { getQuestionsAfter } from "../lib/questions.js";
import { pushJobs, waitForSpace } from "../lib/queue.js";
import { saveRoundStart, waitForNextRound } from "../lib/rounds.js";

const PRODUCER = "solution-comments";
const PAGE_SIZE = 1_000;
const MOST_SOLUTIONS = 3_000;
const QUEUE_LIMIT = 500;
const ROUND_DAYS = 1;

const getSolutions = async (titleSlug, orderBy) => {
	const solutions = [];
	let total = 0;
	do {
		const [page] = await askSlowly([
			`ugcArticleSolutionArticles(
				questionSlug: "${titleSlug}", orderBy: ${orderBy}, skip: ${solutions.length}, first: ${PAGE_SIZE}
			) { totalNum edges { node { author { userName } topicId topic { topLevelCommentCount } } } }`,
		]);
		if (!page?.edges.length) break;
		solutions.push(...page.edges.map(({ node }) => node));
		total = page.totalNum;
	} while (solutions.length < total);
	return solutions;
};

const getAllSolutions = async (titleSlug) => {
	const popular = await getSolutions(titleSlug, "HOT");
	if (popular.length < MOST_SOLUTIONS) return popular;
	const newest = await getSolutions(titleSlug, "MOST_RECENT");
	return [...new Map([...popular, ...newest].map((node) => [node.topicId, node])).values()];
};

const push = async (usernames) => {
	await waitForSpace(QUEUE_LIMIT);
	await pushJobs({ producer: PRODUCER, type: "username", values: usernames });
};

let last = (await getCheckpoint(PRODUCER)) ?? 0;
log("starting after question", last);

while (true) {
	if (last === 0) await waitForNextRound(PRODUCER, ROUND_DAYS);
	const [question] = await getQuestionsAfter(last, 1);
	if (!question) {
		log("all questions done");
		last = 0;
		await saveCheckpoint(PRODUCER, last);
		continue;
	}
	const solutions = await getAllSolutions(question.titleSlug);
	const writers = new Set(solutions.map(({ author }) => author?.userName).filter(Boolean));
	await push([...writers]);

	const topics = solutions
		.filter(({ topic }) => topic?.topLevelCommentCount > 0)
		.map(({ topicId, topic }) => ({ id: topicId, count: topic.topLevelCommentCount }));
	const { comments, replies, usernames } = await getCommenters(topics);
	const commenters = usernames.filter((username) => !writers.has(username));
	await push(commenters);

	const isNewRound = last === 0;
	last = question.number;
	await saveCheckpoint(PRODUCER, last);
	if (isNewRound) await saveRoundStart(PRODUCER);
	log(
		`question ${last} | solutions ${solutions.length} | comments ${comments}`,
		`| replies ${replies} | people ${writers.size + commenters.length}`
	);
}
