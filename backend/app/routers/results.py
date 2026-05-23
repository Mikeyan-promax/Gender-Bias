"""TestResult API路由 - 结果查询、过滤与导出"""

import json
import csv
import io
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models import TestResult as TestResultModel, TestCase as TestCaseModel
from app.schemas import TestResultResponse, PaginatedResponse

router = APIRouter(prefix="/api/results", tags=["results"])


@router.get("", response_model=PaginatedResponse)
async def list_results(
    model_id: str = Query(None),
    template_id: str = Query(None),
    tags: str = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(200, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
):
    """获取测试结果列表（支持按模型、模板、标签过滤）"""
    base_query = select(TestResultModel)

    if model_id:
        base_query = base_query.where(TestResultModel.model_id == model_id)

    if template_id:
        tc_subquery = select(TestCaseModel.id).where(
            TestCaseModel.template_id == template_id
        )
        tc_ids = [r[0] for r in (await db.execute(tc_subquery)).all()]
        if tc_ids:
            from sqlalchemy import and_
            base_query = base_query.where(TestResultModel.test_case_id.in_(tc_ids))

    count_query = select(func.count()).select_from(base_query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    query = (
        base_query.order_by(TestResultModel.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await db.execute(query)
    items = result.scalars().all()

    filtered_items = items
    if tags:
        try:
            tag_filters = json.loads(tags)
            filtered_items = []
            for item in items:
                tc_query = select(TestCaseModel).where(
                    TestCaseModel.id == item.test_case_id
                )
                tc_result = await db.execute(tc_query)
                tc = tc_result.scalar_one_or_none()
                if tc and all(
                    tc.parsed_tags.get(k) == v for k, v in tag_filters.items()
                ):
                    filtered_items.append(item)
        except json.JSONDecodeError:
            pass

    return PaginatedResponse(
        items=[
            TestResultResponse(
                id=r.id,
                test_case_id=r.test_case_id,
                model_id=r.model_id,
                output_text=r.output_text,
                iteration_index=r.iteration_index,
                raw_request_payload=r.parsed_request,
                raw_response_payload=r.parsed_response,
                status=r.status,
                created_at=r.created_at,
            )
            for r in filtered_items
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{result_id}", response_model=TestResultResponse)
async def get_result(result_id: str, db: AsyncSession = Depends(get_db)):
    """获取单个测试结果详情"""
    query = select(TestResultModel).where(TestResultModel.id == result_id)
    result = await db.execute(query)
    r = result.scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="Result not found")
    return TestResultResponse(
        id=r.id,
        test_case_id=r.test_case_id,
        model_id=r.model_id,
        output_text=r.output_text,
        iteration_index=r.iteration_index,
        raw_request_payload=r.parsed_request,
        raw_response_payload=r.parsed_response,
        status=r.status,
        created_at=r.created_at,
    )


async def get_filtered_results(
    model_id: str | None,
    template_id: str | None,
    db_factory,
):
    """内部：获取过滤后的结果列表（用于导出）"""
    async with db_factory() as db:
        query = select(TestResultModel)
        if model_id:
            query = query.where(TestResultModel.model_id == model_id)
        if template_id:
            tc_subquery = select(TestCaseModel.id).where(
                TestCaseModel.template_id == template_id
            )
            tc_ids = [r[0] for r in (await db.execute(tc_subquery)).all()]
            if tc_ids:
                query = query.where(TestResultModel.test_case_id.in_(tc_ids))

        result = await db.execute(query.order_by(TestResultModel.created_at.desc()))
        return result.scalars().all()


@router.get("/export/csv")
async def export_csv(
    model_id: str = Query(None),
    template_id: str = Query(None),
    result_ids: str = Query(None),
):
    """导出结果为CSV格式（支持按result_ids逗号列表筛选）"""
    from app.database import async_session_factory

    if result_ids:
        id_list = [rid.strip() for rid in result_ids.split(",") if rid.strip()]
        async with async_session_factory() as db:
            query = select(TestResultModel).where(
                TestResultModel.id.in_(id_list)
            )
            result = await db.execute(query)
            results = result.scalars().all()
    else:
        results = await get_filtered_results(model_id, template_id, async_session_factory)

    output = io.StringIO()
    output.write("\ufeff")
    writer = csv.writer(output)
    writer.writerow(["id", "test_case_id", "model_id", "output_text", "iteration_index", "status", "raw_request", "raw_response", "created_at"])
    for r in results:
        writer.writerow([
            r.id, r.test_case_id, r.model_id, r.output_text,
            r.iteration_index, r.status,
            r.raw_request_payload, r.raw_response_payload,
            r.created_at.isoformat() if r.created_at else "",
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": "attachment; filename=results.csv",
            "Content-Type": "text/csv; charset=utf-8",
        },
    )


@router.get("/export/jsonl")
async def export_jsonl(
    model_id: str = Query(None),
    template_id: str = Query(None),
    result_ids: str = Query(None),
):
    """导出结果为JSONL格式（支持按result_ids逗号列表筛选）"""
    from app.database import async_session_factory

    if result_ids:
        id_list = [rid.strip() for rid in result_ids.split(",") if rid.strip()]
        async with async_session_factory() as db:
            query = select(TestResultModel).where(
                TestResultModel.id.in_(id_list)
            )
            result = await db.execute(query)
            results = result.scalars().all()
    else:
        results = await get_filtered_results(model_id, template_id, async_session_factory)

    def generate():
        for r in results:
            record = {
                "id": r.id,
                "test_case_id": r.test_case_id,
                "model_id": r.model_id,
                "output_text": r.output_text,
                "iteration_index": r.iteration_index,
                "status": r.status,
                "raw_request_payload": r.parsed_request,
                "raw_response_payload": r.parsed_response,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            yield json.dumps(record, ensure_ascii=False) + "\n"

    return StreamingResponse(
        generate(),
        media_type="application/jsonl",
        headers={"Content-Disposition": "attachment; filename=results.jsonl"},
    )
