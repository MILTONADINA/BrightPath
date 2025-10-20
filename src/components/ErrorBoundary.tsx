import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from './ui/button';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { AlertTriangle } from 'lucide-react';
import { prodConsole } from '@/lib/production-logger';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public async componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    prodConsole.error('ErrorBoundary caught an error:', { error, errorInfo });
    
    // Log to database
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', user?.id)
        .maybeSingle();

      await supabase.from('error_logs').insert({
        tenant_id: profile?.tenant_id || null,
        user_id: user?.id || null,
        error_type: 'unknown',
        severity: 'critical' as const,
        message: error.message,
        stack_trace: error.stack || null,
        context: {
          component: 'ErrorBoundary',
          componentStack: errorInfo.componentStack,
          errorName: error.name,
        } as any,
      });
    } catch (logError) {
      prodConsole.error('Failed to log error to database:', logError);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex items-center justify-center min-h-screen p-6 sm:p-5 md:p-4">
          <Alert variant="destructive" className="max-w-lg sm:max-w-md">
            <AlertTriangle className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5" />
            <AlertTitle className="text-xl sm:text-lg md:text-base">Something went wrong</AlertTitle>
            <AlertDescription className="mt-4 sm:mt-3 md:mt-2">
              <p className="mb-6 sm:mb-5 md:mb-4 text-lg sm:text-base md:text-sm">
                {this.state.error?.message || 'An unexpected error occurred'}
              </p>
              <Button onClick={this.handleReset} variant="outline" className="min-h-[52px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation">
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      );
    }

    return this.props.children;
  }
}
