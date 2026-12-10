import type { Appointment } from "../types";

export type OverviewPeriod = "today" | "7d" | "30d";

interface DateRange {
  starts_at: string;
  ends_at: string;
}

export interface PeriodDetails extends DateRange {
  key: OverviewPeriod;
  timezone: string;
  granularity: "hour" | "day";
  previous: DateRange;
}

export interface PeriodMetric {
  value: number;
  previous_value: number;
  change_percent: number | null;
}

export type EngagementMetric =
  | "conversations_initiated"
  | "appointments_booked"
  | "leads_captured";

export type EngagementBucket = DateRange & Record<EngagementMetric, number>;

export interface NamedCount {
  id: string;
  name: string;
  count: number;
}

export interface ScheduleAppointment
  extends Omit<Appointment, "created_at" | "patient_phone"> {
  customer_name: string | null;
  customer_contact: string | null;
  patient_phone: string | null;
  service_name: string;
  provider_name: string;
}

export interface OverviewActivity {
  id: string;
  type:
    | "appointment_booked"
    | "appointment_cancelled"
    | "appointment_rescheduled"
    | "conversation_started"
    | "lead_captured";
  timestamp: string;
  entity_id: string;
  customer_id: string;
  customer_name: string | null;
  conversation_id: string | null;
}

export interface OverviewResponse {
  period: PeriodDetails;
  metrics: Record<
    | EngagementMetric
    | "unique_customers_engaged"
    | "recorded_appointment_cancellations",
    PeriodMetric
  > & {
    appointments_cancelled: null;
    today_scheduled: number;
    upcoming: number;
  };
  engagement_trends: EngagementBucket[];
  appointment_insights: {
    status_breakdown: { booked: number; cancelled: number };
    most_booked_services: NamedCount[];
    appointments_by_provider: NamedCount[];
  };
  today_schedule: { total_count: number; appointments: ScheduleAppointment[] };
  recent_activity: OverviewActivity[];
  assistant_insights: {
    customer_messages_received: number;
    assistant_messages_recorded: number;
    ai_responses_delivered: null;
    appointments_booked: number;
    leads_captured: null;
  };
}
