"use client";

import { Button } from "@/components/ui/button";

export default function RankingError() {
	return (
		<div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
			<p className="text-base text-neutral-400">The ranking didn’t load.</p>
			<Button onClick={() => window.location.reload()}>Try again</Button>
		</div>
	);
}
