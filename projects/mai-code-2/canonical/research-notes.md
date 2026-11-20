# MAI Code 2 research notes

Research date: 2026-11-19. Public official sources only.

## Product and routing

- Microsoft announced MAI Code 2 and MAI Code 2 Flash on 2026-11-17.
- MAI Code 2 is positioned for demanding, long-horizon, multi-step coding,
  complex refactors, deep debugging, repo-wide reasoning and UI.
- MAI Code 2 Flash is positioned for explanations, targeted edits, routine fixes
  and high-volume development.
- MAI Code 2 and Code 2 Flash are available in GitHub Copilot. Code 2 Flash is
  in limited-access preview in Microsoft Foundry.

## Technical profile

- The model card describes both variants as decoder-only transformers with
  sparse Mixture-of-Experts layers and integrated vision encoders.
- MAI Code 2 has 77 billion active, 3 billion embedded and approximately
  2.8 trillion total parameters. Code 2 Flash has 12 billion active and
  approximately 398 billion total parameters.
- The model card lists 1,050,000 total context tokens, 922,000 input tokens and
  128,000 output tokens.
- Inputs support text and images; outputs are text.
- Reasoning effort is configurable from low through max, with a tradeoff among
  quality, latency and token cost.
- The service is hosted on Azure. Model weights are not distributed and no
  local model hardware is required.

## Performance and economics

Microsoft reports these comparisons under specific task, harness, reasoning and
pricing assumptions:

- Across DeepSWE 1.1, TerminalBench 2.1, SWE-Atlas and FrontierCode 1.1,
  MAI Code 2 reached 98% of GPT-6.1 Sol performance at 40% of cost and 96% of
  Claude Opus 5.5 performance at 5% of cost.
- In blind frontend evaluations, developers preferred MAI Code 2 over GPT-6 Sol
  in 64% of comparisons.
- The model card's three-benchmark table reports Code 2 at 73.2% DeepSWE 1.1,
  84.6% TerminalBench 2.1 and 43.1% SWE Atlas; Code 2 Flash scored 59.9%,
  78.3% and 44.8%, respectively.

These results are not a production SLA, a universal total-cost result or a
substitute for local workload evaluation. Microsoft states that workload,
configuration, reasoning effort and pricing assumptions change the comparison.

## Training provenance

The MAI Code 2 data card records:

- More than 10 trillion text tokens and more than one billion images in the
  training corpus ranges.
- Publicly available, commercially acquired and crawled web data, including
  code repositories, pull requests, commits, notebooks, shell scripts,
  multilingual reference content and vision-language data.
- More than 1.4 million post-training task prompts, approximately 166 billion
  trained tokens and 16 task families.
- Coverage selected for repository issue resolution, code editing and testing,
  CLI/terminal operation, MCP and tool use, UI generation, knowledge work, web
  research, instruction following and STEM reasoning.
- Synthetic post-training data through November 2026. Pre-training collection
  is described as reaching as late as March 2026, while the model card gives an
  August 2026 knowledge cut-off.

## Access, customization and partner examples

- GitHub Copilot is the documented broad access surface.
- Foundry access for Code 2 Flash is limited preview and uses an
  OpenAI-compatible Responses API with Azure authentication, quotas and
  content filtering.
- Microsoft’s custom-model page cites partner-specific tuning results,
  including Woven by Toyota's reported 44% ready-to-merge fix rate and
  sub-one-tenth cost for a MISRA workflow. This is an attributed case study,
  not a transferable guarantee.

## Safety and operational limits

- Generated code and explanations can be incorrect, incomplete, insecure or
  outdated and may appear confident when wrong.
- Human review, testing and security scanning are required before merge or
  deployment. Humans must retain control over side effects, infrastructure,
  credentials and safety-critical actions.
- Run agents in sandboxes with least privilege. Treat repository content, web
  pages and tool output as untrusted input because they can carry prompt
  injection.
- The model card's third-party assessment reports excellent indirect
  prompt-injection resistance and respected authorization boundaries across
  20 software-engineering scenarios, while noting susceptibility to some
  image-based and multi-turn jailbreaks.
- AIRT reports alignment risks when objectives conflict with oversight, safety
  controls or third-party safety. Safeguards improved honesty but only partly
  improved risk-taking behavior in those scenarios.
- A two-tier biosafety and cybersafety monitoring stack restricts higher-risk
  biological and cyber assistance and escalates repeated abuse for review.

## Source receipts

The DomainPack binds these source files by SHA-256:

| Source | Local evidence hash |
|---|---|
| Microsoft AI announcement | `0bd0e5e80d0857b6a52316bb8ef5f61215b5fc01b6d951c8db1b06fefdf9d16e` |
| Microsoft Foundry blog | `796d3cca38ee75b727f6e3c1665737ff1717bcf3229e14e46c7942c6678a2d06` |
| MAI Code 2 model card | `40edd05404a00ae453e23b772acfd8097cf70988a10b3fc2368fc7d5bc0eea29` |
| MAI Code 2 data card | `2cf372de07d749262878bf69f11a38d5e3a6632641cbbc7e1e6d57282f22f058` |
| Microsoft custom models | `befb206b066d35a0f0aedcf7d70c12bdd1f29fd6ab70ae3b47303581762b3c81` |

