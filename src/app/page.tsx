import { Suspense } from "react";
import { Hero } from "@/components/search/Hero";
import { SearchPage } from "@/components/search/SearchPage";
import { getExamples } from "@/lib/getExamples";
import { getTotalUsers } from "@/lib/getTotalUsers";

export default async function Home() {
	const [total, examples] = await Promise.all([getTotalUsers(), getExamples()]);
	return (
		<Suspense fallback={<Hero total={total} examples={examples} />}>
			<SearchPage total={total} examples={examples} />
		</Suspense>
	);
}

export const revalidate = 1800;
