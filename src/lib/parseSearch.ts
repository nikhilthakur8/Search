// The database condition for each filter, add a line here to support a new one
export const FILTERS = {
	username: "lower(p.id) = lower(:username)",
	name: "lower(p.real_name) = lower(:name)",
	// substr skips "https://github.com/" and "https://linkedin.com/in/", so only the username is compared
	github: "lower(substr(p.github_url, 20, 100)) = lower(:github)",
	linkedin: "lower(substr(p.linkedin_url, 25, 200)) = lower(:linkedin)",
};
export type Filters = Partial<Record<keyof typeof FILTERS, string>>;

// Matches filter:value and filter:"two words"
const FILTER = new RegExp(`(?<!\\S)(${Object.keys(FILTERS).join("|")}):\\s*("[^"]*"|\\S+)`, "gi");

// Keeps only the username when a full GitHub or LinkedIn link is pasted
const removeLink = (value: string) =>
	value.replace(/^.*(github\.com|linkedin\.com\/in)\/([^/?#]+).*$/i, "$2");

// "thakur username:rahul123" gives name "thakur" and filters { username: "rahul123" }
export const parseSearch = (text: string) => {
	const filters: Filters = {};
	for (const [, key, value] of text.matchAll(FILTER))
		filters[key.toLowerCase() as keyof Filters] = removeLink(value.replaceAll('"', "").trim());
	return { name: text.replace(FILTER, " ").trim(), filters };
};
