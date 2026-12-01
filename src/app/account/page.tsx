import AccountForm from "./account-form";
import { getUser } from "@/lib/flask-api/server";

export default async function Account() {
  return <AccountForm user={await getUser()} />;
}
