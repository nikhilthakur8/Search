import { Metadata } from "next";

export const metadata: Metadata = {
	title: "Add Your LeetCode Profile | NextLeet Search",
	description:
		"Can't find yourself? Add your LeetCode username to NextLeet Search, so friends and recruiters can find your profile by name.",
};

export default function AddLayout({ children }: { children: React.ReactNode }) {
	return children;
}
