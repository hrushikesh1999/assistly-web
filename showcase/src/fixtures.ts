import type { ChatBlock } from "../../src/customer/chatMessages";
import type { ActionView } from "../../src/customer/types";

export const showcaseFixture = {
  business: {
    id: "studio-01",
    name: "Fieldwork Studio",
    timeZone: "Asia/Kolkata",
  },
  customer: { id: "customer-01", name: "Maya Shah", email: "maya@example.com" },
  appointment: {
    id: "appointment-01",
    customerId: "customer-01",
    service: "Brand strategy session",
    startsAt: "2027-02-19T11:00:00+05:30",
    phone: "+1 202 555 0148",
  },
} as const;

export const firstRequest = "Can you tell me more about your services?";

export const catalogue = {
  type: "list",
  items: [
    {
      title: "Intro consultation",
      description: "30 min · INR 0",
      action: {
        label: "Intro consultation",
        action_id: "de40af22-3f62-4041-b03a-39ba7baf2395",
      },
    },
    {
      title: showcaseFixture.appointment.service,
      description: "60 min · INR 3500",
      action: {
        label: showcaseFixture.appointment.service,
        action_id: "4756f9fc-3027-44ef-9b5a-ef7ecc987c88",
      },
    },
  ],
} satisfies ChatBlock;

export const reschedule: ActionView = {
  id: "e2efdd9c-4dc1-49f7-aa6c-23a649cf618f",
  kind: "reschedule",
  status: "pending",
  expires_at: "2027-02-17T15:10:00+05:30",
  confirmed_at: null,
  result: null,
  details: {
    service_name: "Intro consultation",
    provider_name: "Rhea Das",
    previous_starts_at: "2027-02-18T10:00:00+05:30",
    starts_at: "2027-02-18T14:00:00+05:30",
    ends_at: "2027-02-18T14:30:00+05:30",
    price: "0",
    currency: "INR",
  },
};

export const changeOffer = {
  type: "choices",
  options: [
    { label: "2:00 PM", action_id: "51f7af19-cecc-4ba7-8af2-1dc49bf62b5a" },
    { label: "3:30 PM", action_id: "646546bd-8724-4d76-bdc6-249d50c170db" },
  ],
} satisfies ChatBlock;

export const actionOutcomes = [
  { title: "Lead captured", detail: "Maya Shah · Brand refresh enquiry" },
  { title: "Reservation updated", detail: "Ari Mehta · Thu 18 Feb, 2:00 PM" },
  { title: "Booking confirmed", detail: "Maya Shah · Fri 19 Feb, 11:00 AM" },
] as const;
