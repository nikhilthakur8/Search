const common = { cwd: __dirname, node_args: "--env-file=.env", max_memory_restart: "200M" };

module.exports = {
	apps: [
		{ ...common, name: "producer-contests", script: "producers/contests.js" },
		{ ...common, name: "producer-old-profiles", script: "producers/oldProfiles.js" },
		{ ...common, name: "worker", script: "workers/worker.js", exec_mode: "fork", instances: 5 },
	],
};
