import { ExternalLink } from "lucide-react";
import { useNavigate } from "react-router";
import { PresentIcon } from "~/components/icons";
import {
  AppBar,
  AppBarBackButton,
  AppBarItem,
  AppBarTitle,
} from "~/components/ui/app-bar";
import { Button } from "~/components/ui/button";
import { Typography } from "~/components/ui/typography";
import { useActiveWallet } from "~/hooks/useActiveWallet";
import { useProfileByAddress } from "~/hooks/useProfileByAddress";
import { buildOsusowakeFormUrl } from "~/lib/osusowake-form";
import type { Route } from "./+types/osusowake.new";

export function meta(_args: Route.MetaArgs) {
  return [{ title: "おすそわけの追加 | FoR" }];
}

export default function OsusowakeNew() {
  const navigate = useNavigate();
  const { address } = useActiveWallet();
  const { data: profile } = useProfileByAddress(address);
  // 「支払先」はアドレスでも解決できるため、プロフィール取得中・未設定ならアドレスを使う
  const formUrl = buildOsusowakeFormUrl(
    import.meta.env.VITE_OSUSOWAKE_FORM_URL,
    profile?.name || address,
  );

  return (
    <div className="flex min-h-dvh flex-col bg-bg-default">
      <AppBar>
        <AppBarItem position="left">
          <AppBarBackButton onClick={() => navigate(-1)} />
        </AppBarItem>
        <AppBarItem position="center">
          <AppBarTitle>おすそわけの追加</AppBarTitle>
        </AppBarItem>
      </AppBar>

      <div className="flex flex-1 flex-col px-20 pt-40">
        <PresentIcon
          width={80}
          height={80}
          className="self-center text-text-hint"
        />

        <div className="mt-32">
          <Typography variant="body-l" className="leading-relaxed">
            おすそわけを追加しますか？
            <br />
            以下のGoogle Formから、おすそわけの内容を入力しましょう。
          </Typography>
        </div>
      </div>

      <div className="px-20 pt-12 pb-32">
        <a href={formUrl} target="_blank" rel="noopener noreferrer">
          <Button className="w-full">
            おすそわけする
            <ExternalLink size={16} />
          </Button>
        </a>
      </div>
    </div>
  );
}
