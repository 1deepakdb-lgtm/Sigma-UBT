import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { ROLES } from '@/lib/rbac';
import FlexiblePackageManager from '@/components/FlexiblePackageManager';

export const dynamic = 'force-dynamic';

export default async function FlexiblePackagesAdminPage() {
  const session = await getSessionUser();
  if (!session) {
    redirect('/');
  }

  const isAdmin = session.role === ROLES.ADMIN;
  return <FlexiblePackageManager isAdmin={isAdmin} />;
}
