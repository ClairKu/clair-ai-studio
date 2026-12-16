const urls={market:'https://qieman.com/mcp/mcp-market',academy:'https://qieman.com/mcp/video-list',officialCases:'https://qieman.com/mcp/customer-eg',
account:'https://ai.yingmi.com/mcp/account', platform:'https://ai.yingmi.com/',lab:'https://qieman.com/qieman-lab',work:'https://ai.yingmi.com/yingwork/',xiaogu:'https://qieman.com/app',ccs:'https://regtech.yingmi.com/',github:'https://github.com/yingmi-dev/Yingmi-MCP',mcp:'https://yingmi.feishu.cn/docx/PRPRds5SBo2MITxHJL2cMPminEf',skills:'https://yingmi.feishu.cn/wiki/RAaIwx1vaiHITHk3SfCcwwiAnKe',ym:'https://www.yingmi.cn/',qm:'https://qieman.com/',priv:'https://www.yingmi.cn/disclosure/42/137',ali:'https://yingmi.cn/archives/871',baidu:'https://www.yingmi-inc.com/page/about_us',doubao:'https://www.yingmi.cn/archives/949.html',qw:'https://www.yingmi.cn/archives/961.html',buddy:'https://yingmi.com/archives/1009',scale:'https://www.yingmi.cn/archives/1087',article:'https://www.yingmi.cn/archives/1099',lib:'https://www.yingmi.cn/archives/1081.html',oauth:'https://www.yingmi.cn/archives/1015',review:'https://yingmi.cn/archives/991',feng:'https://yingmi.com/fengniao',qi:'https://yingmi.com/qiming',labDemo:'https://ai.yingmi.com/yingwork/assets/lab-build-demo.gif',planDemo:'https://ai.yingmi.com/yingwork/assets/financial-plan.gif'
}
const groups=['开放能力','AI 应用','机构解决方案']
const products=[
['mcp',0,'盈米 MCP','金融数据与工具','为你常用的 AI 连接基金、策略和市场数据。在用户授权后，还可以结合且慢账户分析实际持仓。','给 AI 一组基金代码和观察区间|查询基金档案、历史净值和行业分布|按相同区间对照差异，保留数据日期','compare','接入指南','#guide','工具在不同平台的名称和权限可能有差异，个人账户须另行授权。'],
['skills',0,'盈米 Skills','可复用的专业方法','把投研团队的分析步骤、核对标准与报告结构整理成技能。处理下一只基金时，沿用同一套方法。','明确研究对象与比较基准|调取公开资料，按固定维度交叉核验|形成带有缺失项和数据日期的研究初稿','research','查阅 Skills 文档','skills','使用前请核对技能所需的工具和数据权限。'],
['agent',0,'盈米 Agent','多步骤任务与协作','向投顾专家团提出一个目标，由不同智能体分工处理组合诊断、策略分析、基金尽调和内容整理。','提出一个需要多角度分析的问题|按任务调度工具与专业技能|合并分析结果，列出仍需确认的信息','brief','查看专家团用法','buddy','可在 WorkBuddy 查找盈米基金 Buddy 应用，实际功能以平台开放范围为准。'],
['xiaogu',1,'且慢 AI 小顾','个人投资助手','在且慢 App 里，从自己的账户和用钱计划出发，了解持仓结构、读懂市场变化，继续追问每个判断的依据。','在且慢 App 打开 AI 小顾|选择资产分析，说明想了解的问题|阅读分析，并追问持仓来源和数据时间','overlap','获取且慢 App','xiaogu','个人数据在正式产品中按授权使用。请勿在公开演示中输入账户资料。'],
['lab',1,'盈米 AI 实验室','用自然语言创建金融应用','把你反复做的分析，变成下次还能用的小工具。说出需要哪些输入、如何分析和结果长什么样，就可以从第一版开始调整。','描述使用者和希望解决的问题|查看应用预览，调整计算和展示方式|用样例复核结果，按权限分享或发布','build','进入 AI 实验室','lab','创作与发布权限以实验室实际开放范围为准。机构内部应用按组织规则分发。'],
['work',2,'YingWork 顾问工作站','顾问与团队协作','将客户资料、会前准备和服务记录放在同一工作环境。顾问确认关键事实，AI 协助起草报告，团队通过 Marketplace 复用审核过的应用。','从客户的服务任务进入工作站|结合授权资料生成会前提纲和规划初稿|顾问复核后沟通，记录反馈与下一次行动','plan','了解 YingWork','work','具体系统对接、可见字段和审核节点由机构与盈米共同确认。'],
['library',2,'盈米图书馆','财经百晓生与财经丹青手','盈米与新华财经联合推出投顾智能体。百晓生帮助查找财经信息和核对出处，丹青手把材料整理成投教问答、路演讲稿或视频脚本。','选定主题、读者和发布渠道|百晓生检索信息，区分事实与观点|丹青手按渠道起草，交给编辑和合规人员复核','editor','了解联合产品','lib','机构申请使用时，可说明需要的内容类型、渠道和审查流程。'],
['ccs',2,'智审先知 · CCS','金融内容合规审查','在稿件送审前标出值得复核的表述，给出风险线索和修改参考。创作者可先自查，审核人员再结合具体业务判断。','提交待审文本，确认内容类型|定位疑似问题，核对上下文和依据|编辑修订后，再按机构流程送审','audit','进入审查平台','ccs','AI 自查不能替代机构审核，也不代表材料已获发布许可。']
].map(([id,g,name,tag,desc,steps,example,cta,url,note])=>({id,g,name,tag,desc,steps:steps.split('|'),example,cta,url,note}))
const cases=[
['overlap','个人投资者','持仓分析','买了三只基金，持仓有多分散？','xiaogu','把不同基金里重复出现的公司合并，看看它在整个账户里占多少。','同一期披露中，甲、乙、丙基金持有 X 公司的比例分别为 8%、6%、4%。','用每只基金的账户占比乘以它对 X 的持股比例，再加总。未披露的持仓可能改变结果。','请按同一披露期汇总持仓里重复出现的公司。列出每只基金的贡献、合计占比和数据日期，区分未披露与未持有。','基金 持有 重叠 重合 买重 集中 股票 风险 穿透 账户 诊断'],
['plan','投资顾问','财务规划','三年后的教育金，还差多少？','work','把会谈里提到的金额、期限和每月结余整理成一张资金进度表。','家庭希望三年后准备 30 万元，现有专项储蓄 12 万元。假设每月末存入相同金额。','按现有资金加未来存入金额计算，不考虑收益、通胀和临时取用。顾问还需确认家庭开支和应急金。','请根据目标金额、现有储蓄、期限和每月可用结余，计算不含投资收益的资金缺口，列出下一次面谈应确认的三件事。','客户 投顾 目标 家庭 现金流 储蓄 资金 儿童 报告'],
['build','开发者','应用创作','把每周的基金比较做成一个应用','lab','选择要展示的字段，生成一段可以直接交给实验室的需求描述。','投研同事反复查询同一批基金。希望每次只替换代码和区间，就能输出一张比较表。','先对齐统计区间，再逐列展示。数据不足的基金保留空值并说明理由。','请制作一个基金比较应用，输入基金代码与起止日期，按统一口径展示所选指标。每列写清来源、单位与截至日，数据缺失时说明原因。','创建 搭建 自制 工具 看板 产品 实验室 开发'],
['compare','投研人员','基金对比','两只基金的差异在哪里？','mcp','把同一时期的风险和持仓指标放在一起，找出下一步该查什么。','两只虚构的同类产品，均有完整年度数据和同一季度持仓披露。','波动率反映收益率离散程度，最大回撤衡量区间内从高点到低点的最大跌幅，持仓集中度描述另一类风险。','在相同日期和份额口径下对比这两只基金的波动率、最大回撤和前十大持仓集中度，给出各项数据的观察期和局限。','风险 研究 波动 回撤 分析 对照 比较'],
['brief','投资顾问','会前准备','客户担心波动，见面先聊什么？','agent','从一段服务记录里区分已知事实和待确认信息，准备下一次回访。','客户上次提到明年可能换房，最近又问账户波动会不会影响首付。金额与日期都还没有确认。','先确认用钱安排，再核对资金来源，最后沟通波动对计划的影响。未经客户确认的推断单独列出。','把已授权的服务记录整理成事实清单、三个回访问题与下一步待办。不要补写客户没有确认的金额和时间，也不要给出交易指令。','客户 服务 顾问 投顾 陪伴 沟通 记录 话术 回访'],
['research','投研人员','基金尽调','基金经理的风格变了吗？','skills','对照两个披露期，找到值得回看季报的变化。','虚构基金连续两个季度披露了行业配置与前十大持仓占比。','计算百分点变化，并对照基金经理阐述和市场价格变化。仅凭两期权重无法确定主动调仓意图。','请对照前后两期基金季报，列出行业权重、重仓集中度的变化以及经理原文出处。把可观察事实、可能解释和待验证问题分开。','研究 分析 季报 漂移 投资 持股 报告'],
['editor','内容运营','投教内容','一份资料，写成问答和短视频','library','从同一组核实过的事实出发，按阅读和口播两种习惯组织内容。','已核实素材为一只虚构基金的单位净值从 1.00 元降至 0.80 元。期间没有分红和份额折算。','先还原计算的起点，再改写成适合不同渠道的短稿，保留假设和数字依据。','请以“为什么下跌 20% 后，回到原点要上涨 25%”为题，分别写投教问答和 30 秒口播稿，注明假设和计算方法，不预测后续走势。','撰写 运营 文章 生产 资讯 图书馆 写稿 百晓生 丹青手 素材'],
['audit','合规人员','文稿自查','这句宣传语，哪里需要改？','ccs','对照原文、风险线索和修改稿，让送审前的自查更具体。','从常见的营销语句中选择一条，查看人工审核时值得追问的地方。','保留原句和上下文，标出需要事实依据或可能引起误解的部分。修改后仍需按实际产品和渠道复核。','请逐句标出可能承诺收益、弱化风险或缺少比较依据的文字。给出理由和中性改写，不代替机构出具审核结论。','合规 审查 风险 检查 宣传 送审 内容 审核'],
['service','运营客服','客服问答','客户问赎回何时到账，怎么答？','skills','先辨认订单状态，区分申请、确认与资金到账。','客户只说“昨天申请了赎回”，尚未提供产品、渠道或订单状态。','查询产品规则和官方订单进度后再说明。遇到节假日、暂停赎回等情况，需要单独核对。','按提交申请、份额确认、款项到账三个环节起草客服答复。信息不足时先说明要查的页面，不能推测到账日期，也不要索取敏感信息。','交易 运营 客服 到账 时间 订单 话术 回复']
].map(([id,role,tag,title,pid,desc,input,how,prompt,keywords])=>({id,role,tag,title,pid,desc,input,how,prompt,keywords}))
const byP=id=>products.find(x=>x.id===id),byC=id=>cases.find(x=>x.id===id)
const news=[['2026.12','顾问实践','盈米智富团队如何制作个性化投资诊断报告','article'],['2026.12','产品发布','新华财经与盈米联合发布两款投顾智能体','lib'],['2026.12','行业观点','YingWork 如何融入顾问的日常服务','scale'],['2026.11','能力更新','盈米 MCP 新增且慢账户与持仓分析','oauth'],['2026.11','应用生态','在 WorkBuddy 使用盈米投顾专家团','buddy']]
const faq=[
['个人用户需要懂技术吗？','不需要。打开且慢 App 中的 AI 小顾即可提问。也可以先在本站的场景案例中调整模拟数据，了解分析过程。','体验账户诊断','#case-overlap'],
['如何把盈米接到正在使用的 AI 里？','部分平台可直接查找“盈米基金”连接器。使用支持远程 MCP 的客户端时，可以在管理中心申请凭证，并按文档完成配置。','查看接入步骤','#guide'],
['我的账户信息会在这里被读取吗？','本站示例只用模拟数据，不读取实际持仓。通过外部平台分析且慢账户时，请在官方授权页核对对象与权限。停止使用时，在对应平台的连接管理中解除连接，并核查授权状态。','了解授权方式','oauth'],
['MCP、Skills 和 Agent 怎么选？','查单项数据或指标，先看 MCP。需要复用一整套分析步骤，可以使用 Skills。一次任务涉及多项专业判断和工具协作时，可以从 Agent 开始。','查看能力目录','#catalog'],
['服务如何计费？','不同工具、接入渠道和账户的权限、额度与收费条件可能不同。个人服务请查看平台开通页，机构部署、系统对接与定制需求可联系商务团队。','前往管理中心','account'],
['机构如何安排试用或演示？','选择顾问服务、内容生产、合规审查或系统接入，附上希望验证的业务问题和现有系统情况。请使用虚构或脱敏样例，避免在邮件中包含客户资料。','联系商务团队','#contact'],
['AI 生成的内容可以直接发给客户吗？','请先核对原始资料、数值与日期，再按所在机构的适当性、审核和发布流程处理。页面中的示例不构成投资建议。','看一次内容自查','#case-audit']
]
const toolsList={
'基金研究':'SearchFunds 搜索基金|BatchGetFundNavHistory 基金净值历史|BatchGetFundsDetail 基金详情|GetBatchFundPerformance 基金表现|AnalyzeFundRisk 基金风险分析|BatchGetFundTradeLimit 基金交易限制|BatchGetFundsDividendRecord 分红记录|fund-equity-position 权益仓位偏好|getFundIndustryAllocation 行业配置|BatchGetFundTradeRules 交易规则|getFundTurnoverRate 换手率|getFundBenchmarkInfo 业绩基准|getStockAllocationAndMetricsByFundCode 估值盈利指标|getFundBrinsonIndicator Brinson归因|GetFundAssetClassAnalysis 大类资产分布|getBondIndicator 债基风险|fund-recovery-ability 回撤修复能力|getFundIndustryConcentration 行业集中度|getFundIndustryReturns 行业收益|getFundCampisiIndicator Campisi归因|getBondAllocationByFundCode 券种配置|getFundIndustryPreference 行业偏好|fund-sector-preference 板块偏好|getQdFundAreaAllocation QDII地区配置|getMarketTimingIndicator 择时指标|BatchGetFundsSplitHistory 拆分记录|getFundDiveCount 债基异动|getBondFundCreditRatingLevel 债基信用评级',
'投顾服务':'DiagnoseFundPortfolio 账户诊断|AnalyzeCashFlow 现金流分析|AnalyzeFinancialIndicators 财务状况分析|AnalyzeIncomeExpense 收入支出分析|AnalyzeAssetLiability 资产负债分析|AnalyzeFamilyMembers 家庭结构分析|GetAssetAllocationPlan 资产配置方案|StrategySearchByKeyword 策略搜索|GetCompositeModel 基金投资方案|BatchGetStrategyRiskInfo 策略风险匹配|AnalyzeInvestmentPerformance 方案表现分析',
'策略数据':'GetStrategyDetails 策略详情|GetStrategyAssetClassAnalysis 策略资产分布|BatchGetStrategiesComposition 策略持仓|GetStrategyRiskInfo 策略风险|GetStrategyBenchmark 策略基准|GetPortfolioNavHistory 组合历史净值|BatchGetPoTradeComposition 策略交易成分',
'投研分析':'GetFundDiagnosis 基金诊断|GetLatestQuotations 市场温度计|GetPopularFund 近期热门基金|GetFundRelatedStrategies 按重仓基金筛选策略|getBondFundWithAlertRecord 净值异动债基|filterBondFundByBondType 按券种风格筛选|filterBondFundByCreditRating 按信用评级筛选|filterStockFundByStockTurnover 按换手率筛选|GetFundsBackTest 回测分析|MonteCarloSimulate 蒙特卡洛测算|AnalyzePortfolioRisk 投后风险分析|GetFundsCorrelation 基金相关性|GetAssetAllocation 资产配置分析',
'财经内容':'SearchFinancialNews 财经资讯|SearchHotTopic 热点话题|SearchManagerViewpoint 基金经理观点|searchInvestAdvisorContent 投顾内容|searchRealtimeAiAnalysis 资讯解读',
'通用工具':'GuessFundCode 基金代码匹配|GetCurrentTime 当前时间|RenderEchart 图表渲染|RenderHtmlToPdf 网页转PDF|GetTxnDayRange 交易日查询'
}
const toolRows=Object.entries(toolsList).flatMap(([g,s])=>s.split('|').map(a=>[g,...a.split(' ')]))
const config=JSON.stringify({mcpServers:{yingmi:{type:'http',url:'https://stargate.yingmi.com/mcp/v2',headers:{'x-api-key':'${YINGMI_API_KEY}',Accept:'application/json, text/event-stream'}}}},null,2)

