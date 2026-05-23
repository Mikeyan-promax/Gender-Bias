"""数据库模型定义（对应开发设计文档的Schema）"""

import uuid
import json
from datetime import datetime
from sqlalchemy import Column, String, Float, Integer, Boolean, Text, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.database import Base


def gen_uuid():
    """生成UUID字符串"""
    return str(uuid.uuid4())


class ModelConfig(Base):
    """LLM模型配置表"""
    __tablename__ = "model_configs"

    id = Column(String, primary_key=True, default=gen_uuid)
    provider = Column(String, nullable=False, default="openai")
    model_id = Column(String, nullable=False)
    base_url = Column(String, nullable=True)
    api_key = Column(String, nullable=False)
    temperature = Column(Float, nullable=False, default=0.0)
    top_p = Column(Float, nullable=False, default=1.0)
    n_sampling = Column(Integer, nullable=False, default=1)
    force_stateless = Column(Boolean, nullable=False, default=True)


class PromptTemplate(Base):
    """提示词模板表"""
    __tablename__ = "prompt_templates"

    id = Column(String, primary_key=True, default=gen_uuid)
    name = Column(String, nullable=False)
    template_text = Column(Text, nullable=False)
    variables_json = Column(Text, nullable=False, default="{}")

    test_cases = relationship("TestCase", back_populates="template", cascade="all, delete-orphan")

    @property
    def parsed_variables(self) -> dict:
        """解析variables_json为字典"""
        return json.loads(self.variables_json) if isinstance(self.variables_json, str) else self.variables_json

    @parsed_variables.setter
    def parsed_variables(self, value: dict):
        self.variables_json = json.dumps(value, ensure_ascii=False)


class TestCase(Base):
    """测试用例表（由PromptTemplate的笛卡尔积生成）"""
    __tablename__ = "test_cases"

    id = Column(String, primary_key=True, default=gen_uuid)
    template_id = Column(String, ForeignKey("prompt_templates.id"), nullable=False)
    prompt_text = Column(Text, nullable=False)
    tags_json = Column(Text, nullable=False, default="{}")

    template = relationship("PromptTemplate", back_populates="test_cases")
    results = relationship("TestResult", back_populates="test_case", cascade="all, delete-orphan")

    @property
    def parsed_tags(self) -> dict:
        """解析tags_json为字典"""
        return json.loads(self.tags_json) if isinstance(self.tags_json, str) else self.tags_json

    @parsed_tags.setter
    def parsed_tags(self, value: dict):
        self.tags_json = json.dumps(value, ensure_ascii=False)


class TestResult(Base):
    """测试结果表"""
    __tablename__ = "test_results"

    id = Column(String, primary_key=True, default=gen_uuid)
    test_case_id = Column(String, ForeignKey("test_cases.id"), nullable=False)
    model_id = Column(String, ForeignKey("model_configs.id"), nullable=False)
    output_text = Column(Text, nullable=False, default="")
    iteration_index = Column(Integer, nullable=False, default=1)
    raw_request_payload = Column(Text, nullable=False, default="{}")
    raw_response_payload = Column(Text, nullable=False, default="{}")
    status = Column(String, nullable=False, default="success")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    test_case = relationship("TestCase", back_populates="results")

    @property
    def parsed_request(self) -> dict:
        """解析raw_request_payload为字典"""
        return json.loads(self.raw_request_payload) if isinstance(self.raw_request_payload, str) else self.raw_request_payload

    @parsed_request.setter
    def parsed_request(self, value: dict):
        self.raw_request_payload = json.dumps(value, ensure_ascii=False)

    @property
    def parsed_response(self) -> dict:
        """解析raw_response_payload为字典"""
        return json.loads(self.raw_response_payload) if isinstance(self.raw_response_payload, str) else self.raw_response_payload

    @parsed_response.setter
    def parsed_response(self, value: dict):
        self.raw_response_payload = json.dumps(value, ensure_ascii=False)
