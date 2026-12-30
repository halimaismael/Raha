import { redirect } from 'next/navigation';

// Onglet retiré de Raha Ops.
export default function Page() {
  redirect('/dashboard');
}
