import PageLoader from "@/components/ui/page-loader";

/** Shown while a route's data is loading, so slow pages keep the branded loader on screen. */
export default function Loading() {
  return <PageLoader wait />;
}
