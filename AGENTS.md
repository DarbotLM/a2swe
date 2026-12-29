# a2swe

Use `scripts/toolbox.ps1 -Step Build -NoUprev` for a Windows release at the current version. Verify the desktop against the selected checkout and run the affected CLI or Studio operation directly.

## Working agreements

- Inspect the implementation, Git history, stashes, ignored files and local changes before editing. Reuse existing code and remove duplication at its source. Verify claims in comments and reports against live behavior.
- Use direct commands and the existing PowerShell release process. Keep one working checkout. Do not create snapshots, backup copies, stubs or throwaway scripts.
- Do not add or expand tests, test scripts, harnesses, mocks or fixtures. Leave existing tests alone unless explicitly asked to change them.
- Validate by running the actual product with real inputs. Inspect the output, errors and logs. Report what ran and any limitations. Do not run test suites unless explicitly requested.
