# Contributing to BELaude

## Issues

Search open and closed issues first, then pick **Bug report** or **Feature request**. Keep one problem or proposal per issue.

## Pull requests

1. Work on a branch named `<type>/<short-name>`, never on the default branch.
2. Make atomic commits using Conventional Commits.
3. Run the check below and put the result in the pull request.
4. Wait for review. The maintainer decides the merge.

```bash
npm run typecheck && npm test && npm run build
```

For a suspected security vulnerability, use GitHub's private vulnerability report if enabled, or contact the maintainer privately.
