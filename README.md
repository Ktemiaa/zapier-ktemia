# Ktemia for Zapier

Live flight, hotel, and rental car prices from 100+ airlines, booking sites, and rental companies, inside any Zap: HubSpot, Salesforce, Google Sheets, Slack, and the rest.

Ktemia compares prices; it does not book. Every result links to the seller's own site.

## Actions

| Action | What it does |
| --- | --- |
| Search Flights | One-way or round-trip fares. "From" and "To" take a code (JFK) or a name ("New York"). |
| Search Hotels | Hotel prices for a place and dates. "Location" takes a name ("London"). |
| Search Rental Cars | Rental cars at a city or airport. |
| Get Results | The next page of a search, or page 1 of a search that ran out of time. |
| Get Booking Options | Every seller's price and booking link for one result. |

Each search returns flat fields to map straight into another app (**Top Price**, **Top Cheapest Seller**, **Lowest Price**, **Total Results**) and a **Results** list.

## Requests and time

- Each search uses 2 API requests (search and first page). A place name adds one lookup request; typing a code skips it.
- Zapier stops a step after 30 seconds. When a search takes longer than the step allows (round trips are the slowest), the step returns a **Search Token** and status `search_ready`; add a **Get Results** step to read it.

## Guides

- [Flight search API](https://www.ktemia.com/blog/flight-search-api/) · [Google Flights API alternative](https://www.ktemia.com/blog/google-flights-api/) · [Kiwi Tequila API](https://www.ktemia.com/blog/kiwi-tequila-api/) · [Amadeus API vs Skyscanner API](https://www.ktemia.com/blog/amadeus-api-vs-skyscanner-api/)
- [Hotel price API](https://www.ktemia.com/blog/hotel-price-api/) · [Hotel price drop alerts](https://www.ktemia.com/blog/hotel-price-drop-alerts/) · [Google Hotels API](https://www.ktemia.com/blog/google-hotels-api/) · [Booking.com API](https://www.ktemia.com/blog/booking-com-api/) · [Expedia API alternative](https://www.ktemia.com/blog/expedia-api-alternative/)
- [Car rental API](https://www.ktemia.com/blog/car-rental-api/) · [Car rental aggregator API](https://www.ktemia.com/blog/car-rental-aggregator-api/)
- [Best travel API in 2026](https://www.ktemia.com/blog/best-travel-api/) · [Travel API pricing](https://www.ktemia.com/blog/travel-api-pricing/) · [Travel MCP server](https://www.ktemia.com/blog/travel-mcp-server/) · [AI travel deal finder](https://www.ktemia.com/blog/ai-travel-deal-finder/)

## Development

```bash
npm install
npm test                 # offline tests; live tests run when KTEMIA_API_KEY is in .env
npx zapier-platform validate
npx zapier-platform push # needs `npx zapier-platform login` first
```

MIT licensed.
