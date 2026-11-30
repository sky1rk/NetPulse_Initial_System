import { Link } from "react-router-dom";
import { Icon } from "./icons";

export default function BackToDevices() {
  return (
    <Link to="/" className="page-back">
      <Icon name="chevron" className="h-4 w-4 rotate-180" />
      Back to devices
    </Link>
  );
}
