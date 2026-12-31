import { db } from "./mongo.js";

export const getQuestionsAfter = (number, count) =>
	db
		.collection("questions")
		.find({ questionFrontendId: { $gt: number } })
		.project({ _id: 0, titleSlug: 1, number: "$questionFrontendId" })
		.sort({ questionFrontendId: 1 })
		.limit(count)
		.toArray();
