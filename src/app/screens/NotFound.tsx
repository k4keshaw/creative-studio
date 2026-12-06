import { Link } from "react-router";
import { Empty } from "../components/ui";

export function NotFound() {
  return (
    <div className="max-w-md mx-auto px-5 py-24">
      <Empty
        title="Page not found"
        body="That page doesn't exist."
        action={
          <Link to="/" className="btn btn-primary">
            Go home
          </Link>
        }
      />
    </div>
  );
}
