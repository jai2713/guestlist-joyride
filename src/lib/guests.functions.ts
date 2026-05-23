import { createServerFn } from "@tanstack/react-start";

const SHEET_ID = "1kXwsDoY9P5F4QyIdBy-29KZ5EMljSv_p1LOivNKMUD0";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";

export type Guest = {
  rsvpTime: string;
  name: string;
  email: string;
  attending: string;
  numberOfGuests: string;
  eventsAttending: string;
  message: string;
};

export const getGuests = createServerFn({ method: "GET" }).handler(async () => {
  const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");
  const GOOGLE_SHEETS_API_KEY = process.env.GOOGLE_SHEETS_API_KEY;
  if (!GOOGLE_SHEETS_API_KEY)
    throw new Error("GOOGLE_SHEETS_API_KEY is not configured");

  const url = `${GATEWAY_URL}/spreadsheets/${SHEET_ID}/values/Sheet1!A2:G1000`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": GOOGLE_SHEETS_API_KEY,
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google Sheets API failed [${res.status}]: ${body}`);
  }

  const data = (await res.json()) as { values?: string[][] };
  const rows = data.values ?? [];

  const guests: Guest[] = rows
    .filter((r) => r.some((c) => c && c.trim() !== ""))
    .map((r) => ({
      rsvpTime: r[0] ?? "",
      name: r[1] ?? "",
      email: r[2] ?? "",
      attending: r[3] ?? "",
      numberOfGuests: r[4] ?? "",
      eventsAttending: r[5] ?? "",
      message: r[6] ?? "",
    }));

  return { guests, fetchedAt: new Date().toISOString() };
});
