import { MongoClient } from "mongodb";

const client = await new MongoClient(process.env.MONGODB_URI, {
	maxPoolSize: 1,
	appName: "nextleet-search-scripts",
}).connect();

export const db = client.db();
