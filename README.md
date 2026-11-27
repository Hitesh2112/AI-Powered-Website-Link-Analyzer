# Link Analyzer — AI-Powered Website Intelligence API

![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Pydantic v2](https://img.shields.io/badge/Pydantic-v2-E92063?style=for-the-badge&logo=pydantic&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Gemini%202.5%20Flash-Primary%20LLM-4285F4?style=for-the-badge&logo=google&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-Adaptive%20SPA-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)

A production-ready **FastAPI** intelligence engine that ingests any public website URL, verifies network and brand safety, adaptively extracts both static HTML and JavaScript-rendered Single-Page Applications (SPAs), enriches market context with live web search, and synthesizes a strictly typed, **5-section business intelligence report** via structured LLM inference.

---

## 1. System Architecture

### A. Layered Request Pipeline (Top-Down)

```mermaid
flowchart TD
    classDef ingress fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#E0F2FE;
    classDef guard fill:#1E1B4B,stroke:#F59E0B,stroke-width:2px,color:#FEF3C7;
    classDef cache fill:#064E3B,stroke:#10B981,stroke-width:2px,color:#D1FAE5;
    classDef extract fill:#172554,stroke:#60A5FA,stroke-width:2px,color:#DBEAFE;
    classDef ai fill:#3B0764,stroke:#C084FC,stroke-width:2px,color:#F3E8FF;
    classDef out fill:#042F2E,stroke:#2DD4BF,stroke-width:2px,color:#CCFBF1;

    Client["Client Application / Frontend"]:::ingress --> L0

    subgraph L0["LEVEL 0 · API Ingress & Routing"]
        Gateway["app/main.py (CORS, Lifespan, Global Exception Handlers)"]:::ingress
        Controller["app/controllers/link_analysis_controller.py (POST /link-analysis, GET /health)"]:::ingress
        Gateway --> Controller
    end

    L0 --> L1

    subgraph L1["LEVEL 1 · Security & Brand-Safety Guardrails"]
        Syntax["URL Syntax & Port Check (http/https, ports 80/443)"]:::guard
        SSRF["SSRF Defense (Async DNS + ipaddress Private/Metadata Block)"]:::guard
        Policy["3-Tier Brand-Safety Filter (Cloudflare Family DoH 1.1.1.3 + TLD + Meta)"]:::guard
        Syntax --> SSRF --> Policy
    end

    L1 --> L2

    subgraph L2["LEVEL 2 · Deduplication & Caching"]
        Cache{"Bounded LRU + TTL Cache<br/>SHA-256(Normalized URL) · 500 Max · 1h TTL"}:::cache
    end

    Cache -->|Cache Hit| Response
    Cache -->|Cache Miss| L3

    subgraph L3["LEVEL 3 · Adaptive Dual-Engine Extraction"]
        FastHTTP["Fast HTTP Scraper (HTTPX + Sec-Fetch Headers + BS4)"]:::extract
        SPACheck{"SPA Shell Detected?<br/>(Visible text < 250 chars or empty #root/#app)"}:::extract
        Playwright["Headless Chromium (Playwright)<br/>Blocks images/fonts/CSS for 4x speed"]:::extract
        FastHTTP --> SPACheck
        SPACheck -->|Yes| Playwright
    end

    SPACheck -->|No| L4
    Playwright --> L4

    subgraph L4["LEVEL 4 · Cleaning, Token Budgeting & Live Enrichment"]
        Cleaner["4-Tier Cleaner & Trafilatura<br/>Retains Metadata/Headings · Sentence-Truncated (~2,000 tokens)"]:::extract
        LiveSearch["Live Competitor Web Search (ddgs)<br/>Async 5s Timeout · Conditional Dual Query"]:::extract
        Cleaner --> LiveSearch
    end

    L4 --> L5

    subgraph L5["LEVEL 5 · AI Engine Brain & Fallback Orchestrator"]
        Gemini["Primary: Google Gemini (v1beta, response_schema, thinking_budget=0)"]:::ai
        OpenAI["Fallback: OpenAI GPT-4o-mini (strict json_schema)"]:::ai
        Mock["Offline CI/Demo: Deterministic MockProvider"]:::ai
        Gemini -->|On Error / Quota| OpenAI
        OpenAI -.->|No Keys Configured| Mock
    end

    L5 --> L6

    subgraph L6["LEVEL 6 · Validation, Telemetry & Delivery"]
        Audit["Per-Section Pydantic Audit & Colorful Loguru Logs (logs/app.log)"]:::out
        Store["Store in TTL Cache"]:::out
        Response["200 OK · Structured 5-Section JSON"]:::out
        Audit --> Store --> Response
    end
```

---

### B. End-to-End Execution Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as FastAPI Controller
    participant SEC as Security & Brand Guard
    participant CACHE as TTL Cache
    participant EXT as Adaptive Extractor
    participant WEB as Live Search (ddgs)
    participant AI as LLM Orchestrator

    C->>API: POST /link-analysis {"url": "https://stripe.com"}
    API->>SEC: Validate syntax, resolve DNS, check SSRF & Brand-Safety DoH
    SEC-->>API: Safe Public IP Verified
    API->>CACHE: Lookup SHA-256(normalized_url)
    alt Cache Hit (force_refresh=false)
        CACHE-->>C: 200 OK (cached=true, <2ms)
    else Cache Miss
        API->>EXT: Fetch via Fast HTTP (HTTPX + SSRFProtectedAsyncTransport)
        alt Client-Side JS SPA Detected
            EXT->>EXT: Escalate to Headless Playwright (assets blocked)
        end
        EXT-->>API: Raw HTML + Tier-3 Meta Rating Verified
        API->>API: Clean DOM & Budget Payload (~2,000 tokens)
        API->>WEB: Search real-time competitors (5s timeout)
        WEB-->>API: Top 5–10 live competitor snippets
        API->>AI: Generate 5 sections (Gemini -> OpenAI fallback)
        AI-->>API: Validated LinkAnalysisPayload + Per-Section Logs
        API->>CACHE: Store response (TTL 3600s)
        API-->>C: 200 OK (Structured 5-Section JSON)
    end
```

---

## 2. Systematic Backend Breakdown

### A. API Gateway & Controllers (`app/main.py`, `app/controllers/link_analysis_controller.py`)
- **`app/main.py`**: Initializes FastAPI with lifespan hooks, CORS middleware, and global exception handlers mapping domain exceptions (`LinkAnalysisError`), request validation errors (`422`), and unexpected errors (`500`) to a uniform `ErrorResponse` contract.
- **`app/controllers/link_analysis_controller.py`**: Exposes `GET /health` and `POST /link-analysis` via an `APIRouter`, delegating orchestration to `LinkAnalysisService`.

### B. Security & Brand-Safety Guardrails (`app/utils/validators.py`, `app/utils/nsfw_filter.py`)
- **Multi-Layer SSRF Protection**:
  - Restricts schemes to `http`/`https` and destination ports to `80`/`443`, rejecting embedded `user:pass@` credentials.
  - Performs pre-flight asynchronous DNS resolution (`socket.getaddrinfo`) and inspects all resolved IPv4/IPv6 addresses via Python's `ipaddress` module to block **Loopback** (`127.0.0.0/8`, `::1`), **Private RFC1918** (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), **Link-Local / Cloud Metadata** (`169.254.0.0/16`), **CGNAT** (`100.64.0.0/10`), **Multicast**, **Reserved**, and **IPv4-mapped IPv6** addresses.
  - Enforces `SSRFProtectedAsyncTransport` on every HTTP redirect hop so `302` redirects cannot bypass validation.
- **Three-Tier Brand-Safety & Content Policy Filter**:
  - **Tier 1**: Asynchronous DNS-over-HTTPS query against Cloudflare Family (`1.1.1.3`) to screen policy-restricted or malicious domains.
  - **Tier 2**: Domain TLD and keyword pattern heuristics for instant pre-fetch rejection.
  - **Tier 3**: HTML `<meta name="rating">` inspection (`RTA-5042-1996-1400-1577-RTA`, `restricted`, `mature`) before any content reaches the LLM.

### C. Bounded LRU + TTL Cache (`app/utils/cache.py`)
- Normalizes URLs (lowercasing scheme/host, removing trailing slashes, fragments, and tracking parameters such as `utm_*`, `fbclid`, `gclid`) and hashes them with `SHA-256`.
- Uses an `asyncio.Lock`-guarded `TTLCache(maxsize=500, ttl=3600)` so repeat queries resolve in `<2ms` at zero LLM cost, while supporting `"force_refresh": true` to bypass cache on demand.

### D. Adaptive Dual-Engine Extractor & Token Budgeter (`app/services/website_extractor.py`, `app/services/content_cleaner.py`)
- **Fast HTTP Scraper**: Uses `HTTPX` with modern browser `Sec-Fetch-*` headers and `SSRFProtectedAsyncTransport` to fetch standard HTML/SSR websites in ~200–800ms.
- **SPA Escalation**: `detect_spa_shell` checks if visible text is `<250` characters or contains an empty `#root`/`#app`/`__next` mount node. If triggered, `fetch_with_playwright` launches headless Chromium while aborting `image`, `media`, `font`, and `stylesheet` requests for 4x faster hydration, logging any timeout/crash cleanly and falling back gracefully.
- **4-Tier Content Prioritization & Filtering**:
  - **Noise Purge**: Removes `<script>`, `<style>`, `<noscript>`, `<svg>`, `<canvas>`, `<iframe>`, `<form>`, `<button>`, plus cookie/GDPR/footer/modal nodes.
  - **Tier 1 (Never Truncated)**: URL, `<title>`, `<meta name="description">`, OpenGraph tags, `<h1>`.
  - **Tier 2**: `<h2>`/`<h3>` subheadings and `<nav>` service links.
  - **Tier 3**: Main body text extracted via `Trafilatura` (with BeautifulSoup `<p>`/`<li>` fallback), truncated cleanly at **sentence boundaries** to keep total input around **~2,000 tokens**.
  - **Tier 4**: `<details>` FAQ snippets.

### E. Live Competitor Search & AI Engine Brain (`app/services/competitor_search.py`, `app/services/llm_service.py`, `app/services/mock_provider.py`)
- **Live Competitor Enrichment**: Queries DuckDuckGo (`ddgs`) asynchronously (`5.0s` timeout) for `"{brand} competitors alternatives"` (with a conditional secondary query if `<5` snippets return) so competitor analysis reflects current market players rather than static training cutoffs.
- **Native SDK Orchestrator**:
  - **Primary (`GeminiProvider`)**: Uses `google-genai` targeting `v1beta` with `response_schema=LinkAnalysisPayload`, `temperature=0.2`, and `ThinkingConfig(thinking_budget=0)` for `2.5` models—cutting structured JSON latency significantly while wrapped in `asyncio.to_thread`.
  - **Fallback (`OpenAIProvider`)**: Uses `AsyncOpenAI` with strict `response_format=LinkAnalysisPayload` if the primary provider fails or hits quota.
  - **Offline (`MockProvider`)**: Isolated in `app/services/mock_provider.py` for deterministic offline testing and CI/CD.
- **Observability & Error Handling (`app/utils/logger.py`, `app/utils/exceptions.py`)**:
  - `Loguru` outputs color-coded terminal badges (`🚀 BOOT`, `▶ REQUEST`, `🛡️ SECURITY`, `🔞 NSFW_GUARD`, `⚡ CACHE`, `🕸️ SCRAPER`, `🧹 CLEANER`, `🔍 LIVE_SEARCH`, `🧠 AI_ENGINE`) plus a clean rotating `logs/app.log` and per-section tree telemetry (`├─` / `└─`).
  - Typed exceptions map cleanly to HTTP status codes: `400` (`INVALID_URL`, `SSRF_SECURITY_VIOLATION`, `CONTENT_POLICY_VIOLATION`), `422` (`EMPTY_CONTENT`), `502` (`WEBSITE_UNREACHABLE`), and `503` (`LLM_PROVIDER_ERROR`).

---

## 3. LLM Platform Comparison & Cost Economics

### A. Active Production Model Matrix

| Provider | Active Model | Input / 1M Tokens | Output / 1M Tokens | Expected Latency | Context Window | Native JSON Schema | Recommendation |
|---|---|---|---|---|---|---|---|
| **Google** | **Gemini 2.5 Flash / 2.5 Flash-Lite** | **$0.10** | **$0.40** | **~0.9s – 3.5s** *(est.)* | 1,000,000 | Yes (`response_schema`) | **Primary Recommendation** |
| **OpenAI** | **GPT-4o-mini** | **$0.15** | **$0.60** | **~1.1s – 1.8s** *(est.)* | 128,000 | Yes (`json_schema` strict) | **Recommended Fallback** |
| **Anthropic** | **Claude 3.5 Haiku** | **$0.80** | **$4.00** | **~1.2s – 2.0s** *(est.)* | 200,000 | Tool Calling / JSON Mode | Higher cost tier (6x–8x) |
| **DeepSeek** | **DeepSeek-V3 (`deepseek-chat`)** | **$0.14** | **$0.28** | **~1.8s – 3.2s** *(est.)* | 64,000 | JSON Mode | Higher latency variance |

*(Excluded deprecated/discontinued models: `gpt-3.5-turbo`, `text-davinci-003`, `gemini-1.0-pro`, `gemini-1.5-flash`, `claude-2.1`, `claude-instant-1.2`.)*

### B. Explicit Cost Calculations Per Model

With 4-tier content cleaning and token budgeting, an average analysis consumes **$T_{in} = 2{,}000$ input tokens** and **$T_{out} = 1{,}200$ output tokens**:

$$\text{Total Cost} = \left(\frac{T_{in}}{1{,}000{,}000} \times P_{in}\right) + \left(\frac{T_{out}}{1{,}000{,}000} \times P_{out}\right)$$

1. **Google Gemini 2.5 Flash** ($P_{in} = \$0.10$, $P_{out} = \$0.40$):
   - $\frac{2{,}000}{1{,}000{,}000} \times \$0.10 + \frac{1{,}200}{1{,}000{,}000} \times \$0.40 = \$0.00020 + \$0.00048 = \mathbf{\$0.00068}$ / analysis (**\$0.68** per 1,000 | **\$6.80** per 10,000)
2. **OpenAI GPT-4o-mini** ($P_{in} = \$0.15$, $P_{out} = \$0.60$):
   - $\frac{2{,}000}{1{,}000{,}000} \times \$0.15 + \frac{1{,}200}{1{,}000{,}000} \times \$0.60 = \$0.00030 + \$0.00072 = \mathbf{\$0.00102}$ / analysis (**\$1.02** per 1,000 | **\$10.20** per 10,000)
3. **Anthropic Claude 3.5 Haiku** ($P_{in} = \$0.80$, $P_{out} = \$4.00$):
   - $\frac{2{,}000}{1{,}000{,}000} \times \$0.80 + \frac{1{,}200}{1{,}000{,}000} \times \$4.00 = \$0.00160 + \$0.00480 = \mathbf{\$0.00640}$ / analysis (**\$6.40** per 1,000 | **\$64.00** per 10,000)
4. **DeepSeek-V3** ($P_{in} = \$0.14$, $P_{out} = \$0.28$):
   - $\frac{2{,}000}{1{,}000{,}000} \times \$0.14 + \frac{1{,}200}{1{,}000{,}000} \times \$0.28 = \$0.00028 + \$0.000336 = \mathbf{\$0.000616}$ / analysis (**\$0.62** per 1,000 | **\$6.16** per 10,000)

### C. Final LLM Recommendation
- **Primary**: **Google Gemini (`gemini-2.5-flash` with `thinking_budget=0` or `gemini-2.5-flash-lite`)** — lowest cost (\$0.00068/URL), 1M context window, and native Pydantic schema enforcement.
- **Fallback**: **OpenAI (`gpt-4o-mini`)** — automatic failover on API/quota errors.
- **Cost Optimization**: >90% HTML size reduction via DOM purging, single-pass 5-section generation (5x savings vs. per-section calls), and 1-hour TTL caching.

---

## 4. Project Structure

```text
├── app/
│   ├── main.py                         # FastAPI app, lifespan, CORS, global exception handlers
│   ├── config.py                       # Pydantic Settings (.env configuration)
│   ├── schemas.py                      # Pydantic v2 request/response & 5-section schemas
│   ├── controllers/
│   │   └── link_analysis_controller.py # GET /health & POST /link-analysis routes
│   ├── services/
│   │   ├── analysis_service.py         # End-to-end 6-level orchestration pipeline
│   │   ├── website_extractor.py        # Fast HTTP + Headless Playwright SPA extractor
│   │   ├── content_cleaner.py          # Noise purge, 4-tier prioritization, token budgeter
│   │   ├── competitor_search.py        # Live DuckDuckGo (ddgs) search enrichment
│   │   ├── llm_service.py              # BaseLLMProvider, Gemini, OpenAI & Orchestrator
│   │   └── mock_provider.py            # Deterministic offline MockProvider for tests
│   └── utils/
│       ├── validators.py               # SSRF protection & SSRFProtectedAsyncTransport
│       ├── nsfw_filter.py              # 3-tier Brand-Safety & Content Policy filter
│       ├── cache.py                    # Async-safe bounded LRU + TTL cache
│       ├── logger.py                   # Loguru terminal & rotating file logger
│       └── exceptions.py               # Domain exception hierarchy
├── frontend/                           # Interactive React + Three.js UI client
├── tests/                              # Pytest unit & integration suite (35 tests)
├── Dockerfile
├── requirements.txt
├── .env.example
└── README.md
```

---

## 5. Setup, Execution & Testing

```bash
# 1. Create virtual environment & install dependencies
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 2. (Optional) Install Chromium for JS-heavy SPA rendering
playwright install chromium

# 3. Configure environment variables
cp .env.example .env
# Set GEMINI_API_KEY and/or OPENAI_API_KEY in .env

# 4. Start the FastAPI server
uvicorn app.main:app --host 0.0.0.0 --port 4000
```

- **Swagger API Documentation**: `http://localhost:4000/docs`
- **Health Endpoint**: `GET http://localhost:4000/health`

### Automated Test Suite
```bash
.venv/bin/pytest -v
```
- **35 / 35 tests passing**, covering URL/SSRF validation, brand-safety filtering, noise purging & sentence-boundary token budgeting, SPA detection & Playwright fallback degradation, API contract validation, and TTL caching.

---

## 6. Sample API Request & Full Structural Response

### Request
```bash
curl -X POST http://localhost:4000/link-analysis \
  -H "Content-Type: application/json" \
  -d '{"url": "https://stripe.com", "force_refresh": false}'
```

### Full Response Structure (`200 OK`)
```json
{
  "success": true,
  "website": "https://stripe.com/",
  "brand": {
    "name": "Stripe",
    "category": "Financial Infrastructure & Online Payments",
    "summary": "Stripe provides payment processing APIs, billing automation, and financial infrastructure for internet businesses of all sizes."
  },
  "analysis": {
    "competitor_analysis": {
      "brand_overview": "Stripe is a developer-first financial infrastructure platform powering online payments, subscriptions, and global money movement.",
      "main_products_and_services": [
        "Online Payments",
        "Stripe Billing",
        "Stripe Connect",
        "Stripe Radar",
        "Stripe Checkout"
      ],
      "competitors": [
        {
          "competitor_name": "Adyen",
          "main_service": "Enterprise Omnichannel Payment Processing",
          "target_market": "Global Enterprise Retailers",
          "strengths": [
            "Unified in-person and online acquiring",
            "Strong European and enterprise footprint"
          ],
          "weaknesses_or_gaps": [
            "Higher onboarding thresholds for small startups",
            "Less self-serve developer tooling"
          ],
          "source": "live_web_search"
        },
        {
          "competitor_name": "PayPal Braintree",
          "main_service": "Digital Wallets & Merchant Checkout",
          "target_market": "SMBs & E-Commerce Merchants",
          "strengths": [
            "Massive consumer wallet recognition",
            "High checkout conversion for retail shoppers"
          ],
          "weaknesses_or_gaps": [
            "Fragmented API experience across legacy products",
            "Less flexible marketplace payout orchestration"
          ],
          "source": "live_web_search"
        },
        {
          "competitor_name": "Square",
          "main_service": "POS & SMB Commerce Ecosystem",
          "target_market": "Brick-and-Mortar & Local SMBs",
          "strengths": [
            "Integrated POS hardware and software",
            "Simple flat-rate pricing for local sellers"
          ],
          "weaknesses_or_gaps": [
            "Limited international currency coverage",
            "Less suited for custom SaaS billing logic"
          ],
          "source": "live_web_search"
        }
      ],
      "brand_competitive_advantages": [
        "Industry-leading developer documentation and API ergonomics",
        "Comprehensive modular suite covering payments, tax, fraud, and billing"
      ],
      "opportunities_to_improve_positioning": [
        "Publish transparent total-cost-of-ownership comparisons for high-volume enterprises",
        "Expand localized payment method guides for emerging markets"
      ]
    },
    "target_search_queries": [
      {
        "query": "best online payment gateway API for SaaS startups",
        "platforms": ["Google"],
        "intent": "Commercial / Service Search",
        "business_relevance": "Captures technical founders and product teams evaluating payment APIs.",
        "target_audience": "SaaS Founders & Engineering Leads"
      },
      {
        "query": "enterprise global payment infrastructure provider",
        "platforms": ["LinkedIn"],
        "intent": "B2B Vendor Discovery",
        "business_relevance": "Reaches finance and procurement leaders seeking scalable payment orchestration.",
        "target_audience": "CFOs, VP Finance & Enterprise Architects"
      },
      {
        "query": "modern checkout UI UX design inspiration",
        "platforms": ["Instagram"],
        "intent": "Visual Inspiration",
        "business_relevance": "Showcases high-converting checkout flows and brand design.",
        "target_audience": "Product Designers & E-Commerce Founders"
      },
      {
        "query": "reliable online payment processor for small business",
        "platforms": ["Facebook"],
        "intent": "Community & Business Discovery",
        "business_relevance": "Connects with SMB owners seeking trusted payment setups.",
        "target_audience": "Small Business Owners & Online Merchants"
      },
      {
        "query": "best stripe alternatives and payment APIs 2026",
        "platforms": ["X"],
        "intent": "Real-Time Peer Recommendation",
        "business_relevance": "Surfaces in live developer discussions comparing payment stacks.",
        "target_audience": "Developers & Indie Hackers"
      }
    ],
    "seo_improvements": {
      "keyword_recommendations": {
        "primary_keyword": "online payment processing API",
        "secondary_keywords": [
          "subscription billing software",
          "marketplace payment infrastructure",
          "global checkout platform"
        ],
        "long_tail_keywords": [
          "how to accept international payments in SaaS",
          "automated recurring billing API for startups"
        ],
        "relevant_business_keywords": [
          "fintech infrastructure",
          "fraud prevention",
          "embedded finance"
        ]
      },
      "seo_title": {
        "recommended_title": "Stripe | Online Payment Processing API & Financial Infrastructure",
        "primary_keyword_included": "online payment processing API",
        "title_structure": "Brand Name | Primary Keyword & Core Value Proposition"
      },
      "meta_description": {
        "recommended_meta_description": "Accept payments, automate recurring billing, and scale globally with Stripe's developer-first payment processing APIs and financial infrastructure.",
        "summary": "Stripe delivers modular payment APIs and revenue automation for startups and global enterprises.",
        "relevant_keywords": [
          "payment processing API",
          "recurring billing",
          "financial infrastructure"
        ]
      },
      "additional_support_content": [
        {
          "content_type": "Industry Page",
          "topic": "Payment Infrastructure for AI & Usage-Based SaaS",
          "purpose": "Capture emerging AI billing and metered pricing search demand."
        },
        {
          "content_type": "FAQ Page",
          "topic": "Global Payment Compliance, PCI & Tax Automation FAQ",
          "purpose": "Address buyer security and compliance questions early in the funnel."
        },
        {
          "content_type": "Blog Topic",
          "topic": "Optimizing Checkout Conversion Across Local Payment Methods",
          "purpose": "Drive organic mid-funnel traffic from e-commerce growth leads."
        }
      ]
    },
    "top_services": [
      {
        "service_name": "Online Payments",
        "description": "Global card, wallet, and local payment method acceptance via unified APIs.",
        "target_industry": "E-Commerce & SaaS",
        "target_customer": "Online Businesses & Developers",
        "main_benefit": "Maximizes checkout authorization rates across 135+ currencies.",
        "source_type": "extracted"
      },
      {
        "service_name": "Stripe Billing",
        "description": "Recurring subscription, invoicing, and usage-based metering engine.",
        "target_industry": "B2B SaaS & AI Platforms",
        "target_customer": "Finance & Product Teams",
        "main_benefit": "Automates revenue recognition and reduces involuntary churn.",
        "source_type": "extracted"
      },
      {
        "service_name": "Stripe Connect",
        "description": "Multi-party payment splitting, onboarding, and global payouts for platforms.",
        "target_industry": "Marketplaces & Gig Platforms",
        "target_customer": "Platform Businesses",
        "main_benefit": "Simplifies KYC compliance and automated seller payouts.",
        "source_type": "extracted"
      },
      {
        "service_name": "Stripe Radar",
        "description": "Machine-learning fraud detection integrated directly into payment flows.",
        "target_industry": "Digital Commerce",
        "target_customer": "Risk & Operations Teams",
        "main_benefit": "Blocks fraudulent transactions without adding checkout friction.",
        "source_type": "extracted"
      },
      {
        "service_name": "Dedicated Enterprise Migration Advisory",
        "description": "Guided vault migration and custom architecture support for high-volume merchants.",
        "target_industry": "Enterprise Retail & Fintech",
        "target_customer": "Enterprise CTOs & Payment Ops",
        "main_benefit": "De-risks transition from legacy payment processors.",
        "source_type": "inferred"
      }
    ],
    "target_audience": {
      "primary_audience": [
        "Software Startups & SaaS Companies",
        "Digital E-Commerce Brands"
      ],
      "secondary_audience": [
        "Global Enterprises",
        "Two-Sided Marketplaces"
      ],
      "industry_segments": [
        "SaaS & Cloud Software",
        "Retail & E-Commerce",
        "Fintech & Marketplaces"
      ],
      "business_types": [
        "B2B",
        "B2C",
        "Marketplaces"
      ],
      "customer_profiles": [
        "CTOs & Engineering Leads",
        "CFOs & Finance Directors",
        "Product Managers"
      ],
      "geographic_focus": "Global",
      "customer_needs_and_challenges": [
        "Supporting global payment methods and currencies without multiple integrations",
        "Reducing payment fraud and failed recurring subscription renewals"
      ],
      "potential_customer_interests": [
        "Developer-friendly APIs",
        "Checkout conversion optimization",
        "Automated tax and compliance"
      ],
      "recommended_marketing_segments": [
        "Developer-focused technical content and API sandbox campaigns",
        "Enterprise CFO & VP Finance ABM on LinkedIn"
      ]
    }
  },
  "metadata": {
    "provider": "gemini",
    "model_used": "gemini-2.5-flash-lite",
    "extraction_method": "fast_http",
    "input_tokens_estimated": 1840,
    "execution_time_seconds": 3.42,
    "cached": false
  }
}
```
