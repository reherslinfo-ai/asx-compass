export interface GlossaryTerm {
  term: string;
  meaning: string;
  example: string;
}

export const GLOSSARY: Record<string, GlossaryTerm> = {
  etf: { term: "ETF", meaning: "Exchange Traded Fund. One investment that holds many companies, bought and sold on the ASX like a share.", example: "Buying VAS gives you a small slice of about 300 Australian companies at once." },
  share: { term: "Share", meaning: "A small piece of ownership in one company.", example: "One CBA share makes you a part-owner of Commonwealth Bank." },
  mer: { term: "MER (management fee)", meaning: "The yearly fee an ETF charges, taken out of the fund automatically. Lower is better.", example: "An MER of 0.07% costs $0.70 a year for every $1,000 invested." },
  pe: { term: "P/E ratio", meaning: "Share price divided by yearly profit per share. A rough guide to how expensive a company is compared with its earnings.", example: "A P/E of 20 means you pay $20 for every $1 of yearly profit." },
  yield: { term: "Dividend yield", meaning: "Yearly dividends as a percentage of the share price.", example: "A 4% yield on a $100 share pays about $4 a year." },
  franking: { term: "Franking credits", meaning: "Tax already paid by an Australian company on its profits, passed to you with the dividend. It can reduce your own tax.", example: "A fully franked $70 dividend comes with a $30 credit for tax already paid." },
  grossed: { term: "Grossed-up yield", meaning: "Dividend yield including the value of franking credits.", example: "A 4% fully franked yield is about 5.7% grossed up." },
  drp: { term: "DRP", meaning: "Dividend Reinvestment Plan. Your dividends buy more units automatically instead of being paid as cash.", example: "A $50 dividend buys $50 of extra units, with no brokerage." },
  marketcap: { term: "Market cap", meaning: "The total value of all a company's shares. A measure of company size.", example: "A $10 billion market cap company is a large company on the ASX." },
  cagr: { term: "Annualised return", meaning: "The average yearly growth rate over a period, including compounding.", example: "8% a year for 10 years turns $1,000 into about $2,160." },
  drawdown: { term: "Drawdown", meaning: "The biggest fall from a high point to a low point before recovering.", example: "A -35% drawdown means $1,000 fell to $650 at the worst point." },
  volatility: { term: "Volatility", meaning: "How much and how quickly a price moves up and down.", example: "A tech fund can swing 3% in a day; a broad ASX fund usually moves less." },
  momentum: { term: "Momentum", meaning: "The recent direction of a price over months. Matters more for short-term goals.", example: "Up 15% over the last 12 months is positive momentum." },
  sector: { term: "Sector", meaning: "The part of the economy a company is in, such as banks, mining or healthcare.", example: "CBA and Westpac are both in the financials sector." },
  core: { term: "Core and satellite", meaning: "Core: broad, diversified funds (like VAS, VGS or IVV) that hold hundreds of companies and make up the base of a portfolio. Satellite: smaller, more focused picks around it, such as single shares or tech funds. Your core target is how much of your money you want in core funds. When you are below it, the suggested split leans towards core funds first.", example: "A 70% core target means about $70 of every $100 sits in broad funds and $30 in single shares or focused funds." },
  hedged: { term: "Hedged vs unhedged", meaning: "Hedged funds remove the effect of the Australian dollar moving against other currencies. Unhedged funds don't.", example: "If the AUD falls, an unhedged US fund rises in AUD terms." },
  consensus: { term: "Consensus target", meaning: "The average 12-month price target from analysts who cover a company. An opinion, not a promise.", example: "A $50 consensus target on a $45 share implies analysts expect about 11% upside." },
  appendix3y: { term: "Appendix 3Y", meaning: "A notice an ASX company must lodge within 5 business days when a director buys or sells its shares.", example: "A director buying $200,000 of shares on-market is shown in an Appendix 3Y." },
  substantial: { term: "Substantial holder", meaning: "An investor owning 5% or more of a company, who must tell the ASX when their stake changes.", example: "A super fund reaching 5% of a company lodges a substantial holder notice." },
  "13f": { term: "13F filing", meaning: "A quarterly report where large US investment funds disclose their US share holdings, up to 45 days after the quarter ends.", example: "A fund's 13F might show it bought more Nvidia last quarter." },
  stockact: { term: "STOCK Act", meaning: "US law requiring members of Congress to disclose share trades, generally within 45 days.", example: "A trade made on 1 March might only appear in mid-April." },
  cgt: { term: "Capital gains discount", meaning: "If you hold an investment for more than 12 months, only half the gain is taxed when you sell.", example: "A $2,000 gain after 13 months: only $1,000 is added to your taxable income." },
  brokerage: { term: "Brokerage", meaning: "The fee CommSec charges each time you buy or sell.", example: "$5 on any trade up to $1,000 when settled through your CommBank investment account." },
  drag: { term: "Brokerage drag", meaning: "Brokerage as a percentage of the amount invested. Small trades lose more to fees.", example: "$5 on a $200 buy is 2.5%; on $1,000 it is 0.5%." },
  dca: { term: "Dollar-cost averaging", meaning: "Investing a set amount regularly regardless of price, so you buy more units when prices are low.", example: "$500 every month into the same ETF." },
  minparcel: { term: "$500 first-buy minimum", meaning: "The ASX requires your first purchase of any share or ETF to be at least $500. Top-ups after that can be smaller.", example: "Your first VGS buy must be $500+; a later $200 top-up is fine." },
  pocket: { term: "CommSec Pocket", meaning: "CommSec's simple app section with 10 themed ETFs and cheaper brokerage ($2 per trade up to $1,000).", example: "Some core ETFs can be bought there for less brokerage." },
  dip: { term: "Dip watch", meaning: "Good-quality options trading well below their recent high. A fall can be an opportunity or a warning, so the reasons are shown.", example: "A sound company 25% below its 52-week high after a weak update." },
  week52: { term: "52-week range", meaning: "The highest and lowest prices over the last year.", example: "High $60, low $42: today's $45 is near the bottom of the range." },
  scenario: { term: "Scenarios", meaning: "What $1,000 could grow to under low, middle and high yearly return assumptions. Estimates, not forecasts.", example: "Base 7% a year turns $1,000 into about $1,970 in 10 years." },
  ledger: { term: "Expert ledger", meaning: "Recent views from analysts and commentators, each with its date, source and reason.", example: "Morningstar: Cautious, price above fair value estimate." },
  score: { term: "Score", meaning: "A 0 to 100 rating combining several measures, weighted by your goal. Tap an option to see every part.", example: "Long-term goal weights growth record most; short-term weights momentum most." },
  speculative: { term: "Speculative", meaning: "Smaller or not-yet-profitable companies. Higher potential and higher chance of large losses.", example: "Only shown when your risk level is high." },
};

export type GlossaryKey = keyof typeof GLOSSARY;
