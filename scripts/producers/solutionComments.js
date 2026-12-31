import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { askInGroups, askSlowly, getCommenters } from "../lib/comments.js";
import { log } from "../lib/log.js";
import { getQuestionsAfter } from "../lib/questions.js";
import { pushSlowly } from "../lib/queue.js";
import { saveRoundStart, waitForNextRound } from "../lib/rounds.js";

const PRODUCER = "solution-comments";
const PAGE_SIZE = 1_000;
const MOST_SOLUTIONS = 3_000;
const ROUND_DAYS = 1;
const NODE = "node { author { userName } topicId topic { topLevelCommentCount } }";

const getSolutions = async (titleSlug, orderBy) => {
	const solutions = [];
	let total = 0;
	do {
		const [page] = await askSlowly([
			`ugcArticleSolutionArticles(
				questionSlug: "${titleSlug}", orderBy: ${orderBy}, skip: ${solutions.length}, first: ${PAGE_SIZE}
			) { totalNum edges { ${NODE} } }`,
		]);
		if (!page?.edges.length) break;
		solutions.push(...page.edges.map(({ node }) => node));
		total = page.totalNum;
	} while (solutions.length < total);
	return solutions;
};

const toLanguagePages = (titleSlug, { slug, count }) => {
	const size = Math.min(count, MOST_SOLUTIONS);
	const orders = count > MOST_SOLUTIONS ? ["HOT", "MOST_RECENT"] : ["HOT"];
	return orders.flatMap((orderBy) =>
		Array.from({ length: Math.ceil(size / PAGE_SIZE) }, (_, index) => ({
			size: Math.min(PAGE_SIZE, size - index * PAGE_SIZE),
			part: `ugcArticleSolutionArticles(
				questionSlug: "${titleSlug}", orderBy: ${orderBy}, tagSlugs: ["${slug}"],
				skip: ${index * PAGE_SIZE}, first: ${PAGE_SIZE}
			) { edges { ${NODE} } }`,
		}))
	);
};

const getSolutionsByLanguage = async (titleSlug) => {
	const [tags] = await askSlowly([
		`ugcArticleSolutionTags(questionSlug: "${titleSlug}") { languageTags { slug count } }`,
	]);
	const languages = tags?.languageTags ?? [];
	const pages = await askInGroups(languages.flatMap((tag) => toLanguagePages(titleSlug, tag)));
	return pages.flatMap(({ edges }) => edges.map(({ node }) => node));
};

const getAllSolutions = async (titleSlug) => {
	const popular = await getSolutions(titleSlug, "HOT");
	if (popular.length < MOST_SOLUTIONS) return popular;
	const newest = await getSolutions(titleSlug, "MOST_RECENT");
	const byLanguage = await getSolutionsByLanguage(titleSlug);
	const all = [...popular, ...newest, ...byLanguage];
	return [...new Map(all.map((node) => [node.topicId, node])).values()];
};

const push = (usernames) =>
	pushSlowly({ producer: PRODUCER, type: "username", values: usernames });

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
