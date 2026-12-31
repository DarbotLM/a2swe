# a2swe

Use `scripts/toolbox.ps1 -Step Build -NoUprev` for a Windows release at the current version. Verify the desktop against the selected checkout and run the affected CLI or Studio operation directly.

## Working agreements

- Inspect the implementation, Git history, stashes, ignored files and local changes before editing. Reuse existing code and remove duplication at its source. Verify claims in comments and reports against live behavior.
- Use direct commands and the existing PowerShell release process. Keep one working checkout. Do not create snapshots, backup copies, stubs or throwaway scripts.
- Do not add or expand tests, test scripts, harnesses, mocks or fixtures. Leave existing tests alone unless explicitly asked to change them.
- Validate by running the actual product with real inputs. Inspect the output, errors and logs. Report what ran and any limitations. Do not run test suites unless explicitly requested.


## Definition of Done

- Own the outcome, not just the implementation.
- Verify the correct repository, branch, remote, version, and existing work before making changes.
- Treat discovered defects within scope as unfinished work.
- Continue autonomously through diagnosis, repair, build, installation, launch, and functional verification.
- Use the actual production application with real inputs.
- Exercise every affected workflow end to end.
- Inspect screenshots visually and resolve visible defects.
- Never substitute compilation or passing tests for demonstrated functionality.
- Never silently downgrade requirements or skip failures.
- Repeat the repair and verification cycle until successful.
- Stop only when complete, explicitly stopped, or genuinely blocked by an external dependency or required permission.
- Report evidence, limitations, and remaining blockers honestly.
- Never ask me whether to continue work I already authorized.

> The sandwich rule: Making the sandwich, photographing it, and tying a ribbon around it do not constitute completion. Take a bite. If it tastes bad, fix it. Then take another bite.
