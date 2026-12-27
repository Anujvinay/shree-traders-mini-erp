import { Component, type ErrorInfo, type ReactNode } from 'react';

type RouteBoundaryProps = { children: ReactNode };
type RouteBoundaryState = { failed: boolean };

export class RouteBoundary extends Component<RouteBoundaryProps, RouteBoundaryState> {
  state: RouteBoundaryState = { failed: false };

  static getDerivedStateFromError(): RouteBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Route failed to load', error, info.componentStack);
  }

  retry = () => {
    window.location.reload();
  };

  render() {
    if (this.state.failed) {
      return (
        <div className="state" role="alert">
          <div>
            <h1>Page unavailable</h1>
            <p className="muted">This page could not be loaded. Please try again.</p>
            <button className="primary" onClick={this.retry}>
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
