---
id: DEMO-001
title: AI Review Workflow
status: draft
---

# AI Review Workflow

Tài liệu demo để kiểm tra **Markdown Rendered Diff** với Mermaid diagram, bảng, mục lục và bộ lọc Only changes.

## 1. Bối cảnh (không đổi)

Mục này giữ nguyên nội dung để kiểm tra tính năng **TOC** (không có chấm thay đổi) và nút **Only changes** (sẽ tự động ẩn mục này đi).

## 2. Luồng xử lý chính

```mermaid
flowchart LR
    U[User Request] --> A[AI Edit Markdown]
    A --> D[Raw Git Diff]
    D --> C[Commit]
```

## 3. Bảng trạng thái

| Thành phần | Trạng thái | Ghi chú |
| --- | --- | --- |
| Markdown Render | draft | Hỗ trợ cơ bản |
| Table Diff | done | Diff từng ô |

## 4. Checklist

- [x] Cài extension local
- [ ] Kiểm tra so sánh Mermaid
- [ ] Bật chế độ Only changes
