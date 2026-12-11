import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import "./SharedUI.css";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Unexpected application error." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24, maxWidth: 520, margin: "48px auto" }}>
          <div className="ui-state-card" role="alert">
            <div className="ui-state-icon is-error">
              <AlertTriangle size={22} />
            </div>
            <h3>Something went wrong</h3>
            <p>{this.state.message}</p>
            <button
              type="button"
              className="ui-btn-primary"
              onClick={() => window.location.reload()}
            >
              <RotateCcw size={15} />
              Reload EduMate
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;