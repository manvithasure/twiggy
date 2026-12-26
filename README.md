# Twiggy Genie
1. Copy the dataset's restaurants.json, dishes.json and intents JSON (as intents.json) into `data/`.
2. `npm install`, then `LLM_API_KEY=<Groq key> npm start` (optional: LLM_MODEL, LLM_URL). Node 18+.
3. Open http://localhost:3000. Evals: `npm run eval`.

## Test token and MCP
`curl -X POST localhost:3000/api/eval/token -H 'Content-Type: application/json' -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'`
`npx @modelcontextprotocol/inspector`: Streamable HTTP, URL `http://localhost:3000/mcp`, header `Authorization: Bearer <token>`.

## Design
- core.js holds all rules, so REST, MCP and Genie cannot bypass them.
- The confirmation id is checked in code: per user, 5 minutes, single use, void if the cart changes. A prompt can be ignored; this cannot.
- Restaurant descriptions are never loaded, so injected text cannot reach the model.
- ETA = prep time + 3 min per km. Order status advances one step a minute.
- Limits: data is in memory and lost on restart; external MCP clients are trusted to ask the user before place_order.
