"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import axios from "axios";
import {
	Briefcase,
	ExternalLink,
	Github,
	Globe,
	GraduationCap,
	Linkedin,
	Loader2,
	MapPin,
	Twitter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { DEFAULT_AVATAR, formatRank, getWork, type Profile, type User } from "@/lib/users";

const isWebLink = (url?: string | null): url is string => /^https?:\/\//i.test(url ?? "");

const getLinks = (profile: Profile) =>
	[
		{ url: profile.githubUrl, label: "GitHub", Icon: Github },
		{ url: profile.linkedinUrl, label: "LinkedIn", Icon: Linkedin },
		{ url: profile.twitterUrl, label: "X", Icon: Twitter },
		...(profile.websites ?? []).filter(isWebLink).map((url) => ({
			url,
			label: url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""),
			Icon: Globe,
		})),
	].filter(({ url }) => isWebLink(url));

const getFacts = (profile: Profile) =>
	[
		{ text: getWork(profile), Icon: Briefcase },
		{ text: profile.school, Icon: GraduationCap },
		{ text: profile.countryName, Icon: MapPin },
	].filter(({ text }) => text);

const ProfileDetails = ({ user }: { user: User }) => {
	const [profile, setProfile] = useState<Profile>(user);
	const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

	useEffect(() => {
		const controller = new AbortController();
		axios
			.post(
				"/api/leetcode-profile",
				{ username: user.username },
				{ signal: controller.signal }
			)
			.then(({ data }) => {
				setProfile(data.profile);
				setStatus("ready");
			})
			.catch((error) => !axios.isCancel(error) && setStatus("failed"));
		return () => controller.abort();
	}, [user.username]);

	return (
		<>
			<div className="flex items-center gap-4 pr-12">
				<Image
					src={profile.userAvatar || DEFAULT_AVATAR}
					alt=""
					width={72}
					height={72}
					className="size-18 shrink-0 rounded-full bg-neutral-800 object-cover"
					unoptimized
				/>
				<div className="min-w-0">
					<SheetTitle className="text-xl font-semibold break-words">
						{profile.realName || profile.username}
					</SheetTitle>
					<SheetDescription className="truncate text-base text-neutral-400">
						@{profile.username}
					</SheetDescription>
				</div>
			</div>

			<dl className="mt-6 flex items-baseline justify-between border-y border-neutral-800 py-4">
				<dt className="text-base text-neutral-400">LeetCode rank</dt>
				<dd className="text-2xl font-bold tabular-nums">{formatRank(profile.ranking)}</dd>
			</dl>

			<ul className="mt-6 space-y-3 text-base">
				{getFacts(profile).map(({ text, Icon }) => (
					<li key={text} className="flex gap-3">
						<Icon className="mt-0.5 size-5 shrink-0 text-neutral-400" />
						<span className="min-w-0 break-words">{text}</span>
					</li>
				))}
				{getLinks(profile).map(({ url, label, Icon }) => (
					<li key={url} className="flex gap-3">
						<Icon className="mt-0.5 size-5 shrink-0 text-neutral-400" />
						<a
							href={url!}
							target="_blank"
							rel="noopener noreferrer nofollow"
							className="min-w-0 truncate text-yellow-500 hover:underline"
						>
							{label}
						</a>
					</li>
				))}
			</ul>

			{profile.aboutMe && (
				<p className="mt-6 whitespace-pre-line text-base break-words text-neutral-300">
					{profile.aboutMe}
				</p>
			)}

			{status === "loading" && (
				<p role="status" className="mt-6 flex items-center gap-2 text-sm text-neutral-400">
					<Loader2 className="size-4 animate-spin" /> Loading details
				</p>
			)}
			{status === "failed" && (
				<p role="status" className="mt-6 text-sm text-neutral-400">
					More details didn’t load. You can still open the profile.
				</p>
			)}

			<Button size="lg" className="mt-8 w-full rounded-full font-semibold" asChild>
				<a
					href={`https://leetcode.com/u/${encodeURIComponent(profile.username)}/`}
					target="_blank"
					rel="noopener noreferrer"
				>
					Open LeetCode profile <ExternalLink />
				</a>
			</Button>
		</>
	);
};

export const ProfileSheet = ({
	user,
	open,
	onOpenChange,
}: {
	user: User | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) => (
	<Sheet open={open} onOpenChange={onOpenChange}>
		<SheetContent>{user && <ProfileDetails key={user.username} user={user} />}</SheetContent>
	</Sheet>
);
