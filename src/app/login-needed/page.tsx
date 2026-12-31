import type { Metadata } from "next";
import Link from "next/link";
import { HomeLink } from "@/components/search/HomeLink";
import { LoginButton } from "@/components/search/LoginButton";
import { Button } from "@/components/ui/button";
import { FREE_PAGES } from "@/lib/ranking-pages";

export const metadata: Metadata = {
	title: "Log in to see all pages",
	robots: { index: false },
};

const NAME_WIDTHS = ["w-40", "w-28", "w-48", "w-36", "w-32"];

const HiddenRows = () => (
	<div
		aria-hidden="true"
		className="blur-[3px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
	>
		{NAME_WIDTHS.map((width) => (
			<div key={width} className="flex h-16 items-center gap-3">
				<div className="size-10 rounded-full bg-neutral-800" />
				<div className="flex-1 space-y-2">
					<div className={`h-3.5 rounded-full bg-neutral-700 ${width}`} />
					<div className="h-3 w-24 rounded-full bg-neutral-800" />
				</div>
				<div className="h-3.5 w-14 rounded-full bg-neutral-700" />
			</div>
		))}
	</div>
);

export default function LoginNeededPage() {
	return (
		<div className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6">
			<HomeLink />
			<HiddenRows />
			<div className="pt-4 text-center">
				<h1 className="text-xl font-semibold tracking-tight md:text-2xl">
					Log in to see everyone
				</h1>
				<p className="mx-auto mt-2 max-w-xs text-balance text-base text-neutral-400">
					The first {FREE_PAGES} pages are open to all. The rest are free with a NextLeet login.
				</p>
				<div className="mt-5 flex items-center justify-center gap-2">
					<LoginButton />
					<Button
						variant="ghost"
						className="rounded-full text-neutral-300"
						asChild
					>
						<Link href="/ranking/1" prefetch={false}>
							Back to page 1
						</Link>
					</Button>
				</div>
			</div>
		</div>
	);
}
