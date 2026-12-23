# StackCostIndex MCP Server

Read-only [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) server over Streamable HTTP (`/mcp`, no authentication) for **StackCostIndex** ([stackcostindex.com](https://stackcostindex.com)), operated by Cane Capital LLC.

## Coverage
- **Workflow Automation**: Make (Core, Pro, Teams), Zapier (Pro, Team), n8n (Cloud & Self-Hosted)
- **Voice AI & LLM APIs**: ElevenLabs (Free–Business) and 10 LLM models across OpenAI, Anthropic, and xAI
- **Managed WordPress Hosting**: Kinsta, Cloudways, WP Engine

## Tools (all read-only)
- `list_coverage` — covered categories, vendors, models, and calculators
- `compare_automation_cost` — Make vs Zapier vs n8n Cloud & Self-Hosted TCO
- `estimate_llm_api_cost` — single-model or 10-model LLM token cost calculator
- `estimate_voice_ai_cost` — ElevenLabs voice agent plan & overage calculator
- `compare_wordpress_hosting` — Kinsta vs Cloudways vs WP Engine comparison
- `get_calculator_url` — UTM-tagged link to live calculators on stackcostindex.com

## Quickstart
```bash
npm install
npm start        # http://0.0.0.0:8787/mcp (override with HOST, PORT)
npm test         # runs automated verification against dataset & live URLs
```

## License
MIT (code). Dataset is free to cite with attribution to StackCostIndex and a link to https://stackcostindex.com/data/.
