import { NextRequest, NextResponse } from "next/server";

const SEARCH_ENDPOINT =
  "https://961souq.com/api/typesensesearch.data?_routes=routes%2Fapi.typesensesearch";
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36";

interface CompetitorData {
  title: string | null;
  handle: string | null;
  price: number | null;
  image: string | null;
  vendor: string | null;
}

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.,-]/g, "").replace(/,/g, "");
    const parsed = parseFloat(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

const extractFromFlat = (flatData: unknown[]): CompetitorData | null => {
  const productIndex = flatData.findIndex(
    (item) =>
      typeof item === "string" && item.startsWith("gid://shopify/Product/"),
  );

  if (productIndex === -1) return null;

  let title: string | null = null;
  let handle: string | null = null;
  let price: number | null = null;
  let image: string | null = null;
  let vendor: string | null = null;

  const immediate = flatData[productIndex + 1];
  if (typeof immediate === "string" && immediate !== "title") {
    title = immediate;
  } else if (typeof flatData[productIndex + 2] === "string") {
    title = flatData[productIndex + 2] as string;
  }

  for (let offset = -2; offset <= 10; offset += 1) {
    const idx = productIndex + offset;
    if (idx < 0) continue;
    if (flatData[idx] === "handle" && typeof flatData[idx + 1] === "string") {
      handle = flatData[idx + 1] as string;
      break;
    }
  }

  for (let offset = 0; offset <= 12; offset += 1) {
    const idx = productIndex + offset;
    if (idx >= flatData.length) break;
    const current = flatData[idx];

    if (current === "vendor" && typeof flatData[idx + 1] === "string") {
      vendor = flatData[idx + 1] as string;
      continue;
    }

    if (
      image === null &&
      typeof current === "string" &&
      current.includes("cdn.shopify.com")
    ) {
      image = current;
    }

    if (price !== null) continue;

    if (typeof current === "number") {
      price = current;
      continue;
    }

    if (typeof current === "string") {
      const lower = current.toLowerCase();
      if (vendor && lower === vendor.toLowerCase()) continue;

      if (lower === "price" || lower === "price_min" || lower === "amount") {
        const nextVal = flatData[idx + 1];
        const parsed = toNumber(nextVal);
        if (parsed !== null) {
          price = parsed;
          continue;
        }
      }

      const parsedInline = toNumber(current);
      if (parsedInline !== null) {
        price = parsedInline;
      }
    }
  }

  if (!title && !handle && price === null && !image && !vendor) return null;

  return { title: title ?? null, handle: handle ?? null, price, image, vendor };
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query");

  if (!query) {
    return NextResponse.json(
      { success: false, error: "Missing query parameter" },
      { status: 400 },
    );
  }

  try {
    const url = `${SEARCH_ENDPOINT}&q=${encodeURIComponent(query)}&perPage=1&page=1`;
    const response = await fetch(url, {
      headers: {
        Referer: "https://961souq.com/",
        "User-Agent": USER_AGENT,
      },
      next: { revalidate: 0 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: "Failed to reach competitor API" },
        { status: response.status },
      );
    }

    const payload = await response.json();
    const rawArray = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

    const flatData = (rawArray as unknown[]).flat(Infinity);
    const extracted = extractFromFlat(flatData);

    if (!extracted) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: extracted });
  } catch (error) {
    console.error("Competitor fetch error", error);
    return NextResponse.json(
      { success: false, error: "Internal error fetching competitor" },
      { status: 500 },
    );
  }
}
