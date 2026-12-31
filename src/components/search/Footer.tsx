import { NEXTLEET_URL } from "@/lib/users";

export const Footer = () => (
	<footer className="border-t border-neutral-800/70 px-4 py-2 text-center text-xs text-neutral-400">
		Made by{" "}
		<a href={NEXTLEET_URL} className="font-semibold text-yellow-500 hover:underline">
			NextLeet.com
		</a>
	</footer>
);
