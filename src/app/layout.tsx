import { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { Footer } from "@/components/search/Footer";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
	title: "Search LeetCode Users",
	description: "Search LeetCode users by username or real name.",
};

export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en" className="dark">
			<body className="flex min-h-svh flex-col antialiased">
				<main className="flex flex-1 flex-col">{children}</main>
				<Footer />
				<Toaster theme="dark" position="top-center" richColors />
				<Analytics />
			</body>
		</html>
	);
}
