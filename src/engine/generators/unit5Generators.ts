import { PracticeQuestion } from '../../data/practiceQuestions';
import { randomChoice, buildFourOptions, nextQuestionId } from './helper';

export function generateFactorMarketHiringQuestion(): PracticeQuestion {
  const ordinal = (n: number): string => {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    switch (n % 10) {
      case 1: return `${n}st`;
      case 2: return `${n}nd`;
      case 3: return `${n}rd`;
      default: return `${n}th`;
    }
  };
  const { wage, productPrice } = randomChoice([
    { wage: 20, productPrice: 2 },
    { wage: 24, productPrice: 3 },
    { wage: 30, productPrice: 5 },
    { wage: 36, productPrice: 4 },
    { wage: 40, productPrice: 5 },
    { wage: 28, productPrice: 4 }
  ]);
  // Target MP where MRP = Wage => P * MP = Wage => MP = Wage / P (exact integers)
  const targetMP = wage / productPrice;
  const adjWorkers = randomChoice([3, 4, 5]);
  const ordCurr = ordinal(adjWorkers);
  const ordNext = ordinal(adjWorkers + 1);

  const { options, correctOptionId } = buildFourOptions(
    {
      text: {
        en: `Hire ${adjWorkers} workers, because MRP >= MFC (Wage) for the ${ordCurr} worker`,
        zh: `雇佣 ${adjWorkers} 名工人，因为第 ${adjWorkers} 名工人的 MRP >= MFC（工资率）`
      },
      explanation: {
        en: `Correct! A profit-maximizing firm hires workers up to the point where Marginal Revenue Product equals Marginal Factor Cost: MRP = P * MP = MFC = Wage ($${wage}). For worker ${adjWorkers}, MRP = $${productPrice} * ${targetMP} = $${wage} = Wage.`,
        zh: `回答正确！利润最大化企业雇佣工人的边际原则为边际收益产品等于边际要素成本：MRP = P × MP = MFC = 工资率（$${wage}）。第 ${adjWorkers} 名工人的 MRP = $${productPrice} × ${targetMP} = $${wage}，恰好能覆盖雇佣工资。`
      }
    },
    [
      {
        text: {
          en: `Hire 1 worker, because the first worker has the highest marginal product`,
          zh: `仅雇佣 1 名工人，因为第 1 名工人的边际产量最高`
        },
        explanation: {
          en: `Incorrect. Although the first worker's MP is highest, subsequent workers still generate MRP greater than the wage, leaving potential profit on the table.`,
          zh: `错误。尽管首名工人边际产出最高，但后续工人创造的边际收益依然大于付给他们的工资，只招 1 人会放弃大量利润。`
        }
      },
      {
        text: {
          en: `Hire ${adjWorkers + 1} workers to maximize the total physical volume of goods produced`,
          zh: `雇佣 ${adjWorkers + 1} 名工人，以追求总产出数量的最大化`
        },
        explanation: {
          en: `Incorrect. For worker ${adjWorkers + 1}, MRP ($${productPrice * Math.max(1, targetMP - 2)}) is less than the wage ($${wage}), which would reduce total profit.`,
          zh: `错误。第 ${adjWorkers + 1} 名工人创造的边际收益（$${productPrice * Math.max(1, targetMP - 2)}）低于其工资（$${wage}），多招会使总利润减少。`
        }
      },
      {
        text: {
          en: `Hire 0 workers because diminishing marginal returns make hiring unprofitable`,
          zh: `雇佣 0 名工人，因为边际报酬递减会导致企业亏损`
        },
        explanation: {
          en: `Incorrect. Diminishing returns does not mean negative returns; workers are highly profitable up to worker ${adjWorkers}.`,
          zh: `错误。边际报酬递减并不等于负报酬，在招满 ${adjWorkers} 人之前每一位工人都能为企业赚取正向净收益。`
        }
      }
    ]
  );

  return {
    id: nextQuestionId('dyn-factor-hiring'),
    unit: 5,
    topicCode: '5.3',
    topicId: 'factor-market-competitive',
    isDynamic: true,
    templateId: 'dyn-factor-mrp-mfc',
    prompt: {
      en: `A firm operates in a competitive labor market paying a market wage of $${wage}/worker and sells output in a competitive product market at P = $${productPrice}/unit. The ${ordCurr} worker has a Marginal Product (MP) of ${targetMP} units, while the ${ordNext} worker has an MP of ${Math.max(1, targetMP - 2)} units. How many workers should the firm hire to maximize profits?`,
      zh: `某企业在完全竞争的劳动力市场中雇工（市场工资为 $${wage}/人），其产品在完全竞争产品市场中以单价 P = $${productPrice} 售出。已知第 ${adjWorkers} 名工人的边际产量（MP）为 ${targetMP} 单位，而第 ${adjWorkers + 1} 名工人的 MP 降为 ${Math.max(1, targetMP - 2)} 单位。该企业应雇佣多少名工人才能实现利润最大化？`
    },
    options,
    correctOptionId,
    overallExplanation: {
      en: `Hiring Rule: Hire as long as MRP >= MFC (Wage). MRP = Product Price * MP. For worker ${adjWorkers}: MRP = $${productPrice} * ${targetMP} = $${wage} >= $${wage} (Hire). For worker ${adjWorkers + 1}: MRP = $${productPrice} * ${Math.max(1, targetMP - 2)} = $${productPrice * Math.max(1, targetMP - 2)} < $${wage} (Do not hire). Optimal employment is ${adjWorkers} workers.`,
      zh: `雇佣决策黄金法则：只要 MRP >= MFC（工资率），就应当雇佣。MRP = 产品价格 × 边际产量。第 ${adjWorkers} 人：MRP = $${productPrice} × ${targetMP} = $${wage} >= $${wage}（雇佣）；第 ${adjWorkers + 1} 人：MRP = $${productPrice} × ${Math.max(1, targetMP - 2)} = $${productPrice * Math.max(1, targetMP - 2)} < $${wage}（停止雇佣）。最优雇佣人数为 ${adjWorkers} 人。`
    }
  };
}

export function generateMonopsonyWageQuestion(): PracticeQuestion {
  // Explicit linear labor supply W(L) = s0 + L, MFC(L) = s0 + 2L, MRP(L) = d0 - L
  const spec = randomChoice([
    { s0: 6, d0: 78 },  // Lm=24, Wm=30, MFC=54; Lc=36, Wc=42
    { s0: 10, d0: 70 }, // Lm=20, Wm=30, MFC=50; Lc=30, Wc=40
    { s0: 0, d0: 72 }   // Lm=24, Wm=24, MFC=48; Lc=36, Wc=36
  ]);
  const { s0, d0 } = spec;
  const qMonopsony = (d0 - s0) / 3;
  const wageMonopsony = s0 + qMonopsony;
  const mfcAtQm = s0 + 2 * qMonopsony;
  const qCompetitive = (d0 - s0) / 2;
  const wageCompetitive = s0 + qCompetitive;

  const { options, correctOptionId } = buildFourOptions(
    {
      text: {
        en: `Hire ${qMonopsony} workers and pay a wage of $${wageMonopsony} (read from the Labor Supply curve)`,
        zh: `雇佣 ${qMonopsony} 名工人，并支付工资 $${wageMonopsony}（由劳动力供给曲线 S_L 决定）`
      },
      explanation: {
        en: `Correct! The monopsonist finds employment quantity where MFC = MRP (at ${qMonopsony} workers). To determine the wage, it projects DOWN to the Labor Supply curve (paying $${wageMonopsony}, which is the minimum wage workers will accept for that quantity).`,
        zh: `回答正确！买方垄断厂商首先在 MFC = MRP 处确定雇佣人数（${qMonopsony} 人）。在确定实际发放工资时，必须向下投影到【劳动力供给曲线 S_L】上（支付 $${wageMonopsony}，即工人提供该劳动量所要求的最低保留工资）。`
      }
    },
    [
      {
        text: {
          en: `Hire ${qMonopsony} workers and pay a wage of $${mfcAtQm} (read directly from the MFC curve)`,
          zh: `雇佣 ${qMonopsony} 名工人，并支付工资 $${mfcAtQm}（直接按 MFC 曲线的交点高度支付）`
        },
        explanation: {
          en: `Incorrect. Major AP exam trap! $${mfcAtQm} is the Marginal Factor Cost, but the firm exploits its market power and pays only the wage on the Labor Supply curve ($${wageMonopsony}).`,
          zh: `错误。极其高频的 AP 考题陷阱！$${mfcAtQm} 是边际要素成本，但买方垄断厂商拥有压价买方势力，只会向下按劳动供给曲线支付 $${wageMonopsony}。`
        }
      },
      {
        text: {
          en: `Hire ${qCompetitive} workers and pay a wage of $${wageCompetitive}`,
          zh: `雇佣 ${qCompetitive} 名工人，并支付工资 $${wageCompetitive}`
        },
        explanation: {
          en: `Incorrect. This corresponds to the competitive factor market equilibrium (where Supply equals MRP), not the profit-maximizing monopsony outcome.`,
          zh: `错误。这是完全竞争要素市场均衡（供给与 MRP 相交），买方垄断者会限制雇工并压低工资。`
        }
      },
      {
        text: {
          en: `Hire ${qCompetitive} workers and pay a wage of $${wageMonopsony}`,
          zh: `雇佣 ${qCompetitive} 名工人，并支付工资 $${wageMonopsony}`
        },
        explanation: {
          en: `Incorrect. At a wage of $${wageMonopsony}, workers are only willing to supply ${qMonopsony} units of labor on the supply curve.`,
          zh: `错误。在 $${wageMonopsony} 的低工资下，工人只愿意提供 ${qMonopsony} 单位的劳动力。`
        }
      }
    ]
  );

  return {
    id: nextQuestionId('dyn-monopsony'),
    unit: 5,
    topicCode: '5.4',
    topicId: 'monopsony-factor-market',
    isDynamic: true,
    templateId: 'dyn-monopsony-wage-reading',
    prompt: {
      en: `A single employer in an isolated mining town is a monopsony hiring labor. Labor supply is W(L) = ${s0} + L (so MFC = ${s0} + 2L) and labor demand is MRP(L) = ${d0} - L. Marginal Factor Cost equals Marginal Revenue Product at ${qMonopsony} workers (MFC = $${mfcAtQm}), while Labor Supply shows workers accept $${wageMonopsony}. What quantity of labor and wage will the monopsonist choose?`,
      zh: `某偏远矿业小镇中仅有一家唯一的雇主（买方垄断雇主）。劳动力供给曲线为 W(L) = ${s0} + L（因此 MFC = ${s0} + 2L），边际收益产品曲线为 MRP(L) = ${d0} - L。在雇佣 ${qMonopsony} 名工人时 MFC = MRP = $${mfcAtQm}，而劳动力供给曲线（S_L）显示工人愿意接受的工资为 $${wageMonopsony}。该买方垄断者将选择怎样的雇佣人数与支付工资？`
    },
    options,
    correctOptionId,
    overallExplanation: {
      en: `Monopsony Rule: Step 1: Set MFC = MRP to determine hiring quantity (Qm = ${qMonopsony}). Step 2: Read wage off the Labor Supply curve (Wm = $${wageMonopsony}). Monopsony results in both underemployment (Qm < Qc) and wage markdown (Wm < Wc).`,
      zh: `买方垄断决策规则：第一步在 MFC = MRP 确定最优雇工人数（Qm = ${qMonopsony}）；第二步垂直向下在劳动力供给曲线（S_L）上读取实际支付工资（Wm = $${wageMonopsony}）。买方垄断必然导致雇佣不足（Qm < Qc）与工资被压低（Wm < Wc）。`
    }
  };
}

/**
 * Competitive Labor Market vs Monopsony Comparison (Topic 5.3 / 5.4)
 */
export function generateMonopsonyVsCompetitiveComparisonQuestion(): PracticeQuestion {
  // Explicit linear S_L(L) = s0 + s1*L, MFC(L) = s0 + 2*s1*L, MRP(L) = d0 - s1*L
  const spec = randomChoice([
    { s0: 10, s1: 0.25, d0: 40 }, // Lc=60, Wc=25; Lm=40, Wm=20
    { s0: 4, s1: 0.25, d0: 52 },  // Lc=96, Wc=28; Lm=64, Wm=20
    { s0: 6, s1: 0.2, d0: 36 }    // Lc=75, Wc=21; Lm=50, Wm=16
  ]);
  const { s0, s1, d0 } = spec;
  const compLabor = (d0 - s0) / (2 * s1);
  const compWage = s0 + s1 * compLabor;
  const monopLabor = (d0 - s0) / (3 * s1);
  const monopWage = s0 + s1 * monopLabor;

  const { options, correctOptionId } = buildFourOptions(
    {
      text: {
        en: `Compared to a competitive factor market: The monopsony hires FEWER workers (${monopLabor} vs ${compLabor}) and pays a LOWER wage ($${monopWage} vs $${compWage}), generating deadweight loss in the factor market.`,
        zh: `与完全竞争要素市场相比：买方垄断雇佣更少的劳动力（${monopLabor} 对比 ${compLabor} 人）且支付更低的工资率（$${monopWage} 对比 $${compWage}），在要素市场上造成净无谓损失。`
      },
      explanation: {
        en: `Correct! In a competitive factor market, hiring occurs where MRP = Supply (wage = $${compWage}, labor = ${compLabor}). A monopsony equates MRP = MFC (which lies above supply), restricting employment to ${monopLabor} and depressing wages to $${monopWage}.`,
        zh: `回答正确！在完全竞争市场中，雇佣发生在 MRP = 劳动力供给处（工资 = $${compWage}，人数 = ${compLabor}）。买方垄断在 MRP = MFC 决策，大幅削减用工规模至 ${monopLabor} 人，并将工资压低至 $${monopWage}。`
      }
    },
    [
      {
        text: {
          en: `The monopsony hires MORE workers because it is the only employer in town.`,
          zh: `买方垄断雇佣更多工人，因为它是全镇唯一的雇主。`
        },
        explanation: {
          en: `Incorrect. Because hiring extra workers forces up the wage for ALL workers (MFC > S_L), the monopsonist restricts hiring to keep wages low.`,
          zh: `错误。增雇新工人会迫使企业对全体在职员工加薪（MFC > S_L），因此买方垄断者会故意收缩雇佣以压低整体工资。`
        }
      },
      {
        text: {
          en: `The monopsony pays a higher wage ($${compWage + 10}) to attract scarce labor.`,
          zh: `买方垄断支付更高的工资（$${compWage + 10}）以吸引稀缺劳动力。`
        },
        explanation: {
          en: `Incorrect. Monopsonists possess market buying power and exploit the upward-sloping labor supply curve to markdown wages below competitive levels.`,
          zh: `错误。买方垄断拥有单边买方势力，会利用向上倾斜的供给线压榨劳动者，支付低于竞争水平的工资。`
        }
      },
      {
        text: {
          en: `Both market structures yield identical wage and employment because labor supply is identical.`,
          zh: `两种市场结构下的工资与雇佣量完全相同，因为劳动力供给曲线是一样的。`
        },
        explanation: {
          en: `Incorrect. The competitive market faces a horizontal MFC (wage-taker), whereas the monopsonist faces an upward-sloping MFC curve twice as steep as supply.`,
          zh: `错误。竞争性厂商是工资接受者（水平 MFC），而买方垄断面对陡峭上扬的 MFC 曲线，均衡结果大相径庭。`
        }
      }
    ]
  );

  return {
    id: nextQuestionId('dyn-monop-comp-compare'),
    unit: 5,
    topicCode: '5.4',
    topicId: 'monopsony-factor-market',
    isDynamic: true,
    templateId: 'dyn-monopsony-vs-competitive',
    prompt: {
      en: `Suppose a local healthcare labor market for registered nurses has Labor Supply W(L) = ${s0} + ${s1}L and Labor Demand MRP(L) = ${d0} - ${s1}L. When competitive, equilibrium is Wc = $${compWage}/hr and Lc = ${compLabor} nurses. If a hospital conglomerate buys all local clinics and becomes a single-buyer Monopsony (facing MFC = ${s0} + ${2 * s1}L), what happens to nurse employment and wage rates?`,
      zh: `假定某地区注册护士劳动力市场的供给曲线为 W(L) = ${s0} + ${s1}L，需求曲线为 MRP(L) = ${d0} - ${s1}L。在完全竞争状态下，均衡时薪 Wc = $${compWage}，雇佣量 Lc = ${compLabor} 人。若一家医疗集团收购所有诊所成为唯一的买方垄断雇主（面对 MFC = ${s0} + ${2 * s1}L），该市场的护士雇佣数量与实际薪资将发生何种变动？`
    },
    options,
    correctOptionId,
    overallExplanation: {
      en: `Monopsony vs Competition: Competition: MRP = Supply_L => Optimal (Wc, Lc). Monopsony: MRP = MFC_L => restricted hiring (Lm < Lc) and wage markdown (Wm < Wc), resulting in factor market deadweight loss.`,
      zh: `买方垄断 vs 完全竞争：竞争市场在 MRP = S_L 达成社会最优（Wc, Lc）；买方垄断在 MRP = MFC 雇工，产生更低的雇佣量（Lm < Lc）与更低的时薪（Wm < Wc），造成社会无谓损失。`
    }
  };
}

/**
 * Minimum Wage in Competitive Market vs Monopsony (Topic 5.4)
 */
export function generateMinimumWageMonopsonyQuestion(): PracticeQuestion {
  // Exact linear model: W(L) = 4 + 0.25L, MFC(L) = 4 + 0.5L, MRP(L) = 40 - 0.25L
  // Unregulated monopsony: Lm = 48, Wm = 16, MFC(Lm) = 28
  // Competitive benchmark: Lc = 72, Wc = 22
  const lm = 48;
  const wm = 16;
  const mfcLm = 28;
  const wc = 22;
  const belowComp = Math.random() > 0.5;
  const minWage = belowComp ? 19 : 25;
  // Below Wc (19): employment is constrained by S_L(19) = 60 (no unemployment)
  // At or above Wc (25): employment is determined by MRP = 25 => L = 60 (with S_L(25) = 84)
  const lNew = belowComp ? (minWage - 4) / 0.25 : (40 - minWage) / 0.25;

  const { options, correctOptionId } = buildFourOptions(
    {
      text: {
        en: belowComp
          ? `MFC becomes horizontal at $${minWage} only up to the labor supply curve S_L ($${minWage} → ${lNew} workers); since MRP > $${minWage} at that point, employment rises from ${lm} to ${lNew} workers (supply-constrained) and the wage rises to $${minWage}.`
          : `MFC becomes horizontal at $${minWage} up to S_L (84 workers) then jumps back to original MFC; because W_min ≥ Wc ($${wc}), the firm hires where MRP = $${minWage}, increasing employment from ${lm} to ${lNew} workers while raising the wage to $${minWage}.`,
        zh: belowComp
          ? `法定最低工资使 MFC 仅在劳动供给曲线 S_L 以内（最多 ${lNew} 人）变为水平线 $${minWage}；由于此时 MRP > $${minWage}，雇佣量受供给制约从 ${lm} 增至 ${lNew} 人，工资升至 $${minWage}。`
          : `法定最低工资使 MFC 在 S_L 以内（84 人）变为水平线 $${minWage}，此后跳回原 MFC；因 W_min ≥ Wc（$${wc}），企业在 MRP = $${minWage} 处雇佣，人数由 ${lm} 增至 ${lNew} 人，工资升至 $${minWage}。`
      },
      explanation: {
        en: belowComp
          ? `Correct! When W_m < W_min < W_c, the firm's new MFC is flat at W_min only up to S_L(W_min) = ${lNew}, then jumps vertically to the original MFC. Because MRP(${lNew}) = $25 > $${minWage}, hiring is constrained by labor supply at ${lNew} workers—both wage and employment rise!`
          : `Correct! When W_c ≤ W_min < MFC(L_m), the flat segment of MFC at $${minWage} cuts MRP at ${lNew} workers (before reaching S_L = 84). Employment still exceeds the monopsony level (${lNew} > ${lm}), though there is a labor surplus (unemployment) of ${84 - lNew} workers.`,
        zh: belowComp
          ? `回答正确！当 Wm < W_min < Wc 时，MFC 仅在劳动供给量 S_L(W_min) = ${lNew} 以内保持水平 $${minWage}，之后垂直跳回原 MFC 曲线。因 MRP(${lNew}) = $25 > $${minWage}，雇佣量由供给决定为 ${lNew} 人，工资与就业双升！`
          : `回答正确！当 Wc ≤ W_min < MFC(Lm) 时，水平 MFC 线在 S_L（84 人）之前与 MRP 相交于 ${lNew} 人。雇佣量仍高于原买方垄断水平（${lNew} > ${lm}），但市场会出现 ${84 - lNew} 人的劳动力过剩（失业）。`
      }
    },
    [
      {
        text: {
          en: `Employment must decrease by exactly 50% because labor costs increase.`,
          zh: `雇佣人数必然减少 50%，因为劳动力成本上升了。`
        },
        explanation: {
          en: `Incorrect. This applies only to competitive markets with downward-sloping demand; a monopsony with market power can expand employment when MFC is flattened by the minimum wage.`,
          zh: `错误。这只适用于完全竞争市场；在买方垄断下，最低工资削平了陡峭的 MFC 曲线，反倒刺激雇主增雇员工。`
        }
      },
      {
        text: {
          en: `Wages fall to zero because the monopsonist refuses to obey the minimum wage.`,
          zh: `工资降为零，因为买方垄断者拒绝遵守法定最低工资。`
        },
        explanation: {
          en: `Incorrect. Legal regulations are binding on employers.`,
          zh: `错误。法定最低工资具有法律强制约束力。`
        }
      },
      {
        text: {
          en: `The minimum wage has zero effect because monopsonies are exempt from government labor laws.`,
          zh: `最低工资毫无影响，因为买方垄断者豁免于国家劳动法。`
        },
        explanation: {
          en: `Incorrect. Minimum wage laws apply universally across labor markets.`,
          zh: `错误。最低工资法普遍适用于所有商业雇佣主体。`
        }
      }
    ]
  );

  return {
    id: nextQuestionId('dyn-min-wage-monop'),
    unit: 5,
    topicCode: '5.4',
    topicId: 'monopsony-factor-market',
    isDynamic: true,
    templateId: 'dyn-minimum-wage-monopsony',
    prompt: {
      en: `A monopsony employer faces Labor Supply W(L) = 4 + 0.25L (MFC = 4 + 0.5L) and Labor Demand MRP(L) = 40 - 0.25L. Currently it hires ${lm} workers at $${wm}/hr (where MFC = $${mfcLm}; competitive wage Wc = $${wc}). The government sets a binding minimum wage of $${minWage}/hr. What is the exact effect on wage and employment?`,
      zh: `某买方垄断雇主面对劳动供给 W(L) = 4 + 0.25L（MFC = 4 + 0.5L）与劳动需求 MRP(L) = 40 - 0.25L。目前它雇佣 ${lm} 名工人、支付时薪 $${wm}（该处 MFC = $${mfcLm}；竞争均衡工资 Wc = $${wc}）。政府现颁布每小时 $${minWage} 的法定最低工资。该政策对薪资与雇佣量的确切影响是什么？`
    },
    options,
    correctOptionId,
    overallExplanation: {
      en: `Minimum Wage in Monopsony: The new MFC is horizontal at W_min ONLY up to the labor supply curve S_L(W_min), then jumps vertically back to the original MFC. If W_m < W_min < W_c, hiring is supply-constrained at S_L(W_min). If W_c ≤ W_min < MFC(L_m), hiring occurs where MRP = W_min (still > L_m, with a surplus).`,
      zh: `买方垄断下的最低工资：新的 MFC 仅在劳动供给曲线 S_L(W_min) 以内保持水平于 W_min，超过后垂直跳回原 MFC 曲线。若 Wm < W_min < Wc，雇佣量受供给制约在 S_L(W_min)；若 Wc ≤ W_min < MFC(Lm)，雇佣量由 MRP = W_min 决定（仍高于 Lm，但存在劳动过剩）。`
    }
  };
}
