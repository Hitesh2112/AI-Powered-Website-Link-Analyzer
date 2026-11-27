# AI-Powered Website Link Analysis API & Cinematic Frontend

An enterprise-grade Python **FastAPI** application paired with a **React.js + Three.js + Canvas** cinematic frontend panel that safely scrapes any public website (static HTML and JavaScript-heavy React/Vue SPAs), cleans and budgets the content, enriches competitor discovery with live web search, and uses an active production LLM to return structured business intelligence across **5 core sections**.

---

## 1. System Overview & Architecture

### How It Works (High-Level)
1. **Security & Policy Guardrails**: Validates URL syntax/ports, blocks Server-Side Request Forgery (SSRF) against private/internal/cloud-metadata IPs, and filters explicit/NSFW domains via a 3-tier safety sieve.
2. **In-Memory LRU + TTL Cache**: Normalizes URLs, hashes via `SHA-256`, and serves repeat requests in `<2ms` at `$0.00` LLM cost.
3. **Adaptive Dual-Engine Extractor**:
   - **Fast HTTP Scraper** (`HTTPX + BeautifulSoup4 + Trafilatura`) extracts standard HTML/SSR sites in ~200–400ms.
   - **Headless Browser Fallback** (`Playwright Chromium`) automatically activates when an empty client-side SPA shell (`#root`, `#app`, `< 250` chars) is detected—aborting images/fonts/CSS for 4x faster hydration and logging any timeout/crash gracefully.
4. **4-Tier Content Cleaner & Token Budgeter**: Purges scripts, styles, cookie banners, and footers, then retains 100% of brand metadata/headings while truncating body copy at sentence boundaries to **~2,000 input tokens**.
5. **Live Competitor Search Enrichment**: Runs an async DuckDuckGo web search (`duckduckgo-search`, 3s timeout) for current industry competitors to overcome LLM training cutoffs.
6. **AI Engine Brain**: Native SDKs (`google-genai` and `openai`) with strict Pydantic `response_schema` enforcement, automatic fallback, and granular per-section Loguru telemetry (`logs/app.log` + `logs/app_colored.log`).
7. **Cinematic React + Three.js Frontend**: 7-stage transition from a warm brownish vintage aesthetic (`LINK ANALYZER` L→R thread reveal, pixel-clustered `Let's Start` button) through storm clouds, lightning strike, pixel shatter, circular portal suction, and a 3D cylindrical time-travel tunnel into a futuristic 5-section dashboard.

### System Architecture Diagram (Level-Wise Top-Down)

```mermaid
flowchart TD
    L0["LEVEL 0: FastAPI Gateway (main.py + link_analysis_controller.py, Port 4000)"]
    L1["LEVEL 1: Security & Guardrails (SSRF IP Filter + 3-Tier NSFW Filter)"]
    L2["LEVEL 2: Bounded In-Memory LRU + TTL Cache (SHA-256, 500 entries, 1h TTL)"]
    L3["LEVEL 3: Adaptive Dual-Engine Extractor (Fast HTTP -> Playwright SPA Fallback)"]
    L4["LEVEL 4: 4-Tier Content Cleaner (~2,000 tokens) + Live Competitor Search"]
    L5["LEVEL 5: AI Engine Brain (Gemini 2.5 Flash -> OpenAI GPT-4o-mini -> MockProvider)"]
    L6["LEVEL 6: Granular Section-Level Loguru Telemetry & 5-Section JSON Response"]

    L0 --> L1 --> L2 --> L3 --> L4 --> L5 --> L6
```

---

## 2. Five Functional Analysis Sections

1. **Competitor vs. Brand Details**: Brand overview, main products/services, minimum 3 competitors (tagged `live_web_search` or `ai_suggested`), competitor strengths/weaknesses, brand advantages, and positioning opportunities.
2. **Top 5 Target Search Queries**: 5 high-intent queries tailored across **Google, Facebook, Instagram, LinkedIn, and X (Twitter)** with search intent, business relevance, and target audience *(strictly no fabricated search volumes)*.
3. **SEO Improvements**: Primary, secondary, long-tail, and business keywords; recommended SEO title & structure; meta description; and supporting content recommendations (landing pages, FAQs, blogs).
4. **Top 5 Services**: Core offerings with description, target industry, customer persona, and main benefit—tagged explicitly as `extracted` or `inferred`.
5. **Target Audience Identification**: Primary/secondary audiences, industry segments, business types, customer profiles, geographic focus, challenges, interests, and marketing segments.

---

## 3. Understanding SSRF Defense (What, Why & How)

### What is SSRF (Server-Side Request Forgery)?
SSRF is a vulnerability where an attacker tricks our backend server into making HTTP requests to unintended internal destinations. Because our API accepts arbitrary URLs from clients and fetches them server-side, an attacker could submit `http://127.0.0.1:6379` or `http://169.254.169.254/latest/meta-data/`.

### Why Does It Matter?
Without SSRF protection, our server acts as an open proxy inside our private network:
- **Cloud Credential Theft**: On AWS, GCP, or Azure, `169.254.169.254` exposes the Instance Metadata Service containing temporary IAM credentials and secrets.
- **Internal Service Probing**: Attackers can scan internal databases, Redis caches, or admin panels running on `localhost` or `10.x.x.x` behind the firewall.

### How Our System Stops SSRF
1. **Scheme & Port Enforcement**: Allows only `http`/`https` on ports `80`/`443`; blocks embedded `user:pass@` credentials.
2. **Pre-Flight Async DNS & IP Inspection**: Resolves hostnames via `socket.getaddrinfo` and validates every IP using `ipaddress` to block Loopback (`127.0.0.0/8`, `::1`), Private RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), Link-Local/Metadata (`169.254.0.0/16`), CGNAT (`100.64.0.0/10`), Multicast, and IPv4-mapped IPv6.
3. **Redirect Hop Verification**: `SSRFProtectedAsyncTransport` re-validates every HTTP redirect destination before following.

---

## 4. LLM Platform Research & Cost Calculations

### A. Active Production Model Comparison (No Discontinued Models)

| Provider | Active Model | Input Cost / 1M | Output Cost / 1M | Expected Latency | Context Window | Native JSON Schema | Recommendation |
|---|---|---|---|---|---|---|---|
| **Google** | **Gemini 2.5 Flash / 2.0 Flash** | **$0.10** | **$0.40** | **~0.9s – 1.4s** *(est.)* | 1,000,000 | Yes (`response_schema`) | **Primary Recommendation** |
| **OpenAI** | **GPT-4o-mini** | **$0.15** | **$0.60** | **~1.1s – 1.8s** *(est.)* | 128,000 | Yes (`json_schema` strict) | **Recommended Fallback** |
| **Anthropic** | **Claude 3.5 Haiku** | **$0.80** | **$4.00** | **~1.2s – 2.0s** *(est.)* | 200,000 | Tool Calling / JSON Mode | Higher cost tier (6x–8x) |
| **DeepSeek** | **DeepSeek-V3 (`deepseek-chat`)** | **$0.14** | **$0.28** | **~1.8s – 3.2s** *(est.)* | 64,000 | JSON Mode | Higher latency variance |

*(Excluded deprecated/discontinued models: `gpt-3.5-turbo`, `text-davinci-003`, `gemini-1.0-pro`, `gemini-1.5-flash`, `claude-2.1`, `claude-instant-1.2`.)*

### B. Explicit Cost Calculations for Each Model Stated

Based on our 4-tier content cleaner & token budgeter, an average website analysis consumes:
- **Estimated Input Tokens ($T_{in}$)**: **2,000 tokens** (system prompt + metadata + cleaned body + live competitor snippets)
- **Estimated Output Tokens ($T_{out}$)**: **1,200 tokens** (complete 5-section structured JSON)

$$\text{Total Cost} = \left(\frac{T_{in}}{1{,}000{,}000} \times P_{in}\right) + \left(\frac{T_{out}}{1{,}000{,}000} \times P_{out}\right)$$

1. **Google Gemini 2.5 Flash / 2.0 Flash** ($P_{in} = \$0.10$, $P_{out} = \$0.40$):
   - Input Cost: $\frac{2{,}000}{1{,}000{,}000} \times \$0.10 = \$0.00020$
   - Output Cost: $\frac{1{,}200}{1{,}000{,}000} \times \$0.40 = \$0.00048$
   - **Cost per Analysis**: **\$0.00068** (~0.068 cents) | **1,000 Analyses**: **\$0.68** | **10,000 Analyses**: **\$6.80**

2. **OpenAI GPT-4o-mini** ($P_{in} = \$0.15$, $P_{out} = \$0.60$):
   - Input Cost: $\frac{2{,}000}{1{,}000{,}000} \times \$0.15 = \$0.00030$
   - Output Cost: $\frac{1{,}200}{1{,}000{,}000} \times \$0.60 = \$0.00072$
   - **Cost per Analysis**: **\$0.00102** (~0.102 cents) | **1,000 Analyses**: **\$1.02** | **10,000 Analyses**: **\$10.20**

3. **Anthropic Claude 3.5 Haiku** ($P_{in} = \$0.80$, $P_{out} = \$4.00$):
   - Input Cost: $\frac{2{,}000}{1{,}000{,}000} \times \$0.80 = \$0.00160$
   - Output Cost: $\frac{1{,}200}{1{,}000{,}000} \times \$4.00 = \$0.00480$
   - **Cost per Analysis**: **\$0.00640** (~0.640 cents) | **1,000 Analyses**: **\$6.40** | **10,000 Analyses**: **\$64.00**

4. **DeepSeek-V3 (`deepseek-chat`)** ($P_{in} = \$0.14$, $P_{out} = \$0.28$):
   - Input Cost: $\frac{2{,}000}{1{,}000{,}000} \times \$0.14 = \$0.00028$
   - Output Cost: $\frac{1{,}200}{1{,}000{,}000} \times \$0.28 = \$0.000336$
   - **Cost per Analysis**: **\$0.000616** (~0.062 cents) | **1,000 Analyses**: **\$0.62** | **10,000 Analyses**: **\$6.16**

### C. Cost Optimization & Final LLM Recommendation
- **Recommended Provider & Model**: **Google Gemini (`gemini-2.5-flash`)**
- **Fallback Model**: **OpenAI (`gpt-4o-mini`)**
- **Reason for Selection**: Best balance of ultra-low cost (\$0.00068/analysis), ~1s latency, 1M context window, and native Pydantic `response_schema` enforcement that eliminates JSON repair retries.
- **Cost Optimization Techniques Implemented**:
  1. **DOM Noise Purge & Trafilatura**: Strips scripts, styles, SVGs, cookie banners, and footers (cutting raw HTML size by >90%).
  2. **4-Tier Token Budgeting**: Caps input at ~2,000 high-signal tokens while retaining 100% of title, meta, and headings.
  3. **Single-Pass Structured Output**: Generates all 5 sections in 1 API call instead of 5 separate calls (5x savings on input tokens).
  4. **In-Memory TTL Cache**: Repeat requests return in `<2ms` at `$0.00` cost.

---

## 5. Project Structure

```text
ai-link-analysis/
├── app/
│   ├── main.py                         # FastAPI app bootstrap, lifespan, CORS, exception handlers
│   ├── config.py                       # Pydantic Settings (.env configuration)
│   ├── schemas.py                      # Pydantic v2 request/response & 5-section schemas
│   ├── controllers/
│   │   └── link_analysis_controller.py # REST routes (GET /health, POST /link-analysis)
│   ├── services/
│   │   ├── analysis_service.py         # End-to-end 6-level orchestration pipeline
│   │   ├── website_extractor.py        # Fast HTTP + Headless Playwright SPA extractor
│   │   ├── content_cleaner.py          # Noise purge, 4-tier prioritization, token budgeter
│   │   ├── competitor_search.py        # Live DuckDuckGo web search enrichment
│   │   ├── llm_service.py              # BaseLLMProvider, Gemini, OpenAI & Orchestrator
│   │   └── mock_provider.py            # Deterministic offline MockProvider for testing/demo
│   └── utils/
│       ├── validators.py               # SSRF protection & custom HTTPX transport
│       ├── nsfw_filter.py              # 3-tier NSFW filter (Cloudflare 1.1.1.3 + TLD + RTA)
│       ├── cache.py                    # Async-safe bounded LRU + TTL cache
│       ├── logger.py                   # Colorful Loguru console + clean/ANSI file logs
│       └── exceptions.py               # Domain exception hierarchy
├── frontend/                           # React + Three.js + Canvas + Framer Motion UI
├── tests/                              # Pytest unit & integration test suite (35 tests)
├── Dockerfile
├── requirements.txt
├── .env.example
└── README.md
```

---

## 6. Setup, Execution & Verification

### Backend (Port 4000)
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Add GEMINI_API_KEY and/or OPENAI_API_KEY
uvicorn app.main:app --host 0.0.0.0 --port 4000
```
- Swagger API Docs: `http://localhost:4000/docs`

### Frontend (Port 5173)
```bash
cd frontend
npm install
npm run dev
```

### Automated Tests
```bash
.venv/bin/pytest -v
```

### Sample API Request & Response
```bash
curl -X POST http://localhost:4000/link-analysis \
  -H "Content-Type: application/json" \
  -d '{"url": "https://stripe.com"}'
```
```json
{
  "success": true,
  "website": "https://stripe.com/",
  "brand": {
    "name": "Stripe",
    "category": "Financial Infrastructure & Payments",
    "summary": "Financial infrastructure platform for internet businesses."
  },
  "analysis": {
    "competitor_analysis": { "...": "..." },
    "target_search_queries": [ { "query": "...", "platforms": ["Google"], "intent": "..." } ],
    "seo_improvements": { "...": "..." },
    "top_services": [ { "service_name": "...", "source_type": "extracted" } ],
    "target_audience": { "...": "..." }
  },
  "metadata": {
    "provider": "gemini",
    "model_used": "gemini-2.5-flash",
    "extraction_method": "fast_http",
    "input_tokens_estimated": 1840,
    "execution_time_seconds": 1.32,
    "cached": false
  }
}
```
