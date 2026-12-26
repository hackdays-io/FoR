import { usePrivy } from "@privy-io/react-auth";
import { Link, useNavigate } from "react-router";
import {
  AppBar,
  AppBarBackButton,
  AppBarItem,
  AppBarTitle,
} from "~/components/ui/app-bar";
import { Button } from "~/components/ui/button";
import { ToggleSwitch } from "~/components/ui/toggle-switch";
import { Typography } from "~/components/ui/typography";
import { useNotificationSettings } from "~/hooks/useNotificationSettings";
import {
  ACTIVE_NOTIFICATION_KINDS,
  NOTIFICATION_LABELS,
} from "~/lib/mail/kinds";
import type { Route } from "./+types/settings.notifications";

export function meta(_args: Route.MetaArgs) {
  return [{ title: "お知らせ受信設定 | FoR" }];
}

export default function SettingsNotifications() {
  const navigate = useNavigate();
  const { authenticated } = usePrivy();

  return (
    <div className="min-h-dvh bg-bg-default">
      <AppBar>
        <AppBarItem position="left">
          <AppBarBackButton onClick={() => navigate("/mypage")} />
        </AppBarItem>
        <AppBarItem position="center">
          <AppBarTitle>お知らせ受信設定</AppBarTitle>
        </AppBarItem>
      </AppBar>

      <div className="flex flex-col gap-16 px-20 py-24">
        {authenticated ? <SettingsForm /> : <LoginGuide />}
      </div>
    </div>
  );
}

/** メールのリンクから未ログインの状態で開かれた場合 */
function LoginGuide() {
  return (
    <>
      <Typography variant="body-m" className="text-text-default">
        受信設定を変更するには、ログインしてください。
      </Typography>
      <Link to="/">
        <Button className="w-full">ログイン画面へ</Button>
      </Link>
    </>
  );
}

function SettingsForm() {
  const { query, mutation } = useNotificationSettings();

  if (query.isPending) {
    return (
      <Typography variant="ui-13" className="text-text-hint">
        読み込み中...
      </Typography>
    );
  }

  if (query.isError) {
    return (
      <>
        <Typography variant="body-m" className="text-text-default">
          受信設定を読み込めませんでした。
        </Typography>
        <Button variant="secondary" onClick={() => query.refetch()}>
          再読み込み
        </Button>
      </>
    );
  }

  const { hasEmail, settings } = query.data;

  if (!hasEmail) {
    return (
      <Typography variant="body-m" className="text-text-default">
        メールアドレスが登録されていないため、お知らせメールは届きません。メールまたは
        Google でログインしているアカウントでご利用いただけます。
      </Typography>
    );
  }

  return (
    <>
      <Typography variant="body-m" className="text-text-subtle">
        登録しているメールアドレスに届くお知らせを選べます。
      </Typography>
      <ul className="flex flex-col">
        {ACTIVE_NOTIFICATION_KINDS.map((kind) => {
          // 保存中の行は、押した直後の状態を先に見せる
          const isSaving =
            mutation.isPending && mutation.variables.kind === kind;
          const enabled = isSaving
            ? mutation.variables.enabled
            : settings[kind];
          return (
            <li
              key={kind}
              className="flex items-center justify-between gap-12 border-b border-border py-16"
            >
              <Typography
                variant="ui-13"
                weight="bold"
                className="text-text-default"
              >
                {NOTIFICATION_LABELS[kind]}
              </Typography>
              <ToggleSwitch
                aria-label={NOTIFICATION_LABELS[kind]}
                state={enabled ? "on" : "off"}
                // 設定は 1 つの metadata にまとめて保存するため、同時に書き込ませない
                disabled={mutation.isPending}
                onStateChange={(next) =>
                  mutation.mutate({ kind, enabled: next === "on" })
                }
              />
            </li>
          );
        })}
      </ul>
      {mutation.isError ? (
        <Typography variant="ui-13" className="text-text-danger-default">
          設定を保存できませんでした。時間をおいてもう一度お試しください。
        </Typography>
      ) : null}
    </>
  );
}
