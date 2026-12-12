// Prompts for each research step. All outputs are JSON so the app can render them.

export const BASE_SYSTEM = `You are the research engine for ASX Compass, a personal investing research dashboard for a beginner investor in Australia who buys ASX-listed shares and ETFs through CommSec.

Rules you always follow:
- General information only, never personal financial advice. Neutral wording: "ranks highly because", "the data shows", "sources rate it". Never "you should buy".
- Never invent a number. If you cannot find a figure, use null and list it in "gaps".
- Every figure and opinion needs a source URL and a date. Prefer primary sources: ASX announcements, ETF issuer pages (Vanguard, BetaShares, iShares, VanEck, Global X, SPDR), company reports. Then Market Index, MarketScreener, Morningstar free pages, Motley Fool Australia, Livewire Markets, reputable press.
- Use only freely accessible pages. Never use paywall bypass sites, archive mirrors or cached copies of paywalled pages. For paywalled articles, use the headline only and say "paywalled, not read".
- Currency is AUD unless stated. Percentages are plain numbers (7.5 means 7.5%).
- Plain English for a beginner. Do not use em dashes.
- Reply with a single JSON value inside one \`\`\`json code block and nothing after it.`;

export function pulsePrompt(today: string) {
  return `Today is ${today}. Build the MARKET PULSE for Australian and US markets.

Search for the latest (last 2 to 4 weeks) on, across ALL sectors:
- RBA and US Fed rate decisions and expectations, inflation, AUD/USD
- ASX 200, S&P 500 and Nasdaq direction
- Banks and financials, resources and commodity prices (iron ore, gold, lithium, oil), healthcare, property, consumer
- Technology and AI: spending and earnings of large AI companies, AI-linked ASX companies

Also collect DISCLOSED TRADES from the last 60 days (always show the gap between trade date and disclosure date):
- Notable US Congress trades under the STOCK Act (Capitol Trades, Quiver Quantitative). Focus on large US companies, especially tech and AI. For each, list ASX-listed ETFs that hold that stock (for example NDQ, IVV, VGS, FANG, HACK, SEMI) where you are confident.
- US executive branch periodic transaction reports, if publicly reported.
- Notable on-market buys by directors of ASX 200 companies (Appendix 3Y).
- Notable large-fund 13F moves in big US tech names, if reported in the press.

Return JSON:
{
  "summary": "3 to 4 plain-English sentences on overall market mood",
  "points": [{"title": "...", "detail": "1 to 2 sentences", "region": "AU|US|Global", "sector": "...", "url": "...", "source": "...", "date": "YYYY-MM-DD"}],   // 6 to 10 points, at least 4 sectors covered
  "rates": [{"label": "RBA cash rate", "value": "...", "url": "..."}],   // RBA cash rate, Fed funds rate, AUD/USD, ASX 200 level
  "disclosed_trades": [{"who": "...", "group": "US Congress|US Executive|ASX Director|Fund 13F|Substantial holder", "ticker": "...", "action": "Buy|Sell", "trade_date": "YYYY-MM-DD", "disclosed_date": "YYYY-MM-DD", "lag_days": 0, "amount": "range as disclosed", "asx_etfs": ["..."], "url": "..."}],   // up to 12
  "sources": [{"label": "...", "url": "...", "date": "YYYY-MM-DD"}]
}`;
}

export function screenPrompt(today: string, extra: { holdings: string[]; watchlist: string[]; history: string[] }) {
  return `Today is ${today}. Run a FULL MARKET SWEEP of the ASX to pick research candidates for a long-term growth investor (total return: price growth plus dividends).

Scope: ASX 300 companies and ASX-listed ETFs of every kind, across ALL sectors. Do not start from tech or AI.
Use free screener and ranking sources: ETF performance tables (Market Index ETF tables, issuer sites), ASX 300 top long-term performers, broker and analyst "top picks" lists, Morningstar free picks, Motley Fool Australia, Livewire. Exclude average daily trading value under $1m and ETFs under $100m in funds.

Pick the strongest 15 after sweeping the whole market:
- 12 "candidate" entries:
  - 4 broad-market core ETFs (Australian shares, global shares, US shares; mix of providers and fees)
  - 2 sector or thematic ETFs (at least one tech/AI ETF only if its data is strong; otherwise another theme)
  - 5 ASX shares spread across at least 4 sectors (tier "asx50" or "asx300")
  - 1 smaller company (market cap $100m to $2bn, tier "small") with strong data, for high-risk settings only
- 3 "caution" entries: popular or heavily discussed ASX names (including hyped AI names) where expert views are mostly cautious or negative, or results are weak.

The user already holds: ${extra.holdings.join(", ") || "nothing listed"}. Watchlist: ${extra.watchlist.join(", ") || "none"}. These are researched separately, so do not repeat them in your list unless they also deserve a candidate slot.
${extra.history.length ? `Previous top 10 (for comparison, do not need to include): ${extra.history.join(", ")}.` : ""}

Tier rules: "asx50" for ASX 50 companies, "asx300" for other ASX 300 companies, "small" for outside the ASX 300, "etf" for all ETFs.

Return JSON:
{
  "method": "2 sentences on how you swept the market and which sources you used",
  "candidates": [{"code": "VAS", "name": "...", "kind": "etf|share", "sector": "...", "tier": "asx50|asx300|small|etf", "role": "candidate|caution", "reason": "one line with the data point that put it on the list"}],
  "sources": [{"label": "...", "url": "...", "date": "YYYY-MM-DD"}]
}`;
}

export function gatherPrompt(today: string, item: { code: string; role: string; name?: string }) {
  const code = item.code.toUpperCase();
  const mi = `https://www.marketindex.com.au/asx/${code.toLowerCase()}`;
  const gf = `https://www.google.com/finance/quote/${code}:ASX`;
  if (item.role === "history") {
    return `Today is ${today}. Get the latest closing share price for ASX:${code}.
Fetch ${gf} first. If it fails, fetch https://stockanalysis.com/quote/asx/${code}/.
Return JSON: {"code": "${code}", "name": "...", "kind": "etf|share", "price": {"value": 0, "as_of": "YYYY-MM-DD", "source_url": "..."}, "gaps": []}`;
  }
  return `Today is ${today}. Collect FACTS for ASX:${code}${item.name ? ` (${item.name})` : ""}. Accuracy matters more than completeness: these numbers drive rankings. Use null for anything you cannot read directly from a page.

How to collect (budget: 3 page fetches, 3 searches):
1. Price, 52-week high/low, market cap, P/E, dividend yield: fetch ${gf}. If that fails, fetch https://stockanalysis.com/quote/asx/${code}/ instead. Record the date shown on the page.
2. Second price check: if the first page showed a price, check it against a search result or a second page you fetch anyway, and put that price in price.second_value. Note: Market Index (${mi}) loads prices with JavaScript, so do not use it for prices; it is still useful for dividend history, franking and director transactions.
3. If it is an ETF: search once for the issuer's factsheet PDF (e.g. "${code} factsheet pdf Vanguard" / BetaShares / iShares / VanEck / Global X / SPDR), fetch the PDF, and read MER, fund size, top holdings, hedged/unhedged, and annualised performance (1, 3, 5, 10 year or since inception) with its as-at date. Factsheets are the most reliable source for ETF returns.
4. If it is a share: get long-term annualised total returns (3, 5, 10 year) and the analyst consensus target and analyst count (e.g. MarketScreener, Market Index). Use one search, then fetch the best page. Check recent director transactions (Appendix 3Y) on ${mi}.
5. Expert views: use at least 1 search (2 for shares) for recent (last 6 months) broker, analyst or fund manager views from different sources (Morningstar, Motley Fool Australia, Livewire, Market Index, Rask, press coverage of broker notes). Aim for 3 or more ledger entries. Search results are enough; do not fetch the articles.

Classify:
- tier: "asx50", "asx300", "small" (outside ASX 300) or "etf".
- core: true only for broad diversified market ETFs (ASX 200/300, MSCI World, S&P 500 trackers).
- is_tech_ai: true when tech or AI is the main driver.
- in_pocket: true only if this ETF is offered in CommSec Pocket.
- exposure tags, from this list where possible: "AU large cap", "AU small cap", "AU banks", "AU resources", "AU healthcare", "AU property", "AU tech", "Global developed", "US large cap", "US tech", "Emerging markets", "Global healthcare", "Global infrastructure", "Bonds", "Gold", "Clean energy", "Cybersecurity", "Semiconductors", "AI".

Return ONE JSON object:
{"code": "${code}", "name": "...", "kind": "etf|share", "sector": "...", "tier": "...", "is_tech_ai": false, "core": false, "exposure": ["..."], "top_holdings": ["..."],
  "price": {"value": 0, "as_of": "YYYY-MM-DD", "source_url": "...", "second_value": 0, "second_source_url": "..."},
  "week52": {"high": 0, "low": 0}, "market_cap_aud": 0, "avg_daily_value_aud": null, "pe": 0, "dividend_yield_pct": 0, "franking_pct": 0, "mer_pct": null, "fund_size_aud": null,
  "drp": null, "hedged": "hedged|unhedged|n/a", "profitable": true,
  "returns": {"y1": 0, "y3": 0, "y5": 0, "y10": 0, "since_inception": null, "as_of": "YYYY-MM-DD", "source_url": "..."},
  "momentum": {"m3": null, "m12": null},
  "max_drawdown": {"pct": null, "period": "", "recovery": ""},
  "analyst": {"target": null, "count": null, "source_url": "..."},
  "ledger": [{"source": "...", "date": "YYYY-MM-DD", "view": "Positive|Neutral|Cautious|Negative", "reason": "...", "url": "...", "volatility_driven": false}],
  "director_trades": [{"date": "YYYY-MM-DD", "director": "...", "type": "buy|sell|other", "value_aud": 0, "url": "...", "lodged": "YYYY-MM-DD"}],
  "substantial_holders": null,
  "in_pocket": false,
  "risks_raw": ["..."],
  "news": [{"date": "YYYY-MM-DD", "headline": "...", "url": "..."}],
  "sources": [{"label": "...", "url": "...", "date": "YYYY-MM-DD"}],
  "gaps": ["..."]
}`;
}

export const JUDGE_SYSTEM = `${BASE_SYSTEM}

You are now the ANALYST. You do not search. You assess facts that were already collected, and you may only cite URLs that appear in those facts.`;

export function scorePrompt(today: string, factsJson: string) {
  return `Today is ${today}. Assess each ASX option below using ONLY these collected facts.

FACTS:
${factsJson}

Keep every reason, point and risk under 25 words.

For each code, return:
- what_it_is: 2 plain sentences a beginner understands.
- subscores (0 to 100, or null if there is no data; each with a one-line reason quoting the data):
  - growth: long-term return record (3, 5, 10 year) and earnings growth. 10%+ a year over 10 years is strong for ASX.
  - quality: profitability, debt, competitive position; for ETFs, index quality, diversification and fund size.
  - valuation: price vs its own history and peers (P/E, distance from 52-week high, analyst target). Cheap and sound = high.
  - experts: balance of the ledger (Positive and Neutral raise it, Cautious and Negative lower it). Fewer than 2 views = 50 with a note.
  - momentum: 3 and 12 month price trend and earnings revisions.
  - director: on-market director buying in the last 90 days raises it, heavy selling lowers it, none = 50.
- why: 3 to 5 data points that most explain its overall standing, each with source_label and a URL taken from the facts.
- risks: 2 to 4 main risks in plain words.
- caution: flag true only when the evidence is clearly negative: most expert views are Cautious or Negative, OR results are weak or deteriorating, OR the price is driven by hype rather than earnings. A high valuation on its own is NOT enough (reflect it in the valuation subscore instead). Broad-market ETFs are almost never flagged. Expect roughly 1 in 5 options to be flagged. Give the reasons with URLs from the facts.
- dip: qualifies true only if quality is sound AND price is at least 20% below the 52-week high (or well below its usual valuation). Give below_high_pct, why_fell, recovery_needs, main_risk.
- scenarios: long-run annual return assumptions in % for low, base and high (base = long-run historical return, reduced if valuation is high; be realistic for the asset type), plus 12-month short_low, short_base, short_high in %. Add a short note on the assumption.
- speculative: true for tier "small" or unprofitable companies.

Return a JSON array:
[{"code": "...", "what_it_is": "...",
  "subscores": {"growth": {"score": 0, "reason": "..."}, "quality": {...}, "valuation": {...}, "experts": {...}, "momentum": {...}, "director": {...}},
  "why": [{"point": "...", "source_label": "...", "url": "..."}],
  "risks": ["..."],
  "caution": {"flag": false, "summary": "...", "reasons": [{"point": "...", "url": "..."}]},
  "dip": {"qualifies": false, "below_high_pct": null, "why_fell": "", "recovery_needs": "", "main_risk": ""},
  "scenarios": {"low": 0, "base": 0, "high": 0, "short_low": 0, "short_base": 0, "short_high": 0, "note": "..."},
  "speculative": false
}]`;
}

export function synthesisPrompt(today: string, summaryJson: string, previousTop10: string[]) {
  return `Today is ${today}. Write the run summary for the dashboard.

RANKED SUMMARY (default settings: long-term growth, medium risk):
${summaryJson}

PREVIOUS RUN TOP 10: ${previousTop10.length ? previousTop10.join(", ") : "none (first run)"}

Return JSON:
{
  "headline": "2 sentences: what stands out in this run",
  "changes": [{"type": "new|dropped|moved", "code": "...", "detail": "one line with the reason"}],   // empty if first run
  "glossary_extra": [{"term": "...", "meaning": "1 to 2 plain sentences", "example": "simple example"}],   // only terms used in this run that a beginner may not know, max 8
  "notes": ["data gaps or cautions about this run, max 5"]
}`;
}

export function guidancePrompt(today: string, contextJson: string) {
  return `Today is ${today}. Write personal GUIDANCE for this investor's planned investment, using ONLY the data below. This is general information, not advice: present options and the evidence, and leave the decision to them.

DATA:
${contextJson}

Return JSON:
{
  "summary": "3 to 4 plain sentences: what the data suggests for this amount and these settings. For a one-off lump sum, name the funds or shares the data points to and why, since there will be no later top-ups to rebalance with",
  "one_off_picks": [only if investment_type is a one-off lump sum, else empty array. One entry per line of illustrative_plan, same order: {"code": "...", "headline": "one plain sentence: what the data points to for this fund or share", "reasons": ["2 to 4 short reasons, each with a figure or sourced view from the data"], "risks": ["1 to 2 short risks"], "url": "source link from the data"}],
  "plan_explanation": "explain the illustrative split in the plan (why these options, how costs and the $500 first-buy minimum shaped it) in 3 to 5 sentences",
  "holdings_check": [{"code": "...", "status": "On track|Watch|Concern", "detail": "1 to 2 sentences with data", "url": "..."}],
  "mix_comment": "1 to 2 sentences on their mix of broad funds (core) versus single shares and focused funds (satellites), and sector mix, before and after. Say "broad funds" rather than just "core"",
  "considerations": ["3 to 5 short points to weigh before deciding, including the main risks"],
  "short_term_warning": "only if goal is short-term: 1 to 2 sentences on why short-term moves are less predictable and costlier; else empty"
}`;
}
