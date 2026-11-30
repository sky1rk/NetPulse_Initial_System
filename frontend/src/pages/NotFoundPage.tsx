import { Link } from "react-router-dom";

import { EmptyState, PageHeader } from "../components/ui";

export default function NotFoundPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Page not found"  />
      <EmptyState
        title="Nothing is mapped here"
        description="Return to the overview or pick a page in the sidebar."
        action={
          <Link to="/" className="btn-primary">
            Return to overview
          </Link>
        }
      />
    </div>
  );
}
