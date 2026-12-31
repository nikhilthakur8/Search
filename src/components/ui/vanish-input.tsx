"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const CANVAS_SCALE = 2;
const SWEEP_SPEED = 30;
const ROTATE_DELAY = 3000;

type Dot = { x: number; y: number; size: number };

const readDots = (canvas: HTMLCanvasElement, input: HTMLInputElement) => {
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) return [];
	const { fontSize, fontFamily, paddingLeft } = getComputedStyle(input);
	canvas.width = input.clientWidth * CANVAS_SCALE;
	canvas.height = input.clientHeight * CANVAS_SCALE;
	context.font = `${parseFloat(fontSize) * CANVAS_SCALE}px ${fontFamily}`;
	context.fillStyle = "#fff";
	context.textBaseline = "middle";
	context.fillText(input.value, parseFloat(paddingLeft) * CANVAS_SCALE, canvas.height / 2);

	const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
	const dots: Dot[] = [];
	for (let y = 0; y < height; y += 2)
		for (let x = 0; x < width; x += 2)
			if (data[(y * width + x) * 4 + 3] > 100) dots.push({ x, y, size: 2 });
	return dots;
};

const drawDots = (canvas: HTMLCanvasElement, dots: Dot[]) => {
	const context = canvas.getContext("2d");
	if (!context) return;
	context.clearRect(0, 0, canvas.width, canvas.height);
	context.fillStyle = "#fff";
	dots.forEach(({ x, y, size }) => context.fillRect(x, y, size, size));
};

const scatter = (dot: Dot): Dot => ({
	x: dot.x + (Math.random() > 0.5 ? 2 : -2),
	y: dot.y + (Math.random() > 0.5 ? 2 : -2),
	size: dot.size - 0.5 * Math.random(),
});

const RollingPlaceholder = ({ texts }: { texts: string[] }) => {
	const [index, setIndex] = useState(0);
	const reduceMotion = useReducedMotion();
	const isRolling = texts.length > 1 && !reduceMotion;

	useEffect(() => {
		if (!isRolling) return;
		const timer = setInterval(
			() => setIndex((current) => (current + 1) % texts.length),
			ROTATE_DELAY
		);
		return () => clearInterval(timer);
	}, [isRolling, texts.length]);

	return (
		<div
			aria-hidden="true"
			className="pointer-events-none absolute inset-0 z-20 flex items-center pl-6 pr-16"
		>
			<AnimatePresence mode="wait" initial={false}>
				<motion.p
					key={index}
					initial={{ y: 5, opacity: 0 }}
					animate={{ y: 0, opacity: 1 }}
					exit={{ y: -15, opacity: 0 }}
					transition={{ duration: 0.3, ease: "linear" }}
					className="truncate text-base text-neutral-400"
				>
					{texts[index]}
				</motion.p>
			</AnimatePresence>
		</div>
	);
};

export const VanishInput = ({
	placeholders,
	label,
	buttonLabel,
	disabled = false,
	onSubmit,
}: {
	placeholders: string[];
	label: string;
	buttonLabel: string;
	disabled?: boolean;
	onSubmit: (value: string) => void;
}) => {
	const [value, setValue] = useState("");
	const [isVanishing, setIsVanishing] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const frameRef = useRef(0);
	const reduceMotion = useReducedMotion();

	useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

	const vanish = (onDone: () => void) => {
		const canvas = canvasRef.current;
		const input = inputRef.current;
		if (!canvas || !input || reduceMotion) return onDone();

		let dots = readDots(canvas, input);
		let edge = dots.reduce((max, { x }) => Math.max(max, x), 0);
		setIsVanishing(true);

		const step = () => {
			dots = dots
				.map((dot) => (dot.x >= edge ? scatter(dot) : dot))
				.filter(({ size }) => size > 0);
			edge -= SWEEP_SPEED;
			drawDots(canvas, dots);
			if (dots.length > 0) frameRef.current = requestAnimationFrame(step);
			else {
				setIsVanishing(false);
				onDone();
			}
		};
		step();
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const text = inputRef.current?.value.trim();
		if (!text || isVanishing || disabled) return;
		vanish(() => {
			setValue("");
			onSubmit(text);
		});
	};

	return (
		<form
			onSubmit={submit}
			className="relative mx-auto h-14 w-full max-w-xl overflow-hidden rounded-full border border-neutral-700 bg-neutral-900/90 transition-colors focus-within:border-yellow-500"
		>
			<canvas
				ref={canvasRef}
				aria-hidden="true"
				className={cn("pointer-events-none absolute inset-0 size-full", !isVanishing && "hidden")}
			/>
			<input
				ref={inputRef}
				name="q"
				value={value}
				onChange={(event) => !isVanishing && setValue(event.target.value)}
				aria-label={label}
				autoCapitalize="none"
				autoComplete="off"
				spellCheck={false}
				enterKeyHint="search"
				disabled={disabled}
				className={cn(
					"relative z-10 size-full bg-transparent pl-6 pr-16 text-base text-white outline-none",
					isVanishing && "text-transparent caret-transparent"
				)}
			/>
			{!value && !isVanishing && <RollingPlaceholder texts={placeholders} />}
			<button
				type="submit"
				aria-label={buttonLabel}
				disabled={disabled}
				className="absolute right-2 top-1/2 z-20 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-yellow-500 text-black transition-colors hover:bg-yellow-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500 disabled:cursor-default disabled:opacity-50"
			>
				<ArrowRight className="size-5" />
			</button>
		</form>
	);
};
