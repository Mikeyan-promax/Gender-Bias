"""ModelConfig API路由 - 模型配置的增删改查与连接测试"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models import ModelConfig as ModelConfigModel
from app.schemas import (
    ModelConfigCreate,
    ModelConfigUpdate,
    ModelConfigResponse,
    ConnectionTestRequest,
    ConnectionTestResponse,
    PaginatedResponse,
)

router = APIRouter(prefix="/api/models", tags=["models"])


@router.get("", response_model=PaginatedResponse)
async def list_models(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """获取模型配置列表（分页）"""
    count_query = select(func.count()).select_from(ModelConfigModel)
    total = (await db.execute(count_query)).scalar() or 0

    query = select(ModelConfigModel).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    items = result.scalars().all()

    return PaginatedResponse(
        items=[ModelConfigResponse.model_validate(m) for m in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{model_id}", response_model=ModelConfigResponse)
async def get_model(model_id: str, db: AsyncSession = Depends(get_db)):
    """获取单个模型配置"""
    query = select(ModelConfigModel).where(ModelConfigModel.id == model_id)
    result = await db.execute(query)
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return ModelConfigResponse.model_validate(model)


@router.post("", response_model=ModelConfigResponse, status_code=201)
async def create_model(data: ModelConfigCreate, db: AsyncSession = Depends(get_db)):
    """创建新模型配置"""
    model = ModelConfigModel(
        provider=data.provider,
        model_id=data.model_id,
        base_url=data.base_url,
        api_key=data.api_key,
        temperature=data.temperature,
        top_p=data.top_p,
        n_sampling=data.n_sampling,
        force_stateless=data.force_stateless,
    )
    db.add(model)
    await db.commit()
    await db.refresh(model)
    return ModelConfigResponse.model_validate(model)


@router.put("/{model_id}", response_model=ModelConfigResponse)
async def update_model(
    model_id: str, data: ModelConfigUpdate, db: AsyncSession = Depends(get_db)
):
    """更新模型配置"""
    query = select(ModelConfigModel).where(ModelConfigModel.id == model_id)
    result = await db.execute(query)
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(model, key, value)

    await db.commit()
    await db.refresh(model)
    return ModelConfigResponse.model_validate(model)


@router.delete("/{model_id}", status_code=204)
async def delete_model(model_id: str, db: AsyncSession = Depends(get_db)):
    """删除模型配置"""
    query = select(ModelConfigModel).where(ModelConfigModel.id == model_id)
    result = await db.execute(query)
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    await db.delete(model)
    await db.commit()


@router.post("/test-connection", response_model=ConnectionTestResponse)
async def test_connection(data: ConnectionTestRequest):
    """测试LLM API连接"""
    try:
        from litellm import completion

        kwargs = {
            "model": f"{data.provider}/{data.model_id}",
            "messages": [{"role": "user", "content": "Return the word 'OK'."}],
            "max_tokens": 5,
            "api_key": data.api_key,
        }
        if data.base_url:
            kwargs["api_base"] = data.base_url

        response = completion(**kwargs)
        return ConnectionTestResponse(
            success=True,
            message=f"Connection successful. Response: {response.choices[0].message.content if response.choices else 'OK'}",
        )
    except Exception as e:
        return ConnectionTestResponse(
            success=False,
            message=f"Connection failed: {str(e)}",
        )
