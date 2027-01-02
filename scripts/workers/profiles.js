import { askLeetCode } from "../lib/leetcode.js";
import { removeFresh, savePeople } from "../lib/people.js";

const TOP_FRESH_DAYS = 0.5;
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
	const users = usernames.map((_, index) => data[`u${index}`]);
	return {
		profiles: users
			.filter((user) => user?.profile)
			.map(({ profile, ...user }) => ({ ...user, ...profile })),
		oldSpellings: usernames.filter(
			(username, index) => users[index]?.profile && users[index].username !== username
		),
		missing: usernames.filter((_, index) => missingKeys.includes(`u${index}`)),
	};
};

const saveOlderThan = async (values, days) => {
	const unique = [...new Set(values)];
	const usernames = await removeFresh(unique, days);
	const skipped = unique.length - usernames.length;
	if (usernames.length === 0) return { saved: 0, missing: 0, skipped };
	const { profiles, missing, oldSpellings } = await getProfiles(usernames);
	await savePeople(profiles, missing, oldSpellings);
	return { saved: profiles.length, missing: missing.length, skipped };
};

export const saveProfiles = (values) => saveOlderThan(values);
export const saveTopProfiles = (values) => saveOlderThan(values, TOP_FRESH_DAYS);
