# StackCostIndex plugin - testing instructions (draft for reviewers)

The server is read-only, needs no authentication, and collects no user data.

## Local test (no hosting needed)
1. `npm install`
2. `npm start` (serves MCP Streamable HTTP at http://0.0.0.0:8787/mcp; health at /health)
3. `npm test` - calls every tool with the official MCP client and verifies outputs against the vendor pricing dataset and live calculator URLs.

## Tool checks
| Prompt | Expected tool | Expected result |
|---|---|---|
| What vendors and models do you cover? | list_coverage | Automation, Voice AI, 10 LLM models, 3 WordPress hosts, 21 calculators |
| Compare Make, Zapier, and n8n for 10,000 5-step workflows/month | compare_automation_cost | Make Core, Zapier Pro, n8n Cloud (published) + n8n Self-Hosted (illustrative) |
| Estimate LLM API cost for 100,000 requests/mo (1000 in, 300 out) | estimate_llm_api_cost | Sorted comparison across all 10 covered models |
| ElevenLabs cost for 2,000 agent minutes/month? | estimate_voice_ai_cost | Matched plan + overage + effective per-minute rate |
| Compare Kinsta, Cloudways, and WP Engine for 5 sites and 100k visits/mo | compare_wordpress_hosting | Monthly and annual published pricing for all three |
| Cost for an unlisted model 'foo-99'? | estimate_llm_api_cost {model_id: "foo-99", ...} | Error: not covered; lists covered model IDs |
