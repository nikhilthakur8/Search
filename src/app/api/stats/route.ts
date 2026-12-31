import { countLastMinute, countPeople } from "@/lib/people";
import { NextResponse } from "next/server";

export async function GET() {
	try {
		const [count, lastMinute] = await Promise.all([countPeople(), countLastMinute()]);
		return NextResponse.json({ count, ...lastMinute });
	} catch (error) {
		console.error("Error counting people:", error);
		return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
	}
}
