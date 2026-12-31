"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { HomeLink } from "@/components/search/HomeLink";
import { UserTable } from "@/components/search/UserTable";
import { VanishInput } from "@/components/ui/vanish-input";
import type { User } from "@/lib/users";

const PLACEHOLDERS = ["LeetCode username"];

export default function AddPage() {
	const [added, setAdded] = useState<User[]>([]);
	const [isAdding, setIsAdding] = useState(false);

	const addUser = async (username: string) => {
		setIsAdding(true);
		try {
			const { data } = await axios.post("/api/add-me", { username });
			setAdded((current) => [
				data.profile,
				...current.filter((user) => user.username !== data.profile.username),
			]);
			toast.success(`${data.profile.username} is added`);
		} catch (error) {
			const isMissing = axios.isAxiosError(error) && error.response?.status === 404;
			toast.error(
				isMissing
					? `LeetCode has no user called ${username}`
					: `${username} wasn’t added. Try again.`
			);
		} finally {
			setIsAdding(false);
		}
	};

	return (
		<section className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6">
			<HomeLink />
			<h1 className="mt-10 text-center text-3xl font-bold tracking-tight md:text-4xl">
				Add yourself to search
			</h1>
			<p className="mb-8 mt-4 text-center text-base text-neutral-400 md:text-lg">
				Already here? Adding again updates your details.
			</p>
			<VanishInput
				placeholders={PLACEHOLDERS}
				label="LeetCode username"
				buttonLabel="Add"
				disabled={isAdding}
				onSubmit={addUser}
			/>
			<p role="status" className="mt-4 h-5 text-center text-sm text-neutral-400">
				{isAdding && "Getting the profile from LeetCode"}
			</p>
			{added.length > 0 && (
				<div className="mt-6">
					<UserTable users={added} />
				</div>
			)}
		</section>
	);
}
