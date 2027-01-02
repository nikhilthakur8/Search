import oracledb from "oracledb";
import { log } from "./log.js";

const FRESH_DAYS = 7;
const TEXT_LIMITS = {
	username: 200, realName: 400, userAvatar: 1000, countryName: 200, company: 1000,
	school: 1000, jobTitle: 1000, aboutMe: 16000, githubUrl: 2000, twitterUrl: 2000,
	linkedinUrl: 2000, websites: 16000, searchText: 700,
};
const BYTES_PER_LETTER = 4;
const LONGEST_TEXT = 32767;

const FIND_FRESH = `select lower(id) from people
	where lower(id) in (select column_value from json_table(:ids, '$[*]' columns (column_value varchar2(800) path '$')))
	and greatest(nvl(updated_at, date '2000-01-01'), nvl(missing_at, date '2000-01-01'))
		> sys_extract_utc(systimestamp) - :days`;
const FIND_KNOWN = `select lower(id) from people
	where lower(id) in (select column_value from json_table(:ids, '$[*]' columns (column_value varchar2(800) path '$')))`;
const FIND_SAME_RANK = `select /*+ index(people people_ranking) */ username, ranking, id from people
	where ranking = :ranking and id > :id
	order by id
	fetch first :count rows only`;
const FIND_NEXT_RANKS = `select /*+ index(people people_ranking) */ username, ranking, id from people
	where ranking > :ranking
	order by ranking, id
	fetch first :count rows only`;
const KNOWN_BATCH = 200;
const TIME_FORMAT = "'YYYY-MM-DD HH24:MI:SS.FF6'";
const FIND_OLD = `select /*+ index(people people_updated) */ username, to_char(updated_at, ${TIME_FORMAT}) from people
	where updated_at > to_timestamp(:after, ${TIME_FORMAT})
	and updated_at < sys_extract_utc(systimestamp) - ${FRESH_DAYS}
	and missing_at is null
	order by updated_at
	fetch first :count rows with ties`;
const FIND_COMMON_WORDS = `select word from (
		select lower(regexp_substr(real_name, '^[A-Za-z]{3,15}')) word from people where real_name is not null
		union all
		select lower(regexp_substr(username, '^[A-Za-z]{3,15}')) from people
	)
	where word is not null
	group by word
	having count(*) >= 40
	order by count(*) desc, word`;
const FIND_COMMON_NAMES = `select name, count(*) from (
		select lower(regexp_substr(real_name, '^[A-Za-z]{3,15} +[A-Za-z]{3,15} *$')) name
		from people where real_name like '% %'
	)
	where name is not null
	group by name
	having count(*) >= 3
	order by count(*) desc, name`;
const SAVE = `merge into people p using (select :id id from dual) incoming
	on (lower(p.id) = lower(incoming.id))
	when matched then update set
		username = :username, real_name = :realName, user_avatar = :userAvatar, ranking = :ranking,
		country_name = :countryName, company = :company, school = :school, job_title = :jobTitle,
		about_me = :aboutMe, github_url = :githubUrl, twitter_url = :twitterUrl,
		linkedin_url = :linkedinUrl, websites = :websites, missing_at = null,
		updated_at = sys_extract_utc(systimestamp)
	when not matched then insert (
		id, username, real_name, user_avatar, ranking, country_name, company, school, job_title,
		about_me, github_url, twitter_url, linkedin_url, websites, created_at, updated_at, search_text
	) values (
		:id, :username, :realName, :userAvatar, :ranking, :countryName, :company, :school, :jobTitle,
		:aboutMe, :githubUrl, :twitterUrl, :linkedinUrl, :websites,
		sys_extract_utc(systimestamp), sys_extract_utc(systimestamp), :searchText
	)`;
const SAVE_SEARCH_TEXT = `update people set id = :id, search_text = :searchText
	where lower(id) = lower(:id) and (id <> :id or search_text is null or search_text <> :searchText)`;
const DELETE_PERSON = `delete from people where lower(id) = lower(:id)`;
const MARK_MISSING = `update people set missing_at = sys_extract_utc(systimestamp), ranking = null
	where lower(id) = lower(:id)`;

const text = (limit) => ({
	type: oracledb.STRING,
	maxSize: Math.min(limit * BYTES_PER_LETTER, LONGEST_TEXT),
});
const ID = text(200);
const SAVE_BINDS = {
	id: ID,
	ranking: { type: oracledb.NUMBER },
	...Object.fromEntries(Object.entries(TEXT_LIMITS).map(([key, limit]) => [key, text(limit)])),
};

const pool = await oracledb.createPool({
	user: process.env.ORACLE_USER,
	password: process.env.ORACLE_PASSWORD,
	connectString: process.env.ORACLE_CONNECT_STRING,
	poolMin: 0,
	poolMax: 1,
});

const withConnection = async (run) => {
	const connection = await pool.getConnection();
	try {
		return await run(connection);
	} finally {
		await connection.close();
	}
};

const toKey = (username) => username.toLowerCase();

const toRow = ({ websites, ranking, ...profile }) => {
	const values = {
		...profile,
		websites: websites?.length ? JSON.stringify(websites) : null,
		searchText: `${profile.username} ${profile.realName ?? ""}`,
	};
	const texts = Object.entries(TEXT_LIMITS).map(([key, limit]) => [
		key,
		values[key]?.replaceAll("\0", "").slice(0, limit) || null,
	]);
	const row = Object.fromEntries(texts);
	return { id: row.username, ranking: ranking ?? null, ...row };
};

export const removeFresh = (usernames, days = FRESH_DAYS) =>
	withConnection(async (connection) => {
		const ids = JSON.stringify(usernames.map(toKey));
		const { rows } = await connection.execute(FIND_FRESH, { ids, days });
		const fresh = new Set(rows.map(([id]) => id));
		return usernames.filter((username) => !fresh.has(toKey(username)));
	});

export const removeKnown = (usernames) =>
	withConnection(async (connection) => {
		const known = new Set();
		for (let start = 0; start < usernames.length; start += KNOWN_BATCH) {
			const ids = JSON.stringify(usernames.slice(start, start + KNOWN_BATCH).map(toKey));
			const { rows } = await connection.execute(FIND_KNOWN, { ids }, { maxRows: 0 });
			rows.forEach(([id]) => known.add(id));
		}
		return usernames.filter((username) => !known.has(toKey(username)));
	});

export const getPeopleByRank = ({ ranking, id }, count) =>
	withConnection(async (connection) => {
		const { rows } = await connection.execute(FIND_SAME_RANK, { ranking, id, count });
		if (rows.length < count) {
			const next = await connection.execute(FIND_NEXT_RANKS, { ranking, count: count - rows.length });
			rows.push(...next.rows);
		}
		return rows.map(([username, ranking, id]) => ({ username, ranking, id }));
	});

export const getOldPeople = (after, count) =>
	withConnection(async (connection) => {
		const { rows } = await connection.execute(FIND_OLD, { after, count }, { maxRows: 0 });
		return rows.map(([username, updatedAt]) => ({ username, updatedAt }));
	});

export const savePeople = (profiles, missing, oldSpellings) =>
	withConnection(async (connection) => {
		if (profiles.length > 0) {
			const rows = profiles.map(toRow);
			const { batchErrors = [] } = await connection.executeMany(SAVE, rows, {
				bindDefs: SAVE_BINDS,
				batchErrors: true,
			});
			batchErrors.forEach(({ offset, message }) =>
				log("not saved:", rows[offset].username, message)
			);
			await connection.executeMany(
				SAVE_SEARCH_TEXT,
				rows.map(({ id, searchText }) => ({ id, searchText })),
				{ bindDefs: { id: ID, searchText: SAVE_BINDS.searchText } }
			);
			const saved = new Set(rows.map(({ id }) => toKey(id)));
			const oldIds = oldSpellings.filter((username) => !saved.has(toKey(username)));
			if (oldIds.length > 0 && batchErrors.length === 0)
				await connection.executeMany(DELETE_PERSON, oldIds.map((id) => ({ id })), { bindDefs: { id: ID } });
		}
		if (missing.length > 0)
			await connection.executeMany(
				MARK_MISSING,
				missing.map((id) => ({ id })),
				{ bindDefs: { id: ID } }
			);
		await connection.commit();
	});

export const getSearchWords = () =>
	withConnection(async (connection) => {
		const common = await connection.execute(FIND_COMMON_WORDS, {}, { maxRows: 0 });
		const names = await connection.execute(FIND_COMMON_NAMES, {}, { maxRows: 0 });
		const lastNames = {};
		const fullNames = names.rows.map(([name, count]) => {
			const [first, last] = name.trim().split(/ +/);
			lastNames[last] = (lastNames[last] ?? 0) + count;
			return first + last;
		});
		const byCount = Object.entries(lastNames).sort(([, a], [, b]) => b - a).map(([last]) => last);
		return [...new Set([...common.rows.map(([word]) => word), ...byCount, ...fullNames])];
	});
