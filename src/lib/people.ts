import { runQuery } from "./oracle";
import type { Profile, User } from "./users";

export type StoredProfile = Profile & { id: string; updatedAt?: string };

const LAST_RANK = 5_000_000;
const TOP_RANK = 20_000;
const LIST_COLUMNS = `p.id "id", p.username "username", p.real_name "realName",
	p.user_avatar "userAvatar", p.ranking "ranking", p.country_name "countryName",
	p.school "school", p.company "company", p.job_title "jobTitle"`;
const IS_RANKED = `ranking between 1 and ${LAST_RANK}`;

const getWords = (text: string) => text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const startsWith = (word: string) => (word.length > 1 ? `${word}%` : `{${word}}`);
const soundsLike = (word: string) => (word.length > 2 ? `fuzzy({${word}}, 60, 50)` : `{${word}}`);

const getExactQuery = (words: string[]) => {
	const allWords = words
		.map((word, index) => (index === words.length - 1 ? startsWith(word) : `{${word}}`))
		.join(" and ");
	return words.length > 1 ? `(${allWords}) or ${startsWith(words.join(""))}` : allWords;
};

const highlight = (text: string | undefined, words: string[]) =>
	text?.replace(new RegExp(words.join("|"), "giu"), "<mark>$&</mark>");

type Search = { text: string; offset: number; limit: number };

const findPeople = (query: string, { text, offset, limit }: Search) =>
	runQuery<User & { total: number }>(
		`select ${LIST_COLUMNS}, count(*) over () "total"
		from people p
		where contains(p.search_text, :query) > 0
		order by
			case when lower(p.username) = lower(:text) then 0
				when lower(p.real_name) = lower(:text) then 1
				else 2 end,
			nullif(p.ranking, 0) nulls last, p.id
		offset :offset rows fetch next :limit rows only`,
		{ query, text, offset, limit }
	);

export const searchPeople = async (search: Search) => {
	const words = getWords(search.text);
	if (words.length === 0) return { users: [], total: 0 };

	let people = await findPeople(getExactQuery(words), search);
	if (people.length === 0)
		people = await findPeople(words.map(soundsLike).join(" and "), search);

	const total = people[0]?.total ?? 0;
	const users = people.map((user) => ({
		...user,
		highlights: (["username", "realName"] as const)
			.filter((path) => user[path])
			.map((path) => ({
				path,
				texts: [{ value: highlight(user[path], [words.join(""), ...words])! }],
			})),
	}));
	return { users, total };
};

export const getRankedPeople = (offset: number, limit: number, country?: string) =>
	runQuery<User>(
		`select ${LIST_COLUMNS}
		from (
			select rowid row_id from people
			where ${IS_RANKED} ${country ? "and country_name = :country" : ""}
			order by ranking, id
			offset :offset rows fetch next :limit rows only
		) page
		join people p on p.rowid = page.row_id
		order by p.ranking, p.id`,
		{ offset, limit, ...(country && { country }) }
	);

export const getRandomPeople = async (limit: number) => {
	const people = await runQuery<{ username: string }>(
		`select username "username" from people
		where ranking between 1 and ${TOP_RANK} and real_name is not null and length(username) <= 15
		order by dbms_random.value
		fetch first :limit rows only`,
		{ limit }
	);
	return people.map(({ username }) => username);
};

export const countPeople = async () => {
	const [{ count }] = await runQuery<{ count: number }>(`select count(*) "count" from people`);
	return count;
};

export const countLastMinute = async () => {
	const [counts] = await runQuery<{ updatedLastMinute: number; newLastMinute: number }>(
		`select count(*) "updatedLastMinute",
			count(case when created_at > sys_extract_utc(systimestamp) - interval '1' minute then 1 end) "newLastMinute"
		from people
		where updated_at > sys_extract_utc(systimestamp) - interval '1' minute`
	);
	return counts;
};

export const getPerson = async (id: string) => {
	const [person] = await runQuery<StoredProfile & { websitesJson?: string }>(
		`select ${LIST_COLUMNS},
			p.about_me "aboutMe", p.github_url "githubUrl", p.twitter_url "twitterUrl",
			p.linkedin_url "linkedinUrl", p.websites "websitesJson",
			to_char(p.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') "updatedAt"
		from people p where lower(p.id) = lower(:id)`,
		{ id }
	);
	if (!person) return null;
	const { websitesJson, ...profile } = person;
	return { ...profile, websites: websitesJson ? (JSON.parse(websitesJson) as string[]) : [] };
};

export const savePerson = async (id: string, profile: Profile) => {
	await runQuery(
		`merge into people p using (select :id id from dual) incoming
		on (lower(p.id) = lower(incoming.id))
		when matched then update set
			username = :username, real_name = :realName, user_avatar = :userAvatar,
			ranking = :ranking, country_name = :countryName, company = :company, school = :school,
			job_title = :jobTitle, about_me = :aboutMe, github_url = :githubUrl,
			twitter_url = :twitterUrl, linkedin_url = :linkedinUrl, websites = :websites,
			updated_at = sys_extract_utc(systimestamp), search_text = :searchText
		when not matched then insert (
			id, username, real_name, user_avatar, ranking, country_name, company, school, job_title,
			about_me, github_url, twitter_url, linkedin_url, websites, created_at, updated_at, search_text
		) values (
			:id, :username, :realName, :userAvatar, :ranking, :countryName, :company, :school, :jobTitle,
			:aboutMe, :githubUrl, :twitterUrl, :linkedinUrl, :websites,
			sys_extract_utc(systimestamp), sys_extract_utc(systimestamp), :searchText
		)`,
		{
			id,
			username: profile.username,
			realName: profile.realName ?? null,
			userAvatar: profile.userAvatar ?? null,
			ranking: profile.ranking ?? null,
			countryName: profile.countryName ?? null,
			company: profile.company ?? null,
			school: profile.school ?? null,
			jobTitle: profile.jobTitle ?? null,
			aboutMe: profile.aboutMe ?? null,
			githubUrl: profile.githubUrl ?? null,
			twitterUrl: profile.twitterUrl ?? null,
			linkedinUrl: profile.linkedinUrl ?? null,
			websites: profile.websites?.length ? JSON.stringify(profile.websites) : null,
			searchText: `${profile.username} ${profile.realName ?? ""}`,
		}
	);
	return { ...profile, id };
};
