"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { openSearch } from "@/lib/users";

export const SearchBar = ({ query }: { query: string }) => {
	const [value, setValue] = useState(query);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const focusOnShortcut = (event: KeyboardEvent) => {
			if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
			event.preventDefault();
			inputRef.current?.select();
		};
		window.addEventListener("keydown", focusOnShortcut);
		return () => window.removeEventListener("keydown", focusOnShortcut);
	}, []);

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		if (!value.trim()) return;
		inputRef.current?.blur();
		openSearch(value.trim());
	};

	return (
		<form onSubmit={submit} className="relative">
			<Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-neutral-400" />
			<Input
				ref={inputRef}
				value={value}
				onChange={(event) => setValue(event.target.value)}
				aria-label="Username or real name"
				autoCapitalize="none"
				autoComplete="off"
				spellCheck={false}
				enterKeyHint="search"
				className="h-12 rounded-full pl-12 pr-28 text-base md:text-base"
			/>
			<Button
				type="submit"
				className="absolute right-1.5 top-1.5 rounded-full bg-yellow-500 px-5 font-semibold text-black hover:bg-yellow-400"
			>
				Search
			</Button>
		</form>
	);
};
