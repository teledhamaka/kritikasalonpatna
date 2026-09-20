declare module '*.css';

declare module 'react-simplemde-editor' {
  import * as React from 'react';

  interface SimpleMDEProps {
    value?: string;
    onChange?: (value: string) => void;
    options?: Record<string, unknown>;
    className?: string;
    id?: string;
  }

  const SimpleMDE: React.ComponentType<SimpleMDEProps>;
  export default SimpleMDE;
}