import { AppShell, Panel } from "@openluogu/ui";
import { getCurrentUser } from "@/lib/api";
import { TicketForm } from "@/components/TicketForm";

export const metadata = { title: "工单" };

export default async function TicketPage() {
  const user = await getCurrentUser();
  return (
    <AppShell active="ticket" user={user} title="工单/反馈">
      <div className="ol-grid ol-grid-main-aside ol-layout">
        <Panel title="提交新工单">
          <TicketForm loggedIn={Boolean(user)} />
        </Panel>
        <aside>
          <Panel title="处理说明">
            <p className="ol-small ol-muted">
              工单会记录当前用户、分类、时间和处理状态。管理员操作会写入审计日志。
            </p>
          </Panel>
        </aside>
      </div>
    </AppShell>
  );
}
