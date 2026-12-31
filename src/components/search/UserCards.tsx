"use client";

import { useState } from "react";
import Image from "next/image";
import { Briefcase, GraduationCap, MapPin } from "lucide-react";
import { DEFAULT_AVATAR, formatRank, getWork, type User } from "@/lib/users";
import { Highlighted } from "./Highlighted";
import { ProfileSheet } from "./ProfileSheet";

const getInitial = ({ realName, username }: User) =>
	[...(realName || username)][0].toUpperCase();

const getFacts = (user: User) =>
	[
		{ text: user.school, Icon: GraduationCap },
		{ text: getWork(user), Icon: Briefcase },
	].filter(({ text }) => text);

const UserCard = ({ user }: { user: User }) => {
	const facts = getFacts(user);
	return (
		<>
			<div className="flex w-full items-center gap-4">
				<div className="relative flex size-18 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-800 text-2xl font-semibold text-neutral-500">
					<span aria-hidden="true">{getInitial(user)}</span>
					<Image
						src={user.userAvatar || DEFAULT_AVATAR}
						alt=""
						fill
						className="object-cover"
						unoptimized
					/>
				</div>
				<div className="min-w-0 flex-1">
					<p className="truncate text-base font-semibold">
						{user.realName ? (
							<Highlighted user={user} field="realName" />
						) : (
							user.username
						)}
					</p>
					<p className="truncate text-sm text-neutral-400">
						@<Highlighted user={user} field="username" />
					</p>
					<div className="mt-1.5 flex items-center justify-between gap-3 text-sm text-neutral-400">
						<p className="shrink-0">
							{user.ranking ? "Rank " : ""}
							<span className="font-semibold tabular-nums text-neutral-100">
								{formatRank(user.ranking)}
							</span>
						</p>
						{user.countryName && (
							<p className="flex min-w-0 items-center gap-1">
								<MapPin className="size-4 shrink-0" />
								<span className="truncate">{user.countryName}</span>
							</p>
						)}
					</div>
				</div>
			</div>
			{facts.length > 0 && (
				<div className="mt-4 w-full space-y-1.5 border-t border-neutral-800 pt-3">
					{facts.map(({ text, Icon }) => (
						<p key={text} className="flex items-center gap-2 text-sm text-neutral-300">
							<Icon className="size-4 shrink-0 text-neutral-500" />
							<span className="truncate">{text}</span>
						</p>
					))}
				</div>
			)}
		</>
	);
};

export const UserCards = ({ users }: { users: User[] }) => {
	const [selected, setSelected] = useState<User | null>(null);
	const [isOpen, setIsOpen] = useState(false);

	const openProfile = (user: User) => {
		setSelected(user);
		setIsOpen(true);
	};

	return (
		<>
			<ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{users.map((user) => (
					<li key={user.username}>
						<button
							type="button"
							onClick={() => openProfile(user)}
							className="flex size-full cursor-pointer flex-col rounded-2xl border border-neutral-800 bg-neutral-950 p-4 text-left outline-none transition-colors hover:border-neutral-600 focus-visible:border-yellow-500"
						>
							<UserCard user={user} />
						</button>
					</li>
				))}
			</ul>
			<ProfileSheet user={selected} open={isOpen} onOpenChange={setIsOpen} />
		</>
	);
};
