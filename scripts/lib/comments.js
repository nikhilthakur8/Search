import { askLeetCode } from "./leetcode.js";
import { sleep } from "./log.js";

const PAUSE = 5_000;
const PAGE_SIZE = 500;
const MOST_COMMENTS = 1_000;
const MOST_PARTS = 60;
const AUTHOR = "post { author { username } }";

const group = (items) => {
	const groups = [];
	let size = 0;
	items.forEach((item) => {
		const current = groups.at(-1);
		if (!current || current.length >= MOST_PARTS || size + item.size > MOST_COMMENTS) {
			groups.push([item]);
			size = item.size;
		} else {
			current.push(item);
			size += item.size;
		}
	});
	return groups;
};

export const askSlowly = async (parts) => {
	const { data } = await askLeetCode(
		`query { ${parts.map((part, index) => `p${index}: ${part}`).join("\n")} }`
	);
	await sleep(PAUSE);
	return parts.map((_, index) => data[`p${index}`]);
};

export const askInGroups = async (items) => {
	const results = [];
	for (const parts of group(items)) results.push(...(await askSlowly(parts.map(({ part }) => part))));
	return results.filter(Boolean);
};

const toPages = ({ id, count }) =>
	Array.from({ length: Math.ceil(count / PAGE_SIZE) }, (_, index) => ({
		size: Math.min(PAGE_SIZE, count - index * PAGE_SIZE),
		part: `topicComments(topicId: ${id}, orderBy: "newest_to_oldest", pageNo: ${index + 1}, numPerPage: ${PAGE_SIZE}) {
			data { id numChildren ${AUTHOR} }
		}`,
	}));

const toReplies = ({ id, numChildren }) => ({
	size: numChildren,
	part: `commentReplyConnection(commentId: "${id}", first: ${PAGE_SIZE}) { edges { node { ${AUTHOR} } } }`,
});

export const getCommenters = async (topics) => {
	const pages = await askInGroups(topics.flatMap(toPages));
	const comments = pages.flatMap(({ data }) => data ?? []);
	const parents = comments.filter(({ numChildren }) => numChildren > 0);
	const replies = (await askInGroups(parents.map(toReplies)))
		.flatMap(({ edges }) => edges ?? [])
		.map(({ node }) => node);
	const usernames = [...comments, ...replies].map(({ post }) => post?.author?.username);
	return {
		comments: comments.length,
		replies: replies.length,
		usernames: [...new Set(usernames.filter(Boolean))],
	};
};
