import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  deleteAdminDraft,
  getAdminDraft,
  saveAdminDraft,
} from '@/lib/supabase/services/admin-drafts';
import { buildAutoVerifySessionDraftType } from '@/lib/words/auto-verify';

function normalizeSessionPayload(data: unknown, updatedAt?: string | null) {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (!Array.isArray(record.results) || record.results.length === 0) {
    return null;
  }

  const decisionsRaw =
    record.decisionsByWordId && typeof record.decisionsByWordId === 'object' && !Array.isArray(record.decisionsByWordId)
      ? (record.decisionsByWordId as Record<string, string>)
      : {};
  const modelProvider =
    record.modelProvider === 'deepseek' || record.modelProvider === 'gemini' || record.modelProvider === 'chatgpt'
      ? record.modelProvider
      : 'chatgpt';
  const currentIndex =
    typeof record.currentIndex === 'number' && Number.isFinite(record.currentIndex)
      ? Math.max(0, Math.min(Math.floor(record.currentIndex), record.results.length - 1))
      : 0;

  return {
    results: record.results,
    decisionsByWordId: decisionsRaw,
    currentIndex,
    modelProvider,
    updatedAt: updatedAt ?? null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAppUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
    if (!isAdminUser) {
      return NextResponse.json({ error: '권한이 없습니다.' }, { status: 403 });
    }

    const scope = request.nextUrl.searchParams.get('scope');
    const draftType = buildAutoVerifySessionDraftType(scope);
    const draft = await getAdminDraft(user.id, draftType);
    const session = normalizeSessionPayload(draft?.data, draft?.updated_at ?? null);

    return NextResponse.json({ session });
  } catch (error) {
    console.error('자동 검수 세션 조회 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getAppUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
    if (!isAdminUser) {
      return NextResponse.json({ error: '권한이 없습니다.' }, { status: 403 });
    }

    const body = await request.json();
    const draftType = buildAutoVerifySessionDraftType(body?.scope);
    const results = body?.results;

    if (!Array.isArray(results) || results.length === 0) {
      await deleteAdminDraft(user.id, draftType);
      return NextResponse.json({ session: null });
    }

    const decisionsByWordId =
      body?.decisionsByWordId && typeof body.decisionsByWordId === 'object' && !Array.isArray(body.decisionsByWordId)
        ? body.decisionsByWordId
        : {};
    const currentIndex =
      typeof body?.currentIndex === 'number' && Number.isFinite(body.currentIndex)
        ? Math.max(0, Math.min(Math.floor(body.currentIndex), results.length - 1))
        : 0;
    const modelProvider =
      body?.modelProvider === 'deepseek' || body?.modelProvider === 'gemini' || body?.modelProvider === 'chatgpt'
        ? body.modelProvider
        : 'chatgpt';

    const payload = {
      results,
      decisionsByWordId,
      currentIndex,
      modelProvider,
    };

    const existing = await getAdminDraft(user.id, draftType);
    const saved = await saveAdminDraft(user.id, draftType, payload, existing?.id);

    return NextResponse.json({
      session: {
        ...payload,
        updatedAt: saved?.updated_at ?? null,
      },
    });
  } catch (error) {
    console.error('자동 검수 세션 저장 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getAppUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
    if (!isAdminUser) {
      return NextResponse.json({ error: '권한이 없습니다.' }, { status: 403 });
    }

    const scope = request.nextUrl.searchParams.get('scope');
    const draftType = buildAutoVerifySessionDraftType(scope);
    await deleteAdminDraft(user.id, draftType);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('자동 검수 세션 삭제 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
