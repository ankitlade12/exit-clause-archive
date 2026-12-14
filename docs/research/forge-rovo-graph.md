# Forge, Rovo and Teamwork Graph: platform facts for Exit Clause

Research note for the Exit Clause Codegeist 2026 build (submission deadline 2026-12-22, 12:00pm PST). Every URL below was accessed on 2026-12-14. Desk research from primary sources: developer.atlassian.com docs and changelog, the official `@forge/*` npm packages, and Atlassian-staff answers on community.developer.atlassian.com. A few official Atlassian pages outside the developer docs are used and labelled as such. Nothing was run on a real Atlassian site, so everything under "Open questions" is untested.

How to read it: each numbered section gives a one-line answer, then the evidence (exact quote plus URL), then "Implications for Exit Clause". Evidence tags:

| Tag | Meaning |
|---|---|
| DOC | A developer.atlassian.com page. "upd." is the "Last updated" date the page itself shows. |
| PKG | A file inside an official `@forge/*` npm package (registry or jsDelivr), read 2026-12-14. |
| STAFF | A post by an Atlassian-staff account on community.developer.atlassian.com. |
| COMM | A post by a non-staff community member. A lead, not a fact. |
| OTHER | An official Atlassian page outside the developer docs (support.atlassian.com, atlassian.com). No date shown unless stated. |
| RULES | The Codegeist 2026 Devpost pages. |
| MIRROR | A third-party copy of an Atlassian page. |

"OLD" marks a page last updated before mid-2026 (cut-off 2026-06-15), or a post from before then. Inner double quotes inside a quotation are shown as single quotes.

## What changes or complicates the PRD

1. **Goal health needs no persisted query (PRD open question 1: resolved, one caveat).** `AtlassianGoalUpdate.newState` (values ON_TRACK, AT_RISK, OFF_TRACK and more) is exposed, and the curated fields `atlassianGoalUpdates` and `jiraWorkItemGoals` read the updates and the epic-to-goal link with no registration (sections 4 and 5). Caveat: the docs say `newState` is set "if the state was changed".
2. **"Test each persisted query on day one" shrinks to testing the curated queries** with and without their scopes (section 4).
3. **A daily job cannot read the goal as the app.** The graph can only be called as a user, and a scheduled trigger has none, so the PRD's "Every condition is evaluated by plain code once a day" does not hold for goal health unless impersonation works (section 4, open question 3).
4. **Actions can write app data, but should not write a sealed clause (PRD open question 2).** Inputs are LLM-filled and non-GET actions are unreliable under open bug FRGE-1601. This matches ADR 0002 (section 2).
5. **Nothing in Forge backend code can call a Rovo agent**, so the PRD row "Draft the review brief" (done by the Rovo agent) and the demo line "the review opens with evidence and a drafted brief" cannot be produced by the agent when a condition fires (section 10).
6. **"Shared actions" is not an Atlassian term.** A `rovo:agent` alone meets the Best Agents definition (section 3).
7. **The docs disagree on who grants graph scopes** (organization admin versus site admin). The PRD's "org admin" is the safe instruction (section 4).
8. **"Create the install link through Forge sharing and test it on a second site" is not possible with `forge site provision` alone**: one active demo site per developer (section 7).
9. **"Judges' sites will have Rovo, the Teamwork Graph API and Forge LLMs" is not in the rules**, and the community question is unanswered (section 9).
10. **`app.rovo` is needed only if the app ships `rovo:mcp` or `rovo:skill`**, and the published manifest JSON schema does not list it (section 6).

Confirmed as written in the PRD: no Forge LLM calls and why (section 8); install in Jira only because of the staff-acknowledged MCP bug (section 6); the 5 Jan 2027 enforcement date with judging starting the same day (section 6); a demo site includes Rovo (section 7).

## Sources

Developer docs (developer.atlassian.com). "OLD" = last updated before mid-2026.

| Page | URL | Last updated shown |
|---|---|---|
| Rovo Agent module | https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/ | Oct 2, 2026 |
| Action module | https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/ | Aug 3, 2026 |
| Rovo Skill module (Preview) | https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/ | Nov 24, 2026 |
| Rovo MCP module (Preview) | https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ | Nov 24, 2026 |
| Manifest reference (`app.rovo`) | https://developer.atlassian.com/platform/forge/manifest-reference/ | Dec 9, 2026 |
| Permissions (`allowImpersonation`) | https://developer.atlassian.com/platform/forge/manifest-reference/permissions/ | Sep 16, 2026 |
| Tutorial: hello world Rovo agent | https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-agent/ | Nov 23, 2026 |
| Tutorial: Jira issue analyst Rovo agent | https://developer.atlassian.com/platform/forge/build-a-jira-issue-analyst-rovo-agent/ | Nov 23, 2026 |
| Forge bridge: `rovo` | https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/ | Mar 23, 2026 (OLD) |
| Forge bridge: `requestTeamworkGraph` (Preview) | https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/ | Nov 10, 2026 |
| Forge bridge APIs overview | https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/bridge/ | Nov 11, 2024 (OLD) |
| Distribute your apps | https://developer.atlassian.com/platform/forge/distribute-your-apps/ | Oct 30, 2026 |
| Forge platform pricing | https://developer.atlassian.com/platform/forge/forge-platform-pricing/ | Nov 17, 2026 |
| Forge LLMs pricing | https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api-pricing/ | Nov 17, 2026 |
| Forge LLMs API | https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api/ | Jul 23, 2026 |
| CLI: `site provision` | https://developer.atlassian.com/platform/forge/cli-reference/site-provision/ | Dec 7, 2026 |
| CLI: `site deactivate` | https://developer.atlassian.com/platform/forge/cli-reference/site-deactivate/ | Dec 7, 2026 |
| CLI: `install` | https://developer.atlassian.com/platform/forge/cli-reference/install/ | Dec 7, 2026 |
| Provision a demo development site | https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/ | Aug 14, 2026 |
| Security requirements for cloud apps | https://developer.atlassian.com/platform/marketplace/security-requirements/ | Dec 10, 2026 |
| Forge changelog | https://developer.atlassian.com/platform/forge/changelog/ | Served only the Dec 4 to Dec 14, 2026 entries; `?page=` and the RSS path returned nothing older |
| Compass changelog (carries Forge-wide entries dated 10 and 20 Feb 2026) | https://developer.atlassian.com/cloud/compass/changelog/ | Entries are dated individually |

Teamwork Graph and Goals docs (developer.atlassian.com).

| Page | URL | Last updated shown |
|---|---|---|
| Call the Teamwork Graph API | https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/ | Feb 11, 2026 (OLD) |
| Forge-site copy of the same tutorial (stale, not relied on) | https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/ | Feb 5, 2025 (OLD) |
| Scopes | https://developer.atlassian.com/platform/teamwork-graph/scopes/ | Sep 15, 2026 |
| Curated queries | https://developer.atlassian.com/platform/teamwork-graph/curated-queries/ | Sep 25, 2026 |
| Persisted Cypher queries | https://developer.atlassian.com/platform/teamwork-graph/persisted-cypher-queries/ | Sep 15, 2026 |
| Limitations and considerations | https://developer.atlassian.com/platform/teamwork-graph/limitations-and-considerations/ | Sep 18, 2025 (OLD) |
| Understanding ARIs | https://developer.atlassian.com/platform/teamwork-graph/understanding-aris/ | Feb 11, 2026 (OLD) |
| Rate limits (connector SDK only) | https://developer.atlassian.com/platform/teamwork-graph/rate-limits/ | Sep 19, 2025 (OLD) |
| Teamwork Graph changelog | https://developer.atlassian.com/platform/teamwork-graph/changelog/ | Nov 23, 2026 |
| Object type: Atlassian goal | https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/AtlassianGoal/ | Dec 9, 2026 |
| Object type: Atlassian goal update | https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/AtlassianGoalUpdate/ | Dec 9, 2026 |
| Relationship: Jira work item contributes to Atlassian goal | https://developer.atlassian.com/platform/teamwork-graph/api-reference/relationship-types/jira-work-item-contributes-to-atlassian-goal/ | Dec 9, 2026 |
| Relationship: Atlassian goal has Atlassian goal update | https://developer.atlassian.com/platform/teamwork-graph/api-reference/relationship-types/atlassian-goal-has-atlassian-goal-update/ | Dec 9, 2026 |
| Goals GraphQL API: using | https://developer.atlassian.com/platform/goals/goals-graphql-api/using-graphql-api/ | Jan 15, 2026 (OLD) |

Official npm packages (registry JSON and package files, read 2026-12-14): `@forge/api` 8.6.0 (published 2026-12-07; https://registry.npmjs.org/@forge/api, files at https://cdn.jsdelivr.net/npm/@forge/api@8.6.0/out/index.d.ts and https://cdn.jsdelivr.net/npm/@forge/api@8.6.0/CHANGELOG.md); `@forge/bridge` 7.5.0 (2026-12-07; https://registry.npmjs.org/@forge/bridge, files under https://cdn.jsdelivr.net/npm/@forge/bridge@7.5.0/out/rovo/); `@forge/cli` 16.1.0 (2026-12-07; https://registry.npmjs.org/@forge/cli); `@forge/manifest` 13.10.0 (2026-12-07; https://registry.npmjs.org/@forge/manifest, schema at https://cdn.jsdelivr.net/npm/@forge/manifest@13.10.0/out/schema/manifest-schema.json). I also read the schemas of 13.9.1, 13.10.1-next.0, 13.11.0-next.1 and 13.11.0-next.5 (the last published 2026-12-14).

Official Atlassian pages outside the developer docs (OTHER; no date shown unless given):
- https://support.atlassian.com/rovo/docs/agent-actions/ (Add tools to Rovo agents)
- https://support.atlassian.com/rovo/docs/chat-actions/ (Rovo Chat capabilities)
- https://support.atlassian.com/studio/docs/best-practices-to-automate-agents-safely/
- https://support.atlassian.com/rovo/docs/rovo-usage-limits/ (How Rovo credits work)
- https://support.atlassian.com/rovo/docs/marketplace-agents/
- https://www.atlassian.com/licensing/rovo (Rovo Plans and Trial)
- https://support.atlassian.com/platform-experiences/docs/use-goal-status-to-track-objectives-and-key-results/
- https://support.atlassian.com/jira-software-cloud/docs/link-work-in-jira-to-goals-and-projects-in-atlassian-home/
- https://support.atlassian.com/analytics/docs/schema-for-goals/
- https://www.atlassian.com/blog/rovo/rethinking-ux-how-opus-guard-built-ai-assisted-data-governance-with-rovo-and-forge (guest post by a Marketplace partner, Sep 11, 2025, OLD)

Codegeist (RULES): https://codegeist2026.devpost.com/rules and https://codegeist2026.devpost.com/resources (shown as "Deadline: Dec 22, 2026 @ 12:00pm PST" on https://codegeist2026.devpost.com/). The WebFetch tool got HTTP 403 from these pages, so I fetched them with a plain GET and a browser User-Agent.

Public tickets (read through the public Jira REST API): https://ecosystem.atlassian.net/browse/FRGE-1601 and https://ecosystem.atlassian.net/browse/FRGE-1591. ECO-629, cited in one thread, is not public (404).

MIRROR: https://github.com/ryanackley/forge-sim/issues/79 (copy of Forge changelog entry CHANGE-3601, because the primary changelog page would not show it).

Community threads (https://community.developer.atlassian.com/t/...; the staff or non-staff status is stated per quote):

| Thread | URL | Created |
|---|---|---|
| Missing context pieces in Action module's function | https://community.developer.atlassian.com/t/missing-context-pieces-in-action-modules-function-and-workarounds/82879 | 2024-08-23 (OLD) |
| Rovo agent doesn't want to invoke CREATE action | https://community.developer.atlassian.com/t/rovo-agent-doesnt-want-to-invoke-create-action/85234 | 2024-10-15 (OLD) |
| What's the impact of actionVerb in Rovo action? | https://community.developer.atlassian.com/t/whats-the-impact-of-actionverb-in-rovo-action/86069 | 2024-11-11 (OLD) |
| Invoke Rovo agents | https://community.developer.atlassian.com/t/invoke-rovo-agents/86453 | 2024-11-21 (OLD) |
| Early Access Program: Forge bridge `rovo` API | https://community.developer.atlassian.com/t/early-access-program-forge-bridge-rovo-api/97251 | 2025-11-24 (OLD) |
| Rovo chat doesn't open correctly when issue open in modal window | https://community.developer.atlassian.com/t/rovo-chat-doesnt-open-correctly-when-issue-open-in-modal-window/99597 | 2026-03-13 (OLD) |
| Calling Rovo from a Forge app | https://community.developer.atlassian.com/t/calling-rovo-from-a-forge-app/99784 | 2026-03-23 (OLD) |
| RFC-134: Forge Rovo Tools and MCP | https://community.developer.atlassian.com/t/rfc-134-forge-rovo-tools-and-mcp/100683 | 2026-05-13 (OLD) |
| RFC-137-A: Forge Module for AI Skills | https://community.developer.atlassian.com/t/rfc-137-a-forge-module-for-ai-skills/100984 | 2026-05-29 (OLD) |
| Rovo Agent action fails when added to existing Forge app | https://community.developer.atlassian.com/t/rovo-agent-action-fails-when-added-to-existing-forge-app/102254 | 2026-08-20 |
| Forge access to customer platform usage meters | https://community.developer.atlassian.com/t/forge-access-to-customer-platform-usage-meters-rovo-credits-automation-steps-and-extra-usage-controls/102558 | 2026-09-08 |
| Codegeist 2026 is officially open (staff announcement) | https://community.developer.atlassian.com/t/heads-up-developers-codegeist-2026-is-officially-open/103506 | 2026-10-28 |
| Reading the Teamwork Graph API from a Forge Rovo agent: the failures that return HTTP 200 or an empty list | https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629 | 2026-11-02 |
| rovo:mcp external endpoint returns "not allowed to expose its tools" (Jira + Confluence) | https://community.developer.atlassian.com/t/rovo-mcp-external-endpoint-returns-not-allowed-to-expose-its-tools-when-enable-tools-is-turned-on-while-the-app-is-connected-to-jira-confluence/103670 | 2026-11-03 |
| Teamwork Graph curated fields intermittently return "User is not permitted to query this organization" | https://community.developer.atlassian.com/t/teamwork-graph-curated-fields-intermittently-return-user-is-not-permitted-to-query-this-organization/103690 | 2026-11-04 |
| RFC-155: Agentic and MCP UI for Forge | https://community.developer.atlassian.com/t/rfc-155-agentic-and-mcp-ui-for-forge/103793 | 2026-11-10 |
| Teamwork Graph: POST /gateway/api/twg/cypher-queries returns 502 | https://community.developer.atlassian.com/t/teamwork-graph-post-gateway-api-twg-cypher-queries-always-returns-502-unable-to-store-cypher-query/103830 | 2026-11-11 |
| Forge rovo:mcp: asUser tools always return MCP_UNAUTHENTICATED | https://community.developer.atlassian.com/t/forge-rovo-asuser-tools-always-return-mcp-unauthenticated-user-consent-required-consent-does-not-persist/104088 | 2026-11-19 |
| Rovo:mcp tool calls run in the Confluence installation | https://community.developer.atlassian.com/t/rovo-mcp-tool-calls-run-in-the-confluence-installation-so-forge-storage-written-by-jira-modules-is-empty/104127 | 2026-11-20 |
| RFC-159: Rovo agent APIs for Forge | https://community.developer.atlassian.com/t/rfc-159-rovo-agent-apis-for-forge/104167 | 2026-11-23 |
| Codegeist 2026: will judges' test sites have Rovo enabled? | https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled/104411 | 2026-12-01 |
| Does adding Teamwork Graph scopes require an organization admin? | https://community.developer.atlassian.com/t/does-adding-teamwork-graph-scopes-require-an-organization-admin-for-marketplace-installs-and-upgrades/104640 | 2026-12-09 |
| Rovo:mcp (Preview): OAuth consent shows no site to pick | https://community.developer.atlassian.com/t/rovo-mcp-preview-oauth-consent-shows-no-site-to-pick-for-a-production-installed-forge-app/104766 | 2026-12-14 |

Also read but not relied on: https://community.developer.atlassian.com/t/specify-interaction-point-for-rovo-agents/86093 (2024, OLD).

---

## 1. The `rovo:agent` module

**Answer.** `rovo:agent` declares a prompt-driven agent (required `key`, `name`, `prompt`; optional `description`, `icon`, `conversationStarters`, `actions`, `skills`, `followUpPrompt`). Users reach it in the Rovo chat side panel in Jira and Confluence, with `/ai` in the Jira issue editor and the Confluence editor, in Automation rules, and from your own Forge UI through `rovo.open`; its actions receive the page context (for Jira, `context.jira.issueKey` and ids) only on some pages, with issue view the documented one.

**Evidence.**
- DOC (upd. Oct 2, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/
  - Definition: "The rovo:agent module defines an Agent. Agents are configurable AI teammates that integrate into Jira and Confluence workflows."
  - `key` (required): "Must be unique within the manifest." `name` (required): "The name of your Agent. Must not exceed 30 characters."
  - `prompt` (required): "This is the custom LLM prompt where you describe how your Agent will behave." A resource path needs "Forge CLI version 10.6.0 or above".
  - `conversationStarters`: "Conversation starters that will be suggested to the user when they engage with your Agent." `actions`: "A list of the actions that the Agent can invoke." `skills`: "This property is available as part of the rovo:skill Preview." `followUpPrompt`: "A prompt that will be used to generate follow up suggestions once the user’s original query has been answered."
  - Where it can be invoked: "Using the Forge bridge rovo API, you can initiate a conversation in the Rovo chat sidebar with your Forge Rovo agent." The list under "Agent interaction points" reads "Chat side panel (Confluence and Jira)" with "Accessed by clicking the Chat button in the top navigation bar", the Confluence editor `/ai` command, "Accessed using the /ai command in the Jira issues editor", and "You can add Agents to Automation rules. This will invoke the Agent to act asynchronously in response to Atlassian app events or schedules."
  - Data access: "app-based Agents only have access to the data in the workspace that the app is installed in."
  - Screening: "Atlassian performs safety screening on Agents at our sole discretion."
  - The module has no field that limits where an agent appears. The public ticket FRGE-1591 "Specifying Rovo Agent and action supported contexts" (https://ecosystem.atlassian.net/browse/FRGE-1591) has status Reviewing, last updated 2025-02-10.
- DOC (upd. Nov 23, 2026) https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-agent/: "In the Chat side panel, click the Agent selector and go to Browse Agents. Find the Hello world Agent and click Enable." The same page says "you must have Rovo activated".
- DOC (upd. Aug 3, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/ (what actions receive):
  - "In certain contexts (e.g. viewing a Jira issue, Confluence page) the payload will also include a context object with relevant Atlassian app identifiers (e.g. issueKey, contentId). The context contains the user's accountId."
  - "Context: For certain contexts (e.g., issue view, page view), the Atlassian app context will be included as part of the payload. This is done deterministically in the same way the Atlassian app context is passed to other Forge modules."
  - The page's Jira example is `payload.context = { cloudId, moduleKey, jira: { url, resourceType: "issue", issueKey, issueId, issueType, issueTypeId, projectKey, projectId } }`. The example prints `issueKey` as the number 1 and shows no `accountId` key, although the prose says the context contains it.
- DOC (upd. Nov 23, 2026) https://developer.atlassian.com/platform/forge/build-a-jira-issue-analyst-rovo-agent/: "This agent must be used within the context of an issue page. It will not function correctly in other views, such as the board view, project settings, list view, etc." The tutorial reads `payload.context.jira.projectKey`.
- OTHER (guest post, Sep 11, 2025, OLD) https://www.atlassian.com/blog/rovo/rethinking-ux-how-opus-guard-built-ai-assisted-data-governance-with-rovo-and-forge: "When Rovo calls the function, the context includes a principal.accountId property that identifies the user for whom the Rovo action is executed." The docs do not say which argument carries it (open question 5).
- Not documented: what the model itself sees of the open page. The documented channel is the action payload.

**Implications for Exit Clause.** The epic page is the one place the docs promise issue context, so take the epic and the user from the action context, never from LLM-filled inputs. The agent may have to be enabled under Browse Agents, so the judge setup steps should say so until open question 6 is settled.

## 2. The `action` module

**Answer.** Inputs are a named map (`title`, `type`, `required`, `description`) and `actionVerb` is GET, CREATE, UPDATE, DELETE or TRIGGER. No Forge reference page mentions confirmation, but staff say every verb except GET is confirmed in chat; an action is an ordinary Forge function, so it can write app data, but open bug FRGE-1601 says non-GET actions are not reliably invoked.

**Evidence.**
- Inputs. DOC (upd. Aug 3, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/: "Each input must have a unique user-defined name, referred to as inputName, which acts as a parent container for the properties listed below." Per input: `title`, `type` ("string, integer, number, or boolean"), `required`, `description`. Return value: "Your function can return any string or JSON object, which the Agent will interpret and transform into a natural-language response to the customer." Size: "The Rovo Agent action module can only handle data up to 5 MB due to a dependency size limit".
- Verbs. Same page: "The verb that best represents your action: GET, CREATE, UPDATE, DELETE, TRIGGER." and "Agents triggered by automation rules will not invoke actions with actionVerb CREATE, UPDATE, DELETE, and TRIGGER." `description`: "The description that the Agent will use to decide when to invoke this action."
- Inputs are untrusted. Same page: "Input: The LMM extracts inputs from the Atlassian app context and user interactions (e.g., chat prompts). This makes it more flexible but also leaves it subject to hallucination. Your app should never rely on values passed as inputs to perform critical checks like authorization." DOC (upd. Dec 10, 2026) https://developer.atlassian.com/platform/marketplace/security-requirements/ (applies to Marketplace cloud apps): "13. An application using Forge Rovo actions must treat all action inputs as untrusted, except for context parameters."
- Confirmation, developer reference. I searched the rovo-agent, action, rovo-skill and rovo-mcp pages, the hello world tutorial, the issue analyst tutorial and the bridge `rovo` page for "confirm": zero hits. The only official statement is a requirement on the verb: DOC https://developer.atlassian.com/platform/marketplace/security-requirements/ (upd. Dec 10, 2026): "14. An application using Forge Rovo actions must configure actionVerb values that accurately reflect whether an action only reads data or also performs mutable actions to preserve user consent and control over actions."
- Confirmation, staff.
  - STAFF (SushantBista, 2026-06-19, OLD) https://community.developer.atlassian.com/t/rfc-137-a-forge-module-for-ai-skills/100984: "This can be done now via actionVerb on your action and anything other than read requires confirmation." and "when a skill is invoked, confirmation will be asked before executing on a write action."
  - STAFF (ibuchanan, 2024-11-11, OLD) https://community.developer.atlassian.com/t/whats-the-impact-of-actionverb-in-rovo-action/86069, replying to a poster who wrote "the term “GET” won’t require a confirmation": "They are all effectively “not GET” and are available as your best assessment of the action."
- Confirmation, OTHER. https://support.atlassian.com/rovo/docs/agent-actions/: "The agent will respond asking for confirmation before executing consequential tools that may mutate data across systems." https://support.atlassian.com/rovo/docs/chat-actions/: "Skills typically require confirmation from the person who prompted the agent, except agents in automation rules." https://support.atlassian.com/studio/docs/best-practices-to-automate-agents-safely/: "In interactive cases, there’s always a human in the loop to review and approve an action before the agent does anything." Agent-actions page: "If an agent is triggered in an automation flow, it cannot use its own tools."
- Reliability bug. FRGE-1601 "Rovo actionVerbs other than GET do not reliably get invoked" (https://ecosystem.atlassian.net/browse/FRGE-1601): status Needs Triage, created 2024-12-01, updated 2026-08-28.
  - STAFF (dmorrow, 2024-10-19, OLD) https://community.developer.atlassian.com/t/rovo-agent-doesnt-want-to-invoke-create-action/85234: "Yes, changing the action verb to GET is just a workaround for the moment. The team is aware we have an issue here and are working to resolve it."
  - COMM (2026-08-28) https://community.developer.atlassian.com/t/rovo-agent-action-fails-when-added-to-existing-forge-app/102254: a `TRIGGER` action with a required input gave "no invocation logs at all"; the poster says the ticket "is still open, sitting at Needs Triage".
- Can an action write app data? DOC (upd. Nov 17, 2026) https://developer.atlassian.com/platform/forge/forge-platform-pricing/: "When a Rovo agent in your Forge app invokes a Forge action, that action runs on the Forge platform like any other Forge function. The compute, storage, and log usage produced while executing your action counts towards your Forge platform pricing in the usual way". The tutorials call `api.asApp().requestJira(...)` inside an action. No page restricts storage writes; no page shows one either.
- Proposal only: https://community.developer.atlassian.com/t/rfc-155-agentic-and-mcp-ui-for-forge/103793 (STAFF, 2026-11-10): "These are proposed examples, not implemented catalog entries." A Forge-rendered `ConfirmationPanel` does not exist yet.

**Implications for Exit Clause.** Settle the PRD question as ADR 0002 already does: an action may save a draft, but only the owner seals, in the panel, because inputs are LLM-filled and non-GET invocation is unreliable. Label verbs truthfully (requirement 14), test the draft-saving action first (open question 4), and keep a read-only fallback in which the agent validates through a GET action and the owner pastes the result into the panel.

## 3. "Shared actions"

**Answer.** It is not an Atlassian term. The real mechanism is the single `action` module reused by agents, Automation and, when listed in a `rovo:mcp` module's `tools`, by customer-built agents and MCP clients; `rovo:skill` (Preview) bundles actions into playbooks.

**Evidence.**
- No developer.atlassian.com page I read uses the phrase "shared actions".
- DOC (upd. Aug 3, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/: "Actions in your Forge app can be made available to customer-built agents using the rovo:mcp module. Reference your action keys in the module's tools list to expose them as tools that customers can add to their own agents in Rovo Studio."
- STAFF (DeanPeach, 2026-05-13, OLD) https://community.developer.atlassian.com/t/rfc-134-forge-rovo-tools-and-mcp/100683: "Tools are not a new primitive, they will reuse existing Forge actions. An action becomes a tool when it is referenced by a rovo:mcp module in the manifest."
- STAFF (DeanPeach, 2026-05-22, same thread, OLD): "keeping action as the single module shared across automation, Rovo agents, and (when referenced from rovo:mcp ) tools in Rovo and MCP." STAFF (same author, 2026-06-16): "rovo:mcp exposes tools through Rovo Chat and external MCP clients, both of which are product-agnostic."
- DOC (upd. Nov 24, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/: "A Forge Rovo Agent can access only the skills declared in its skills property." and "Explicit invocation by name isn't supported during Preview."
- STAFF (2024-11-21, OLD) https://community.developer.atlassian.com/t/invoke-rovo-agents/86453 (ShobhitSharma): "rovo:agent modules are not invokable but its actions are invokable only by the agent that defines it in manifest." Superseded for MCP by the rovo:mcp module.
- RULES https://codegeist2026.devpost.com/rules: "Best Agents - Rovo/Assignable agents: All Eligible Submissions that's a Forge app including the rovo:agent module, the rovo:agentConnector module, or apps with reusable rovo:skill and rovo:action modules that other agents can invoke as tools." and "The same Submission can win up to one Grand Prize and one Bonus Prize."

**Implications for Exit Clause.** Describe "shared actions" as the `action` modules that back the Exit Clause agent. A `rovo:agent` alone satisfies Best Agents, so adding `rovo:mcp` earns no second prize and adds Preview, bug and deadline risk (section 6).

## 4. Calling the Teamwork Graph API from Forge

**Answer.** From a backend function call `api.asUser().requestTeamworkGraph(query, variables, operationName)` from `@forge/api` (from a UI use `requestTeamworkGraph` from `@forge/bridge`); both run only as the current user. Scopes are one per object type, `read:graph:<object>:<product>`, granted by the installing admin (the docs say "organization admin" in one place and "site admin" in another). A missing scope returns a successful, empty result with no error.

**Evidence.**
- Method, backend. DOC (upd. Feb 11, 2026, OLD) https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/: "In your Forge app, you can either use the backend SDK package @forge/api, or frontend SDK package @forge/bridge." Its example is `api.asUser().requestTeamworkGraph(...)`. DOC (upd. Nov 10, 2026) https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/: "If you need to call the Teamwork Graph API from a backend function, use the requestTeamworkGraph() method from the @forge/api package with api.asUser()."
- Method, package. PKG https://cdn.jsdelivr.net/npm/@forge/api@8.6.0/out/index.d.ts: `requestTeamworkGraph: (query: string, variables?: any, operationName?: string, extensions?: any, headers?: Record<string, any>) => Promise<APIResponse>;`. It sits on `AsUserFetchMethods`; `AsAppFetchMethods` does not include it; `asUser(userId?: string)` takes an optional user id. PKG CHANGELOG: "Default the `X-Query-Context` header on `requestTeamworkGraph` calls to the current runtime context ARI".
- Method, frontend. DOC (upd. Nov 10, 2026, Preview) https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/: "You can query the Teamwork Graph API directly from UI Kit and Custom UI frontends using @forge/bridge, without routing requests through a Forge backend function." and "Calls always run as the current user; Forge apps can't call the Teamwork Graph API as the app."
- Works from agent actions. COMM https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629 (2026-11-02): a `rovo:agent` with GET actions calling `api.asUser().requestTeamworkGraph`: "It works, and each action ran in 0.8 to 2.6 seconds on our test site."
- Status and product limit. DOC (Dec 9, 2026 pages) "The Teamwork Graph API is available through Forge's Preview release phase." DOC (upd. Nov 23, 2026) https://developer.atlassian.com/platform/teamwork-graph/changelog/: "The Teamwork Graph Consumption API is now moving into Preview" (entry of 15 October 2026). DOC (upd. Sep 18, 2025, OLD) https://developer.atlassian.com/platform/teamwork-graph/limitations-and-considerations/: "Currently, the Teamwork Graph API is only available for apps installed into Jira or Confluence."
- Query types. DOC (upd. Sep 25, 2026) https://developer.atlassian.com/platform/teamwork-graph/curated-queries/: "Raw cypherQuery is unavailable to new apps; existing apps should follow Migrate from raw Cypher queries." Curated: "You don't send Cypher — you select a field and pass its declared arguments." and "No registration step. The fields exist in the schema, so there's nothing to submit and no propagation delay before you can call them." "Every row returned is permission-filtered for the authenticated user". The catalog is the schema: "The schema is the catalog. There's no 'list curated queries' endpoint" (fetch `GET https://<site>.atlassian.net/gateway/api/graphql/twg/schema`).
- Persisted queries (only if a custom traversal is needed). DOC (upd. Sep 15, 2026) https://developer.atlassian.com/platform/teamwork-graph/persisted-cypher-queries/: "Queries are owned by an app, not by a user. Contributor access on that app. Only a contributor can register queries for it."; "Submission is a setup-time operation."; distribution "takes about a minute" and an early call returns `QUERY_NOT_FOUND`; "Registered queries are currently immutable."; registration is through TWG Labs or the registration endpoint. COMM (103629): registration worked only from a logged-in browser session, not with an API token.
- Scopes. DOC (upd. Sep 15, 2026) https://developer.atlassian.com/platform/teamwork-graph/scopes/: pattern `read:graph:<object>:<product>`; "All Teamwork Graph API scopes are read-only — there is no write access to the graph through this API."; "Forge currently has a scope cap of 50."; the product-wide EAP scopes `read:graph:jira` and `read:graph:confluence` "are being retired"; "Scopes are checked when the query runs, not when you register it". Per-object scopes used below: JiraWorkItem `read:graph:issue:jira`, AtlassianGoal `read:graph:goal:atlassian`, AtlassianGoalUpdate `read:graph:goal-update:atlassian`, AtlassianUser `read:graph:user:atlassian`. The curated page adds: "Requests need an OAuth token carrying a scope for every object type the field returns, as well as for the object type it starts from."
- Who grants them (the docs disagree).
  - DOC (upd. Feb 11, 2026, OLD) call tutorial: "The organization admin must grant the requested scopes when installing or configuring your app." and "By default scopes installed on an app will be granted per app per site".
  - DOC (upd. Sep 15, 2026) scopes page: "The site admin grants that scope when they install or configure your app." Admins can toggle scopes under "Connected Apps > select your app > Permissions". "Admins are asked to grant the new scopes, so existing installations need to consent again before your queries return data."
  - DOC (upd. Sep 18, 2025, OLD) limitations page: "Installing apps with the Teamwork Graph scopes requires organization administrator permissions due to the organization-wide data access these scopes provide."
  - COMM (2026-11-02, 103629): "The app needed eight scopes, and only an org admin can install it." COMM (2026-12-09, unanswered) https://community.developer.atlassian.com/t/does-adding-teamwork-graph-scopes-require-an-organization-admin-for-marketplace-installs-and-upgrades/104640: "we’ve seen forge install require organization-admin permissions".
  - DOC (upd. Oct 30, 2026) https://developer.atlassian.com/platform/forge/distribute-your-apps/ on sharing links: "they must be the admin of that site to do that".
- Missing scope. DOC (upd. Sep 15, 2026) scopes page: "A missing scope doesn't produce an error. The object type is treated as unreadable, so the rows that would have contained it are not returned. A query that reads an object type you weren't granted comes back successful and empty." "This is deliberate — the API fails closed rather than leaking data — but it means an empty result set is ambiguous." "A missing scope anywhere in the traversal empties the whole result." "A scope your app requests but the admin declined behaves exactly like one you never requested." "Scope changes take up to a minute."
- Other failures that look like success.
  - COMM (103629): a bad operation name returns HTTP 200 with a `DataFetchingException`: "You must set an operation name of the shape [company]_[operation] with company >= 3 chars and operation >= 4 chars and max length 100". The docs examples name operations `companyName_...`.
  - COMM (103629): a scope change is a major version, so run `forge install --upgrade` or the site keeps the old version.
  - COMM https://community.developer.atlassian.com/t/teamwork-graph-curated-fields-intermittently-return-user-is-not-permitted-to-query-this-organization/103690 (2026-11-04, no reply): `jiraWorkItemGoals` among the fields called from an issue-panel resolver; on a `forge site provision` demo site "about 70% of reads return HTTP 200 with: User is not permitted to query this organization", while the same app on a normal developer site answered 60 of 60.
  - STAFF (AdamMoore, 2026-11-12) https://community.developer.atlassian.com/t/teamwork-graph-post-gateway-api-twg-cypher-queries-always-returns-502-unable-to-store-cypher-query/103830: persisted-query registration returning 502 was "a temporary issue yesterday which is now resolved".
- Rate limits for `requestTeamworkGraph`: not documented. The rate-limits page covers the connector SDK only (https://developer.atlassian.com/platform/teamwork-graph/rate-limits/, upd. Sep 19, 2025, OLD).
- Impersonation from a scheduled trigger. DOC (upd. Sep 16, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/permissions/: "If your app needs to use offline user impersonation (e.g. to impersonate a user from a scheduled trigger), you will need to specify the scopes as a map instead, and specify allowImpersonation: true on scopes your app will use for offline user impersonation." The page gives only Jira and Confluence scope examples and never mentions graph scopes. PKG `@forge/api` CHANGELOG 5.3.0: "Enable user impersonation via allowing to pass a user ID in `asUser` method in `fetch`."

**Implications for Exit Clause.** Use curated queries from the panel's resolver with `asUser()`, scopes `read:graph:issue:jira`, `read:graph:goal:atlassian` and `read:graph:goal-update:atlassian`, and show "no goal data, or scope not granted" rather than "no problem" on an empty result. Because only a user can call the graph, evaluate goal health when the panel opens (the PRD already adds that fallback) instead of in the daily job, unless open question 3 shows impersonation works.

## 5. Goals: `AtlassianGoalUpdate`, the epic link, and reading it from Forge

**Answer.** Yes: `AtlassianGoalUpdate.newState` (GoalState: ARCHIVED, AT_RISK, CANCELLED, DONE, OFF_TRACK, ON_TRACK, PAUSED, PENDING) is exposed and is read with the curated `atlassianGoalUpdates(goalId)`; an epic is linked to a goal by the relationship `jira_work_item_contributes_to_atlassian_goal`, read with the curated `jiraWorkItemGoals(id)`; a Forge app can read both with `asUser()` and no persisted query.

**Evidence.**
- Object. DOC (upd. Dec 9, 2026) https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/AtlassianGoalUpdate/. Fields: `createdAt`, `creator`, `editedAt`, `id`, `lastEditor`, `missedUpdate`, `newDueDateEndedAt`, `newDueDateStartedAt`, `newScore`, `newState`, `summary`, `targetDateAt`, `updateType`, `url`.
  - "newState | GoalState | The new state that the goal was moved to, if the state was changed."
  - "missedUpdate | Boolean! | Indicates whether this update represents a missed scheduled update that was not provided on time."
  - "newScore | Int! | The new score or progress value assigned to the goal in this update."
  - GoalState values: ARCHIVED, AT_RISK, CANCELLED, DONE, OFF_TRACK ("The goal is off track"), ON_TRACK ("The goal is on track"), PAUSED, PENDING. UpdateType: SYSTEM or USER.
  - The goal object itself has no status field. DOC (upd. Dec 9, 2026) https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/AtlassianGoal/ lists `archived`, `createdAt`, `description`, `dueDateEndedAt`, `dueDateStartedAt`, `goalType`, `id`, `key`, `name`, `owner`, `parentGoalId`, `startedAt`, `updatedAt`, `url`, `watcherCount`, `watching`.
- Curated fields. DOC (upd. Sep 25, 2026) https://developer.atlassian.com/platform/teamwork-graph/curated-queries/: "atlassianGoalUpdates | Updates for a goal, most recently updated first | goalId: ID!"; "jiraWorkItemGoals | Goals linked to a work item | id: ID!"; "atlassianGoalByAri | One Atlassian goal by its ARI, or no edges if no goal is returned | id: ID!". Fields return Relay connections (`edges`, `node`, `pageInfo`).
- Epic-to-goal link. DOC (upd. Dec 9, 2026) https://developer.atlassian.com/platform/teamwork-graph/api-reference/relationship-types/jira-work-item-contributes-to-atlassian-goal/: "The JiraWorkItemContributesToAtlassianGoal relationship represents the link between a Jira work item and a Atlassian goal within the Teamwork Graph." It lets you "Retrieve Atlas goals that a Jira epic contributes to". From `ati:cloud:jira:issue` to `ati:cloud:townsquare:goal`; Cypher edge `jira_work_item_contributes_to_atlassian_goal`. DOC (upd. Dec 9, 2026) https://developer.atlassian.com/platform/teamwork-graph/api-reference/relationship-types/atlassian-goal-has-atlassian-goal-update/: goal to update, Cypher edge `atlassian_goal_has_atlassian_goal_update`. Both pages show raw `cypherQuery` examples, which new apps cannot send (section 4).
- Arguments are ARIs, not issue keys. DOC (upd. Feb 11, 2026, OLD) https://developer.atlassian.com/platform/teamwork-graph/understanding-aris/: Jira pattern `ari:cloud:jira:{siteId}:{objectType}/{objectId}`, example "ari:cloud:jira:a436116f-02ce-4520-8fbb-7301462a1674:issue/8843576". The action context already carries `cloudId` and `jira.issueId` (section 1).
- Product side. OTHER https://support.atlassian.com/jira-software-cloud/docs/link-work-in-jira-to-goals-and-projects-in-atlassian-home/: "You can link goals to any work type." and "If you haven’t linked a work item to a goal before, you’ll need to enable the Goals field first". OTHER https://support.atlassian.com/platform-experiences/docs/use-goal-status-to-track-objectives-and-key-results/: "Goal owners will receive an automated reminder to share a monthly update with stakeholders"; simple status lets owners choose "On track, At risk, or Off track" plus Pending, Paused or Completed. OTHER https://support.atlassian.com/analytics/docs/schema-for-goals/ (analytics export): "New status* The goal’s status after the update." with example values `on_track`, `off_track`, `at_risk`.
- Writing goals: not possible through the graph ("no write access", section 4). The separate Goals GraphQL API (DOC upd. Jan 15, 2026, OLD, https://developer.atlassian.com/platform/goals/goals-graphql-api/using-graphql-api/) uses API-token or OAuth authentication with scopes such as `read:goal:goals` and `write:update:goals`; it is not documented for Forge.
- Real-world precedent for the exact call. COMM 103690 (section 4) calls `jiraWorkItemGoals` from an issue-panel resolver with granular `read:graph:*` scopes.

**Implications for Exit Clause.** Goal health is buildable without any registration: read the goal with `jiraWorkItemGoals`, its updates with `atlassianGoalUpdates`, and compare the latest two non-null `newState` values, skipping `missedUpdate` rows. Keep the PRD's fallback (drop the type) until open question 1 shows `newState` on consecutive updates, and plan to post the demo's goal updates by hand, because no graph scope can write.

## 6. `rovo:mcp` and `app.rovo`

**Answer.** `rovo:mcp` (Preview) exposes `action`s as tools to Rovo Studio agents and, once an admin enables it, to external MCP clients; `app.rovo` (`tag`, `description`, `keywords`) is app-level discovery metadata, required when the manifest defines `rovo:mcp` or `rovo:skill`, and Atlassian enforces it from 5 Jan 2027, the day judging starts; an app connected to both Jira and Confluence hits a staff-acknowledged MCP authentication bug.

**Evidence.**
- What it is. DOC (upd. Nov 24, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/: "Rovo MCP is now in Preview, and therefore fully supported. However, it remains under active development and may be subject to shorter deprecation windows." "The rovo:mcp module lets you expose actions as tools that agents can invoke. Tools are available to custom agents in Rovo Studio, and can also be connected to third-party, MCP-compatible AI clients (Preview). An app can have at most one rovo:mcp module." `tools`: "A list of action keys to expose as tools. Each referenced action must have a unique key under 64 characters, and there can be at most 50 actions."
- External use. Same page: "External MCP exposure is disabled by default. Before a client can connect, a site or org admin must enable it from Apps > Sites > your site > Connected apps in Atlassian Administration". Endpoint `https://mcp.atlassian.com/forge/<appId>`. "When multiple products have different versions of the same app installed, the exposed tools reflect those from the latest app version."
- The metadata and the date. Same page: "Starting January 5, 2027, apps that define a rovo:mcp module must also define app.rovo metadata so users and AI agents can identify and discover the app's capabilities. Update your manifest before this date to prevent future deployments from being blocked."
- Is it required? DOC (upd. Dec 9, 2026) https://developer.atlassian.com/platform/forge/manifest-reference/: `rovo` is "Conditional": "Metadata that identifies the app and helps users and AI agents discover its skills and tools. Required when the manifest defines a rovo:skill or rovo:mcp module." `tag`: "Must not exceed 8 characters."; `description`: "Must not exceed 100 characters."; `keywords`: "The combined length of all keywords must not exceed 50 characters."
- Enforcement entry. MIRROR https://github.com/ryanackley/forge-sim/issues/79 (copy of Forge changelog CHANGE-3601, 27 Nov 2026; link given there: https://developer.atlassian.com/platform/forge/changelog/#CHANGE-3601): "We'll begin enforcing the `app.rovo` requirement and the 55-character skill name limit on 05 Jan 2027." The primary changelog page would not show this entry.
- Judging dates. RULES https://codegeist2026.devpost.com/rules: "Judging Period: Tuesday, January 5, 2027 (1:00 pm Pacific Time) – Wednesday, February 3, 2027 (5:00 pm Pacific Time)". A redeploy during judging without `app.rovo` would be blocked; a deployment made before 5 Jan is not affected.
- Schema check. PKG https://cdn.jsdelivr.net/npm/@forge/manifest@13.10.0/out/schema/manifest-schema.json (the version `@forge/cli` 16.1.0 depends on): `definitions.AppSchema` has `additionalProperties: false` and properties `access`, `compatibility`, `connect`, `description`, `features`, `id`, `licensing`, `package`, `runtime`, `storage`; there is no `rovo` property anywhere in the file. The same holds for 13.9.1, 13.10.1-next.0, 13.11.0-next.1 and 13.11.0-next.5. COMM https://community.developer.atlassian.com/t/rovo-mcp-preview-oauth-consent-shows-no-site-to-pick-for-a-production-installed-forge-app/104766 (2026-12-14) reports "forge lint is clean and the deploy succeeded" for a manifest with `app.rovo` metadata, so the schema may not be what the CLI enforces (open question 7).
- Jira plus Confluence bug.
  - STAFF (DylanKroft, 2026-11-05) https://community.developer.atlassian.com/t/rovo-mcp-external-endpoint-returns-not-allowed-to-expose-its-tools-when-enable-tools-is-turned-on-while-the-app-is-connected-to-jira-confluence/103670: "This does appear to be unintended behaviour for a cross context apps with the rovo:mcp module. We have identified the root cause and are rolling out a fix for it."
  - STAFF (AdamMoore, 2026-11-19) https://community.developer.atlassian.com/t/forge-rovo-asuser-tools-always-return-mcp-unauthenticated-user-consent-required-consent-does-not-persist/104088: "The (internal) authentication fails in actions via MCP when your app has both jira and confluence scopes. I think your tools will work if you only have Jira or Confluence scopes". Workaround (2026-11-20): "Add a rovo:agent to your app and add those actions to the agent. Invoke those actions from the agent in a Rovo chat session".
  - STAFF (AdamMoore, 2026-11-22) https://community.developer.atlassian.com/t/rovo-mcp-tool-calls-run-in-the-confluence-installation-so-forge-storage-written-by-jira-modules-is-empty/104127: KVS "should be the same installation and instance of Forge KVS across both Jira and Confluence" when the manifest has a `compatibility:` block.
  - COMM (104766, 2026-12-14): with "Jira required" and Confluence connected, enabling tools "worked directly for me".
  - Admin toggle is easy to miss (COMM 104766): Administration, Apps, Sites, your site, Connected apps, the app, Details tab, scroll to Tools, "Enable tools". The consent screen lists only sites where it is on.

**Implications for Exit Clause.** Skip `rovo:mcp` and `rovo:skill` unless there is spare time: an agent-plus-actions app needs no `app.rovo`, escapes the 5 Jan 2027 enforcement and avoids the Jira-plus-Confluence MCP bug. If `rovo:mcp` ships anyway, keep the app Jira-only (no Confluence scopes), add `app.rovo`, and run `forge lint` first (open question 7).

## 7. `forge site provision`

**Answer.** `forge site provision` requests one free demo site per developer (enterprise Jira, Confluence, Jira Service Management and Rovo, seeded data, active 90 days); install onto it with `forge install --demo-site` (`-d`).

**Evidence.**
- DOC (upd. Dec 7, 2026) https://developer.atlassian.com/platform/forge/cli-reference/site-provision/: "provision a demo site for development and testing"; "Usage: forge site provision [options]" with `--verbose` and `--non-interactive`; "If you already have an active demo site, the CLI displays that site instead of provisioning another one."; "Demo sites are active for 90 days by default."
- DOC (upd. Aug 14, 2026) https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/: "A demo site is a fully featured Atlassian cloud site with realistic seeded data and enterprise editions of Jira, Confluence, Jira Service Management, and Rovo." "Only one active demo site is assigned to each developer. You can use the same site to develop and test multiple Forge apps." "The demo-site pool can temporarily reach capacity." "You can't combine --demo-site with --site." The line "The CLI doesn't extend or deactivate sites." is stale: DOC (upd. Dec 7, 2026) https://developer.atlassian.com/platform/forge/cli-reference/site-deactivate/: "deactivate your demo site so you can provision a new one" (`forge site deactivate`, `--force`). A site provisioned today (2026-12-14) lasts to about 2027-03-14, past the judging window.
- DOC (upd. Dec 7, 2026) https://developer.atlassian.com/platform/forge/cli-reference/install/: "-d, --demo-site install onto your demo site instead of a site passed with --site".
- RULES https://codegeist2026.devpost.com/resources: "Get a free, pre-configured development site with Jira, Confluence, Jira Service Management, Rovo Enterprise, Studio, and seeded demo data. Your site is available for 90 days" and "You can only have one active provisioned site at a time."
- Install links. DOC (upd. Oct 30, 2026) https://developer.atlassian.com/platform/forge/distribute-your-apps/: sharing "generates a link that you can share with users to install your app on their Atlassian site (they must be the admin of that site to do that)".
- COMM (2026-12-01, unanswered) https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled/104411: "On my Forge demo site (forge site provision) everything works, and installation via the distribution link on a second clean demo site works too." The post does not say how the second demo site was obtained.
- Reliability caveat: COMM 103690 (section 4), about 70% of Teamwork Graph reads failing on one demo site.

**Implications for Exit Clause.** Provision the demo site now, since it is the only place Rovo is guaranteed. A second site for the install-link test needs another developer or account (open question 11); a standard free developer site probably has no Rovo (one non-staff report in thread 104411; the licensing page gives free plans no Rovo credits), so it would test the no-Rovo path.

## 8. Forge LLM pricing

**Answer.** Forge LLM usage is billed to the app's developer per token with no free allowance, so the PRD's "no Forge LLM calls" decision stands.

**Evidence.**
- DOC (upd. Nov 17, 2026) https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api-pricing/: "No free usage allowance: The Forge LLMs API does not include a free monthly usage quota. All token usage is billed." "Forge LLMs usage is charged to the developer of the Forge app and counted toward your Forge monthly bill." "Input credits: $0.10 per credit"; "Output credits: $0.50 per credit".
- Rates per 1M tokens, same page: Opus 5.5 (`claude-opus-5-5`) 40 credits, $4 input and $20 output; Sonnet 5.5 20 credits, $2 and $10; Haiku 5.5 5 credits, $0.50 and $2.50.
- DOC (upd. Nov 17, 2026) https://developer.atlassian.com/platform/forge/forge-platform-pricing/: "Free usage allowance: 0 credits (no free allowance)".
- DOC (upd. Jul 23, 2026) https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api/: "Adding Forge LLMs—or a new model family—to an existing app triggers a major version upgrade requiring admin approval." Apps using the API "are badged as Runs on Atlassian".

**Implications for Exit Clause.** The PRD is right: no Forge LLM calls, because every token is billed to the developer with no free allowance, and adding them later would force an admin-approved major version.

## 9. Rovo availability and cost for developers

**Answer.** Rovo credits spent by a Forge app's agent are paid by the customer's organization, not the developer, who pays only for Forge compute, storage and logs; Rovo needs a paid or trial cloud plan and a verified business domain, a Forge demo site includes it, and whether Codegeist judges' sites have it is not documented.

**Evidence.**
- DOC (upd. Nov 17, 2026) https://developer.atlassian.com/platform/forge/forge-platform-pricing/: "Rovo billing is managed at the customer organization level, so Marketplace partners are not responsible for the AI usage costs of their Rovo agents." "Each agent request consumes credits from the customer's pool according to the rates defined in Rovo usage limits, regardless of whether the agent was built by Atlassian, created by the customer in Atlassian Studio, or distributed through a Marketplace Forge app." FAQ: "Will I be charged for the Rovo credits used by a Rovo agent in my Forge app? No. Rovo credits are paid by the customer's organization from their pooled Rovo allowance, not by the Forge app developer."
- OTHER https://www.atlassian.com/licensing/rovo: "Rovo, which includes Search, Chat, and Studio apps as well as agents, is available to customers with a Standard, Premium, or Enterprise Cloud plan"; "Free plans: Do not receive a monthly Rovo credits allowance."; "The same is true for Rovo capabilities triggered from Atlassian Marketplace apps"; "enriched API calls into TWG (including through Rovo MCP Server and TWG CLI) consume Rovo credits when they externalize Teamwork Graph context to an agentic, CLI, MCP, API, or other 3P product path." Trial: "Customers can try out Rovo through a trial of our Standard, Premium, or Enterprise plan of Jira, Confluence, Bitbucket, Jira Product Discovery, Strategy Collection, Teamwork Collection, or Service Collection."
- OTHER https://support.atlassian.com/rovo/docs/rovo-usage-limits/: "To turn on Rovo, your organization admin must be on a verified business domain (for example, @yourcompany.com). We can’t enable Rovo on sites where the organization is registered with a generic email domain such as gmail.com or outlook.com." "Basic Rovo Agents (no model selection) | 10 Rovo credits per billable event"; "In chat, each user message is a billable event." "On December 3, 2026, pay-as-you-go billing takes effect for Rovo credits."
- OTHER https://support.atlassian.com/rovo/docs/marketplace-agents/: "If you’ve got a Marketplace app installed on your site and the app’s creator adds any agent capabilities to their app, the agent will be added to your site without any additional requirements from you." This is about Marketplace installs; the hello world tutorial (section 1) says to enable a developer-installed agent under Browse Agents.
- STAFF (ibuchanan, 2026-09-09) https://community.developer.atlassian.com/t/forge-access-to-customer-platform-usage-meters-rovo-credits-automation-steps-and-extra-usage-controls/102558 answers a Marketplace partner who found no REST or Forge API, and no scope, for reading an organization's Rovo credit meters: "I confirm @Mihai_leanzero’s answers." The meters are in Atlassian Administration under Insights, Platform usage.
- Judges' sites: RULES https://codegeist2026.devpost.com/rules says only "The Project must be capable of being successfully installed in a judge’s test environment via an installation link" and "Include all necessary instructions to get the app working properly in a judges environment." COMM 104411 asks whether judges' sites have Rovo; no reply.
- Prize: STAFF (LarsKlint, 2026-10-28) https://community.developer.atlassian.com/t/heads-up-developers-codegeist-2026-is-officially-open/103506: "Bonus awards: $1,500 each for Best Rovo Agent, Best MCP App, Best Teamwork Graph Integration, and Best Marketplace Published App".

**Implications for Exit Clause.** The agent costs the developer nothing beyond Forge compute, but it only works where Rovo is enabled, so guard Rovo UI with `rovo.isEnabled()`, keep a manual way to write conditions, and tell judges in the setup steps to use a Rovo-enabled site (open question 10).

## 10. Opening Rovo chat from a Forge panel, and invoking an agent from the backend

**Answer.** From a UI, yes: `rovo.open({ type: "forge", agentName, agentKey, prompt })` from `@forge/bridge` opens the Rovo chat sidebar on an agent defined by the same app, from any Jira module including issue panels, with an optional prompt; it returns `Promise<void>` and nothing from the conversation. From backend code, no: there is no API to invoke a Rovo agent, and Atlassian's proposal for one (RFC-159) was closed on 2026-12-13 with no timeline.

**Evidence.**
- Purpose and parameters. DOC (upd. Mar 23, 2026, OLD) https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/: "The Forge bridge rovo API enables your app to programmatically open the Rovo chat sidebar and initiate conversations with specific agents. Use this to provide contextual AI assistance by launching Rovo agents with pre-filled prompts based on user actions or data within your Forge app." Arguments: "type: The type of the Rovo agent." "agentName: The name of the Rovo agent." "agentKey: The key of the Forge Rovo agent module." "prompt: An optional prompt to send to the new conversation."
- Same-app limit. Same page: "Non-Forge custom agents are currently not supported for this method." and "You can only open Forge agents that are created in the same app from where the method is called."
- Where it works. Same page: "The rovo APIs are currently supported in:" followed by the list "All Jira modules", "All Confluence modules", and "The following Jira Service Management modules: jiraServiceManagement:organizationPanel and jiraServiceManagement:queuePage". PKG https://cdn.jsdelivr.net/npm/@forge/bridge@7.5.0/out/rovo/open.js throws a `BridgeAPIError` elsewhere: "Unable to open Rovo Chat due to usage in an unsupported product. Only Confluence, Jira and some Jira Service Management modules are supported at this point."
- Length limit. PKG same file: `MAX_AGENT_LENGTH = 30`; for `type: 'forge'` it throws `'rovo agent name too long'` or `'rovo agent key too long'` when either exceeds 30 characters. The agent module's own `name` is also capped at 30 (section 1).
- Availability check. DOC same page: "The isEnabled method returns a boolean value indicating whether Rovo is enabled in the current tenant." DOC (Compass changelog, 10 February 2026) https://developer.atlassian.com/cloud/compass/changelog/: "We’ve added a new rovo.isEnabled method to the Forge UI bridge API. This method returns a boolean indicating whether Rovo is enabled for the tenant. You can use it alongside the existing rovo.open method to conditionally invoke Rovo only when it’s available."
- Status. STAFF (VickyHu, 2025-11-24) https://community.developer.atlassian.com/t/early-access-program-forge-bridge-rovo-api/97251: "Currently, Forge apps cannot programmatically open Rovo agent chats from the user interface"; EAP ran 24/11/2025 to 05/12/2025; STAFF (2025-12-05): "we’re now elevating this capability to Preview." The docs page I read carries no Preview or EAP banner and the navigation labels only `panel` as Preview, so it may have since graduated; I found no GA announcement (one search plus the changelog pages I could read).
- UI Kit versus Custom UI. The `rovo` page does not say. DOC (upd. Nov 11, 2024, OLD) https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/bridge/: "The Forge bridge API is a JavaScript API that enables UI Kit and Custom UI apps to securely integrate with Atlassian apps." (open question 6).
- Known problem. COMM (2026-03-13, `@forge/bridge` 5.14.0, OLD) https://community.developer.atlassian.com/t/rovo-chat-doesnt-open-correctly-when-issue-open-in-modal-window/99597: `rovo.open` "cannot open correctly" when the issue is open in a modal window.
- Backend invocation, none today.
  - STAFF (JuliaDaehne, 2026-11-23) https://community.developer.atlassian.com/t/rfc-159-rovo-agent-apis-for-forge/104167: "We are exploring exposing Rovo Agent APIs directly to Forge". Closing note, 2026-12-13: "We’re closing this RFC and will use your input to guide further exploration of Rovo Agent APIs for Forge. There’s no committed scope or delivery timeline at this stage".
  - PKG `@forge/api` 8.6.0: no Rovo method in `out/index.d.ts`, `out/api/runtime.d.ts` or `CHANGELOG.md` (zero mentions of "rovo").
  - COMM (Marketplace partner, 2026-03-23, OLD) https://community.developer.atlassian.com/t/calling-rovo-from-a-forge-app/99784: "To my knowledge there is no way to call Rovo from the backend". STAFF (ShobhitSharma, 2024-11-21, OLD) https://community.developer.atlassian.com/t/invoke-rovo-agents/86453: "rovo:agent modules are not invokable but its actions are invokable only by the agent that defines it in manifest."
  - Nearest thing: Automation rules can run an agent ("This will invoke the Agent to act asynchronously in response to Atlassian app events or schedules", rovo-agent page), but an admin builds the rule, and OTHER https://support.atlassian.com/rovo/docs/agent-actions/ says the agent "can only provide a text response, which can then be used in subsequent automation actions via the {{agentResponse}} smart value". I found no documented way for a Forge app to create or trigger such a rule.

API as the docs give it (code, copied from https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/; not a manifest):

```ts
function open(
  openRovoPayload?:
    | ForgeAgentPayload
    | AtlassianAgentPayload
    | DefaultAgentPayload,
): Promise<void>;
type ForgeAgentPayload = {
  type: "forge";
  agentName: string;
  agentKey: string;
  prompt?: string;
};
```

```js
import { rovo } from "@forge/bridge";
...
const isEnabled = await rovo.isEnabled();
if (isEnabled) {
  await rovo.open({
    type: "forge",
    agentName: "My agent",
    agentKey: "my-agent-key",
    prompt: "Optional prompt"
  });
}
```

**Implications for Exit Clause.** A "Write conditions with Rovo" button is feasible: check `rovo.isEnabled()`, then `rovo.open` on the Exit Clause agent with a prompt carrying the epic key and the owner's sentence. Because `open` returns nothing and no backend code can call the agent, the agent's draft must come back through an action the panel can read, and the review screen's "drafted brief" cannot be produced by the agent when a condition fires (use a code template, or a button that opens chat).

---

## Open questions the docs do not settle

All of these need a real site. The tests are ordered by how much of the build depends on the answer.

| # | What the docs do not settle | Smallest test that would settle it |
|---|---|---|
| 1 | Whether `newState` is set on every goal update or only when the status changed ("if the state was changed"); the order of `atlassianGoalUpdates`; whether `missedUpdate` rows appear in it; the scale of `newScore`. Decides whether "off track twice in a row" can be computed. | On the demo site create a goal in Atlassian Home and post three updates: On track, Off track, then a text-only update that leaves it Off track. Call `atlassianGoalUpdates(goalId: ...)` selecting `createdAt newState newScore missedUpdate updateType` and read the rows. |
| 2 | Whether `jiraWorkItemGoals` returns the goal for an epic linked through the Goals field with only `read:graph:issue:jira` and `read:graph:goal:atlassian`, and that removing a scope gives an empty result with no error. | Link one epic to the goal (enable the Goals field first). Call `jiraWorkItemGoals(id: "ari:cloud:jira:<cloudId>:issue/<issueId>")`. Then drop the goal scope, deploy, run `forge install --upgrade`, and call again. |
| 3 | Whether graph scopes work with offline impersonation: `api.asUser(accountId).requestTeamworkGraph(...)` from a scheduled trigger. The permissions page shows `allowImpersonation` only for Jira and Confluence scopes. | Declare the three graph scopes as map entries with `allowImpersonation: true`; add a scheduled trigger that calls the `echo` query and then the goal query as the owner's account id; read `forge logs`. If it fails, evaluate goal health only on panel open. |
| 4 | Whether a non-GET action fires reliably and shows a confirmation, or only GET with `required: false` works (FRGE-1601, open since 2024). | One action with `actionVerb: CREATE`, one required input, writing a draft to storage. Invoke it five times from chat on an epic; note whether the confirmation appears and the function logs. Repeat with GET and `required: false`. |
| 5 | Where the invoking user and the epic arrive: `payload.context` or the second argument (`principal.accountId` per a 2025 partner post); and whether the context is present when the chat was opened by `rovo.open` from an issue panel. | Log both arguments of an action invoked (a) from the sidebar chat on an epic and (b) from a chat opened by `rovo.open` in a `jira:issuePanel`. |
| 6 | `rovo.open` in practice: works from a UI Kit panel; whether `prompt` is only pre-filled or also sent; whether it works before the agent is enabled under Browse Agents; whether it works from a modal (one non-staff report says no). | A button in the UI Kit epic panel calling `rovo.open({ type: "forge", agentName, agentKey, prompt })` on a freshly installed site with the agent not yet enabled; repeat from a modal. |
| 7 | Whether `forge lint` and `forge deploy` accept `app.rovo` (the published manifest schema has no `rovo` property; one non-staff post says lint was clean). Matters only if shipping `rovo:mcp` or `rovo:skill`. | Add the `app.rovo` block and run `forge lint` and `forge deploy -e development` with CLI 16.1.0. |
| 8 | Who must install an app that declares graph scopes from a sharing link: a site admin (scopes page, distribute page) or an organization admin (tutorial, limitations page, two non-staff reports). | Install the shared link on a second site as a site admin who is not an organization admin; check whether the install completes and the scopes show under Connected apps, Permissions. |
| 9 | Whether `requestTeamworkGraph` calls or agent chats from a Forge app draw down the customer's Rovo credits (the licensing page says enriched Teamwork Graph calls consume credits when they "externalize" context). Forge cannot read the meters. | Compare Atlassian Administration, Insights, Platform usage (Rovo credits) before and after 50 panel calls and 5 agent chats. |
| 10 | Whether Codegeist judges' sites have Rovo, Teamwork Graph and Forge LLMs. Not in the rules; thread 104411 has no reply. | No test settles it; ask the organizers. Meanwhile guard Rovo UI with `rovo.isEnabled()`, keep a manual way to write conditions, and tell judges in the setup steps to use a Forge demo site. |
| 11 | How to get a second site for the install-link test: one active demo site per developer; a poster in 104411 says they used "second clean demo site" without saying how. | Ask a second person (or a second Atlassian account) to run `forge site provision` and install your share link; a standard free developer site is a candidate for the no-Rovo path (unconfirmed that it lacks Rovo). |
| 12 | Demo-site reliability for graph reads (one report of about 70% failures). | Run 100 `jiraWorkItemGoals` reads from the panel resolver over five minutes on your demo site and count "User is not permitted to query this organization"; add retry with jitter and a cached last-known value. |

Also undocumented: any rate limit on `requestTeamworkGraph` (the rate-limits page covers the connector SDK only).

## Manifest snippets copied from the docs

Only snippets the docs give verbatim; nothing here is adapted to Exit Clause.

`rovo:agent` example, copied from https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/ (upd. Oct 2, 2026):

```yaml
modules:
  rovo:agent: 
    - key: risk-agent
      name: "My Risk Register Assistant"
      description: A Rovo Agent that helps you manage your project risks
      icon: resource:example-resource;icons/risk-agent.svg
      prompt: |
        You are a helpful assistant that helps users manage their project risks. 
        You can retrieve risks from the risk register, create new risks and update existing ones.
      conversationStarters:
        - Fetch my active project risks
        - Fetch my highest priority risks
        - Create a new risk
      actions:
        - fetch-all-risks
        - fetch-risk-by-priority
        - create-risk
        - update-risk
resources:
  - key: example-resource
    path: static/hello-world/build
```

`action` example, copied from https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/ (upd. Aug 3, 2026):

```yaml
modules:
  action:
    - key: fetch-timesheet-by-date
      name: Fetch timesheet by date
      function: getTimesheetByDate
      actionVerb: GET
      description: |
        Retrieve a user's timesheet based on a date
      inputs:
        timesheetDate:
          title: Timesheet Date
          type: string
          required: true
          description: "The date that the user wants a timesheet for"
  function:
    - key: getTimesheetByDate
      handler: index.getTimesheetByDate
```

`rovo:mcp` example, first lines of the docs example (the full example also defines an `update-timesheet` action with `actionVerb: UPDATE`), copied from https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ (upd. Nov 24, 2026):

```yaml
modules:
  rovo:mcp:
    - key: timesheet-mcp
      name: "Timesheet MCP"
      tools:
        - fetch-timesheet-by-date
        - update-timesheet
```

`app.rovo` example, copied from https://developer.atlassian.com/platform/forge/manifest-reference/ (upd. Dec 9, 2026):

```yaml
app:
  rovo:
    tag: acme
    description: Categorise and auto-triage Jira tickets
    keywords:
      - ticket-analysis
      - triage
      - categorisation
```

Graph scopes, copied from https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/ (upd. Feb 11, 2026, OLD). Exit Clause's own scope names (from the scopes page table, section 4) are `read:graph:issue:jira`, `read:graph:goal:atlassian` and `read:graph:goal-update:atlassian`:

```yaml
permissions:
  scopes:
    - 'read:graph:user:atlassian'
    - 'read:graph:team:atlassian'
```

Offline impersonation, copied from https://developer.atlassian.com/platform/forge/manifest-reference/permissions/ (upd. Sep 16, 2026). The page shows no graph scope in this form (open question 3):

```yaml
permissions:
  scopes:
    read:confluence-content.summary:
      allowImpersonation: true
    write:confluence-content:
      allowImpersonation: false
    write:jira-work: {}
```
