import { Terminal } from 'lucide-react';

export function SetupRequired() {
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#0a0a0a] px-6 py-12 safe-top safe-bottom">
      <div className="w-full max-w-md">
        <p className="font-mono-eyebrow text-[12px] text-[#7d8187]">CONFIGURATION REQUIRED</p>
        <h1 className="mt-3 text-[40px] leading-[44px] tracking-[-1.2px] text-white">
          连接 Supabase
        </h1>
        <p className="mt-4 text-[15px] leading-[24px] text-[#dadbdf]">
          尚未检测到 Supabase 环境变量。请按以下步骤完成一次性后端初始化：
        </p>

        <div className="xai-card mt-8 space-y-5 p-6">
          <div className="flex items-start gap-3">
            <span className="font-mono-meta mt-0.5 text-[12px] text-[#ff7a17]">01</span>
            <p className="text-[14px] leading-[22px] text-[#dadbdf]">
              在 Supabase 创建新项目，打开 <span className="text-white">SQL Editor</span>，粘贴执行项目内的{' '}
              <code className="font-mono-meta text-[#a0c3ec]">supabase/schema.sql</code>。
            </p>
          </div>

          <div className="border-t border-[#212327]" />

          <div className="flex items-start gap-3">
            <span className="font-mono-meta mt-0.5 text-[12px] text-[#ff7a17]">02</span>
            <p className="text-[14px] leading-[22px] text-[#dadbdf]">
              复制 <code className="font-mono-meta text-[#a0c3ec]">.env.example</code> 为{' '}
              <code className="font-mono-meta text-[#a0c3ec]">.env.local</code>，填入 Project URL 和 Anon Key。
            </p>
          </div>

          <div className="border-t border-[#212327]" />

          <div className="flex items-start gap-3">
            <span className="font-mono-meta mt-0.5 text-[12px] text-[#ff7a17]">03</span>
            <p className="text-[14px] leading-[22px] text-[#dadbdf]">
              重启开发服务器或执行 <code className="font-mono-meta text-[#a0c3ec]">npm run android:sync</code>。
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2 text-[#7d8187]">
          <Terminal className="h-4 w-4" strokeWidth={1.5} />
          <span className="font-mono-meta text-[12px]">LIAO // V2.0 ANDROID READY</span>
        </div>
      </div>
    </div>
  );
}
