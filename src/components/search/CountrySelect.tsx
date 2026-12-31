"use client";

import { useRouter } from "next/navigation";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { COUNTRIES } from "@/lib/countries";

const ALL = "all";

export const CountrySelect = ({ selected = ALL }: { selected?: string }) => {
	const router = useRouter();

	return (
		<Select
			value={selected}
			onValueChange={(slug) => router.push(slug === ALL ? "/ranking/1" : `/ranking/${slug}`)}
		>
			<SelectTrigger aria-label="Country" className="sm:w-64">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value={ALL}>All countries</SelectItem>
				{COUNTRIES.map(({ name, slug }) => (
					<SelectItem key={slug} value={slug}>
						{name}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
};
