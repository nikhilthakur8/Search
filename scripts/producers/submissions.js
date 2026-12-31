
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { askLeetCode, send } from "../lib/leetcode.js";
import { log, sleep } from "../lib/log.js";
import { pushSlowly, redis } from "../lib/queue.js";

const PRODUCER = "submissions";
const POSITION_KEY = "leetsearch:checkpoint:submissions";
const TOKEN_FILE = `${homedir()}/leetcode-token.txt`;

const BATCH_SIZE = 60;
const LOG_EVERY = 10;

const POPULAR = ["two-sum", "palindrome-number", "valid-parentheses"];

let cookies = [];
let cookieIndex = 0;

const loadCookies = async () => {
    const content = await readFile(TOKEN_FILE, "utf8").catch(() => "");

    cookies = content
        .split(",")
        .map(token => token.trim())
        .filter(Boolean)
        .map(token =>
            `LEETCODE_SESSION=${token.replace(/^LEETCODE_SESSION=/, "")}`
        );

    if (!cookies.length) {
        throw new Error(`No cookies found in ${TOKEN_FILE}`);
    }

    log(`loaded ${cookies.length} cookies`);
};

const getCookie = () => cookies[cookieIndex];

const rotateCookie = async () => {
    cookieIndex = (cookieIndex + 1) % cookies.length;

    log(`rotated to cookie ${cookieIndex + 1}/${cookies.length}`);

    await sleep(1000);
};

const waitForLogin = async () => {
    while (true) {
        try {
            const { data } = await askLeetCode(
                "query { userStatus { isSignedIn } }",
                {},
                getCookie()
            );

            if (data.userStatus?.isSignedIn) return;
        } catch (error) {
            log("login validation failed:", error.message);
        }

        await rotateCookie();
    }
};

const getCurrentNumber = async () => {
    const solutions = POPULAR.map(
        (slug, index) => `q${index}: ugcArticleSolutionArticles(
            questionSlug: "${slug}",
            orderBy: MOST_RECENT,
            skip: 0,
            first: 30
        ) { edges { node { author { userName } } } }`
    );

    const { data } = await askLeetCode(
        `query { ${solutions.join("\n")} }`
    );

    const writers = Object.values(data)
        .flatMap(page => page?.edges ?? [])
        .map(({ node }) => node.author?.userName)
        .filter(Boolean);

    const recent = [...new Set(writers)].map(
        (name, index) =>
            `u${index}: recentAcSubmissionList(
                username: ${JSON.stringify(name)},
                limit: 1
            ) { id }`
    );

    if (!recent.length) return 0;

    const { data: lists } = await askLeetCode(
        `query { ${recent.join("\n")} }`
    );

    return Math.max(
        0,
        ...Object.values(lists)
            .flatMap(list => list ?? [])
            .map(({ id }) => Number(id))
    );
};

const readSubmissions = async numbers => {
    const parts = numbers.map(
        (number, index) =>
            `s${index}: submissionDetails(submissionId: ${number}) {
                user { username }
            }`
    );

    while (true) {
        try {
            const started = Date.now();

            const { data, errors = [] } = await send(
                `query { ${parts.join("\n")} }`,
                {},
                getCookie()
            );

            if (errors.length) {
                log(
                    "GraphQL errors:",
                    errors[0].message?.slice(0, 150)
                );
            }

            const usernames = numbers.map(
                (_, index) => data?.[`s${index}`]?.user?.username
            );

            if (!usernames.some(Boolean)) {
                log("empty response | switching cookie");

                await rotateCookie();
                await waitForLogin();

                continue;
            }

            log(
                `read ${usernames.filter(Boolean).length} usernames in ${Date.now() - started}ms`
            );

            return usernames;

        } catch (error) {
            log("submission error:", error.message);

            await rotateCookie();
            await waitForLogin();
        }
    }
};

// START
await loadCookies();
await waitForLogin();

let next =
    Number(await redis.get(POSITION_KEY)) ||
    await getCurrentNumber();

let batches = 0;
let found = 0;
const people = new Set();

log("starting from submission", next);

while (true) {
    const start = next;

    const numbers = Array.from(
        { length: BATCH_SIZE },
        (_, index) => start + index
    );

    const results = await readSubmissions(numbers);

    const usernames = results.filter(Boolean);

    const lastFound = results.findLastIndex(Boolean);

    if (lastFound >= 0) {
        next = start + lastFound + 1;
    } else {
        next = start + BATCH_SIZE;
    }

    if (usernames.length) {
        await pushSlowly({
            producer: PRODUCER,
            type: "username",
            values: [...new Set(usernames)]
        });
    }

    await redis.set(POSITION_KEY, next);

    batches++;
    found += usernames.length;

    usernames.forEach(username => people.add(username));

    if (batches % LOG_EVERY === 0) {
        log(
            `now at ${next} | found ${found} | different people ${people.size}`
        );

        found = 0;
        people.clear();
    }

    // Immediately start next batch.
}
