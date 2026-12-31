import { cache } from "react";
import { COUNTRIES, RANKED_PEOPLE } from "./countries";
import { getRankedPeople } from "./people";
import { PAGE_SIZE } from "./ranking-pages";

const isPageNumber = (text: string) => /^[1-9]\d*$/.test(text);

export const getRanking = cache(async (address: string) => {
	const path = address.split("/").filter(Boolean);
	const slug = path[0] && !isPageNumber(path[0]) ? decodeURIComponent(path[0]) : undefined;
	const [pageText = "1", ...rest] = slug ? path.slice(1) : path;
	if (rest.length > 0 || !isPageNumber(pageText)) return null;

	const page = Number(pageText);
	const country = COUNTRIES.find((option) => option.slug === slug);
	if (slug && !country) return null;

	const totalPages = Math.ceil((country?.people ?? RANKED_PEOPLE) / PAGE_SIZE);
	if (page > totalPages) return null;

	const offset = (page - 1) * PAGE_SIZE;
	const users = await getRankedPeople(offset, PAGE_SIZE, country?.name);
	return users.length > 0 ? { users, page, totalPages, offset, country } : null;
});
