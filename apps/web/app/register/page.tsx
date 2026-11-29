import { AppShell, Panel } from "@openluogu/ui";
import { getCurrentUser } from "@/lib/api";
import { RegisterForm } from "@/components/RegisterForm";

export const metadata = { title: "注册" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  return (
    <AppShell active="home" user={user}>
      <div className="ol-auth">
        <Panel title="创建 OpenLuogu 账号">
          <RegisterForm />
        </Panel>
      </div>
    </AppShell>
  );
}
