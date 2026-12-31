import { MongoClient } from "mongodb";

const COLLECTION = "search_checkpoints";

const client = await new MongoClient(process.env.MONGODB_URI, {
	maxPoolSize: 1,
	appName: "nextleet-search-scripts",
}).connect();
const checkpoints = client.db().collection(COLLECTION);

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
