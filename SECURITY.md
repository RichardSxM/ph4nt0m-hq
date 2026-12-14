# Security policy

## Reporting a vulnerability

Please **don't** post security problems in public issues. Report them privately to the owner of this repo (on GitHub, the repo's **Security** tab, if private reporting is turned on).

Please include what you found, the steps to reproduce it, and the HQ, Docker Sandboxes (`sbx version`) and OS versions you used.

PH4NT0M HQ is based on [JSM HQ](https://github.com/jsmastery-pro/jsm-hq). If the problem is in the original too, report it there privately as well.

## What counts

PH4NT0M HQ runs AI agents on your machine, so we especially want to hear about:

- an agent getting out of its Docker Sandbox, or reaching files, keys or programs on your machine it shouldn't;
- an agent reaching websites that aren't allowed for its sandbox;
- anything that lets a web page, another user on the machine, or an agent control HQ (its local server, WebSocket or Team MCP) without its token;
- secrets (API keys, service keys, app variables) leaking into a sandbox, logs, the browser or git.

Bugs in Docker Sandboxes itself should go to Docker as well. We're happy to help pass them on.

## Supported versions

Only the latest code gets fixes.
