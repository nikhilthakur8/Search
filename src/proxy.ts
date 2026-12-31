import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { FREE_PAGES } from "@/lib/ranking-pages";

const SESSION_COOKIE = "NEXTLEET_SESSION";

export const config = { matcher: "/ranking/:path*" };

const isLoggedIn = async (request: NextRequest) => {
	const token = request.cookies.get(SESSION_COOKIE)?.value;
	const secret = process.env.JWT_SECRET;
	if (!token || !secret) return false;
	return jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] }).then(
		() => true,
		() => false
	);
};

const getPage = (pathname: string) => {
	const lastPart = pathname.split("/").filter(Boolean).at(-1) ?? "";
	try {
		return Number(decodeURIComponent(lastPart));
	} catch {
		return NaN;
	}
};

export const proxy = async (request: NextRequest) => {
	const isFree = !(getPage(request.nextUrl.pathname) > FREE_PAGES);
	if (isFree || (await isLoggedIn(request))) return NextResponse.next();
	return NextResponse.rewrite(new URL("/login-needed", request.url), {
		headers: { "Cache-Control": "private, no-store" },
	});
};
