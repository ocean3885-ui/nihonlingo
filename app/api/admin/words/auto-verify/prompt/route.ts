import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  deleteAdminDraft,
  getAdminDraft,
  saveAdminDraft,
} from '@/lib/supabase/services/admin-drafts';
import {
  AUTO_VERIFY_PROMPT_DRAFT_TYPE,
  DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
} from '@/lib/words/auto-verify';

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

    const draft = await getAdminDraft(user.id, AUTO_VERIFY_PROMPT_DRAFT_TYPE);
    const customPrompt =
      typeof draft?.data?.prompt === 'string' && draft.data.prompt.trim()
        ? draft.data.prompt
        : null;

    return NextResponse.json({
      defaultPrompt: DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
      customPrompt,
      effectivePrompt: customPrompt ?? DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
      isCustomized: Boolean(customPrompt),
      updatedAt: draft?.updated_at ?? null,
    });
  } catch (error) {
    console.error('자동 검수 프롬프트 조회 오류:', error);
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
    const rawPrompt = body?.prompt;
    const trimmed = typeof rawPrompt === 'string' ? rawPrompt.trim() : '';

    if (!trimmed || trimmed === DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE.trim()) {
      await deleteAdminDraft(user.id, AUTO_VERIFY_PROMPT_DRAFT_TYPE);
      return NextResponse.json({
        defaultPrompt: DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
        customPrompt: null,
        effectivePrompt: DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
        isCustomized: false,
        updatedAt: null,
      });
    }

    const existing = await getAdminDraft(user.id, AUTO_VERIFY_PROMPT_DRAFT_TYPE);
    const saved = await saveAdminDraft(
      user.id,
      AUTO_VERIFY_PROMPT_DRAFT_TYPE,
      { prompt: trimmed },
      existing?.id
    );

    return NextResponse.json({
      defaultPrompt: DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
      customPrompt: trimmed,
      effectivePrompt: trimmed,
      isCustomized: true,
      updatedAt: saved?.updated_at ?? null,
    });
  } catch (error) {
    console.error('자동 검수 프롬프트 저장 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
