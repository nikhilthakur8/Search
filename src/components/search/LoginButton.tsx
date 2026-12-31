"use client";

import { Button } from "@/components/ui/button";
import { LOGIN_URL } from "@/lib/users";

const reloadOnReturn = () =>
	window.addEventListener("focus", () => window.location.reload(), { once: true });

export const LoginButton = () => (
	<Button
		className="rounded-full bg-yellow-500 px-5 font-semibold text-black hover:bg-yellow-400"
		asChild
	>
		<a href={LOGIN_URL} target="_blank" onClick={reloadOnReturn}>
			Log in with NextLeet
		</a>
	</Button>
);
