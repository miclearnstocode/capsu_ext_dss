import { redirect } from "next/navigation";
import { getUser } from "@/lib/flask-api/server";
import PageHeading from "../components/page-heading";
import PersonalInbox from "./personal-inbox";
import StaffNotifications from "./staff-notifications";

export default async function NotificationsPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "Admin") return <PersonalInbox />;

  return (
    <>
      <PageHeading title="Notifications" description="Monitor notifications sent to staff." />
      <StaffNotifications />
      <PersonalInbox embedded />
    </>
  );
}
