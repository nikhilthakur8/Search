"use client";

import { useSearchParams } from "next/navigation";
import { Hero, type HeroProps } from "./Hero";
import { Results } from "./Results";

export const SearchPage = (props: HeroProps) => {
	const query = useSearchParams().get("q")?.trim();
	return query ? <Results key={query} query={query} /> : <Hero {...props} />;
};
