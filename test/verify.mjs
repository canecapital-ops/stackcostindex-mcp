import { createServer as createHttpServer } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { handleFetch } from "../src/handler.mjs";
import {
  DATASET_SHA256, voiceLlmData,
  calcMakeMonthly, calcZapierMonthly, calcN8nCloudMonthly, calcN8nSelfHostedMonthly,
  calcElevenLabsPlanMonthly, calcLlmMonthly, calcKinstaMonthly, calcCloudwaysMonthly, calcWpEngineMonthly,
} from "../src/data.mjs";

const checks = [];
function check(name, pass, detail = "") {
  checks.push({ name, pass: Boolean(pass), detail });
  if (!pass) console.error("FAIL:", name, detail);
}

const httpServer = createHttpServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  const request = new Request("http://127.0.0.1" + req.url, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body });
  const response = await handleFetch(request);
  res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
  res.end(Buffer.from(await response.arrayBuffer()));
});

await new Promise((r) => httpServer.listen(0, "127.0.0.1", r));
const port = httpServer.address().port;
const baseUrl = "http://127.0.0.1:" + port;

try {
  const hRes = await fetch(baseUrl + "/health");
  const hJson = await hRes.json();
  check("health status 200", hRes.status === 200);
  check("health auth none", hJson.auth === "none");
  check("health dataset sha256", hJson.dataset?.sha256 === DATASET_SHA256);

  const client = new Client({ name: "verify", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(baseUrl + "/mcp"));
  await client.connect(transport);
  const tools = await client.listTools();
  check("6 tools registered", tools.tools.length === 6, "got " + tools.tools.length);
  for (const t of tools.tools) check("tool readOnlyHint: " + t.name, t.annotations?.readOnlyHint === true);

  async function call(name, args = {}) {
    const res = await client.callTool({ name, arguments: args });
    return { raw: res, text: res.content?.[0]?.text || "", s: res.structuredContent || {}, isError: Boolean(res.isError) };
  }

  function hasRequired(label, r) {
    check(label + ": not error", !r.isError);
    check(label + ": has disclaimer", Boolean(r.s.disclaimer) && /not financial|informational/i.test(r.text));
    check(label + ": has verification date", Boolean(r.s.lastVerifiedDate));
    check(label + ": has sources", Array.isArray(r.s.sources) && r.s.sources.length > 0);
    check(label + ": has UTM calculator link", typeof r.s.calculatorUrl === "string" && r.s.calculatorUrl.includes("utm_source=mcp"));
    check(label + ": labels figure type", Boolean(r.s.figureType));
  }

  let r = await call("list_coverage");
  hasRequired("list_coverage", r);
  check("list_coverage: 10 LLM models", r.s.llmModels?.length === 10);

  // Automation tests
  for (const [wf, steps, billing] of [[10000, 5, "annual"], [50000, 4, "monthly"], [100, 1, "annual"]]) {
    r = await call("compare_automation_cost", { workflows_per_month: wf, steps_per_workflow: steps, billing });
    hasRequired("automation " + wf + "x" + steps + " " + billing, r);
    const act = wf * steps;
    check("automation Make matches", r.s.figures?.make?.monthlyUsd === calcMakeMonthly(act, "core", billing).monthlyUsd);
    check("automation Zapier matches", r.s.figures?.zapier?.monthlyUsd === calcZapierMonthly(act, "pro", billing).monthlyUsd);
    check("automation n8n Cloud matches", r.s.figures?.n8nCloud?.monthlyUsd === calcN8nCloudMonthly(wf, billing).monthlyUsd);
    check("automation n8n Self matches", r.s.figures?.n8nSelfHosted?.monthlyUsd === calcN8nSelfHostedMonthly(wf, 2, 90).monthlyUsd);
  }

  // LLM tests (all 10 models + single model + negative)
  r = await call("estimate_llm_api_cost", { requests_per_month: 100000, avg_input_tokens: 1000, avg_output_tokens: 300, cache_hit_ratio: 0.5 });
  hasRequired("llm all 10", r);
  check("llm all 10 returned", r.s.comparisons?.length === 10);

  for (const m of voiceLlmData.llmModels) {
    const exp = calcLlmMonthly(m.id, 50000, 1500, 500, 0.25);
    r = await call("estimate_llm_api_cost", { model_id: m.id, requests_per_month: 50000, avg_input_tokens: 1500, avg_output_tokens: 500, cache_hit_ratio: 0.25 });
    hasRequired("llm " + m.id, r);
    check("llm " + m.id + " monthly matches", r.s.figures?.monthlyUsd?.value === exp.monthlyUsd);
  }

  r = await call("estimate_llm_api_cost", { model_id: "nonexistent-model", requests_per_month: 1000, avg_input_tokens: 100, avg_output_tokens: 100 });
  check("unknown LLM returns isError", r.isError === true);

  // Voice AI tests
  for (const mins of [50, 500, 2000, 20000]) {
    const exp = calcElevenLabsPlanMonthly(mins, "annual");
    r = await call("estimate_voice_ai_cost", { minutes_per_month: mins, billing: "annual" });
    hasRequired("voice " + mins, r);
    check("voice " + mins + " matches", r.s.figures?.monthlyUsd?.value === exp.monthlyUsd);
  }

  // Hosting tests
  for (const [sites, visits] of [[1, 25000], [5, 100000], [20, 500000]]) {
    r = await call("compare_wordpress_hosting", { sites, monthly_visits: visits, billing: "annual" });
    hasRequired("hosting " + sites + "x" + visits, r);
    check("hosting Kinsta matches", r.s.figures?.kinsta?.monthlyUsd === calcKinstaMonthly(sites, visits, "annual").monthlyUsd);
    check("hosting Cloudways matches", r.s.figures?.cloudways?.monthlyUsd === calcCloudwaysMonthly(sites, visits).monthlyUsd);
    check("hosting WP Engine matches", r.s.figures?.wpengine?.monthlyUsd === calcWpEngineMonthly(sites, visits, "annual").monthlyUsd);
  }

  // Calculator URL
  r = await call("get_calculator_url", { slug: "make-vs-zapier-cost-calculator" });
  hasRequired("get_calculator_url", r);
  check("get_calculator_url path", r.s.calculatorUrl.includes("/make-vs-zapier-cost-calculator/"));

  // Live URL checks
  const liveUrls = [
    "https://stackcostindex.com/data/stack-cost-dataset.json",
    "https://stackcostindex.com/workflow-automation-tco-calculator/",
    "https://stackcostindex.com/make-vs-zapier-cost-calculator/",
    "https://stackcostindex.com/llm-workflow-token-cost-calculator/",
    "https://stackcostindex.com/elevenlabs-cost-calculator/",
    "https://stackcostindex.com/managed-wordpress-tco-calculator/",
    "https://stackcostindex.com/icons/icon-512.png",
  ];
  for (const u of liveUrls) {
    try {
      const resp = await fetch(u, { method: "HEAD" });
      check("live URL 200: " + u, resp.status === 200, "status " + resp.status);
    } catch (e) {
      check("live URL 200: " + u, false, String(e));
    }
  }

  await client.close();
} finally {
  httpServer.close();
}

const passed = checks.filter((c) => c.pass).length;
const failed = checks.length - passed;
const out = { plugin: "stackcostindex", timestamp: new Date().toISOString(), passed, failed, total: checks.length, checks };
fs.writeFileSync(path.resolve(import.meta.dirname, "results.json"), JSON.stringify(out, null, 2) + "\n");
console.log("StackCostIndex verify: " + passed + "/" + checks.length + " passed (" + failed + " failed)");
if (failed > 0) process.exit(1);
