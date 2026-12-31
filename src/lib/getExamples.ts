import { getRandomPeople } from "./people";

const EXAMPLE_COUNT = 4;

export const getExamples = async () => {
	try {
		return await getRandomPeople(EXAMPLE_COUNT);
	} catch (error) {
		console.error("Failed to fetch example people:", error);
		return [];
	}
};
