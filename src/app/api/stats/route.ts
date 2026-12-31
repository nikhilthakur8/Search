import { countPeople } from "@/lib/people";
import { NextResponse } from "next/server";

export async function GET() {
	try {
		return NextResponse.json({ count: await countPeople() });
	} catch (error) {
		console.error("Error counting people:", error);
		return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
	}
}
