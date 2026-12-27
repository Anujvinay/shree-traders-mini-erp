import { Toaster } from 'sonner';
import { useTheme } from './themeContext.js';

export function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-right"
      closeButton
      richColors
      toastOptions={{
        classNames: {
          toast: 'erp-toast',
        },
      }}
    />
  );
}
