"use client";

import { type ChangeEvent, useMemo, useState } from "react";
import axios from "axios";
import Papa from "papaparse";
import {
  ArrowRight,
  Download,
  Loader2,
  Search,
  Upload,
  WandSparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type CompetitorApiData = {
  title: string | null;
  handle: string | null;
  price: number | null;
  image: string | null;
  vendor: string | null;
};

type CompetitorApiResponse = {
  success: boolean;
  data?: CompetitorApiData;
  error?: string;
};

type PriceResult = {
  myHandle: string;
  competitorHandle: string;
  title: string;
  price: number | null;
  status: "found" | "not-found" | "error";
  vendor: string | null;
  image: string | null;
  error?: string;
};

type GapResult = {
  handle: string;
  title: string;
  price: number | null;
  vendor: string | null;
  image: string | null;
  status: "found" | "not-found" | "error";
  error?: string;
};

type CsvRow = {
  MyHandle?: string;
  CompetitorHandle?: string;
};

const formatMoney = (value: number | null) => {
  if (value === null || Number.isNaN(value)) return "-";
  return `$${value.toFixed(2)}`;
};

const downloadCsv = (filename: string, rows: Record<string, unknown>[]) => {
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const fetchCompetitor = async (
  handle: string,
): Promise<CompetitorApiResponse> => {
  const response = await axios.get<CompetitorApiResponse>(
    "/api/competitor/fetch",
    {
      params: { query: handle },
      timeout: 12000,
    },
  );
  return response.data;
};

export default function CompetitorDashboard() {
  const [priceResults, setPriceResults] = useState<PriceResult[]>([]);
  const [isPriceLoading, setIsPriceLoading] = useState(false);
  const [gapHandles, setGapHandles] = useState("");
  const [gapResults, setGapResults] = useState<GapResult[]>([]);
  const [isGapLoading, setIsGapLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleCsvUpload = (file: File) => {
    setIsPriceLoading(true);
    setFileName(file.name);

    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = (results.data || []).filter(
          (row) => row.CompetitorHandle || row.MyHandle,
        );

        const tasks = rows.map(async (row) => {
          const myHandle = (row.MyHandle || "").trim();
          const competitorHandle = (row.CompetitorHandle || "").trim();

          if (!competitorHandle) {
            return {
              myHandle,
              competitorHandle,
              title: "",
              price: null,
              status: "not-found" as const,
              vendor: null,
              image: null,
              error: "Missing competitor handle",
            };
          }

          try {
            const data = await fetchCompetitor(competitorHandle);
            if (data.success && data.data) {
              return {
                myHandle,
                competitorHandle,
                title: data.data.title || "",
                price: data.data.price ?? null,
                status: "found" as const,
                vendor: data.data.vendor ?? null,
                image: data.data.image ?? null,
              };
            }

            return {
              myHandle,
              competitorHandle,
              title: "",
              price: null,
              status: "not-found" as const,
              vendor: null,
              image: null,
              error: data.error || "Not found",
            };
          } catch (error) {
            return {
              myHandle,
              competitorHandle,
              title: "",
              price: null,
              status: "error" as const,
              vendor: null,
              image: null,
              error: error instanceof Error ? error.message : "Request failed",
            };
          }
        });

        const resolved = await Promise.all(tasks);
        setPriceResults(resolved);
        setIsPriceLoading(false);
      },
      error: (err) => {
        setIsPriceLoading(false);
        console.error("CSV parse error", err);
      },
    });
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleCsvUpload(file);
      event.target.value = "";
    }
  };

  const handleGapSearch = async () => {
    const handles = gapHandles
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (!handles.length) return;

    setIsGapLoading(true);

    const tasks = handles.map(async (handle) => {
      try {
        const data = await fetchCompetitor(handle);
        if (data.success && data.data) {
          return {
            handle,
            title: data.data.title || "",
            price: data.data.price ?? null,
            vendor: data.data.vendor ?? null,
            image: data.data.image ?? null,
            status: "found" as const,
          };
        }

        return {
          handle,
          title: "",
          price: null,
          vendor: null,
          image: null,
          status: "not-found" as const,
          error: data.error || "Not found",
        };
      } catch (error) {
        return {
          handle,
          title: "",
          price: null,
          vendor: null,
          image: null,
          status: "error" as const,
          error: error instanceof Error ? error.message : "Request failed",
        };
      }
    });

    const resolved = await Promise.all(tasks);
    setGapResults(resolved);
    setIsGapLoading(false);
  };

  const handlePriceExport = () => {
    if (!priceResults.length) return;
    downloadCsv(
      "competitor-price-check.csv",
      priceResults.map((row) => ({
        MyHandle: row.myHandle,
        CompetitorHandle: row.competitorHandle,
        CompetitorTitle: row.title,
        CompetitorPrice: row.price ?? "",
        Status: row.status,
      })),
    );
  };

  const handleGapExport = () => {
    if (!gapResults.length) return;
    downloadCsv(
      "shopify-import-ready.csv",
      gapResults.map((row) => ({
        Handle: row.handle,
        Title: row.title,
        "Variant Price": row.price ?? "",
        "Image Src": row.image ?? "",
        Vendor: row.vendor ?? "",
      })),
    );
  };

  const priceSummary = useMemo(() => {
    const found = priceResults.filter((row) => row.status === "found").length;
    return `${found}/${priceResults.length || 0} matched`;
  }, [priceResults]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-3">
          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <WandSparkles className="h-4 w-4" />
            Competitor Intelligence
          </div>
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
            Competitor Intelligence Dashboard
          </h1>
          <p className="max-w-3xl text-base text-slate-600">
            Query 961souq&apos;s internal Typesense index directly. Upload your
            matchups, scan for gaps, and export Shopify-ready CSVs.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <Upload className="h-5 w-5" /> Price Checker
              </CardTitle>
              <CardDescription>
                Upload a CSV with columns <strong>MyHandle</strong> and
                <strong> CompetitorHandle</strong>. We will fetch, match, and
                color the $0/error prices in green.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white text-sm text-slate-700 transition hover:border-blue-400 hover:bg-blue-50">
                <Input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleFileChange}
                />
                {isPriceLoading ? (
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                ) : (
                  <Upload className="h-6 w-6 text-blue-600" />
                )}
                <div className="text-center">
                  <p className="font-semibold">Drop CSV or click to browse</p>
                  <p className="text-xs text-slate-500">
                    {fileName || "Columns: MyHandle, CompetitorHandle"}
                  </p>
                </div>
              </label>

              {priceResults.length > 0 && (
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>{priceSummary}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handlePriceExport}
                    disabled={!priceResults.length}
                  >
                    <Download className="h-4 w-4" /> Export CSV
                  </Button>
                </div>
              )}

              <div className="space-y-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>My Handle</TableHead>
                      <TableHead>Competitor Title</TableHead>
                      <TableHead>Competitor Price</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priceResults.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center text-slate-500"
                        >
                          Upload a CSV to begin.
                        </TableCell>
                      </TableRow>
                    )}
                    {priceResults.map((row) => {
                      const highlight =
                        row.price === 0 || row.status !== "found";
                      return (
                        <TableRow
                          key={`${row.myHandle}-${row.competitorHandle}`}
                        >
                          <TableCell className="font-semibold text-slate-900">
                            {row.myHandle || "-"}
                          </TableCell>
                          <TableCell className="max-w-xs truncate">
                            {row.title || "-"}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "font-semibold",
                              highlight
                                ? "bg-green-50 text-green-700"
                                : "text-slate-900",
                            )}
                          >
                            {row.price !== null ? formatMoney(row.price) : "-"}
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold",
                                row.status === "found"
                                  ? "bg-blue-50 text-blue-700"
                                  : row.status === "not-found"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-rose-50 text-rose-700",
                              )}
                            >
                              {row.status.replace("-", " ")}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <Search className="h-5 w-5" /> Gap Filler (New Products)
              </CardTitle>
              <CardDescription>
                Paste a list of competitor handles (one per line). We will
                fetch, enrich, and prep Shopify import columns.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="competitor-handle-1\ncompetitor-handle-2"
                value={gapHandles}
                onChange={(e) => setGapHandles(e.target.value)}
              />
              <div className="flex flex-wrap gap-3">
                <Button onClick={handleGapSearch} disabled={isGapLoading}>
                  {isGapLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Run Gap Scan
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleGapExport}
                  disabled={!gapResults.length}
                >
                  <Download className="h-4 w-4" /> Download Shopify Import CSV
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Handle</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Variant Price</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {gapResults.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-slate-500"
                      >
                        Paste handles and run a scan.
                      </TableCell>
                    </TableRow>
                  )}
                  {gapResults.map((row) => (
                    <TableRow key={row.handle}>
                      <TableCell className="font-semibold text-slate-900">
                        {row.handle}
                      </TableCell>
                      <TableCell className="max-w-xs truncate">
                        {row.title || "-"}
                      </TableCell>
                      <TableCell className="font-semibold text-slate-900">
                        {row.price !== null ? formatMoney(row.price) : "-"}
                      </TableCell>
                      <TableCell>{row.vendor || "-"}</TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold",
                            row.status === "found"
                              ? "bg-blue-50 text-blue-700"
                              : row.status === "not-found"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700",
                          )}
                        >
                          {row.status.replace("-", " ")}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <Card className="border-dashed bg-white/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-semibold">
              <ArrowRight className="h-5 w-5" /> Workflow Cheatsheet
            </CardTitle>
            <CardDescription>Quick reminders for the war room.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3 sm:gap-6">
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-sm">
              <p className="font-semibold">Price Checker</p>
              <p>CSV headers must be MyHandle, CompetitorHandle.</p>
              <p>Zero or missing prices are highlighted in green.</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-sm">
              <p className="font-semibold">Gap Filler</p>
              <p>One competitor handle per line. Exports Shopify-ready CSV.</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-sm">
              <p className="font-semibold">API</p>
              <p>
                Calls /api/competitor/fetch which scrapes 961souq Typesense.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
