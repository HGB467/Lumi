import { cookies } from 'next/headers';
import Dashboard from '../components/Dashboard';
import LoginForm from '../components/LoginForm';

export default async function Page() {
  const cookieStore = await cookies();
  const wtUserCookie = cookieStore.get('wt_user');
  
  let user = null;
  if (wtUserCookie && wtUserCookie.value) {
    try {
      user = JSON.parse(decodeURIComponent(wtUserCookie.value));
    } catch (e) {
      console.error("Failed to parse user cookie:", e);
    }
  }

  // If the server determines the user is logged in via cookie, immediately render the Dashboard.
  // This prevents any client-side layout flashing.
  if (user) {
    return <Dashboard user={user} />;
  }

  // Otherwise, securely render the Login Form.
  return <LoginForm />;
}
