import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  DEFAULT_STAGE1_PROMPT_TEMPLATE,
  buildStage1PromptDraftType,
} from '@/lib/admin/bundle-items-pipeline';
import {
  deleteAdminDraftById,
  listAdminDrafts,
  saveAdminDraft,
} from '@/lib/supabase/services/admin-drafts';

function formatPreset(row: any) {
  const data = row?.data && typeof row.data === 'object' ? (row.data as Record<string, unknown>) : {};
  return {
    id: String(row.id),
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : '이름 없음',
    description: typeof data.description === 'string' ? data.description.trim() : '',
    prompt: typeof data.prompt === 'string' ? data.prompt : '',
    updatedAt: row.updated_at ?? null,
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

    const categoryId = request.nextUrl.searchParams.get('categoryId')?.trim() || '';
    if (!categoryId) {
      return NextResponse.json({ error: '카테고리 ID가 필요합니다.' }, { status: 400 });
    }

    const rows = await listAdminDrafts(user.id, buildStage1PromptDraftType(categoryId));
    const presets = rows
      .map(formatPreset)
      .filter((preset) => preset.prompt.trim().length > 0);

    return NextResponse.json({
      defaultPrompt: DEFAULT_STAGE1_PROMPT_TEMPLATE,
      presets,
    });
  } catch (error) {
    console.error('1단계 프롬프트 목록 조회 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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
    const categoryId = typeof body?.categoryId === 'string' ? body.categoryId.trim() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';

    if (!categoryId || !name || !prompt) {
      return NextResponse.json(
        { error: '카테고리 ID, 버전 이름, 프롬프트 내용은 필수입니다.' },
        { status: 400 }
      );
    }

    const saved = await saveAdminDraft(
      user.id,
      buildStage1PromptDraftType(categoryId),
      { name, description, prompt }
    );

    return NextResponse.json({ preset: formatPreset(saved) });
  } catch (error) {
    console.error('1단계 프롬프트 생성 오류:', error);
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
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const categoryId = typeof body?.categoryId === 'string' ? body.categoryId.trim() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';

    if (!id || !categoryId || !name || !prompt) {
      return NextResponse.json(
        { error: 'ID, 카테고리 ID, 버전 이름, 프롬프트 내용은 필수입니다.' },
        { status: 400 }
      );
    }

    const saved = await saveAdminDraft(
      user.id,
      buildStage1PromptDraftType(categoryId),
      { name, description, prompt },
      id
    );

    return NextResponse.json({ preset: formatPreset(saved) });
  } catch (error) {
    console.error('1단계 프롬프트 수정 오류:', error);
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

    const id = request.nextUrl.searchParams.get('id')?.trim() || '';
    if (!id) {
      return NextResponse.json({ error: '삭제할 프롬프트 ID가 필요합니다.' }, { status: 400 });
    }

    await deleteAdminDraftById(id, user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('1단계 프롬프트 삭제 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
