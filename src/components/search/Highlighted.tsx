import type { User } from "@/lib/users";

export const Highlighted = ({ user, field }: { user: User; field: "username" | "realName" }) => {
	const marked = user.highlights?.find(({ path }) => path === field)?.texts[0].value;
	if (!marked) return user[field];
	return marked.split(/<\/?mark>/).map((text, index) =>
		index % 2 ? (
			<mark key={index} className="bg-transparent text-yellow-500">
				{text}
			</mark>
		) : (
			text
		)
	);
};
