"use client";

import Link from "next/link";
import { BackgroundRippleEffect } from "@/components/ui/background-ripple-effect";
import { Button } from "@/components/ui/button";
import { VanishInput } from "@/components/ui/vanish-input";
import { openSearch } from "@/lib/users";

const LINKS = [
	{ href: "/ranking/1", label: "Ranking" },
	{ href: "/add", label: "Add yourself" },
];
const PLACEHOLDERS = [
	"Search by username or real name",
	"Search your crush’s name",
	"Search your college friend",
	"Search your senior",
	"Search yourself",
];

export type HeroProps = { total?: number; examples: string[] };

export const Hero = ({ total, examples }: HeroProps) => {
	const people = total ? `${(total / 1e6).toFixed(1)} million people` : "people";

	return (
		<section className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 pb-28 pt-16">
			<BackgroundRippleEffect />
			<div className="pointer-events-none relative z-10 w-full max-w-3xl text-center [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_form]:pointer-events-auto">
				<h1 className="text-4xl font-bold tracking-tight text-balance md:text-6xl">
					Find{" "}
					<span className="block md:inline">anyone</span>{" "}
					<span className="block md:inline">on LeetCode</span>
				</h1>
				<p className="mb-10 mt-5 text-base text-balance text-neutral-400 md:text-lg">
					Search {people} by username or real name.
				</p>
				<VanishInput
					placeholders={PLACEHOLDERS}
					label="Username or real name"
					buttonLabel="Search"
					onSubmit={openSearch}
				/>
				<div className="mt-6 flex min-h-8 flex-wrap items-center justify-center gap-2">
					{examples.length > 0 && <span className="text-sm text-neutral-400">Try</span>}
					{examples.map((example) => (
						<Button
							key={example}
							variant="outline"
							size="sm"
							className="cursor-pointer rounded-full bg-black font-normal"
							onClick={() => openSearch(example)}
						>
							{example}
						</Button>
					))}
				</div>
				<div className="mt-8 flex justify-center gap-6">
					{LINKS.map(({ href, label }) => (
						<Link
							key={href}
							href={href}
							className="py-2 text-sm text-neutral-300 underline underline-offset-4 hover:text-white"
						>
							{label}
						</Link>
					))}
				</div>
			</div>
		</section>
	);
};
