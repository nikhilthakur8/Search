import { searchPeople } from "@/lib/people";
import { NextRequest, NextResponse } from "next/server";

const MAX_LIMIT = 100;
const MAX_QUERY_LENGTH = 100;

const toPositive = (value: string | null, fallback: number) =>
	Math.max(parseInt(value ?? "", 10) || fallback, 1);

export async function GET({ nextUrl: { searchParams } }: NextRequest) {
	const text = searchParams.get("q")?.trim().slice(0, MAX_QUERY_LENGTH);
	const page = toPositive(searchParams.get("page"), 1);
	const limit = Math.min(toPositive(searchParams.get("limit"), 10), MAX_LIMIT);
	const offset = (page - 1) * limit;

	if (!text) {
		return NextResponse.json({ error: "Query parameter 'q' is required" }, { status: 400 });
	}

	try {
		const { users, total } = await searchPeople({ text, offset, limit });
		const hasMore = offset + users.length < total;
		return NextResponse.json({ users, pagination: { page, limit, total, hasMore } });
	} catch (error) {
		console.error("Error searching people:", error);
		return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
	}
}
