# 正式部署

- 网站：https://history.aitina.cn
- 备用地址：https://shanhe-history-atlas.vercel.app
- GitHub：https://github.com/faustinahan/shanhe-history-atlas （私有）
- Vercel 工作区：tinanait
- Vercel 项目：shanhe-history-atlas
- 项目设置：https://vercel.com/tinanait/shanhe-history-atlas
- 首次部署：2026-10-23，生产状态 READY
- 发布目录：dist/；验证命令：node scripts/validate-history.cjs

## DNSPod

DNS 服务器仍为 DNSPod。新增 history 的 CNAME，目标为 Vercel 项目返回的 475c96935b73dd61.vercel-dns-017.com.，默认线路，TTL 600秒。另新增 _vercel 的 TXT 验证记录，用于验证 history.aitina.cn；验证已通过。未修改根域名或其他已有子域名的解析。

已确认公共 DNS 能解析上述记录，Vercel 返回 verified=true，自定义域名 HTTPS 返回 HTTP 200，浏览器可正常加载通史界面、87节点和地形地图。

## 后续发布

已获得仅此仓库的自动部署授权；仓库已转移至 faustinahan 且保持私有，当前等待明确确认 Vercel 官方应用具体权限并安装，完成前仍可使用下面的手动发布方式。

手动发布命令：

```sh
node scripts/validate-history.cjs
vercel link --yes --project shanhe-history-atlas --scope tinanait
vercel deploy --prod --yes --scope tinanait
```

.vercel/、环境变量和登录凭据均被忽略，不上传仓库。部署所需账号登录由本机工具管理。
