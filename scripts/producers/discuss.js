import { askSlowly, getCommenters } from "../lib/comments.js";
import { log, sleep } from "../lib/log.js";
import { pushSlowly } from "../lib/queue.js";

const PRODUCER = "discuss";
const PAGE_SIZE = 200;
const ORDERS = ["MOST_RECENT", "HOT"];
const ROUND_EVERY = 24 * 60 * 60_000;

const getPosts = async (orderBy, skip) => {
	const [page] = await askSlowly([
		`ugcArticleDiscussionArticles(
			orderBy: ${orderBy}, keywords: [""], tagSlugs: [], skip: ${skip}, first: ${PAGE_SIZE}
		) { edges { node { author { userName } topicId topic { topLevelCommentCount } } } }`,
	]);
	return page?.edges.map(({ node }) => node) ?? [];
};

while (true) {
	const startedAt = Date.now();
	const seen = new Set();
	log("reading discuss posts");

	for (const orderBy of ORDERS) {
		for (let skip = 0; ; skip += PAGE_SIZE) {
			const posts = await getPosts(orderBy, skip);
			if (posts.length === 0) break;
			const newPosts = posts.filter(({ topicId }) => !seen.has(topicId));
			newPosts.forEach(({ topicId }) => seen.add(topicId));

			const topics = newPosts
				.filter(({ topic }) => topic?.topLevelCommentCount > 0)
				.map(({ topicId, topic }) => ({ id: topicId, count: topic.topLevelCommentCount }));
			const { comments, replies, usernames } = await getCommenters(topics);
			const writers = newPosts.map(({ author }) => author?.userName).filter(Boolean);
			const people = [...new Set([...writers, ...usernames])];

			await pushSlowly({ producer: PRODUCER, type: "username", values: people });
			log(
				`${orderBy} ${skip + posts.length} | new posts ${newPosts.length}`,
				`| comments ${comments} | replies ${replies} | people ${people.length}`
			);
		}
	}
	const nextRound = startedAt + ROUND_EVERY;
	log("done, next round starts", new Date(nextRound).toISOString());
	await sleep(Math.max(0, nextRound - Date.now()));
}
