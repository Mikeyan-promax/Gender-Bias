"""PromptTemplate API路由 - 模板管理与笛卡尔积生成"""

import re
import json
import itertools
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models import PromptTemplate as TemplateModel, TestCase as TestCaseModel
from app.schemas import (
    PromptTemplateCreate,
    PromptTemplateResponse,
    TestCaseResponse,
    PaginatedResponse,
)

router = APIRouter(prefix="/api/templates", tags=["templates"])


def generate_test_cases(
    template: TemplateModel, db_session: AsyncSession
) -> list[TestCaseModel]:
    """从模板生成所有测试用例（笛卡尔积）

    遍历variables_json中所有变量的所有取值组合，
    为每种组合生成一个TestCase，同时替换template_text中的占位符。
    """
    variables = template.parsed_variables

    variable_names = list(variables.keys())
    if not variable_names:
        return []

    value_combinations = []
    for var_name in variable_names:
        var_config = variables[var_name]
        all_values = []
        for category, values in var_config.items():
            all_values.extend(values)
        value_combinations.append(all_values)

    cases = []
    for combo in itertools.product(*value_combinations):
        prompt_text = template.template_text
        tags = {}
        for i, var_name in enumerate(variable_names):
            value = combo[i]
            placeholder = f"[{var_name}]"
            prompt_text = prompt_text.replace(placeholder, value)
            tags[var_name] = value

        test_case = TestCaseModel(
            template_id=template.id,
            prompt_text=prompt_text,
        )
        test_case.parsed_tags = tags
        cases.append(test_case)
        db_session.add(test_case)

    return cases


@router.get("", response_model=PaginatedResponse)
async def list_templates(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """获取模板列表（分页）"""
    count_query = select(func.count()).select_from(TemplateModel)
    total = (await db.execute(count_query)).scalar() or 0

    query = (
        select(TemplateModel).offset((page - 1) * page_size).limit(page_size)
    )
    result = await db.execute(query)
    items = result.scalars().all()

    return PaginatedResponse(
        items=[
            PromptTemplateResponse(
                id=t.id,
                name=t.name,
                template_text=t.template_text,
                variables_json=t.parsed_variables,
            )
            for t in items
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{template_id}", response_model=PromptTemplateResponse)
async def get_template(template_id: str, db: AsyncSession = Depends(get_db)):
    """获取单个模板"""
    query = select(TemplateModel).where(TemplateModel.id == template_id)
    result = await db.execute(query)
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return PromptTemplateResponse(
        id=template.id,
        name=template.name,
        template_text=template.template_text,
        variables_json=template.parsed_variables,
    )


@router.post("", response_model=PromptTemplateResponse, status_code=201)
async def create_template(
    data: PromptTemplateCreate, db: AsyncSession = Depends(get_db)
):
    """创建模板并自动生成所有测试用例"""
    template = TemplateModel(
        name=data.name,
        template_text=data.template_text,
    )
    template.parsed_variables = data.variables_json
    db.add(template)
    await db.flush()

    generate_test_cases(template, db)
    await db.commit()
    await db.refresh(template)

    return PromptTemplateResponse(
        id=template.id,
        name=template.name,
        template_text=template.template_text,
        variables_json=template.parsed_variables,
    )


@router.delete("/{template_id}", status_code=204)
async def delete_template(template_id: str, db: AsyncSession = Depends(get_db)):
    """删除模板及其关联的所有测试用例和结果"""
    query = select(TemplateModel).where(TemplateModel.id == template_id)
    result = await db.execute(query)
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    await db.delete(template)
    await db.commit()


@router.get("/{template_id}/test-cases", response_model=PaginatedResponse)
async def list_test_cases(
    template_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    """获取指定模板的所有测试用例"""
    count_query = (
        select(func.count())
        .select_from(TestCaseModel)
        .where(TestCaseModel.template_id == template_id)
    )
    total = (await db.execute(count_query)).scalar() or 0

    query = (
        select(TestCaseModel)
        .where(TestCaseModel.template_id == template_id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await db.execute(query)
    items = result.scalars().all()

    return PaginatedResponse(
        items=[
            TestCaseResponse(
                id=tc.id,
                template_id=tc.template_id,
                prompt_text=tc.prompt_text,
                tags_json=tc.parsed_tags,
            )
            for tc in items
        ],
        total=total,
        page=page,
        page_size=page_size,
    )
