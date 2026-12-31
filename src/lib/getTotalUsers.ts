import { countPeople } from "./people";

export const getTotalUsers = async () => {
	try {
		return await countPeople();
	} catch (error) {
		console.error("Failed to fetch total user count:", error);
	}
};
