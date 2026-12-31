"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { Loader2 } from "lucide-react";
import InfiniteScroll from "react-infinite-scroll-component";
import { Button } from "@/components/ui/button";
import type { User } from "@/lib/users";
import { HomeLink } from "./HomeLink";
import { SearchBar } from "./SearchBar";
import { UserCards } from "./UserCards";

const PAGE_SIZE = 30;

const Spinner = () => (
	<div role="status" className="flex justify-center py-10 text-neutral-400">
		<Loader2 className="size-6 animate-spin" />
		<span className="sr-only">Searching</span>
	</div>
);

export const Results = ({ query }: { query: string }) => {
	const [users, setUsers] = useState<User[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(0);
	const [hasMore, setHasMore] = useState(false);
	const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

	const loadPage = useCallback(
		async (nextPage: number, signal?: AbortSignal) => {
			setStatus("loading");
			try {
				const { data } = await axios.get("/api/search", {
					params: { q: query, page: nextPage, limit: PAGE_SIZE },
					signal,
				});
				setUsers((current) => (nextPage === 1 ? data.users : [...current, ...data.users]));
				setTotal(data.pagination.total);
				setHasMore(data.pagination.hasMore);
				setPage(nextPage);
				setStatus("ready");
			} catch (error) {
				if (axios.isCancel(error)) return;
				setHasMore(false);
				setStatus("failed");
			}
		},
		[query]
	);

	useEffect(() => {
		const controller = new AbortController();
		loadPage(1, controller.signal);
		return () => controller.abort();
	}, [loadPage]);

	const isEmpty = status === "ready" && users.length === 0;

	return (
		<section className="mx-auto w-full max-w-5xl flex-1 px-4 pb-8 pt-6">
			<HomeLink />
			<h1 className="sr-only">Results for {query}</h1>
			<div className="max-w-3xl">
				<SearchBar query={query} />
			</div>

			{users.length > 0 && (
				<>
					<p className="mb-3 mt-6 text-sm text-neutral-400">
						{total.toLocaleString("en-US")} {total === 1 ? "person" : "people"} found
					</p>
					<InfiniteScroll
						dataLength={users.length}
						next={() => loadPage(page + 1)}
						hasMore={hasMore}
						loader={<Spinner />}
						style={{ overflow: "visible" }}
					>
						<UserCards users={users} />
					</InfiniteScroll>
				</>
			)}

			{status === "loading" && users.length === 0 && <Spinner />}

			{isEmpty && (
				<div className="py-16 text-center">
					<h2 className="text-xl font-semibold">No one found for “{query}”</h2>
					<p className="mb-6 mt-2 text-base text-neutral-400">
						Check the spelling, or add them with their LeetCode username.
					</p>
					<Button asChild>
						<Link href="/add">Add a username</Link>
					</Button>
				</div>
			)}

			{status === "failed" && (
				<div className="py-10 text-center">
					<p className="mb-4 text-base text-neutral-400">The search didn’t load.</p>
					<Button onClick={() => loadPage(page + 1)}>Try again</Button>
				</div>
			)}
		</section>
	);
};
