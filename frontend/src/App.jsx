import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { AppRouter } from './routes/AppRouter.jsx';
import { appConfig } from './config/env.js';

export default function App() {
  return (
    <BrowserRouter>
      {appConfig.isMockMode && (
        <div className="mockNotice" role="status">
          Synthetic demo mode · Changes stay in this tab and reset on reload. No emails are sent.
        </div>
      )}
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </BrowserRouter>
  );
}
