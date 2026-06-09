# 信源知识库

手动维护已知的可信/不可信来源。每行一个域名模式。

## 字段说明

- **域名/URL模式**: 精确域名或通配符模式（`*.edu.cn` 匹配所有以 `.edu.cn` 结尾的域名）
- **可信等级**: `trusted`（可信 95分）/ `caution`（谨慎 50分）/ `untrusted`（不可信 10分）
- **分类**: 政府 / 学术 / 新闻 / 社交媒体 / 个人博客 / 虚假信息 / 其他
- **备注**: 自由文本

## 来源列表

| 域名/URL模式 | 可信等级 | 分类 | 备注 |
|-------------|---------|------|------|
| stats.gov.cn | trusted | 政府 | 国家统计局 |
| *.gov.cn | trusted | 政府 | 中国政府网站 |
| *.edu.cn | trusted | 学术 | 中国教育机构 |
| cas.cn | trusted | 学术 | 中国科学院 |
| *.ac.cn | trusted | 学术 | 中国科研机构 |
| nstl.gov.cn | trusted | 政府 | 国家科技图书文献中心 |
| people.com.cn | trusted | 新闻 | 人民网 |
| xinhuanet.com | trusted | 新闻 | 新华网 |
| cctv.com | trusted | 新闻 | 央视网 |
| cnki.net | trusted | 学术 | 中国知网 |
| worldbank.org | trusted | 政府 | 世界银行 |
| *.worldbank.org | trusted | 政府 | 世界银行下属站点 |
| imf.org | trusted | 政府 | 国际货币基金组织 |
| *.imf.org | trusted | 政府 | 国际货币基金组织下属站点 |
| un.org | trusted | 政府 | 联合国 |
| *.un.org | trusted | 政府 | 联合国下属机构 |
| oecd.org | trusted | 政府 | 经合组织 |
| *.oecd.org | trusted | 政府 | 经合组织下属站点 |
| wto.org | trusted | 政府 | 世界贸易组织 |
| bis.org | trusted | 政府 | 国际清算银行 |
| *.go.jp | trusted | 政府 | 日本政府机构 |
| *.gov | trusted | 政府 | 美国政府机构 (.gov) |
| *.gov.uk | trusted | 政府 | 英国政府机构 |
| *.europa.eu | trusted | 政府 | 欧盟机构 |
| *.ecb.europa.eu | trusted | 政府 | 欧洲央行 |
| fred.stlouisfed.org | trusted | 政府 | 美联储FRED经济数据库 |
| *.stlouisfed.org | trusted | 政府 | 美联储分支数据库 |
| bea.gov | trusted | 政府 | 美国经济分析局 |
| bls.gov | trusted | 政府 | 美国劳工统计局 |
| census.gov | trusted | 政府 | 美国人口普查局 |
| nber.org | trusted | 学术 | 美国国家经济研究局 |
| *.cambridge.org | trusted | 学术 | 剑桥大学出版社 |
| *.mit.edu | trusted | 学术 | 麻省理工学院 |
| *.stanford.edu | trusted | 学术 | 斯坦福大学 |
| *.harvard.edu | trusted | 学术 | 哈佛大学 |
| *.edu | trusted | 学术 | 教育机构 (.edu) |
| rieti.go.jp | trusted | 学术 | 日本经济产业研究所 |
| boj.or.jp | trusted | 学术 | 日本银行（央行） |
| bbc.co.uk | trusted | 新闻 | BBC英国广播公司 |
| bbc.com | trusted | 新闻 | BBC国际版 |
| reuters.com | trusted | 新闻 | 路透社 |
| apnews.com | trusted | 新闻 | 美联社 |
| economist.com | trusted | 新闻 | 经济学人 |
| ft.com | trusted | 新闻 | 金融时报 |
| nytimes.com | trusted | 新闻 | 纽约时报 |
| tradingeconomics.com | caution | 其他 | 经济数据聚合网站，引用二手数据 |
| ceicdata.com | caution | 其他 | 经济数据库 |
| ceicdata.com.cn | caution | 其他 | CEIC中国站 |
| indexmundi.com | caution | 其他 | 数据聚合网站，引用世界银行等 |
| statista.com | caution | 其他 | 商业统计平台，部分内容需订阅 |
| macrotrends.net | caution | 其他 | 宏观经济数据聚合网站 |
| kylc.com | caution | 其他 | 宏观经济数据聚合网站 |
| zh.wikipedia.org | caution | 新闻 | 维基百科：可参考但需交叉验证 |
| baike.baidu.com | caution | 新闻 | 百度百科：可参考但需交叉验证 |
| zhihu.com | caution | 社交媒体 | 知乎：用户生成内容，需验证 |
| weixin.qq.com | caution | 社交媒体 | 微信公众号：自媒体，需核实 |
| weibo.com | untrusted | 社交媒体 | 微博：未经核实的信息较多 |
| douyin.com | untrusted | 社交媒体 | 抖音：用户生成内容 |
| *.org | caution | 其他 | .org 域名：非营利组织，需评估 |
| *.com | caution | 其他 | .com 域名：商业网站，需评估 |
| *.net | caution | 其他 | .net 域名：需评估 |
