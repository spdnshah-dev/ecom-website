# Connect the voice concierge from a Kaggle notebook

Shopkart serves a read-only MCP server at `/api/mcp` over Streamable HTTP. This page shows the smallest working client in a Kaggle notebook, using the official MCP Python SDK (`mcp` 2.x on PyPI, which needs Python 3.11 or later).

## 1. Turn on internet

In the notebook editor, open the right-hand panel, go to **Settings**, and switch **Internet** on. Kaggle may ask you to verify your phone number first. Without internet the notebook can't reach your deployment and the connection times out.

## 2. Install the SDK

```python
%pip install -q "mcp>=2.4"
```

## 3. Connect, list tools and search

Replace the URL with your deployment, for example a Vercel preview URL. Keep the `/api/mcp` path.

```python
from mcp import Client

MCP_URL = "https://your-deployment.vercel.app/api/mcp"

async def main() -> None:
    async with Client(MCP_URL) as client:
        tools = await client.list_tools()
        print([tool.name for tool in tools.tools])

        result = await client.call_tool(
            "search_products",
            {"category": "laptops", "use_case": "gaming", "max_price": 100000},
        )
        print(result.content[0].text)          # short text, safe to speak aloud
        for card in result.structured_content["results"]:
            print(card["spoken_summary"], card["url"])

await main()
```

A notebook already runs an event loop, so call `await main()` directly in the cell. In a plain Python script, use `asyncio.run(main())` instead.

`Client` takes a URL and uses Streamable HTTP for it. The server is stateless and has no authentication, so nothing else needs configuring.

## What comes back

Every tool returns:

- `result.content[0].text`: a short plain-English answer with no symbols or markdown, written to be spoken.
- `result.structured_content`: the same answer as data (prices, as-of date, product page URL, `image.exact_model`, normalized specs and so on).
- `result.is_error`: `True` when an input was wrong, such as an unknown category or a product name that matches several products. The text then says what to fix or which products to ask the visitor about.

Prices are as of the date in `as_of` and may be out of date. Fields the catalogue doesn't have come back as `null`, `"not listed"` or `"not available"`; the agent should say it doesn't know rather than guess.

## Giving the tools to your voice agent

`tools.tools` holds each tool's `name`, `description` and `input_schema` (JSON Schema). Pass those to your LLM as function definitions. When the model calls one, run `client.call_tool(name, arguments)` and give `result.content[0].text` back to the model. Also give it the server's instructions, which tell the agent how to treat prices, missing data and purchases. They are on `client.instructions` once connected.
