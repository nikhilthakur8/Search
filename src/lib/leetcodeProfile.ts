import axios from "axios";
import { getPerson, savePerson } from "./people";
import type { Profile } from "./users";

const PROFILE_QUERY = `
    query userPublicProfile($username: String!) {
  matchedUser(username: $username) {
    username
    githubUrl
    twitterUrl
    linkedinUrl
    profile {
      ranking
      userAvatar
      realName
      aboutMe
      school
      websites
      countryName
      company
      jobTitle
    }
  }
}
    `;

export async function fetchLeetcodeProfile(username: string) {
	const response = await axios.post("https://leetcode.com/graphql/", {
		query: PROFILE_QUERY,
		variables: { username },
	});

	const matchedUser = response.data?.data?.matchedUser;
	if (!matchedUser) return null;

	return {
		username: matchedUser.username,
		githubUrl: matchedUser.githubUrl,
		twitterUrl: matchedUser.twitterUrl,
		linkedinUrl: matchedUser.linkedinUrl,
		...matchedUser.profile,
	} as Profile;
}

const toId = (username: string) => username.replace(/[^a-zA-Z0-9-_]/g, "_");

export const getIndexedUser = (username: string) => getPerson(toId(username));

export const upsertIndexedUser = (profile: Profile) =>
	savePerson(toId(profile.username), profile);

export const isStale = (updatedAt?: string) =>
	!updatedAt ||
	Date.now() - new Date(updatedAt).getTime() > 30 * 24 * 60 * 60 * 1000;
