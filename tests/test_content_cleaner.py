"""Unit tests for noise purging, 4-tier prioritization, and token budgeting."""

from app.services.content_cleaner import clean_and_budget_html, truncate_at_sentence_boundary


def test_sentence_boundary_truncation():
    text = "First sentence here. Second sentence is also complete. Third sentence should be dropped completely."
    truncated = truncate_at_sentence_boundary(text, 55)
    assert truncated == "First sentence here. Second sentence is also complete."


def test_clean_and_budget_html_preserves_metadata_and_strips_noise():
    html = """
    <html>
      <head>
        <title>Acme Cloud | Workflow Automation</title>
        <meta name="description" content="Automate enterprise workflows in minutes.">
        <meta property="og:site_name" content="Acme Cloud">
        <script>console.log("tracking_secret_payload");</script>
        <style>.hidden { display: none; }</style>
      </head>
      <body>
        <nav>
          <a href="/products">Products</a>
          <a href="/pricing">Pricing</a>
        </nav>
        <div class="cookie-banner">Accept all cookies and GDPR tracking!</div>
        <h1>Scale Your Operations Faster</h1>
        <h2>Automated Pipelines</h2>
        <p>Acme Cloud helps engineering teams ship reliable automations with zero boilerplate.</p>
        <div id="footer-copyright">Copyright 2026 Acme Inc. All rights reserved.</div>
      </body>
    </html>
    """
    cleaned = clean_and_budget_html(html, "https://acme.example.com", max_tokens=2000)

    assert cleaned.title == "Acme Cloud | Workflow Automation"
    assert cleaned.meta_description == "Automate enterprise workflows in minutes."
    assert "Products" in cleaned.nav_items
    assert "Scale Your Operations Faster" in cleaned.h1_headings
    assert "tracking_secret_payload" not in cleaned.formatted_prompt_text
    assert "Accept all cookies" not in cleaned.formatted_prompt_text
    assert cleaned.estimated_tokens <= 2000
