---
id: DEMO-001
title: AI Review Workflow
status: review
---

# AI Review Workflow

Tài liệu demo để kiểm tra **Markdown Rendered Diff** với Mermaid diagram, bảng, mục lục và bộ lọc Only changes.

## 1. Bối cảnh (không đổi)

Mục này giữ nguyên nội dung để kiểm tra tính năng **TOC** (không có chấm thay đổi) và nút **Only changes** (sẽ tự động ẩn mục này đi).

## 2. Luồng xử lý chính

```mermaid
flowchart LR
    U[User Request] --> A[AI Edit Markdown]
    A --> R[Rendered Diff Preview]
    R --> Q{Approved?}
    Q -- Yes --> C[Commit]
    Q -- No --> A
```

### 2.1 Luồng tương tác giữa IDE và Extension

```mermaid
sequenceDiagram
    participant U as User
    participant AI as AI Agent
    participant Ext as MD Rendered Diff
    U->>AI: Yêu cầu sửa file .md
    AI->>Ext: File thay đổi trên đĩa
    Ext-->>U: Tự động cập nhật preview diff
```

## 3. Bảng trạng thái

| Thành phần | Trạng thái | Ghi chú |
| --- | --- | --- |
| Markdown Render | approved | Hỗ trợ đầy đủ GFM + syntax highlight |
| Table Diff | done | Diff từng ô |
| Mermaid Diff | done | So sánh trực quan Old vs New |

## 4. Checklist

- [x] Cài extension local
- [x] Kiểm tra so sánh Mermaid
- [ ] Bật chế độ Only changes
- [ ] Publish lên Marketplace cho team dùng
