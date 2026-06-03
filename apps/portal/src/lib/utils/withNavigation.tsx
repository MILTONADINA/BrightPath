import { useNavigate, NavigateFunction } from 'react-router-dom';

export interface WithNavigationProps {
  navigate: NavigateFunction;
}

// Higher-Order Component to inject navigate function into class components
export function withNavigation<P extends object>(
  Component: React.ComponentType<P & WithNavigationProps>
) {
  return function WithNavigationWrapper(props: P) {
    const navigate = useNavigate();
    return <Component {...props} navigate={navigate} />;
  };
}
