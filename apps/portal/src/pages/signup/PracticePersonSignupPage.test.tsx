import { render,screen,fireEvent,waitFor } from '@testing-library/react';
import { describe,it,expect,vi,afterEach } from 'vitest';
import PracticePersonSignupPage from './PracticePersonSignupPage';

afterEach(()=>vi.unstubAllGlobals());
describe('practice person entry',() => {
  it('registers and confirms through the BFF, then honestly names the unbound school step',async () => {
    const csrf='a'.repeat(43);
    const reply=(stage:string)=>new Response(JSON.stringify({stage}),{headers:{'x-bp-csrf':csrf}});
    const transport=vi.fn<typeof fetch>().mockResolvedValueOnce(reply('register')).mockResolvedValueOnce(reply('confirm_email')).mockResolvedValueOnce(reply('school_details'));
    vi.stubGlobal('fetch',transport);render(<PracticePersonSignupPage />);
    const email=await screen.findByLabelText(/^Email/);
    fireEvent.change(email,{target:{value:'founder@example.test'}});fireEvent.change(screen.getByLabelText(/^Password/),{target:{value:'test-password-1!'}});
    fireEvent.click(screen.getByRole('button',{name:'Register'}));
    fireEvent.change(await screen.findByLabelText(/^Email confirmation code/),{target:{value:'000001'}});
    fireEvent.click(screen.getByRole('button',{name:'Confirm email'}));
    expect(await screen.findByText(/School opening is not available here/)).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Enter school'})).not.toBeInTheDocument();
    expect(transport.mock.calls[2][0]).toBe('/api/v1/practice/signup/confirm');
  });
  it('renders loading and retryable unavailability rather than successful empty state',async () => {
    vi.stubGlobal('fetch',vi.fn<typeof fetch>().mockResolvedValue(new Response('{}',{status:404})));
    render(<PracticePersonSignupPage />);expect(screen.getByLabelText('Checking signup progress')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('No school access has been inferred');
    await waitFor(()=>expect(screen.getByRole('button',{name:'Resume signup'})).not.toBeDisabled());
  });
});
