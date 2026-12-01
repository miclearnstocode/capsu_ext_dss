import TestComponent from "./testcomponent";
import { getUser } from "@/lib/flask-api/server";

export default async function Test() {
  const user = await getUser();
  return user ? <TestComponent userId={user.id} /> : null;
}
