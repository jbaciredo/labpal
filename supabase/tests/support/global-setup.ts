import { deleteTestUsers } from "./users.ts";

// Runs once around all test files, so one file never removes another's users.
export default async function setup() {
  // Leftovers from an interrupted run.
  await deleteTestUsers();

  return async () => {
    await deleteTestUsers();
  };
}
