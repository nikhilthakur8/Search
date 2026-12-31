export type User = {
	id?: string;
	username: string;
	realName?: string;
	userAvatar?: string;
	ranking?: number;
	countryName?: string;
	school?: string | null;
	company?: string | null;
	jobTitle?: string | null;
	highlights?: { path: string; texts: { value: string }[] }[];
};

export type Profile = User & {
	aboutMe?: string | null;
	githubUrl?: string | null;
	twitterUrl?: string | null;
	linkedinUrl?: string | null;
	websites?: string[] | null;
};

export type Country = { name: string; slug: string; people: number };

export const NEXTLEET_URL = "https://nextleet.com";
export const LOGIN_URL =
	process.env.NODE_ENV === "development"
		? "http://localhost:5173/login"
		: `${NEXTLEET_URL}/login`;
export const DEFAULT_AVATAR = "https://assets.leetcode.com/users/default_avatar.jpg";

export const getWork = ({ jobTitle, company }: User) =>
	[jobTitle, company].filter(Boolean).join(" at ");

const LAST_EXACT_RANK = 5_000_000;

export const openSearch = (query: string) =>
	window.history.pushState(null, "", `/?q=${encodeURIComponent(query)}`);
export const formatRank = (ranking?: number) => {
	if (!ranking) return "No rank";
	return ranking > LAST_EXACT_RANK ? "5,000,000+" : ranking.toLocaleString("en-US");
};
