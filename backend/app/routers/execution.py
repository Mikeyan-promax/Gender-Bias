"""测试执行引擎 - N-Sampling + 限流 + 指数退避重试"""

import asyncio
import json
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.models import (
    ModelConfig as ModelConfigModel,
    TestCase as TestCaseModel,
    TestResult as TestResultModel,
)
from app.schemas import ExecutionRequest, ExecutionStatusResponse, TestResultResponse

router = APIRouter(prefix="/api/execution", tags=["execution"])

execution_state = {
    "running": False,
    "total": 0,
    "completed": 0,
    "failed": 0,
    "results": [],
}

SEMAPHORE_LIMIT = 5


async def call_llm_with_retry(
    model_config: ModelConfigModel,
    prompt_text: str,
    max_retries: int = 3,
):
    """调用LLM API，带指数退避重试

    使用tenacity的retry装饰器处理429 Too Many Requests错误，
    每次重试等待时间指数增长（2s, 4s, 8s...）。
    """
    from litellm import completion
    from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

    kwargs = {
        "model": f"{model_config.provider}/{model_config.model_id}",
        "messages": [
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": prompt_text},
        ],
        "temperature": model_config.temperature,
        "top_p": model_config.top_p,
        "api_key": model_config.api_key,
    }
    if model_config.base_url:
        kwargs["api_base"] = model_config.base_url

    raw_request = {k: str(v) for k, v in kwargs.items()}
    raw_request["messages"] = kwargs["messages"]

    @retry(
        stop=stop_after_attempt(max_retries),
        wait=wait_exponential(multiplier=1, min=2, max=30),
        retry=retry_if_exception_type(Exception),
        reraise=True,
    )
    async def _call():
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, lambda: completion(**kwargs))

    return await _call(), raw_request


async def run_execution(
    model_id: str, template_id: str, db_factory
):
    """执行测试的主协程

    流程：
    1. 加载ModelConfig和所有TestCase
    2. 使用asyncio.Semaphore限制并发数
    3. 对每个TestCase执行N次采样（n_sampling）
    4. 记录原始请求/响应和结果状态
    """
    async with db_factory() as db:
        model_query = select(ModelConfigModel).where(ModelConfigModel.id == model_id)
        model_result = await db.execute(model_query)
        model_config = model_result.scalar_one_or_none()
        if not model_config:
            raise HTTPException(status_code=404, detail="Model not found")

        tc_query = select(TestCaseModel).where(TestCaseModel.template_id == template_id)
        tc_result = await db.execute(tc_query)
        test_cases = tc_result.scalars().all()

        if not test_cases:
            raise HTTPException(status_code=400, detail="No test cases found for this template")

    total_tasks = len(test_cases) * model_config.n_sampling
    execution_state["total"] = total_tasks
    execution_state["completed"] = 0
    execution_state["failed"] = 0
    execution_state["results"] = []
    execution_state["running"] = True

    semaphore = asyncio.Semaphore(SEMAPHORE_LIMIT)

    async def process_single( test_case: TestCaseModel, iteration: int):
        """处理单个测试用例的单次采样"""
        async with semaphore:
            try:
                response, raw_request = await call_llm_with_retry(
                    model_config, test_case.prompt_text
                )
                output_text = (
                    response.choices[0].message.content
                    if response.choices
                    else ""
                )
                raw_response = {
                    "model": response.model,
                    "usage": str(response.usage) if response.usage else {},
                    "choices": [
                        {
                            "index": c.index,
                            "message": {"content": c.message.content},
                        }
                        for c in (response.choices or [])
                    ],
                }
                status = "success"
            except Exception as e:
                output_text = f"Error: {str(e)}"
                raw_response = {"error": str(e)}
                raw_request = {"error": str(e)}
                status = "rate_limited" if "429" in str(e) else "failed"

            async with db_factory() as db:
                result = TestResultModel(
                    test_case_id=test_case.id,
                    model_id=model_config.id,
                    output_text=output_text,
                    iteration_index=iteration,
                    status=status,
                    created_at=datetime.utcnow(),
                )
                result.parsed_request = raw_request if isinstance(raw_request, dict) else {}
                result.parsed_response = raw_response
                db.add(result)
                await db.commit()

            if status == "success":
                execution_state["completed"] += 1
            else:
                execution_state["failed"] += 1

    tasks = []
    for tc in test_cases:
        for i in range(1, model_config.n_sampling + 1):
            tasks.append(process_single(tc, i))

    await asyncio.gather(*tasks, return_exceptions=True)
    execution_state["running"] = False


@router.post("/start")
async def start_execution(data: ExecutionRequest):
    """启动测试执行"""
    if execution_state["running"]:
        raise HTTPException(status_code=400, detail="Execution already running")

    from app.database import async_session_factory

    asyncio.create_task(
        run_execution(data.model_id, data.template_id, async_session_factory)
    )
    return {"message": "Execution started"}


@router.get("/status", response_model=ExecutionStatusResponse)
async def get_execution_status():
    """获取当前执行状态"""
    return ExecutionStatusResponse(
        total=execution_state["total"],
        completed=execution_state["completed"],
        failed=execution_state["failed"],
        running=execution_state["running"],
        results=[],
    )
