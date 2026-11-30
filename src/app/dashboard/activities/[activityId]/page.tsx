import { redirect } from "next/navigation";

/** Activities open on their own full-screen page: /activity/[activityId]. */
export default async function OldActivityRoute({ params }: { params: Promise<{ activityId: string }> }) {
  const { activityId } = await params;
  redirect(`/activity/${activityId}`);
}
