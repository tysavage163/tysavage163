const username = "tysavage163";
const token = process.env.GITHUB_TOKEN;

if (!token) throw new Error("GITHUB_TOKEN is missing.");

const query = `
  query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
        totalCount
        nodes {
          stargazerCount
          forkCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
      contributionsCollection {
        totalCommitContributions
        contributionCalendar { totalContributions }
      }
    }
  }
`;

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "Spencer-Profile-Stats"
  },
  body: JSON.stringify({ query, variables: { login: username } })
});

if (!response.ok) {
  throw new Error(`GitHub GraphQL request failed: ${response.status} ${await response.text()}`);
}

const payload = await response.json();
if (payload.errors?.length) {
  throw new Error(payload.errors.map(error => error.message).join("; "));
}

const user = payload.data?.user;
if (!user) throw new Error(`GitHub user not found: ${username}`);

const repos = user.repositories.nodes;
const stars = repos.reduce((sum, repo) => sum + repo.stargazerCount, 0);
const forks = repos.reduce((sum, repo) => sum + repo.forkCount, 0);
const languageTotals = new Map();

for (const repo of repos) {
  for (const edge of repo.languages.edges) {
    const current = languageTotals.get(edge.node.name) || { size: 0, color: edge.node.color || "#8B5CF6" };
    current.size += edge.size;
    if (!current.color && edge.node.color) current.color = edge.node.color;
    languageTotals.set(edge.node.name, current);
  }
}

const languages = [...languageTotals.entries()]
  .map(([name, value]) => ({ name, ...value }))
  .sort((a, b) => b.size - a.size)
  .slice(0, 6);

const totalLanguageBytes = languages.reduce((sum, language) => sum + language.size, 0) || 1;
const esc = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
const number = value => Number(value || 0).toLocaleString("en-US");

function overviewSvg() {
  const stats = [
    { label: "PUBLIC REPOSITORIES", value: number(user.repositories.totalCount), accent: "#A78BFA" },
    { label: "TOTAL STARS", value: number(stars), accent: "#22D3EE" },
    { label: "FOLLOWERS", value: number(user.followers.totalCount), accent: "#C4B5FD" },
    { label: "COMMITS THIS YEAR", value: number(user.contributionsCollection.totalCommitContributions), accent: "#67E8F9" }
  ];
  const cards = stats.map((stat, index) => {
    const x = 24 + index * 184;
    return `
      <g transform="translate(${x},66)">
        <rect width="164" height="94" rx="15" fill="#11162A" stroke="#34305A"/>
        <rect x="16" y="16" width="28" height="3" rx="1.5" fill="${stat.accent}"/>
        <text x="16" y="49" fill="#F3F4FF" font-size="25" font-weight="700">${esc(stat.value)}</text>
        <text x="16" y="72" fill="#A9B1C9" font-size="9.5" font-weight="600" letter-spacing=".7">${stat.label}</text>
      </g>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="190" viewBox="0 0 760 190" role="img" aria-labelledby="title desc">
  <title id="title">GitHub overview for Spencer</title>
  <desc id="desc">Live repository, star, follower and yearly commit statistics.</desc>
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0B1020"/><stop offset="1" stop-color="#17132D"/></linearGradient><linearGradient id="line" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#8B5CF6"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs>
  <rect width="760" height="190" rx="20" fill="url(#bg)" stroke="#34305A"/>
  <path d="M24 24H736" stroke="url(#line)" stroke-width="2" stroke-linecap="round"/>
  <text x="24" y="48" fill="#F3F4FF" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">GITHUB OVERVIEW</text>
  <text x="736" y="48" text-anchor="end" fill="#A9B1C9" font-family="Segoe UI,Arial,sans-serif" font-size="10">@${username}</text>
  <g font-family="Segoe UI,Arial,sans-serif">${cards}</g>
  </svg>`;
}

function languagesSvg() {
  const width = 760;
  const rows = languages.length ? languages : [{ name: "No language data yet", size: 1, color: "#8B5CF6" }];
  const bars = rows.map((language, index) => {
    const y = 70 + index * 25;
    const pct = language.size / totalLanguageBytes * 100;
    const barWidth = Math.max(4, pct / 100 * 390);
    return `
      <text x="26" y="${y + 4}" fill="#E6E9F8" font-size="11">${esc(language.name)}</text>
      <rect x="190" y="${y - 8}" width="390" height="9" rx="4.5" fill="#25213D"/>
      <rect x="190" y="${y - 8}" width="${barWidth.toFixed(2)}" height="9" rx="4.5" fill="${esc(language.color)}"/>
      <text x="600" y="${y + 1}" fill="#A9B1C9" font-size="10">${pct.toFixed(1)}%</text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="232" viewBox="0 0 760 232" role="img" aria-labelledby="title desc">
  <title id="title">Most used programming languages</title>
  <desc id="desc">Language usage aggregated from Spencer's owned public repositories.</desc>
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0B1020"/><stop offset="1" stop-color="#17132D"/></linearGradient><linearGradient id="line" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#8B5CF6"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs>
  <rect width="760" height="232" rx="20" fill="url(#bg)" stroke="#34305A"/>
  <path d="M24 24H736" stroke="url(#line)" stroke-width="2" stroke-linecap="round"/>
  <text x="24" y="49" fill="#F3F4FF" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">MOST USED LANGUAGES</text>
  <text x="736" y="49" text-anchor="end" fill="#A9B1C9" font-family="Segoe UI,Arial,sans-serif" font-size="10">OWNED PUBLIC REPOSITORIES</text>
  <g font-family="Segoe UI,Arial,sans-serif">${bars}</g>
  <text x="24" y="218" fill="#717B98" font-family="Segoe UI,Arial,sans-serif" font-size="9">Generated automatically from GitHub repository language data</text>
  </svg>`;
}

await import("node:fs/promises").then(async fs => {
  await fs.mkdir("assets", { recursive: true });
  await fs.writeFile("assets/github-overview.svg", overviewSvg() + "\n");
  await fs.writeFile("assets/top-languages.svg", languagesSvg() + "\n");
});

console.log("Generated assets/github-overview.svg and assets/top-languages.svg");
