"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { COUNTRIES } from "@/lib/countries";
import { cn } from "@/lib/utils";

const ALL = { name: "All countries", slug: "" };
const OPTIONS = [ALL, ...COUNTRIES];
const SHORT_NAMES: Record<string, string> = {
	"United States": "USA",
	"United Kingdom": "UK",
	"United Arab Emirates": "UAE",
};

const matches = (name: string, search: string) =>
	[name, SHORT_NAMES[name] ?? ""].some((text) =>
		text.toLowerCase().includes(search.trim().toLowerCase())
	)
		? 1
		: 0;

export const CountrySelect = ({ selected = ALL.slug }: { selected?: string }) => {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState("");
	const current = OPTIONS.find(({ slug }) => slug === selected) ?? ALL;

	const changeOpen = (next: boolean) => {
		setOpen(next);
		setSearch("");
	};

	const choose = (slug: string) => {
		changeOpen(false);
		router.push(`/ranking/${slug || 1}`);
	};

	return (
		<Popover open={open} onOpenChange={changeOpen}>
			<PopoverTrigger asChild>
				<Button
					variant="outline"
					role="combobox"
					aria-expanded={open}
					aria-label={`Country: ${current.name}`}
					className="h-11 w-full cursor-pointer justify-between rounded-full px-4 text-base font-normal sm:w-64"
				>
					<span className="truncate">{current.name}</span>
					<ChevronsUpDown className="opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-(--radix-popover-trigger-width) overflow-hidden rounded-2xl p-0">
				<Command defaultValue={current.name} filter={matches}>
					<CommandInput
						value={search}
						onValueChange={setSearch}
						placeholder="Search country"
						className="text-base"
					/>
					<CommandList className="[scrollbar-width:thin] [scrollbar-color:#404040_transparent]">
						<CommandEmpty className="flex flex-col items-center px-4 py-8 text-center">
							<p className="text-base font-medium">No country found</p>
							<p className="mt-1 w-full break-words text-sm text-muted-foreground">
								Nothing matches &ldquo;{search.trim()}&rdquo;
							</p>
							<Button
								variant="outline"
								size="sm"
								className="mt-4 cursor-pointer rounded-full"
								onClick={() => setSearch("")}
							>
								Clear search
							</Button>
						</CommandEmpty>
						<CommandGroup className="px-2 pb-2">
							{OPTIONS.map(({ name, slug }) => (
								<CommandItem
									key={name}
									value={name}
									onSelect={() => choose(slug)}
									className="cursor-pointer rounded-lg px-3 py-2 text-base"
								>
									{name}
									<Check
										className={cn("ml-auto", slug !== current.slug && "opacity-0")}
									/>
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
};
