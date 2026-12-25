import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { requireSessionOrRedirect } from "@/lib/auth/guards";
import { getUserForAdmin } from "@/lib/users/admin";
import { manageableRoles } from "@/lib/users/scope";
import { UserForm } from "../_components/user-form";

export const metadata = { title: "Editar usuario · Administración" };

export default async function EditUserPage({ params }: PageProps<"/admin/usuarios/[id]">) {
  const { id: rawId } = await params;
  const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN;
  const session = await requireSessionOrRedirect(["admin", "encargado"], `/admin/usuarios/${encodeURIComponent(rawId)}`);
  const roles = manageableRoles(session.user.role);
  // Outside the scope (e.g. an admin, for the encargado) answers the same not-found as a missing id.
  const user = Number.isSafeInteger(id) ? await getUserForAdmin(getDb(), id, roles) : null;
  if (!user) notFound();
  return (
    <section className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-extrabold text-brand-600">Editar usuario</h1>
      <UserForm key={user.id} initial={user} roles={roles} />
    </section>
  );
}
