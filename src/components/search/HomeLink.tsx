import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export const HomeLink = () => (
	<Button variant="ghost" size="sm" className="-ml-2 mb-4 text-neutral-400" asChild>
		<Link href="/">
			<ArrowLeft /> Home
		</Link>
	</Button>
);
