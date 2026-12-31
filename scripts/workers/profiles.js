import { askLeetCode } from "../lib/leetcode.js";
import { savePeople } from "../lib/people.js";

const FIELDS = `{
	username githubUrl twitterUrl linkedinUrl
	profile {
		ranking userAvatar realName aboutMe school websites countryName company jobTitle
	}
}`;

const getProfiles = async (usernames) => {
	const parts = usernames.map(
		(username, index) => `u${index}: matchedUser(username: ${JSON.stringify(username)}) ${FIELDS}`
	);
	const { data, errors = [] } = await askLeetCode(`query { ${parts.join("\n")} }`);
	const missingKeys = errors
		.filter(({ message }) => message?.includes("does not exist"))
		.map(({ path }) => path?.[0]);
	return {
		profiles: usernames
			.map((_, index) => data[`u${index}`])
			.filter((user) => user?.profile)
			.map(({ profile, ...user }) => ({ ...user, ...profile })),
		missing: usernames.filter((_, index) => missingKeys.includes(`u${index}`)),
	};
};

export const saveProfiles = async (values) => {
	const { profiles, missing } = await getProfiles([...new Set(values)]);
	await savePeople(profiles, missing);
	return { saved: profiles.length, missing: missing.length };
};
