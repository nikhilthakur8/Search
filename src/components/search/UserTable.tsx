"use client";

import { useState } from "react";
import Image from "next/image";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { DEFAULT_AVATAR, formatRank, type User } from "@/lib/users";
import { Highlighted } from "./Highlighted";
import { ProfileSheet } from "./ProfileSheet";

export const UserTable = ({ users, firstPlace }: { users: User[]; firstPlace?: number }) => {
	const [selected, setSelected] = useState<User | null>(null);
	const [isOpen, setIsOpen] = useState(false);

	const openProfile = (user: User) => {
		setSelected(user);
		setIsOpen(true);
	};

	return (
		<>
			<Table className="table-fixed text-base">
				<TableHeader>
					<TableRow className="hover:bg-transparent">
						{firstPlace && <TableHead className="w-14 text-neutral-400">No.</TableHead>}
						<TableHead className="text-neutral-400">Person</TableHead>
						{!firstPlace && (
							<TableHead className="hidden w-44 text-neutral-400 md:table-cell">
								Country
							</TableHead>
						)}
						<TableHead className="w-28 text-right text-neutral-400">
							{firstPlace ? "World rank" : "Rank"}
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{users.map((user, index) => (
						<TableRow
							key={user.username}
							onClick={() => openProfile(user)}
							className="cursor-pointer"
						>
							{firstPlace && (
								<TableCell className="font-semibold tabular-nums">
									{firstPlace + index}
								</TableCell>
							)}
							<TableCell className="py-3">
								<div className="flex items-center gap-3">
									<Image
										src={user.userAvatar || DEFAULT_AVATAR}
										alt=""
										width={40}
										height={40}
										className="size-10 shrink-0 rounded-full bg-neutral-800 object-cover"
										unoptimized
									/>
									<div className="min-w-0">
										<button
											type="button"
											className="block max-w-full cursor-pointer truncate text-left font-medium"
										>
											{user.realName ? (
												<Highlighted user={user} field="realName" />
											) : (
												user.username
											)}
										</button>
										<p className="truncate text-sm text-neutral-400">
											@<Highlighted user={user} field="username" />
										</p>
									</div>
								</div>
							</TableCell>
							{!firstPlace && (
								<TableCell className="hidden truncate text-neutral-400 md:table-cell">
									{user.countryName}
								</TableCell>
							)}
							<TableCell className="text-right tabular-nums">
								{formatRank(user.ranking)}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<ProfileSheet user={selected} open={isOpen} onOpenChange={setIsOpen} />
		</>
	);
};
