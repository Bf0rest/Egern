// 美团外卖开屏广告脚本（Egern 原生格式）
// 逻辑参考 kokoryh/Script js/dev/self_use.js 中美团外卖段：
//   loadInfo    -> data.startpicture 置空数组
//   startpicture-> data.start_picture 置空 ad/mk
//   openscreen  -> 返回空 start_picture
// 与 reject-dict 的区别：响应其他字段原样保留，
// App 明确收到「无开屏广告」，不预留广告位。

export default async function (ctx) {
  const url = ctx.request?.url || "";
  if (!url.includes("wmapi.meituan.com")) return;

  let obj;
  try {
    obj = await ctx.response.json();
  } catch (e) {
    return;
  }
  if (!obj || typeof obj !== "object") return;

  if (url.includes("loadInfo")) {
    if (obj.data && obj.data.startpicture) {
      obj.data.startpicture = [];
      return { body: obj };
    }
    return;
  }

  if (url.includes("startpicture")) {
    obj.data = { start_picture: JSON.stringify({ ad: [], mk: [] }) };
    return { body: obj };
  }

  if (url.includes("openscreen")) {
    return {
      body: {
        data: { start_picture: "", setStart_picture: true },
        code: 0,
        msg: null,
        setMsg: false,
        setCode: true,
        setData: true,
      },
    };
  }
}
