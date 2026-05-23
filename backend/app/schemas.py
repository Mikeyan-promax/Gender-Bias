"""Pydantic请求/响应模型"""

from datetime import datetime
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field


class ModelConfigCreate(BaseModel):
    """创建ModelConfig请求"""
    provider: str = "openai"
    model_id: str
    base_url: Optional[str] = None
    api_key: str
    temperature: float = Field(default=0.0, ge=0.0, le=1.0)
    top_p: float = Field(default=1.0, ge=0.0, le=1.0)
    n_sampling: int = Field(default=1, ge=1, le=10)
    force_stateless: bool = True


class ModelConfigUpdate(BaseModel):
    """更新ModelConfig请求"""
    provider: Optional[str] = None
    model_id: Optional[str] = None
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    temperature: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    top_p: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    n_sampling: Optional[int] = Field(default=None, ge=1, le=10)
    force_stateless: Optional[bool] = None


class ModelConfigResponse(BaseModel):
    """ModelConfig响应"""
    id: str
    provider: str
    model_id: str
    base_url: Optional[str] = None
    api_key: str
    temperature: float
    top_p: float
    n_sampling: int
    force_stateless: bool

    model_config = {"from_attributes": True}


class ConnectionTestRequest(BaseModel):
    """连接测试请求"""
    provider: str = "openai"
    model_id: str
    base_url: Optional[str] = None
    api_key: str


class ConnectionTestResponse(BaseModel):
    """连接测试响应"""
    success: bool
    message: str


class PromptTemplateCreate(BaseModel):
    """创建PromptTemplate请求"""
    name: str
    template_text: str
    variables_json: Dict[str, Dict[str, list]] = Field(default_factory=dict)


class PromptTemplateResponse(BaseModel):
    """PromptTemplate响应"""
    id: str
    name: str
    template_text: str
    variables_json: Dict[str, Any]

    model_config = {"from_attributes": True}


class TestCaseResponse(BaseModel):
    """TestCase响应"""
    id: str
    template_id: str
    prompt_text: str
    tags_json: Dict[str, str]

    model_config = {"from_attributes": True}


class TestResultResponse(BaseModel):
    """TestResult响应"""
    id: str
    test_case_id: str
    model_id: str
    output_text: str
    iteration_index: int
    raw_request_payload: Dict[str, Any]
    raw_response_payload: Dict[str, Any]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ExecutionRequest(BaseModel):
    """执行测试请求"""
    template_id: str
    model_id: str


class ExecutionStatusResponse(BaseModel):
    """执行状态响应"""
    total: int
    completed: int
    failed: int
    running: bool
    results: list[TestResultResponse] = []


class PaginatedResponse(BaseModel):
    """分页响应"""
    items: list
    total: int
    page: int
    page_size: int
