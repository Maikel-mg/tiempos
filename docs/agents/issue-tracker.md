# Issue tracker: GitHub

Issues and PRDs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --comments | cat` (con `| head` puede devolver vacío), filtering comments by `jq` and also fetching labels.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v` — `gh` does this automatically when run inside a clone.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`.

## Changes during implementation

If the user changes requirements or design while work is in progress, update the issue body and acceptance criteria first (`gh issue edit <number> --body-file ...`), then continue. Close the issue only when the body matches what was built.

## Closing work

- **Issue**: `gh issue close <number> --comment "..."` with the final branch/commit and checks run. If it is already closed, add the final comment instead of reopening it.
- **Branch**: unless the user asks for a push or PR, integrate locally into `develop` and delete the feature branch: `git switch develop && git merge --no-ff <branch> && git branch -d <branch>`. Do not push unless asked.
