export type UserRole = "owner" | "manager" | "developer" | "clinic";

export interface User {
  id: number;
  username: string;
  password: string;
  role: UserRole;
  name: string;
}

export interface Provider {
  id: number;
  user_id: number;
  name: string;
  title: string;
  category_id: number;
  specialty_id: number;
  city_id: number;
  address: string;
  maps_url: string;
  phone: string;
  about: string;
  fee: number;
  photo: string;
  approved: number;
  start_time: string;
  end_time: string;
  slot_min: number;
  city?: string;
  gov?: string;
  cat?: string;
  icon?: string;
  detail_label?: string;
  provider_label?: string;
  spec?: string;
  rate?: number | null;
  rc?: number;
}

export interface ServiceItem {
  id: number;
  provider_id: number;
  name: string;
  description: string;
  price: number;
  duration: number;
  active: number;
}

export interface Booking {
  id: number;
  provider_id: number;
  service_id: number;
  amount: number;
  code: string;
  patient_name: string;
  phone: string;
  details: string;
  bdate: string;
  btime: string;
  status: "booked" | "done" | "cancelled";
  created: string;
  service_name?: string;
  service_duration?: number;
  service_desc?: string;
  cname?: string;
  address?: string;
  maps_url?: string;
}

export interface SessionData {
  uid?: number;
  csrf: string;
  expiresAt: number;
}
