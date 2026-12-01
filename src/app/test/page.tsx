import PageHeading from "../components/page-heading";
import TestComponent from "./testcomponent";
import { getUser } from "@/lib/flask-api/server";

export default async function Test() {
  const user = await getUser();
  return user ? (
    <div>
      <PageHeading title="Profile Preview" />
      <TestComponent key={user.id} />
    </div>
  ) : null;
}
