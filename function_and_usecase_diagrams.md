# Sơ đồ chức năng (đơn giản)

```mermaid
graph TD
    ROOT["HỆ THỐNG GỢI Ý QUÁN ĂN\nVÀ XÂY DỰNG LỘ TRÌNH ĂN UỐNG"]
    ROOT --> F1["Quản lý\n tài khoản"]
    ROOT --> F2["Quản lý\n địa điểm quán ăn"]
    ROOT --> F3["Gợi ý quán ăn\n và lộ trình"]
    ROOT --> F4["Quản lý\n bài viết Blog"]
    ROOT --> F5["Tương tác\n cộng đồng"]
    ROOT --> F6["Quản trị\n hệ thống"]
```

# Sơ đồ Use‑Case tổng quát (đơn giản)

```mermaid
graph LR
    ND(["👤 Người dùng\n(Thực khách)"])
    AD(["🛡️ Quản trị viên\n(Admin)"])
    
    subgraph UC_AUTH["Quản lý tài khoản"]
        UC01["Đăng ký"]
        UC02["Đăng nhập"]
        UC03["Đăng xuất"]
    end
    
    subgraph UC_PLACE["Quản lý địa điểm"]
        UC04["Tìm kiếm\nđịa điểm"]
        UC05["Xem chi tiết\nquán ăn"]
        UC06["Lọc theo danh mục/\nkhu vực"]
    end
    
    subgraph UC_ROUTE["Gợi ý và lộ trình"]
        UC07["Chọn quán xuất phát"]
        UC08["Xem gợi ý quán xung quanh"]
        UC09["Thêm điểm dừng"]
        UC10["Xem bản đồ"]
        UC11["Mở chỉ đường\nGoogle Maps"]
    end
    
    subgraph UC_COMM["Tương tác cộng đồng"]
        UC16["Xem danh sách bài viết"]
        UC17["Tìm kiếm và lọc bài viết"]
        UC18["Thích bài viết"]
        UC19["Bình luận bài viết"]
    end
    
    subgraph UC_ADMIN["Quản trị hệ thống"]
        UC20["Quản lý người dùng"]
        UC21["Duyệt bài viết"]
        UC22["Từ chối bài viết"]
        UC23["Xóa bài viết vi phạm"]
    end
    
    ND --- UC01
    ND --- UC02
    ND --- UC03
    ND --- UC04
    ND --- UC05
    ND --- UC06
    ND --- UC07
    ND --- UC08
    ND --- UC09
    ND --- UC10
    ND --- UC11
    ND --- UC16
    ND --- UC17
    ND --- UC18
    ND --- UC19
    
    AD --- UC02
    AD --- UC03
    AD --- UC20
    AD --- UC21
    AD --- UC22
    AD --- UC23
```
