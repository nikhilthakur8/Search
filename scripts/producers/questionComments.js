import { getCheckpoint, saveCheckpoint } from "../lib/checkpoint.js";
import { askSlowly, getCommenters } from "../lib/comments.js";
import { log } from "../lib/log.js";
import { getQuestionsAfter } from "../lib/questions.js";
import { pushJobs, waitForSpace } from "../lib/queue.js";
import { saveRoundStart, waitForNextRound } from "../lib/rounds.js";

const PRODUCER = "question-comments";
const QUESTIONS_AT_ONCE = 20;
const QUEUE_LIMIT = 500;
const ROUND_DAYS = 1;

const getTopics = async (questions) => {
	const topics = await askSlowly(
		questions.map(
			({ titleSlug }) =>
				`questionDiscussionTopic(questionSlug: "${titleSlug}") { id topLevelCommentCount }`
		)
	);
	return topics
		.filter(Boolean)
		.map(({ id, topLevelCommentCount }) => ({ id, count: topLevelCommentCount }));
};

let last = (await getCheckpoint(PRODUCER)) ?? 0;
log("starting after question", last);

while (true) {
	if (last === 0) await waitForNextRound(PRODUCER, ROUND_DAYS);
	const questions = await getQuestionsAfter(last, QUESTIONS_AT_ONCE);
	if (questions.length === 0) {
		log("all questions done");
		last = 0;
		await saveCheckpoint(PRODUCER, last);
		continue;
	}
	const { comments, replies, usernames } = await getCommenters(await getTopics(questions));
	await waitForSpace(QUEUE_LIMIT);
	await pushJobs({ producer: PRODUCER, type: "username", values: usernames });
	const isNewRound = last === 0;
	last = questions.at(-1).number;
	await saveCheckpoint(PRODUCER, last);
	if (isNewRound) await saveRoundStart(PRODUCER);
	log("question", last, "| comments", comments, "| replies", replies, "| people", usernames.length);
}
