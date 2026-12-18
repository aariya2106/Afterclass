import { redirect } from "next/navigation";
import { loadCalendarPage } from "@/lib/calendar/queries";
import CalendarClient from "./calendar-client";
import type { CalendarSearchParams } from "@/lib/calendar/queries";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<CalendarSearchParams>;
}) {
  const params = await searchParams;
  const data = await loadCalendarPage(params);

  if (!data) {
    redirect("/login");
  }

  return <CalendarClient data={data} />;
}
