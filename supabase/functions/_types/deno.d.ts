// أنواع Deno الدنيا التي تستعملها وظائف الحافّة (Deno.serve وDeno.env.get)، ليفحص tsc -b أنواعها بـtsconfig.functions.json بلا تنزيل
// أنواع Deno. خارج مجلّد كلّ وظيفة (والمجلّد ببادئة _ ليس وظيفة)، فلا يُنشر معها.
declare namespace Deno {
  interface Env {
    get(key: string): string | undefined;
  }

  const env: Env;

  function serve(handler: (request: Request) => Response | Promise<Response>): unknown;
}
