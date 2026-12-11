// «إشعار المساء» (0045): وظيفة الحافّة evening-push، غلاف Deno رقيق. الطلب كلّه (CORS والطريقة والجسم والبيئة والتشغيل) في run.ts
// ليُفحص في Node؛ وهنا البيئة الحقيقيّة وحدها. تُنشر بـverify_jwt = false: القاعدة تقرّر ما يُرسل، فالنداء المفتوح لا يرسل إلّا المستحقّ.
import { handle } from './run.ts';

Deno.serve((request) =>
  handle(request, (name) => Deno.env.get(name), {
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    log: (line) => console.log(line),
  }),
);
