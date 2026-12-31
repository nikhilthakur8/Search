import { db } from "./mongo.js";

const COLLECTION = "search_checkpoints";

const checkpoints = db.collection(COLLECTION);

export const getCheckpoint = async (producer) => {
	const checkpoint = await checkpoints.findOne({ _id: producer });
	return checkpoint?.value;
};

export const saveCheckpoint = (producer, value) =>
	checkpoints.updateOne(
		{ _id: producer },
		{ $set: { value, updatedAt: new Date() } },
		{ upsert: true }
	);
