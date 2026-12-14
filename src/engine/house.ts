/*
 * House settings the app applies when building the engine's client file. Each one is either a signed-off decision
 * (docs/DECISIONS.md id given) or PROVISIONAL: built so Phase 1 runs, and listed for the owner to confirm.
 * The sheet's Plan Settings tab overrides the per-client ones.
 */

export const HOUSE = {
  /** H1: plan through age 95. */
  planningHorizonAge: 95,
  /** H3: spare cash grows at 2% unless invested. */
  returnCash: '0.02',
  /** P1: real discount rate 2%. */
  discountRateReal: '0.02',
  /** P2: a child is independent at 25 (boys), 23 (girls). */
  childIndependentAge: { MALE: 25, FEMALE: 23 } as Record<string, number>,
  /** P3: final expenses. */
  finalExpenses: '20000',
  /** P6: severe CI. */
  severeCiYears: 5,
  severeCiTreatmentGap: '200000',
  /** P6: early CI. */
  earlyCiYears: 2,
  earlyCiTreatmentGap: '30000',
  /** P7: disability income replaces 75% of gross monthly pay. */
  diReplacement: '0.75',
  /** P8: care cost a month, today's dollars. */
  careCostMonthly: { PRIVATE: '4500', HDB: '2500' },
  /** P9: TPD care costs to age 85. */
  tpdCareToAge: 85,
  /** Default retirement age (Protection spec: client's stated age, default 65). */
  retirementAge: 65,
  /** PROTECTION spec: benchmark multiples shown beside results, never as the answer. */
  guidelineDeathTpd: '9',
  guidelineCi: '4',
  /** H9: general inflation a year, unless set for the client. */
  inflationGeneral: '0.02',
} as const;

/** PROVISIONAL choices the engine needs and no decision covers yet. Shown on the dashboard's "Settings used" panel. */
export const PROVISIONAL = {
  /** The months-of-spending base for the emergency fund includes loan repayments and premiums. */
  /** Sent so the engine returns the target months and emergency cash; its base is replaced on screen by H11 (emergency.ts). */
  emergencyReserveMethod: 'INCLUDE_COMMITMENTS',
  /** CPF statutory values beyond the last announcement (D-H4: the engine's rates, shown on screen). */
  cpfRetirementSums: 'GROW_AT:last_announced_increment',
  cpfBhs: 'GROW_AT:last_announced_increment',
  cpfInterestRates: 'HOLD_LAST',
  cpfOwCeiling: 'LAW_AS_IS',
  cpfLifeAnchors: 'BY_RA_AMOUNT',
} as const;

export const PROVISIONAL_WORDS: { what: string; used: string }[] = [
  { what: 'Expense lines: essential or not, fixed or not, and retirement Pay / Play / Pain', used: 'suggested per line by the app (see the Expenses note); the advisor can change them later' },
  { what: 'TPD and critical illness on a policy with death cover', used: 'treated as paying out of the death cover (accelerated), as most Singapore policies do' },
  { what: 'T-bills, SSBs and fixed deposits', used: 'counted as cash on short notice' },
  { what: 'Emergency fund counts', used: "essential spending, loan repayments and premiums paid in cash; not parents' allowance, donations, savings plans or income tax" },
  { what: 'General inflation', used: '2% a year unless set for this client on the Plan Settings tab' },
  { what: 'Insurance premiums, loan repayments and committed savings typed on the Cash Flow tab', used: 'not used: the engine takes them from the policies, the loans and the savings plan, so they are never counted twice' },
];
