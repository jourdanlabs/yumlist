import React from "react";
import moment from "moment";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarDays } from "lucide-react";

export default function SharedEventList({ events }) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        No upcoming events shared yet.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {events.map((e) => (
        <Card key={e.id}>
          <CardContent className="py-3 px-4 flex items-center gap-3">
            <CalendarDays className="w-4 h-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <div className="font-medium text-sm truncate">{e.name}</div>
              <div className="text-xs text-muted-foreground">
                {moment(e.event_date).format("ddd, MMM D, YYYY")}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}