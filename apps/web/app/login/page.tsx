import { AppShell, Panel } from "@openluogu/ui";
import { getCurrentUser } from "@/lib/api";
import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "登录" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  return (
    <AppShell active="home" user={user}>
      <div className="ol-auth">
        <Panel title="登录 OpenLuogu">
          <LoginForm />
        </Panel>
      </div>
    </AppShell>
  );
}
