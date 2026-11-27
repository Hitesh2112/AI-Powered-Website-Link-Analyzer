# Link Analyzer — AI-Powered Website Intelligence API

[![Python](https://img.shields.io/badge/Python-3.12+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)](https://fastapi.tiangolo.com/)
[![Pydantic](https://img.shields.io/badge/Pydantic-v2-E92063.svg)](https://docs.pydantic.dev/)
[![Tests](https://img.shields.io/badge/Tests-35%20Passed-brightgreen.svg)]()
[![Gemini](https://img.shields.io/badge/LLM-Gemini%202.5%20Flash-4285F4.svg)](https://ai.google.dev/)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000.svg?logo=vercel)](https://ai-powered-website-link-analyzer.vercel.app/)
[![API Docs](https://img.shields.io/badge/Swagger%20Docs-Render-46E3B7.svg?logo=render&logoColor=black)](https://ai-powered-website-link-analyzer.onrender.com/docs)

A production-grade, asynchronous **FastAPI** service that analyzes any public website URL, safely extracts and cleans both static HTML and JavaScript-rendered content, enriches market context with live web search, and generates a structured **5-section business intelligence report** covering **Competitors, Target Search Queries, SEO Blueprint, Top 5 Services, and Target Audience**.

Developed in accordance with the [Chivox AI Practical Test Specification](https://github.com/chivoxai/practical-test/blob/main/link-analysis.md).

---

## Live Deployment

| Service | Platform | Live Link |
|---|---|---|
| **Interactive Web App** | Vercel | [https://ai-powered-website-link-analyzer.vercel.app](https://ai-powered-website-link-analyzer.vercel.app/) |
| **REST API Endpoint (`POST`)** | Render | `https://ai-powered-website-link-analyzer.onrender.com/link-analysis` |
| **Swagger API Docs (`/docs`)** | Render | [https://ai-powered-website-link-analyzer.onrender.com/docs](https://ai-powered-website-link-analyzer.onrender.com/docs) |
| **Health Check (`GET`)** | Render | [https://ai-powered-website-link-analyzer.onrender.com/health](https://ai-powered-website-link-analyzer.onrender.com/health) |

> *Note: On Render's free tier, the first request after inactivity may take ~30–50 seconds while the container wakes up.*

---

## Table of Contents

- [Live Deployment](#live-deployment)

- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Input Validation & Security Guardrails](#input-validation--security-guardrails)
- [Custom Error Handling](#custom-error-handling)
- [LLM Platform Comparison & Cost Economics](#llm-platform-comparison--cost-economics)
- [Project Structure](#project-structure)
- [Configuration & Environment Variables](#configuration--environment-variables)
- [Installation & Quickstart](#installation--quickstart)
- [Sample Request & Full Structural Response](#sample-request--full-structural-response)
- [Running the Test Suite](#running-the-test-suite)

---

## Key Features

- **Adaptive Dual-Engine Extraction**: Fetches standard HTML/SSR websites in ~200–800ms via `HTTPX + BeautifulSoup4 + Trafilatura`, and automatically escalates to headless `Playwright` Chromium (blocking images, fonts, and CSS) when an empty client-side SPA shell (`#root`/`#app`) is detected.
- **Multi-Layer SSRF & Brand-Safety Guardrails**: Blocks private/loopback/cloud-metadata IPs across all DNS resolutions and HTTP redirects (`SSRFProtectedAsyncTransport`), and screens URLs through a 3-tier brand-safety & content policy filter.
- **4-Tier Content Cleaning & Token Budgeting**: Strips scripts, styles, SVGs, cookie banners, and footers while preserving 100% of Title, Meta, and Heading signals, truncating body copy at sentence boundaries to **~2,000 tokens** (>90% payload reduction).
- **Live Competitor Enrichment**: Queries DuckDuckGo (`ddgs`) asynchronously for current industry competitors so Section 1 is grounded in real-time market signals rather than static training cutoffs.
- **Resilient AI Engine Brain**: Uses native `google-genai` (`Gemini 2.5 Flash`) and `openai` (`GPT-4o-mini`) SDKs with strict Pydantic `response_schema` enforcement, automatic provider fallback, and a deterministic `MockProvider` for offline testing.
- **Bounded LRU + TTL Cache**: Normalizes URLs (lowercasing host, stripping `utm_*` params and trailing slashes), hashes via `SHA-256`, and serves repeat requests in `<2ms` at zero LLM cost.
- **Structured Observability**: `Loguru` terminal logging with operational badges plus rotating `logs/app.log` and per-section tree telemetry.

---

## System Architecture

### 1. Layered Pipeline Flowchart

```mermaid
flowchart TD
    classDef ingress fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#E0F2FE;
    classDef guard fill:#1E1B4B,stroke:#F59E0B,stroke-width:2px,color:#FEF3C7;
    classDef cache fill:#064E3B,stroke:#10B981,stroke-width:2px,color:#D1FAE5;
    classDef extract fill:#172554,stroke:#60A5FA,stroke-width:2px,color:#DBEAFE;
    classDef ai fill:#3B0764,stroke:#C084FC,stroke-width:2px,color:#F3E8FF;
    classDef out fill:#042F2E,stroke:#2DD4BF,stroke-width:2px,color:#CCFBF1;

    Client["Client / HTTP Caller"]:::ingress -->|POST /link-analysis| Gateway["FastAPI Gateway (:4000)<br/>app/main.py + link_analysis_controller.py"]:::ingress

    Gateway --> Guard

    subgraph Guard["LEVEL 1 · Security & Brand-Safety Guardrails"]
        direction LR
        Syntax["Syntax & Port Check<br/>(http/https, 80/443)"]:::guard --> SSRF["SSRF IP Filter<br/>(Async DNS + ipaddress)"]:::guard --> Policy["3-Tier Brand-Safety<br/>(Cloudflare 1.1.1.3 DoH + TLD)"]:::guard
    end

    Guard -->|Safe Public URL| Cache{"LEVEL 2 · TTL Cache<br/>SHA-256(Normalized URL)"}:::cache
    Cache -->|Cache Hit| Out(["200 OK · Cached JSON (<2ms)"]):::out
    Cache -->|Cache Miss| Extract

    subgraph Extract["LEVEL 3 · Adaptive Dual-Engine Extractor"]
        FastHTTP["Fast HTTP Scraper<br/>(HTTPX + Sec-Fetch + BS4)"]:::extract --> SPACheck{"JS SPA Shell?<br/>(<250 chars / empty #root)"}:::extract
        SPACheck -->|Yes| PW["Headless Playwright<br/>(Assets Blocked)"]:::extract
    end

    SPACheck -->|No| Clean
    PW --> Clean

    subgraph Clean["LEVEL 4 · 4-Tier Cleaner & Live Enrichment"]
        Budget["Trafilatura + 4-Tier Cleaner<br/>(~2,000 Input Tokens)"]:::extract --> Live["Live Competitor Search (ddgs)<br/>(5s Async Timeout)"]:::extract
    end

    Clean --> Brain

    subgraph Brain["LEVEL 5 · AI Engine Brain & Fallback"]
        Gemini["Primary: Gemini 2.5 Flash<br/>(v1beta, response_schema)"]:::ai -->|On Error / Quota| OpenAI["Fallback: GPT-4o-mini<br/>(strict json_schema)"]:::ai
        OpenAI -.->|No Keys Set| Mock["Offline MockProvider"]:::ai
    end

    Brain --> OutLive(["LEVEL 6 · Per-Section Audit, Cache Store & 200 OK JSON"]):::out
```

### 2. Component Architecture Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       HTTP Client / Frontend (:5173)                    │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ POST /link-analysis {"url": "..."}
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    FastAPI Gateway & Controller (:4000)                 │
│  • CORS, Lifespan, Global Exception Handlers (app/main.py)              │
│  • Route Dispatch (app/controllers/link_analysis_controller.py)         │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                 Security, Guardrails & Cache (app/utils/)               │
│  1. Syntax & Port Validator (http/https, ports 80/443, no credentials)  │
│  2. SSRF Filter (socket.getaddrinfo + ipaddress + redirect transport)   │
│  3. Brand-Safety Filter (Cloudflare 1.1.1.3 DoH + TLD + Meta Rating)    │
│  4. Bounded LRU + TTL Cache (SHA-256 key, 500 entries, 3600s TTL)       │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ Cache Miss
          ┌──────────────────────────┴──────────────────────────┐
          ▼                                                     ▼
┌───────────────────────────────────┐   ┌─────────────────────────────────┐
│  Adaptive Extractor & Cleaner     │   │  Live Competitor Search         │
│  • HTTPX + BS4 + Trafilatura      │   │  • DuckDuckGo (ddgs) async      │
│  • Playwright SPA Fallback        │   │  • 5.0s timeout + graceful      │
│  • 4-Tier Budget (~2,000 tokens)  │   │    fallback to AI knowledge     │
└─────────────────┬─────────────────┘   └────────────────┬────────────────┘
                  └──────────────────┬───────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                 AI Engine Brain (app/services/llm_service.py)           │
│  • Primary : Google Gemini (v1beta, response_schema, thinking_budget=0) │
│  • Fallback: OpenAI GPT-4o-mini (strict json_schema)                    │
│  • Offline : Deterministic MockProvider (app/services/mock_provider.py) │
│  • Output  : Per-Section Telemetry -> Loguru Console & logs/app.log     │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTP 200 OK
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                LinkAnalysisResponse (5 Structured Sections)             │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3. End-to-End Request Sequence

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

## Input Validation & Security Guardrails

| Check | Rule Enforced | Implementation |
|---|---|---|
| **URL Scheme** | Only `http` and `https` permitted (`ftp`, `file`, `javascript` rejected) | `validate_url_syntax()` |
| **Ports & Auth** | Only standard ports `80` and `443` allowed; embedded `user:pass@` blocked | `validate_url_syntax()` |
| **SSRF IP Filter** | Blocks Loopback (`127.0.0.0/8`, `::1`), Private RFC1918 (`10/8`, `172.16/12`, `192.168/16`), Cloud Metadata (`169.254.0.0/16`), CGNAT (`100.64/10`), Multicast, and IPv4-mapped IPv6 | `verify_ssrf_safe()` |
| **Redirect Safety** | Every HTTP `3xx` redirect hop is re-validated before connecting | `SSRFProtectedAsyncTransport` |
| **Brand Safety** | Screens domains via Cloudflare Family DoH (`1.1.1.3`), restricted TLD/domain patterns, and HTML `<meta name="rating">` compliance tags | `verify_url_safe_from_nsfw()` |

---

## Custom Error Handling

All domain and validation errors return a uniform `ErrorResponse` JSON contract without leaking internal stack traces:

| HTTP Status | Error Code | Trigger Condition |
|---|---|---|
| `400 Bad Request` | `INVALID_URL` | Missing/malformed URL, unsupported scheme, restricted port, or DNS failure |
| `400 Bad Request` | `SSRF_SECURITY_VIOLATION` | URL or redirect resolves to a private, loopback, or cloud-metadata IP |
| `400 Bad Request` | `CONTENT_POLICY_VIOLATION` | Domain or HTML metadata flagged by the 3-tier brand-safety filter |
| `422 Unprocessable Entity` | `REQUEST_VALIDATION_ERROR` | Malformed JSON request body |
| `422 Unprocessable Entity` | `EMPTY_CONTENT` | Target page contains zero extractable text or metadata |
| `502 Bad Gateway` | `WEBSITE_UNREACHABLE` | Target site timed out, refused connection, or returned `4xx`/`5xx` |
| `503 Service Unavailable` | `LLM_PROVIDER_ERROR` | All configured LLM providers failed or timed out |

#### Sample Error Response (`400 Bad Request`)
```json
{
  "success": false,
  "error": "SSRF_SECURITY_VIOLATION",
  "message": "SSRF Protection: '169.254.169.254' resolved to restricted internal address (Link-local / Cloud Metadata address).",
  "details": {
    "url": "http://169.254.169.254/latest/meta-data/",
    "ip": "169.254.169.254"
  }
}
```

---

## LLM Platform Comparison & Cost Economics

### 1. Active Production Model Comparison

| Provider | Active Model | Input / 1M Tokens | Output / 1M Tokens | Expected Latency | Context Window | Native JSON Schema | Recommendation |
|---|---|---|---|---|---|---|---|
| **Google** | **Gemini 2.5 Flash / 2.5 Flash-Lite** | **$0.10** | **$0.40** | **~0.9s – 3.5s** *(est.)* | 1,000,000 | Yes (`response_schema`) | **Primary Recommendation** |
| **OpenAI** | **GPT-4o-mini** | **$0.15** | **$0.60** | **~1.1s – 1.8s** *(est.)* | 128,000 | Yes (`json_schema` strict) | **Recommended Fallback** |
| **Anthropic** | **Claude 3.5 Haiku** | **$0.80** | **$4.00** | **~1.2s – 2.0s** *(est.)* | 200,000 | Tool Calling / JSON Mode | Higher cost tier (6x–8x) |
| **DeepSeek** | **DeepSeek-V3 (`deepseek-chat`)** | **$0.14** | **$0.28** | **~1.8s – 3.2s** *(est.)* | 64,000 | JSON Mode | Higher latency variance |

*(Excluded deprecated/discontinued models: `gpt-3.5-turbo`, `text-davinci-003`, `gemini-1.0-pro`, `gemini-1.5-flash`, `claude-2.1`, `claude-instant-1.2`.)*

### 2. Explicit Cost Calculations Per Model

With 4-tier content cleaning and token budgeting, an average analysis consumes **$T_{in} = 2{,}000$ input tokens** and **$T_{out} = 1{,}200$ output tokens**:

$$\text{Total Cost} = \left(\frac{T_{in}}{1{,}000{,}000} \times P_{in}\right) + \left(\frac{T_{out}}{1{,}000{,}000} \times P_{out}\right)$$

| Model | Calculation ($2{,}000$ in + $1{,}200$ out) | Cost / 1 Analysis | Cost / 1,000 | Cost / 10,000 |
|---|---|---|---|---|
| **Gemini 2.5 Flash** | $\frac{2{,}000}{10^6}\times\$0.10 + \frac{1{,}200}{10^6}\times\$0.40$ | **$0.00068** | **$0.68** | **$6.80** |
| **GPT-4o-mini** | $\frac{2{,}000}{10^6}\times\$0.15 + \frac{1{,}200}{10^6}\times\$0.60$ | **$0.00102** | **$1.02** | **$10.20** |
| **Claude 3.5 Haiku** | $\frac{2{,}000}{10^6}\times\$0.80 + \frac{1{,}200}{10^6}\times\$4.00$ | **$0.00640** | **$6.40** | **$64.00** |
| **DeepSeek-V3** | $\frac{2{,}000}{10^6}\times\$0.14 + \frac{1{,}200}{10^6}\times\$0.28$ | **$0.000616** | **$0.62** | **$6.16** |

### 3. Final Recommendation & Cost Optimization
- **Recommended Primary**: **Google Gemini (`gemini-2.5-flash` with `thinking_budget=0` / `gemini-2.5-flash-lite`)** — lowest cost (\$0.00068/URL), 1M context window, and native Pydantic schema enforcement.
- **Fallback Model**: **OpenAI (`gpt-4o-mini`)** — automatic seamless failover on API or quota errors.
- **Cost Optimizations**: >90% HTML size reduction via DOM purging, single-pass 5-section generation (5x savings vs. per-section calls), and 1-hour in-memory TTL caching.

---

## Project Structure

```text
├── app/
│   ├── main.py                         # FastAPI app, lifespan, CORS, exception handlers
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

## Configuration & Environment Variables

| Variable | Default | Description |
|---|---|---|
| `LLM_PROVIDER` | `gemini` | Primary LLM provider (`gemini`, `openai`, or `mock`) |
| `FALLBACK_LLM_PROVIDER` | `openai` | Secondary fallback provider on error/quota |
| `GEMINI_API_KEY` | `""` | Google Gemini API key |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Active Gemini model (`gemini-2.5-flash` / `gemini-2.5-flash-lite`) |
| `OPENAI_API_KEY` | `""` | OpenAI API key (optional fallback) |
| `OPENAI_MODEL` | `gpt-4o-mini` | Active OpenAI model |
| `LLM_TIMEOUT_SECONDS` | `45.0` | Timeout per LLM provider call |
| `CACHE_TTL_SECONDS` | `3600` | In-memory cache expiration in seconds |
| `CACHE_MAX_SIZE` | `500` | Maximum cached URL entries (LRU eviction) |
| `MAX_INPUT_TOKENS` | `2000` | Token budget cap for cleaned website content |
| `ENABLE_SSRF_PROTECTION` | `true` | Enable pre-flight DNS & IP range blocking |
| `ENABLE_NSFW_FILTER` | `true` | Enable 3-tier brand-safety domain & meta filter |
| `ENABLE_LIVE_COMPETITOR_SEARCH` | `true` | Enable live web search enrichment for competitors |

---

## Installation & Quickstart

```bash
# 1. Create virtual environment & install dependencies
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 2. (Optional) Install Chromium for JS-heavy SPA rendering
playwright install chromium

# 3. Configure environment variables
cp .env.example .env
# Add your GEMINI_API_KEY and/or OPENAI_API_KEY in .env

# 4. Run the FastAPI server on port 4000
uvicorn app.main:app --host 0.0.0.0 --port 4000
```

- **Swagger UI Documentation**: `http://localhost:4000/docs`
- **Health Check**: `GET http://localhost:4000/health`

---

## Sample Request & Full Structural Response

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

---

## Running the Test Suite

```bash
.venv/bin/pytest -v
```

- **35 / 35 tests passing**, covering URL/SSRF validation, brand-safety filtering, noise purging & sentence-boundary token budgeting, SPA detection & Playwright fallback degradation, API contract validation, and TTL caching.
