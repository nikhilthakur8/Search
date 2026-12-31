import {
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
} from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

export const RankingPagination = ({
	basePath,
	currentPage,
	totalPages,
}: {
	basePath: string;
	currentPage: number;
	totalPages: number;
}) => {
	if (totalPages === 1) return null;

	const nearbyPages = [currentPage - 1, currentPage, currentPage + 1].filter(
		(page) => page > 1 && page < totalPages
	);
	const getDisabledClass = (isDisabled: boolean) =>
		cn(isDisabled && "pointer-events-none opacity-50");
	const renderLink = (page: number, className?: string) => (
		<PaginationItem key={page} className={className}>
			<PaginationLink
				href={`${basePath}/${page}`}
				isActive={page === currentPage}
				className="w-auto min-w-9 px-2 tabular-nums"
			>
				{page}
			</PaginationLink>
		</PaginationItem>
	);

	return (
		<Pagination className="mt-6">
			<PaginationContent>
				<PaginationPrevious
					href={`${basePath}/${Math.max(currentPage - 1, 1)}`}
					className={getDisabledClass(currentPage === 1)}
				/>
				{renderLink(1)}
				{currentPage > 3 && <PaginationEllipsis />}
				{nearbyPages.map((page) =>
					renderLink(page, cn(page !== currentPage && "hidden sm:list-item"))
				)}
				{totalPages - currentPage > 3 && <PaginationEllipsis />}
				{renderLink(totalPages)}
				<PaginationNext
					href={`${basePath}/${Math.min(currentPage + 1, totalPages)}`}
					className={getDisabledClass(currentPage === totalPages)}
				/>
			</PaginationContent>
		</Pagination>
	);
};
