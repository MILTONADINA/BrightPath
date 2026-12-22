import { render,screen,fireEvent,waitFor } from '@testing-library/react';
import { describe,it,expect,vi,afterEach } from 'vitest';
import PracticePersonSignupPage from './PracticePersonSignupPage';

afterEach(()=>vi.unstubAllGlobals());
describe('practice person entry',() => {
  it('registers and confirms through the BFF, then offers the school step',async () => {
    const csrf='a'.repeat(43);
    const reply=(stage:string)=>new Response(JSON.stringify({stage}),{headers:{'x-bp-csrf':csrf}});
    const transport=vi.fn<typeof fetch>().mockResolvedValueOnce(reply('register')).mockResolvedValueOnce(reply('confirm_email')).mockResolvedValueOnce(reply('school_details'));
    vi.stubGlobal('fetch',transport);render(<PracticePersonSignupPage />);
    const email=await screen.findByLabelText(/^Email/);
    fireEvent.change(email,{target:{value:'founder@example.test'}});fireEvent.change(screen.getByLabelText(/^Password/),{target:{value:'test-password-1!'}});
    fireEvent.click(screen.getByRole('button',{name:'Register'}));
    fireEvent.change(await screen.findByLabelText(/^Email confirmation code/),{target:{value:'000001'}});
    fireEvent.click(screen.getByRole('button',{name:'Confirm email'}));
    expect(await screen.findByRole('button',{name:'Open school'})).toBeInTheDocument();
    expect(transport.mock.calls[2][0]).toBe('/api/v1/practice/signup/confirm');
  });
  async function submitSchool(answer: Response) {
    const transport=vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({stage:'school_details'}),{headers:{'x-bp-csrf':'a'.repeat(43)}}))
      .mockResolvedValueOnce(answer);
    vi.stubGlobal('fetch',transport);render(<PracticePersonSignupPage />);
    fireEvent.change(await screen.findByLabelText(/^School name/),{target:{value:'Founders School'}});
    fireEvent.change(screen.getByLabelText(/^Country code/),{target:{value:'ke'}});
    fireEvent.change(screen.getByLabelText(/^Expected students/),{target:{value:'80'}});
    fireEvent.change(screen.getByLabelText(/^Account password/),{target:{value:'test-password-1!'}});
    fireEvent.click(screen.getByRole('button',{name:'Open school'}));
    return transport;
  }
  it('opens the school and shows the server trial end',async () => {
    const transport=await submitSchool(new Response(JSON.stringify({stage:'open',schoolId:'10000000-0000-4000-8000-000000000020',trialEndsAt:'2027-01-21T12:00:00.000Z'}),{headers:{'x-bp-csrf':'b'.repeat(43)}}));
    expect(await screen.findByText(/Your school is open/)).toHaveTextContent('2027-01-21');
    expect(JSON.parse(String(transport.mock.calls[1][1]?.body))).toEqual({name:'Founders School',country_code:'KE',institution_type:'PRIMARY',topology:'standalone',expected_student_count:80,password:'test-password-1!'});
  });
  it('says school opening is unavailable when the server has no trial offer',async () => {
    await submitSchool(new Response(JSON.stringify({error:{message:'SCHOOL_TRIAL_OFFER_UNAVAILABLE'}}),{status:503}));
    expect(await screen.findByRole('alert')).toHaveTextContent('No trial offer is published yet');
    expect(screen.queryByText(/Your school is open/)).not.toBeInTheDocument();
  });
  it('renders loading and retryable unavailability rather than successful empty state',async () => {
    vi.stubGlobal('fetch',vi.fn<typeof fetch>().mockResolvedValue(new Response('{}',{status:404})));
    render(<PracticePersonSignupPage />);expect(screen.getByLabelText('Checking signup progress')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('No school access has been inferred');
    await waitFor(()=>expect(screen.getByRole('button',{name:'Resume signup'})).not.toBeDisabled());
  });
});
