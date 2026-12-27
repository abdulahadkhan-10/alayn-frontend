import { BrandSplash } from "@/components/auth/AuthLoader";

// Lives in (app) rather than the root: at the root it wrapped the marketing
// pages too, so their HTML opened with this splash and carried the real
// content in a hidden block that agents and text extractors skip.
// Pages with the sidebar have their own skeletons in (frame).
export default function Loading() {
  return <BrandSplash label="Loading" />;
}
