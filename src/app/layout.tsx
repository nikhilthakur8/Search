import { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { Footer } from "@/components/search/Footer";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const TITLE = "LeetCode Profile Search: Find Users by Name or Username";
const DESCRIPTION =
	"Search over 3 million LeetCode users by real name or username. See their global rank, country, company and profile links. Free, by NextLeet.";

export const metadata: Metadata = {
	metadataBase: new URL("https://search.nextleet.com"),
	title: TITLE,
	description: DESCRIPTION,
	applicationName: "NextLeet Search",
	alternates: { canonical: "./" },
	openGraph: { siteName: "NextLeet Search", type: "website", url: "./" },
	twitter: { card: "summary" },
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
