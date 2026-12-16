import { NextRequest, NextResponse } from "next/server";
import { getStockQuote, QuoteConfigError } from "@/lib/stockQuote";

export async function GET(request: NextRequest) {
  const ticker = request.nextUrl.searchParams.get("ticker");

  if (!ticker) {
    return NextResponse.json({ error: "ticker required" }, { status: 400 });
  }

  try {
    const quote = await getStockQuote(ticker);
    if (!quote) {
      return NextResponse.json({
        error: "No quote data returned — ticker may be invalid or market closed",
        ticker,
      });
    }
    return NextResponse.json(quote);
  } catch (err) {
    if (err instanceof QuoteConfigError) {
      return NextResponse.json({ error: err.message, ticker }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Failed to fetch stock data", ticker },
      { status: 500 }
    );
  }
}
