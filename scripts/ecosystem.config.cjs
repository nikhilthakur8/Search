const common = { cwd: __dirname, node_args: "--env-file=.env", max_memory_restart: "200M" };

module.exports = {
	apps: [
		{ ...common, name: "producer-contests", script: "producers/contests.js" },
		{ ...common, name: "producer-old-profiles", script: "producers/oldProfiles.js" },
		{ ...common, name: "producer-top-ranks", script: "producers/topRanks.js" },
		{ ...common, name: "producer-question-comments", script: "producers/questionComments.js" },
		{ ...common, name: "producer-solution-comments", script: "producers/solutionComments.js" },
		{ ...common, name: "producer-discuss", script: "producers/discuss.js" },
		{ ...common, name: "producer-submissions", script: "producers/submissions.js" },
		{ ...common, name: "producer-followers", script: "producers/followers.js" },
		{ ...common, name: "producer-codeforces", script: "producers/codeforces.js", stop_exit_codes: [0] },
		{ ...common, name: "producer-search", script: "producers/search.js" },
		{ ...common, name: "producer-github", script: "producers/github.js", stop_exit_codes: [0] },
		{ ...common, name: "worker", script: "workers/worker.js", exec_mode: "fork", instances: 5 },
	],
};
