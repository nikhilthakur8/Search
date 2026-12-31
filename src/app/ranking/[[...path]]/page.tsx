import { Metadata } from "next";
import { notFound } from "next/navigation";
import { CountrySelect } from "@/components/search/CountrySelect";
import { HomeLink } from "@/components/search/HomeLink";
import { RankingPagination } from "@/components/search/RankingPagination";
import { UserTable } from "@/components/search/UserTable";
import { getRanking } from "@/lib/ranking";

interface PageProps {
	params: Promise<{ path?: string[] }>;
}

const loadRanking = async (params: PageProps["params"]) => {
	const { path = [] } = await params;
	return (await getRanking(path.join("/"))) ?? notFound();
};

export const revalidate = 86400;
export const generateStaticParams = () => [];

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => {
	const { country } = await loadRanking(params);
	if (!country)
		return {
			title: "LeetCode Ranking · Search LeetCode Users",
			description: "The top LeetCode users in rank order.",
		};
	return {
		title: `Top LeetCode users in ${country.name}`,
		description: `The best ranked LeetCode users from ${country.name}, in rank order.`,
	};
};

export default async function RankingPage({ params }: PageProps) {
	const { users, page, totalPages, offset, country } = await loadRanking(params);

	return (
		<div className="mx-auto w-full max-w-3xl flex-1 px-4 pb-10 pt-6">
			<HomeLink />
			<h1 className="text-3xl font-bold tracking-tight md:text-4xl">
				{country ? `Top LeetCode users in ${country.name}` : "LeetCode ranking"}
			</h1>
			{country && (
				<p className="mt-3 text-base text-neutral-400">
					{country.people.toLocaleString("en-US")} ranked people share this country on their
					profile.
				</p>
			)}
			<div className="mb-6 mt-5">
				<CountrySelect selected={country?.slug} />
			</div>

			<UserTable users={users} firstPlace={country && offset + 1} />
			<RankingPagination
				basePath={country ? `/ranking/${country.slug}` : "/ranking"}
				currentPage={page}
				totalPages={totalPages}
			/>
		</div>
	);
}
