'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { initializePaddle, type Environments } from '@paddle/paddle-js';
import { motion } from 'framer-motion';
import {
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Infinity,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Star,
  UserRound,
  Zap,
} from 'lucide-react';
import type { AppUser } from '@/lib/auth/app-user';
import type {
  AdminBillingHealth,
  AdminBillingIssueCode,
} from '@/lib/paddle/billing-health';
import type { PricingDisplayPrice } from '@/lib/paddle/prices';
import { Checkbox } from '@/components/ui/checkbox';

const copy = {
  ko: {
    eyebrow: '프리미엄 멤버십',
    heroTitle: (
      <>
        일본어를 더 깊이,
        <br />
        <span className="text-editorial-primary dark:text-editorial-darkPrimary">배움에는 제한 없이</span>
      </>
    ),
    heroSubJp: 'すべてのバンドルで、自然な日本語を',
    heroDescription: '모든 번들과 다양한 연습 모드, 스마트 복습 기능을 한 번에 열어보세요.',
    heroPoints: ['원하는 시간, 어디서든 학습', '스마트 학습 도구로 꾸준한 동기 부여', '매일 눈에 보이는 성장'],
    whyTitle: '프리미엄을 선택하는 이유',
    benefitCards: [
      { title: '모든 콘텐츠 잠금 해제', description: '모든 번들과 연습 모드를 제한 없이 이용하세요.' },
      { title: '더 똑똑한 연습', description: '개인화된 복습으로 꼭 필요한 부분에 집중하세요.' },
      { title: '성장을 한눈에', description: '학습 기록과 성취를 확인하며 꾸준히 성장하세요.' },
      { title: '몰입을 방해하지 않게', description: '학습 흐름을 끊는 요소 없이 온전히 집중할 수 있어요.' },
    ],
    planName: '프리미엄 월간 멤버십',
    period: '/ 월',
    monthly: '월간',
    annual: '연간',
    annualPlanName: '프리미엄 연간 멤버십',
    annualPeriod: '/ 년',
    cancelShort: '자동 갱신 · 언제든 해지 가능',
    immediateAccess: '결제 완료 후 즉시 이용할 수 있습니다. 해지 후에도 현재 결제 기간 종료일까지 이용할 수 있습니다.',
    taxNotice: '지역에 따라 세금이 포함되거나 결제 단계에서 추가될 수 있습니다. 최종 금액은 Paddle 결제창에서 확인하세요.',
    agreementPrefix: '',
    termsLabel: '이용약관',
    agreementMiddle: ' 및 ',
    refundLabel: '환불정책',
    agreementSuffix: '을 확인했으며, 선택한 주기의 자동 갱신 결제에 동의합니다.',
    agreementRequired: '결제 전 이용약관 및 환불정책에 동의해 주세요.',
    included: '포함된 혜택',
    features: [
      '모든 프리미엄 번들 무제한 이용',
      '전체 학습 및 연습 모드',
      '취약 단어와 문장을 위한 맞춤 복습',
      '학습 기록과 상세 성장 리포트',
      '방해 없는 몰입형 학습 경험',
    ],
    ctaSubscribe: '월간 멤버십 시작하기',
    ctaSubscribeAnnual: '연간 멤버십 시작하기',
    ctaLogin: '로그인하고 시작하기',
    ctaActive: '프리미엄 이용 중',
    ctaUpdatePayment: '결제수단 업데이트',
    secure: 'Paddle이 안전하게 결제를 처리합니다',
    comparisonTitle: '무료 vs 프리미엄',
    comparisonDescription: '프리미엄으로 얼마나 더 깊게 배울 수 있는지 비교해 보세요.',
    free: '무료',
    premium: '프리미엄',
    comparisonRows: [
      ['번들 이용', '일부 번들', '모든 번들'],
      ['연습 모드', '기본 연습', '전체 연습 모드'],
      ['복습 도구', '수동 복습', '스마트 맞춤 복습'],
      ['학습 분석', '기본 통계', '상세 리포트와 기록'],
      ['학습 집중 환경', '기본 환경', '방해 없는 몰입 학습'],
    ],
    faqTitle: '자주 묻는 질문',
    faqs: [
      ['결제 후 환불을 요청할 수 있나요?', '네. 이용 여부와 관계 법령에 따라 환불 가능 여부와 금액이 달라질 수 있습니다. 자세한 내용은 환불정책에서 확인해 주세요.'],
      ['결제하면 바로 이용할 수 있나요?', '결제가 완료되는 즉시 모든 프리미엄 번들과 학습 기능을 이용할 수 있습니다.'],
      ['자동으로 다시 결제되나요?', '네. 선택한 월간 또는 연간 주기로 자동 갱신됩니다. 프로필에서 언제든 해지할 수 있으며, 해지 후에도 현재 결제 기간 종료일까지 이용할 수 있습니다.'],
      ['초보자에게도 프리미엄이 도움이 되나요?', '물론이에요. 왕초보부터 고급 학습자까지 자신의 수준에 맞는 번들과 연습을 선택할 수 있습니다.'],
    ],
    paymentError: '결제 요청 중 오류가 발생했습니다. 다시 시도해 주세요.',
    billingHealth: {
      badge: '운영자',
      ready: '실결제(Production) 정상 · 월간/연간 가격 및 웹훅 확인됨',
      sandbox: '테스트 모드(Sandbox) 활성 · 실결제가 아닌 테스트 결제로 동작 중',
      warning: '실결제(Production) 정상 · API 키 만료 임박',
      errorPrefix: '멤버십 결제 점검 필요:',
      keyExpiry: {
        never: 'API 키 만료 없음',
        noPermission: 'API 키 만료 확인 불가 (api_key.read 권한 필요)',
        daysLeft: (days: number, date: string) => `API 키 만료 D-${days} (${date})`,
      },
      issues: {
        missing_client_token: '클라이언트 토큰 미설정',
        missing_api_key: 'API 키 미설정',
        missing_webhook_secret: '웹훅 시크릿 미설정',
        missing_monthly_price_id: '월간 가격 ID 미설정',
        missing_yearly_price_id: '연간 가격 ID 미설정',
        monthly_price_api_failed: '월간 가격 API 조회 실패',
        yearly_price_api_failed: '연간 가격 API 조회 실패',
        monthly_cycle_mismatch: '월간 결제 주기 불일치',
        yearly_cycle_mismatch: '연간 결제 주기 불일치',
        api_key_expired: 'API 키 만료됨',
        api_key_revoked: 'API 키 폐기됨',
      } satisfies Record<AdminBillingIssueCode, string>,
    },
  },
  en: {
    eyebrow: 'Premium Membership',
    heroTitle: (
      <>
        Learn Japanese more deeply,
        <br />
        <span className="text-editorial-primary dark:text-editorial-darkPrimary">without limits</span>
      </>
    ),
    heroSubJp: 'すべてのバンドルで、自然な日本語を',
    heroDescription: 'Unlock every bundle, practice mode, smart review tool, and progress feature in one place.',
    heroPoints: ['Learn anytime, anywhere', 'Stay motivated with smart tools', 'See real progress, every day'],
    whyTitle: 'Why learners love Premium',
    benefitCards: [
      { title: 'Everything, unlocked', description: 'Access every bundle and practice mode without limits.' },
      { title: 'Smarter practice', description: 'Focus on what matters most with personalized review.' },
      { title: 'Track real progress', description: 'See your learning history and achievements grow.' },
      { title: 'Distraction-free learning', description: 'Stay in the flow with a calm, focused study environment.' },
    ],
    planName: 'Premium Monthly Membership',
    period: '/ month',
    monthly: 'Monthly',
    annual: 'Yearly',
    annualPlanName: 'Premium Yearly Membership',
    annualPeriod: '/ year',
    cancelShort: 'Cancel anytime · Renews automatically',
    immediateAccess: 'Access starts immediately after payment. If you cancel, access continues until the end of the current billing period.',
    taxNotice: 'Taxes may be included or added at checkout depending on your location. The final amount is shown in Paddle Checkout.',
    agreementPrefix: 'I have read and agree to the ',
    termsLabel: 'Terms of Use',
    agreementMiddle: ' and ',
    refundLabel: 'Refund Policy',
    agreementSuffix: ', and I authorize recurring charges for the selected billing period.',
    agreementRequired: 'Please agree to the Terms of Use and Refund Policy before payment.',
    included: "What's included",
    features: [
      'Unlimited access to every premium bundle',
      'Full learning and practice modes',
      'Personalized review for weak words and sentences',
      'Learning history and detailed progress reports',
      'Distraction-free learning experience',
    ],
    ctaSubscribe: 'Start Monthly Membership',
    ctaSubscribeAnnual: 'Start Yearly Membership',
    ctaLogin: 'Log in to Start',
    ctaActive: 'Premium Active',
    ctaUpdatePayment: 'Update Payment Method',
    secure: 'Secure checkout powered by Paddle',
    comparisonTitle: 'Free vs Premium',
    comparisonDescription: 'See how Premium helps you learn with more depth and confidence.',
    free: 'Free',
    premium: 'Premium',
    comparisonRows: [
      ['Bundle access', 'Selected bundles', 'Every bundle'],
      ['Practice modes', 'Basic practice', 'All practice modes'],
      ['Review tools', 'Manual review', 'Smart personalized review'],
      ['Progress analytics', 'Basic stats', 'Detailed reports & history'],
      ['Focus experience', 'Standard', 'Distraction-free learning'],
    ],
    faqTitle: 'Frequently Asked Questions',
    faqs: [
      ['Can I request a refund?', 'Yes. Eligibility and the refund amount may vary based on usage and applicable law. See the Refund Policy for details.'],
      ['What do I get immediately?', 'Every premium bundle and learning feature is available as soon as your payment is confirmed.'],
      ['Will I be charged again automatically?', 'Yes. Your membership renews monthly or yearly until canceled. You can cancel from your profile at any time and keep access through the current billing period.'],
      ['Is Premium good for beginners?', 'Absolutely. Learners at every level can choose bundles and practices that match their ability.'],
    ],
    paymentError: 'Error requesting payment. Please try again.',
    billingHealth: {
      badge: 'Admin',
      ready: 'Production billing ready · Prices & webhook verified',
      sandbox: 'Sandbox mode active · Running test checkout instead of live charges',
      warning: 'Production billing ready · API key expiring soon',
      errorPrefix: 'Billing check required:',
      keyExpiry: {
        never: 'API key has no expiry',
        noPermission: 'API key expiry unavailable (needs api_key.read)',
        daysLeft: (days: number, date: string) => `API key expires in ${days}d (${date})`,
      },
      issues: {
        missing_client_token: 'client token missing',
        missing_api_key: 'API key missing',
        missing_webhook_secret: 'webhook secret missing',
        missing_monthly_price_id: 'monthly price ID missing',
        missing_yearly_price_id: 'yearly price ID missing',
        monthly_price_api_failed: 'monthly price API lookup failed',
        yearly_price_api_failed: 'yearly price API lookup failed',
        monthly_cycle_mismatch: 'monthly billing cycle mismatch',
        yearly_cycle_mismatch: 'yearly billing cycle mismatch',
        api_key_expired: 'API key expired',
        api_key_revoked: 'API key revoked',
      } satisfies Record<AdminBillingIssueCode, string>,
    },
  },
};

const benefitIcons = [Infinity, Star, BarChart3, Ban];
const benefitColors = [
  'bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary',
  'bg-editorial-tertiaryBg text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk',
  'bg-editorial-secondaryBg/75 text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg/75 dark:text-editorial-darkSecondaryInk',
  'bg-editorial-tertiaryBg/75 text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg/75 dark:text-editorial-darkTertiaryInk',
];
const faqIcons = [HelpCircle, Zap, ShieldCheck, UserRound];

function getCurrencyFractionDigits(currencyCode: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
  }).resolvedOptions().maximumFractionDigits ?? 2;
}

function formatMinorAmount(minorAmount: number, currencyCode: string) {
  const fractionDigits = getCurrencyFractionDigits(currencyCode);
  const majorAmount = minorAmount / 10 ** fractionDigits;

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: Number.isInteger(majorAmount) ? 0 : fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(majorAmount);
}

interface PricingClientProps {
  language: 'ko' | 'en';
  user: AppUser | null;
  isActiveSubscription: boolean;
  subscriptionStatus: string | null;
  paddleEnvironment: Environments;
  paddleClientToken: string;
  monthlyPriceId: string;
  yearlyPriceId: string;
  monthlyPrice: PricingDisplayPrice;
  yearlyPrice: PricingDisplayPrice;
  initialBillingPeriod: 'monthly' | 'annual';
  adminBillingHealth?: AdminBillingHealth | null;
}

export function PricingClient({
  language,
  user,
  isActiveSubscription,
  subscriptionStatus,
  paddleEnvironment,
  paddleClientToken,
  monthlyPriceId,
  yearlyPriceId,
  monthlyPrice,
  yearlyPrice,
  initialBillingPeriod,
  adminBillingHealth = null,
}: PricingClientProps) {
  const [loading, setLoading] = useState(false);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>(initialBillingPeriod);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const completedTransactionRef = useRef<string | null>(null);
  const router = useRouter();
  const t = copy[language];
  const isKorean = language === 'ko';
  const isAnnual = billingPeriod === 'annual';
  const requiresPaymentMethodUpdate = subscriptionStatus === 'past_due';

  const sameCurrency = monthlyPrice.currencyCode === yearlyPrice.currencyCode;
  const monthlyMinorAmount = Number.parseInt(monthlyPrice.minorAmount, 10);
  const yearlyMinorAmount = Number.parseInt(yearlyPrice.minorAmount, 10);
  const annualOriginalMinorAmount = sameCurrency && Number.isFinite(monthlyMinorAmount)
    ? monthlyMinorAmount * 12
    : null;
  const annualSavingsMinorAmount = annualOriginalMinorAmount !== null && Number.isFinite(yearlyMinorAmount)
    ? annualOriginalMinorAmount - yearlyMinorAmount
    : null;
  const annualDiscountPercent = annualOriginalMinorAmount && annualSavingsMinorAmount && annualSavingsMinorAmount > 0
    ? Math.round((annualSavingsMinorAmount / annualOriginalMinorAmount) * 100)
    : null;
  const baseAnnualOriginalPrice = annualOriginalMinorAmount !== null
    ? formatMinorAmount(annualOriginalMinorAmount, monthlyPrice.currencyCode)
    : null;
  const baseAnnualDiscount = annualDiscountPercent
    ? (isKorean ? `${annualDiscountPercent}% 할인` : `${annualDiscountPercent}% off`)
    : null;
  const baseAnnualSavings = annualSavingsMinorAmount && annualSavingsMinorAmount > 0
    ? formatMinorAmount(annualSavingsMinorAmount, monthlyPrice.currencyCode)
    : null;

  const purchaseSummaryMonthlyText = isKorean
    ? `월간 멤버십 · 매월 ${monthlyPrice.amount}`
    : `Monthly membership · ${monthlyPrice.amount}/month`;
  const purchaseSummaryAnnualText = isKorean
    ? `연간 멤버십 · 매년 ${yearlyPrice.amount}`
    : `Yearly membership · ${yearlyPrice.amount}/year`;

  const ctaSubscribeText = `${t.ctaSubscribe} · ${monthlyPrice.amount}`;
  const ctaSubscribeAnnualText = `${t.ctaSubscribeAnnual} · ${yearlyPrice.amount}`;

  const selectedPrice = isAnnual ? yearlyPrice.amount : monthlyPrice.amount;
  const selectedPeriod = isAnnual ? t.annualPeriod : t.period;
  const selectedPlanName = isAnnual ? t.annualPlanName : t.planName;
  const selectedCta = isAnnual ? ctaSubscribeAnnualText : ctaSubscribeText;
  const purchaseSummary = isAnnual ? purchaseSummaryAnnualText : purchaseSummaryMonthlyText;

  const handleSubscribe = async () => {
    if (!user) {
      const redirectTo = `/pricing?billing=${billingPeriod}`;
      router.push(`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`);
      return;
    }
    if (requiresPaymentMethodUpdate) {
      window.location.href = '/api/paddle/portal?target=payment-method';
      return;
    }
    if (isActiveSubscription) return;
    if (!hasAcceptedTerms) return;

    const selectedPriceId = isAnnual ? yearlyPriceId : monthlyPriceId;
    if (!paddleClientToken || !selectedPriceId) {
      console.error('Paddle environment variables are not configured.');
      alert(t.paymentError);
      return;
    }

    setLoading(true);
    try {
      const paddle = await initializePaddle({
        environment: paddleEnvironment,
        token: paddleClientToken,
        eventCallback: (event) => {
          if (event.name === 'checkout.completed' && event.data?.transaction_id) {
            completedTransactionRef.current = event.data.transaction_id;
            window.location.href = `/payment/success?provider=paddle&transactionId=${encodeURIComponent(event.data.transaction_id)}`;
          }
          if (
            event.name === 'checkout.closed' &&
            event.data?.transaction_id &&
            completedTransactionRef.current !== event.data.transaction_id
          ) {
            void fetch('/api/paddle/checkout/status', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                transactionId: event.data.transaction_id,
                action: 'abandon',
              }),
              keepalive: true,
            });
          }
        },
      });

      if (!paddle) throw new Error('Paddle failed to initialize.');

      const transactionResponse = await fetch('/api/paddle/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ billingPeriod, termsAccepted: hasAcceptedTerms }),
      });
      const transaction = await transactionResponse.json() as {
        transactionId?: string;
        error?: string;
        code?: string;
      };

      if (!transactionResponse.ok || !transaction.transactionId) {
        if (transaction.code === 'PAYMENT_METHOD_UPDATE_REQUIRED') {
          window.location.href = '/api/paddle/portal?target=payment-method';
          return;
        }
        throw new Error(transaction.error || 'Paddle transaction creation failed.');
      }

      paddle.Checkout.open({
        transactionId: transaction.transactionId,
        customer: user.email ? { email: user.email } : undefined,
        settings: {
          displayMode: 'overlay',
          locale: language,
          successUrl: `${window.location.origin}/payment/success?provider=paddle&transactionId=${encodeURIComponent(transaction.transactionId)}`,
        },
      });
    } catch (error) {
      console.error('Failed to open Paddle Checkout:', error);
      alert(t.paymentError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="-my-4 sm:-my-8 w-screen ml-[calc(50%-50vw)] min-h-[calc(100vh-5rem)] bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk transition-colors duration-300">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-16 py-8 sm:py-12">
        {adminBillingHealth && (() => {
          const { apiKeyExpiry } = adminBillingHealth;
          const keyExpirySuffix = apiKeyExpiry
            ? apiKeyExpiry.state === 'never'
              ? t.billingHealth.keyExpiry.never
              : apiKeyExpiry.state === 'no_permission'
                ? t.billingHealth.keyExpiry.noPermission
                : apiKeyExpiry.state === 'ok' || apiKeyExpiry.state === 'expiring_soon'
                  ? t.billingHealth.keyExpiry.daysLeft(
                      apiKeyExpiry.daysRemaining,
                      apiKeyExpiry.expiresAt.slice(0, 10)
                    )
                  : ''
            : '';
          const withSuffix = (base: string) =>
            keyExpirySuffix ? `${base} · ${keyExpirySuffix}` : base;

          const bannerStyles =
            adminBillingHealth.state === 'ready'
              ? {
                  box: 'border-editorial-success/30 bg-editorial-success/10 text-editorial-success dark:text-emerald-200',
                  dot: 'bg-editorial-success',
                  message: withSuffix(t.billingHealth.ready),
                }
              : adminBillingHealth.state === 'sandbox'
                ? {
                    box: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200',
                    dot: 'bg-amber-500',
                    message: withSuffix(t.billingHealth.sandbox),
                  }
                : adminBillingHealth.state === 'warning'
                  ? {
                      box: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200',
                      dot: 'bg-amber-500',
                      message: withSuffix(t.billingHealth.warning),
                    }
                  : {
                      box: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200',
                      dot: 'bg-rose-500',
                      message: `${t.billingHealth.errorPrefix} ${adminBillingHealth.issues
                        .map((code) => t.billingHealth.issues[code])
                        .join(' · ')}`,
                    };

          return (
            <div
              role="status"
              className={`mb-6 flex items-center gap-2 rounded-lg border px-3.5 py-2 font-sans text-xs font-medium sm:text-sm ${bannerStyles.box}`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${bannerStyles.dot}`} />
              <span className="shrink-0 font-semibold">{t.billingHealth.badge}</span>
              <span className="min-w-0 truncate" title={bannerStyles.message}>
                {bannerStyles.message}
              </span>
            </div>
          );
        })()}

        {/* Above-the-fold 2-Column Value + Checkout Card */}
        <section className="grid gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-start lg:gap-10">
          {/* Left: Editorial Copy + 4 Benefit Cards */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="flex flex-col"
          >
            <div className="inline-flex self-start items-center gap-1.5 rounded-full bg-editorial-secondaryBg px-3.5 py-1 font-sans text-xs font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.eyebrow}</span>
            </div>

            <h1 className="mt-4 font-editorial text-3xl font-semibold leading-tight tracking-tight text-editorial-ink dark:text-editorial-darkInk sm:text-4xl lg:text-[42px] lg:leading-[1.2] break-keep">
              {t.heroTitle}
            </h1>

            <p className="mt-2 font-jp text-sm font-bold text-editorial-primary dark:text-editorial-darkPrimary sm:text-base">
              {t.heroSubJp}
            </p>

            <p className="mt-3 max-w-xl font-sans text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted sm:text-[15px] break-keep">
              {t.heroDescription}
            </p>

            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              {t.heroPoints.map((point) => (
                <li
                  key={point}
                  className="inline-flex items-center gap-2 font-sans text-xs font-medium text-editorial-ink dark:text-editorial-darkInk sm:text-sm"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
                    <Check className="h-3 w-3 stroke-[2.8]" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              <h2 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                {t.whyTitle}
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {t.benefitCards.map((benefit, index) => {
                  const Icon = benefitIcons[index];
                  return (
                    <div
                      key={benefit.title}
                      className="flex flex-col gap-2.5 rounded-lg border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${benefitColors[index]}`}>
                        <Icon className="h-4 w-4" strokeWidth={2.2} />
                      </span>
                      <div>
                        <h3 className="font-editorial text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk break-keep">
                          {benefit.title}
                        </h3>
                        <p className="mt-1 font-sans text-xs leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
                          {benefit.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>

          {/* Right: Monthly / Annual Plan & Paddle Checkout Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="relative overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface p-6 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:p-7"
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-editorial-primary dark:bg-editorial-darkPrimary" />

            <div className="grid grid-cols-2 gap-1.5 rounded-full border border-editorial-border bg-editorial-surfaceLow p-1 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh">
              <button
                type="button"
                onClick={() => setBillingPeriod('monthly')}
                aria-pressed={!isAnnual}
                className={`rounded-full px-3 py-2 font-sans text-sm transition-colors ${
                  !isAnnual
                    ? 'bg-editorial-surface font-semibold text-editorial-ink shadow-sm dark:bg-editorial-darkSurface dark:text-editorial-darkInk'
                    : 'font-medium text-editorial-inkMuted hover:text-editorial-ink dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk'
                }`}
              >
                {t.monthly}
              </button>
              <button
                type="button"
                onClick={() => setBillingPeriod('annual')}
                aria-pressed={isAnnual}
                className={`relative rounded-full px-3 py-2 font-sans text-sm transition-colors ${
                  isAnnual
                    ? 'bg-editorial-surface font-semibold text-editorial-primary shadow-sm dark:bg-editorial-darkSurface dark:text-editorial-darkPrimary'
                    : 'font-medium text-editorial-inkMuted hover:text-editorial-ink dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk'
                }`}
              >
                {t.annual}
                {baseAnnualDiscount && (
                  <span className="absolute -right-1 -top-2.5 rounded-full bg-editorial-primary px-2 py-0.5 font-sans text-[11px] font-semibold leading-none text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk">
                    {baseAnnualDiscount}
                  </span>
                )}
              </button>
            </div>

            <h2 className="mt-5 font-editorial text-xl font-semibold text-editorial-ink dark:text-editorial-darkInk sm:text-2xl">
              {selectedPlanName}
            </h2>

            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-semibold tabular-nums tracking-tight text-editorial-ink dark:text-editorial-darkInk sm:text-[44px]">
                {selectedPrice}
              </span>
              <span className="font-sans text-sm font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {selectedPeriod}
              </span>
            </div>

            {isAnnual && baseAnnualOriginalPrice && baseAnnualDiscount && baseAnnualSavings && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 font-sans text-xs">
                <span className="font-mono text-editorial-inkMuted/70 line-through tabular-nums dark:text-editorial-darkInkMuted/70">
                  {baseAnnualOriginalPrice}
                </span>
                <span className="rounded-full bg-editorial-secondaryBg px-2.5 py-0.5 font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                  {baseAnnualDiscount}
                </span>
                <span className="font-semibold text-editorial-success dark:text-emerald-200">
                  {isKorean ? `${baseAnnualSavings} 절약` : `Save ${baseAnnualSavings}`}
                </span>
              </div>
            )}

            <p className="mt-2.5 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {t.cancelShort}
            </p>

            <div className="my-5 h-px bg-editorial-border/70 dark:bg-editorial-darkBorder" />

            <h3 className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {t.included}
            </h3>
            <ul className="mt-3 space-y-2.5">
              {t.features.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2.5 font-sans text-sm leading-5 text-editorial-ink dark:text-editorial-darkInk"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 rounded-lg border border-editorial-border bg-editorial-surfaceLow/80 p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
              <p className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                {purchaseSummary}
              </p>
              <p className="mt-1 font-sans text-xs leading-5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {t.immediateAccess}
              </p>
              <p className="mt-1.5 font-sans text-xs leading-5 text-editorial-inkMuted/80 dark:text-editorial-darkInkMuted/80">
                {t.taxNotice}
              </p>
              <label className="mt-3.5 flex cursor-pointer items-start gap-2.5">
                <Checkbox
                  checked={hasAcceptedTerms}
                  onCheckedChange={(checked) => setHasAcceptedTerms(checked === true)}
                  className="mt-0.5 border-editorial-border data-[state=checked]:border-editorial-primary data-[state=checked]:bg-editorial-primary dark:border-editorial-darkBorder dark:data-[state=checked]:border-editorial-darkPrimary dark:data-[state=checked]:bg-editorial-darkPrimary"
                />
                <span className="font-sans text-xs leading-5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  {t.agreementPrefix}
                  <Link
                    href="/terms"
                    target="_blank"
                    className="font-semibold text-editorial-primary underline underline-offset-2 dark:text-editorial-darkPrimary"
                  >
                    {t.termsLabel}
                  </Link>
                  {t.agreementMiddle}
                  <Link
                    href="/refund-policy"
                    target="_blank"
                    className="font-semibold text-editorial-primary underline underline-offset-2 dark:text-editorial-darkPrimary"
                  >
                    {t.refundLabel}
                  </Link>
                  {t.agreementSuffix}
                </span>
              </label>
            </div>

            <motion.button
              whileHover={isActiveSubscription || (user && !hasAcceptedTerms && !requiresPaymentMethodUpdate) ? undefined : { y: -1 }}
              whileTap={isActiveSubscription || (user && !hasAcceptedTerms && !requiresPaymentMethodUpdate) ? undefined : { scale: 0.99 }}
              onClick={handleSubscribe}
              disabled={loading || (isActiveSubscription && !requiresPaymentMethodUpdate) || Boolean(user && !hasAcceptedTerms && !requiresPaymentMethodUpdate)}
              className={`mt-5 flex w-full items-center justify-center rounded-full py-3.5 font-sans text-sm font-semibold transition-colors sm:text-[15px] ${
                (isActiveSubscription && !requiresPaymentMethodUpdate) || (user && !hasAcceptedTerms && !requiresPaymentMethodUpdate)
                  ? 'cursor-not-allowed bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
                  : 'bg-editorial-primary text-white hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90'
              }`}
            >
              {loading
                ? <Loader2 className="h-5 w-5 animate-spin" />
                : requiresPaymentMethodUpdate
                    ? t.ctaUpdatePayment
                    : isActiveSubscription
                      ? t.ctaActive
                      : user
                        ? selectedCta
                        : t.ctaLogin}
            </motion.button>

            {user && !isActiveSubscription && !requiresPaymentMethodUpdate && !hasAcceptedTerms && (
              <p className="mt-2 text-center font-sans text-xs text-editorial-primary dark:text-editorial-darkPrimary">
                {t.agreementRequired}
              </p>
            )}

            <p className="mt-3 flex items-center justify-center gap-1.5 font-sans text-xs text-editorial-inkMuted/80 dark:text-editorial-darkInkMuted/80">
              <LockKeyhole className="h-3.5 w-3.5" />
              <span>{t.secure}</span>
            </p>
          </motion.div>
        </section>

        {/* Free vs Premium Comparison */}
        <section className="mt-12 sm:mt-14">
          <div className="text-center">
            <h2 className="font-editorial text-2xl font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk sm:text-[28px]">
              {t.comparisonTitle}
            </h2>
            <p className="mt-1.5 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {t.comparisonDescription}
            </p>
          </div>
          <div className="mt-6 overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
            <div className="grid grid-cols-[1.1fr_0.9fr_1.15fr] font-sans text-xs sm:text-sm">
              <div className="border-b border-editorial-border p-3.5 dark:border-editorial-darkBorder sm:px-6" />
              <div className="border-b border-l border-editorial-border bg-editorial-surfaceLow/60 p-3.5 text-center font-semibold text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
                {t.free}
              </div>
              <div className="flex items-center justify-center gap-1.5 border-b border-l border-editorial-border bg-editorial-secondaryBg/50 p-3.5 text-center font-semibold text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSecondaryBg/40 dark:text-editorial-darkPrimary">
                <Star className="h-4 w-4 fill-current" />
                <span>{t.premium}</span>
              </div>
              {t.comparisonRows.map(([feature, free, premium], idx) => {
                const isLast = idx === t.comparisonRows.length - 1;
                const borderB = isLast ? '' : 'border-b border-editorial-border/60 dark:border-editorial-darkBorder/60';
                return (
                  <div key={feature} className="contents">
                    <div className={`${borderB} p-3.5 font-medium text-editorial-ink dark:text-editorial-darkInk sm:px-6`}>
                      {feature}
                    </div>
                    <div className={`${borderB} border-l border-editorial-border/60 bg-editorial-surfaceLow/30 p-3.5 text-center text-editorial-inkMuted dark:border-editorial-darkBorder/60 dark:bg-editorial-darkSurfaceLow/40 dark:text-editorial-darkInkMuted`}>
                      {free}
                    </div>
                    <div className={`${borderB} flex items-center justify-center gap-1.5 border-l border-editorial-border/60 bg-editorial-secondaryBg/25 p-3.5 text-center font-semibold text-editorial-ink dark:border-editorial-darkBorder/60 dark:bg-editorial-darkSecondaryBg/20 dark:text-editorial-darkInk`}>
                      <CheckCircle2 className="hidden h-4 w-4 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary sm:block" />
                      <span>{premium}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto mt-12 max-w-4xl sm:mt-14">
          <h2 className="text-center font-editorial text-2xl font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk sm:text-[28px]">
            {t.faqTitle}
          </h2>
          <div className="mt-5 space-y-2.5">
            {t.faqs.map(([question, answer], index) => {
              const Icon = faqIcons[index];
              return (
                <details
                  key={question}
                  className="group rounded-lg border border-editorial-border bg-editorial-surface px-5 py-3.5 transition-colors open:border-editorial-primary/40 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:open:border-editorial-darkPrimary/40"
                >
                  <summary className="flex cursor-pointer list-none items-center gap-3.5">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${benefitColors[index]}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="flex-1 font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                      {question}
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-editorial-inkMuted transition-transform group-open:rotate-180 dark:text-editorial-darkInkMuted" />
                  </summary>
                  <p className="ml-12 mt-2 pr-6 font-sans text-xs leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted sm:text-sm">
                    {answer}
                  </p>
                </details>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
