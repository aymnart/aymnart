import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import config from './config.json' with { type: 'json' };

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN; keeping cached data or using labelled samples.');
  process.exit(0);
}

const query = `query Profile($login:String!, $after:String, $first:Boolean!) {
  user(login:$login) {
    followers @include(if:$first) { totalCount }
    contributionsCollection @include(if:$first) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount contributionLevel } }
      }
    }
    repositories(first:50, after:$after, ownerAffiliations:[OWNER], privacy:PUBLIC, isFork:false) {
      totalCount pageInfo { endCursor hasNextPage }
      nodes { stargazerCount languages(first:100) { totalCount edges { size node { name } } } }
    }
  }
}`;

const data = { username: config.username, stars: 0, languages: {} };
let after = null;
do {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: data.username, after, first: !after } }),
  });
  if (!response.ok) throw Error(`GitHub GraphQL: ${response.status}`);
  const result = await response.json();
  if (result.errors || !result.data?.user) throw Error(JSON.stringify(result.errors ?? 'Unknown user'));
  const { repositories, followers, contributionsCollection: c } = result.data.user;
  if (!after)
    Object.assign(data, {
      followers: followers.totalCount,
      repos: repositories.totalCount,
      commits: c.totalCommitContributions,
      prs: c.totalPullRequestContributions,
      issues: c.totalIssueContributions,
      total: c.contributionCalendar.totalContributions,
      weeks: c.contributionCalendar.weeks.map((w) => w.contributionDays),
    });
  for (const repo of repositories.nodes) {
    data.stars += repo.stargazerCount;
    if (repo.languages.edges.length !== repo.languages.totalCount)
      throw Error('Incomplete language breakdown');
    for (const { size, node } of repo.languages.edges) {
      data.languages[node.name] = (data.languages[node.name] ?? 0) + size;
    }
  }
  after = repositories.pageInfo.hasNextPage ? repositories.pageInfo.endCursor : null;
} while (after);
const dir = join(import.meta.dirname, 'data');
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'github.json'), JSON.stringify(data, null, 2));
