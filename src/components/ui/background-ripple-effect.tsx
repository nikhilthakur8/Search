"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const ROWS = 16;
const COLUMNS = 33;
const CELL_SIZE = 56;
const CELLS = Array.from({ length: ROWS * COLUMNS }, (_, index) => ({
	row: Math.floor(index / COLUMNS),
	column: index % COLUMNS,
	isLit: Math.sin(index * 12.9898) > 0.93,
}));

type Cell = { row: number; column: number };
type RippleStyle = React.CSSProperties & {
	"--delay"?: string;
	"--duration"?: string;
};

const getRippleStyle = (origin: Cell | null, cell: Cell): RippleStyle => {
	if (!origin) return {};
	const distance = Math.hypot(origin.row - cell.row, origin.column - cell.column);
	return {
		"--delay": `${distance * 55}ms`,
		"--duration": `${200 + distance * 80}ms`,
	};
};

export const BackgroundRippleEffect = () => {
	const [origin, setOrigin] = useState<Cell | null>(null);
	const [rippleKey, setRippleKey] = useState(0);

	const startRipple = (cell: Cell) => {
		setOrigin(cell);
		setRippleKey((key) => key + 1);
	};

	return (
		<div
			aria-hidden="true"
			className="absolute inset-0 overflow-hidden [mask-image:radial-gradient(ellipse_75%_70%_at_50%_45%,black_20%,transparent)]"
		>
			<div
				key={rippleKey}
				className="absolute left-1/2 top-0 grid -translate-x-1/2"
				style={{
					gridTemplateColumns: `repeat(${COLUMNS}, ${CELL_SIZE}px)`,
					gridTemplateRows: `repeat(${ROWS}, ${CELL_SIZE}px)`,
				}}
			>
				{CELLS.map((cell) => (
					<div
						key={`${cell.row}-${cell.column}`}
						className={cn(
							"border-[0.5px] border-neutral-700 opacity-60 transition-opacity duration-150 hover:opacity-90",
							cell.isLit ? "bg-yellow-500/20" : "bg-neutral-900/60",
							origin && "animate-cell-ripple"
						)}
						style={getRippleStyle(origin, cell)}
						onClick={() => startRipple(cell)}
					/>
				))}
			</div>
		</div>
	);
};
