import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { WorkspacePlaceholder } from '../pages/app/DashboardPage.jsx';

describe('workspace foundation', () => {
  it('does not present an unfinished workspace as completed', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <WorkspacePlaceholder />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText(/ready for its next feature slice/i)).toBeInTheDocument();
  });
});
