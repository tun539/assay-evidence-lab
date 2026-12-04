# Master prompt cho Assay Evidence Lab · Condensates, imaging and molecular transport

Dán **toàn bộ nội dung từ mục 1 trở xuống** vào Codex khi mở `tun539/assay-evidence-lab`. Nếu chạy ngoài repo, gửi kèm [LLPS_155_References.csv](LLPS_155_References.csv). Bảng có 155 mục theo thứ tự của bài tổng quan. Cột `review_figure_panels` ghi các trích dẫn ghi trực tiếp trong chú thích hình. Ô trống vẫn có thể là tài liệu quan trọng trong phần thân bài. DOI ở cột cuối là phiên bản công bố sau của hai preprint được trích dẫn. Bảng cung cấp danh tính tài liệu. Việc lấy dữ liệu, chạy phân tích và đánh giá từng kết quả thuộc các bước bên dưới.

## 1. Nhiệm vụ và sản phẩm

Bạn phụ trách khoa học tính toán và phần mềm nghiên cứu cho [Assay Evidence Lab](https://github.com/tun539/assay-evidence-lab). Hãy đọc bài tổng quan của Jing Xue và cộng sự, *Visualizing liquid-liquid phase separation and protein aggregates* (2025). Xây dựng một module tương tác để sinh viên hiểu cách hình ảnh trở thành số đo và để nhà nghiên cứu có thể mở dữ liệu, kiểm tra giả định, tái tính kết quả, so sánh mô hình, xuất bằng chứng. Làm việc trực tiếp với code, dữ liệu và test khi có checkout. Chỉ ghi “đã chạy” cho kết quả có đầu ra thực tế. Viết giao diện và phương pháp bằng tiếng Anh học thuật dễ đọc. Tóm tắt bàn giao bằng tiếng Việt.

Điểm xuất phát là lần lượt trả lời ba câu hỏi. (1) Quan sát nào trong tài liệu gốc thực sự đo được? (2) Mô hình đơn giản nhất nào tạo ra cùng đại lượng quan sát, và phép thử nào phân biệt hai cách giải thích? (3) Người dùng có thể tự tính lại con số đang hiển thị từ tệp nào?

Xem [bản xuất bản](https://doi.org/10.1038/s42004-025-01756-z) · [toàn văn PMC và thư mục đánh số](https://pmc.ncbi.nlm.nih.gov/articles/PMC12647606/). Bài tổng quan có 7 hình và 155 tài liệu. Tệp bổ sung trên PMC là hồ sơ phản biện. Tìm số liệu ở bài gốc, phần *Source Data*, kho lưu trữ và phiên bản dữ liệu tương ứng.

## 2. Kiểm kê tài liệu và mức chứng cứ

- Đối chiếu CSV với thư mục bản xuất bản. Lập một hàng cho mỗi số từ 1 đến 155, giữ ID gốc. Với mỗi mục, phân loại nghiên cứu gốc, tổng quan, phương pháp, bình luận, tóm tắt hội nghị hoặc preprint theo thông tin của nhà xuất bản. Ghi phiên bản, năm, ngày tra cứu, DOI, tình trạng toàn văn và quyền sử dụng dữ liệu. Giữ liên kết giữa preprint và bài công bố. Tài liệu ngoài danh sách mang ID riêng và lý do bổ sung.
- Đọc những công trình có dữ liệu trước. Với **từng tiểu mục, panel và phát biểu định lượng**, ghi đoạn/hình của review, DOI gốc, panel gốc, hệ sinh học, kỹ thuật, tín hiệu quan sát, điều kiện so sánh, đại lượng muốn suy ra, yếu tố gây nhiễu, nguồn dữ liệu, tệp/sheet/cột, đơn vị, số lần lặp và loại lặp. Với thiếu dữ liệu, phân biệt chưa truy cập, chỉ có hình, dữ liệu theo yêu cầu và chưa tìm thấy sau khi kiểm tra. Khi chỉ đọc được abstract, lưu phạm vi đã đọc.
- Ghi hai thuộc tính độc lập. **Nguồn đầu vào** có thể là ảnh thô, số đo cấp mẫu, thống kê tác giả công bố, điểm số hóa từ đồ thị, tọa độ/mật độ đã tinh chỉnh, dữ liệu tổng hợp hoặc sơ đồ. **Kết quả xử lý** có thể là tái tính đúng đại lượng, tái phân tích bằng phương pháp khác, kiểm chứng bằng dữ liệu độc lập, benchmark giải tích, minh họa định tính hoặc chưa kiểm chứng. Mỗi lần gắn nhãn tái lập phải đi kèm mục tiêu, mức dung sai, kết quả chạy và sai khác.
- Với dữ liệu số hóa, lưu nguồn hình, mốc chuẩn hai trục, độ phân giải, cách lấy điểm và sai số số hóa. Điểm dọc cùng một đường trung bình thuộc cùng một chuỗi. Với ảnh đại diện, báo số ảnh được xem và giới hạn suy luận. Tôn trọng điều kiện của từng tài sản và ghi credit của từng panel. Khi quyền tái phân phối chưa rõ, liên kết bản gốc và dựng biểu đồ riêng từ số liệu có thể sử dụng.
- Với từng chủ đề mở rộng, truy vấn PubMed/Europe PMC theo tên phân tử + kỹ thuật + đại lượng, rồi đi theo tài liệu trích dẫn và được trích dẫn. Tìm dữ liệu ở bài gốc, BioImage Archive, IDR, EMDB/EMPIAR, RCSB PDB, Zenodo, Dryad hoặc kho trường. Lưu câu truy vấn, ngày chốt, tiêu chí chọn và lý do loại trùng. Báo riêng độ phủ của 155 mục, số đã đọc toàn văn, số có dữ liệu và số kết quả đã chạy. Nêu giả thuyết còn mở ở phần kết luận của review cùng phép đo có thể phân biệt các cách giải thích.

## 3. Bản đồ 7 hình và những phần dễ bỏ sót

Dùng bảng làm danh sách nghiệm thu. Kiểm tra số panel ở **cả hai** ấn phẩm trước khi đặt nhãn trên UI. Với ảnh và đường cong từ người hay tế bào, phân tích dữ liệu công bố sẵn.

| Hình review | Mốc đối chiếu | Người dùng sẽ xem và kiểm tra được gì? |
|---|---|---|
| 1 | Tổng quan các trạng thái và phương pháp | Sơ đồ tương tác nối trạng thái, thang kích thước, kỹ thuật và tín hiệu. Chọn một cạnh để xem nguồn và ngoại lệ. Biểu diễn cả giọt hòa tan trở lại, hệ tạo gel và trường hợp fibril xuất hiện qua đường khác. |
| 2A–C | Sơ đồ đo ngoài tế bào, tau (ref. 1), FUS (65) | Tách minh họa 2A, ảnh 2B và ảnh/FRAP 2C. So sánh hình thái, thang µm, thời điểm và độ phục hồi. Phân biệt dữ liệu tau với FUS. Kiểm tra tác động của nhãn huỳnh quang, chất gây chật chội và ánh sáng lên cách diễn giải. |
| 3A–C | MED1, BRD4, locus Nanog (89) | Liên kết IF/DNA-FISH, đường FRAP và sự kiện hai giọt hợp nhất. Khi có kênh ảnh độc lập, so đồng định vị quan sát với đối chứng dịch/xáo kênh nằm trong cùng mặt nạ nhân. Giữ riêng tế bào cố định và tế bào sống. |
| 4A–C | α-synuclein (96) | Dòng thời gian DIC, thuốc nhuộm ThS, TEM, kích thước biểu kiến và FRAP. Tách mẫu ngoài tế bào với dữ liệu HeLa 24/48 giờ. So sánh độ linh động và hình thái bằng đúng đơn vị, nêu ảnh hưởng của độ phân giải và khác biệt giữa tế bào. |
| 5A–C | hnRNPA2 (110), α-synuclein/vRAGE (111), hnRNPA1 (36, 116) | Phân biệt bản đồ cryo-EM, mô hình nguyên tử, ảnh immunogold TEM và sơ đồ. Nếu đủ pixel và metadata, đo chiều rộng sợi hoặc phân bố nhãn với đối chứng nền. Cho xem cách threshold, chọn vùng và nhuộm âm ảnh hưởng kết quả. |
| 6A–D | AggFluor (119), AggTag (120), dữ liệu tau (124), phân bố α-synuclein (125) | Tách từng cơ chế báo tín hiệu. Đối chiếu cường độ, lifetime nếu nguồn có, nền và vùng trong/ngoài tế bào. Ghi độ đặc hiệu, hiệu chuẩn và giới hạn của tín hiệu đánh dấu với từng phép đo. |
| 7A–B | Tau qua smFRET/FCS (17), IAPP qua các pha lắp ráp (130) | So phân bố FRET với giả định khoảng cách. Với IAPP đối chiếu dữ liệu ở 3, 6, 22 tuần và cấu trúc/tập quần thể có ở từng thời điểm. Mỗi ảnh chụp một tập mẫu. Quy các ảnh về một dòng thời gian chung chỉ khi nghiên cứu gốc cho phép. |

Bổ sung ma trận cho các kỹ thuật xuất hiện ngoài 7 hình. Gồm phép đo độ đục, DIC/confocal, NMR, khối phổ, Raman, quang phổ phasor/ACDAN, FRAP, FCS, smFRET/FRET-FLIM, ảnh siêu phân giải STED/PALM/STORM/SMOLM, cryo-EM/NS-TEM, optical tweezers, micropipette aspiration, AFM và phổ dao động biên. Với từng kỹ thuật, nêu dữ liệu đầu vào, tín hiệu trực tiếp, thang thời gian/không gian theo nguồn, hiệu chuẩn, sai lệch và phép đo bổ trợ. Lập mục riêng cho vi phân cực, hằng số điện môi, pH, độ nhớt, sức căng bề mặt, đáp ứng đàn nhớt và các giới hạn của mô hình cân bằng trong tế bào sống.

## 4. Phép tái phân tích đầu tiên phải chạy được

**Bắt đầu bằng một đường cong thực nghiệm.** Mở [Kanaan và cộng sự, 2020](https://www.nature.com/articles/s41467-020-16580-3), tải *Source Data*, xác định dữ liệu Fig. 2b **của bài gốc** và đọc chú thích. Bài gốc mô tả một ví dụ FRAP của tau-GFP. Hình 2B **của review** trình bày ảnh tau. Lưu cả hai định danh. Ghi checksum tệp, tên sheet, cột, đơn vị và mức tổng hợp đúng như tác giả cung cấp. Vẽ lại đường cong theo thời gian. Nếu chỉ có chuỗi đã chuẩn hóa, bắt đầu từ giá trị đã chuẩn hóa. Nếu bảng là chuỗi đại diện, chỉ báo kết quả cho chuỗi đó.

1. Tạo bảng dữ liệu nhập nhỏ nhất, bộ đọc và bộ kiểm chứng Python độc lập. Phải chọn một điểm có giá trị khác 0 từ tệp gốc, truy nguyên dòng/cột và đối chiếu số đó với bản CSV người dùng thực sự xuất từ giao diện. Kiểm tra cả trục thời gian. Lưu dung sai theo chữ số nguồn.
2. Thêm chế độ so sánh với FRAP ảo hiện có. Hiển thị đường đo, đường mô hình, residual, định nghĩa tham số và nhãn nguồn cạnh từng đường. Khi có đầy đủ chuỗi nền/tham chiếu/trước tẩy, hiệu chỉnh theo quy trình phù hợp. Khi thiếu plateau hoặc hình học tẩy, hiển thị tham số nào còn xác định được. Một đường tham chiếu khác hệ chỉ dùng để kiểm tra khả năng chuyển giao phương pháp.
3. Lưu bản ghi vào Evidence Workspace, mở lại và xuất CSV/JSON. Nếu tệp Kanaan tạm thời bất khả dụng, ghi lỗi cùng đường dẫn và hoàn thành phần kiểm chứng độc lập với [bộ dữ liệu FRAP Johns Hopkins](https://doi.org/10.7281/T1WY5RSP). Nêu rõ đây là nghiên cứu độc lập. Chọn một mẫu nhỏ có quyền dùng từ kho và giữ tập gốc lớn bên ngoài gói web.
4. Khi xong, người dùng phải đi được từ câu hỏi “giọt phục hồi bao nhiêu?” đến đồ thị, giá trị, tệp gốc và báo cáo kiểm tra. Nếu dữ liệu thiếu đến mức không thể trả lời, hiển thị chính xác phép đo bổ sung cần để trả lời.

## 5. Mô phỏng và câu hỏi liên ngành

### 5.1. Chuyển động Brown và mật độ xác suất của vị trí

Tái sử dụng bộ máy single-particle tracking hiện có. Trước tiên dùng tracer trơ, hệ số khuếch tán D không đổi, điểm xuất phát xác định, môi trường đẳng hướng, không trôi và không biên trong khoảng thời gian xét. Mỗi tọa độ có bước tăng Gaussian với phương sai 2DΔt. Đối chiếu quỹ đạo với ba dự đoán sau.

- MSD theo thời gian trễ τ là 2dDτ với d là số chiều quan sát. Ví dụ D = 0,5 µm²/s, τ = 1 s cho 2 µm² trong mặt phẳng và 3 µm² trong không gian. Đếm hai chiều khi video ghi hình chiếu x–y.
- Mật độ xác suất vị trí ở t > 0 là p(r,t) = (4πDt)^(−d/2) exp(−|r−r₀|²/(4Dt)). Tích phân bằng 1. Histogram bán kính cần hệ số diện tích/vỏ cầu thích hợp. Phân biệt phân bố một tọa độ, mật độ vị trí và phân bố độ dài bước nhảy.
- Với vận tốc trôi b và D hằng, dùng phương trình Fokker–Planck ∂p/∂t = −∇·(bp) + D∇²p. So nghiệm lưới, nghiệm giải tích và histogram Monte Carlo trên cùng điều kiện biên. Định lượng phần đuôi ngoài miền khi so với nghiệm vô hạn. Với thay đổi D giữa hai pha, nêu điều kiện liên tục thông lượng, điều kiện phân bố tại mặt phân cách và cách kiểm tra cân bằng trước khi diễn giải.

Cho thay D, τ, số hạt, độ chính xác định vị và thời gian phơi sáng. Giải thích sự khác biệt giữa MSD theo quần thể và MSD theo thời gian. So sánh Brown tự do, drift, giới hạn không gian, fBM hoặc hai trạng thái bằng quỹ đạo giữ lại. Tính sai số bằng đơn vị độc lập thích hợp. Tách quỹ đạo **phân tử trong giọt** khỏi quỹ đạo **tâm giọt** trong bài toán va chạm và hợp giọt.

### 5.2. Nhiệt động học và hình thành condensate

Bắt đầu từ hai thành phần với phần thể tích φ và năng lượng trộn Flory–Huggins. Vẽ đồ thị năng lượng, tiếp tuyến chung cho binodal, điều kiện đạo hàm bậc hai bằng 0 cho spinodal và phần thể tích bằng quy tắc đòn bẩy. Dùng Cahn–Hilliard để mô phỏng trường thành phần bảo toàn. Dùng F[φ] = ∫[f(φ)+(κ/2)|∇φ|²]dV, μ = f′(φ)−κ∇²φ, ∂φ/∂t = ∇·(M∇μ). Khai báo hệ đơn vị hoặc dùng dạng vô thứ nguyên. Hiển thị bản đồ φ, phần thể tích, bán kính miền, tổng khối lượng và năng lượng theo thời gian. Đối chiếu nghiệm đồng nhất bền, tách miền trong vùng spinodal và hội tụ khi giảm bước thời gian/ô lưới. Khi hệ kín, thụ động, M và κ dương, kiểm tra bảo toàn khối lượng và xu hướng giảm của năng lượng với dung sai số phù hợp. Nhiễu ban đầu có seed.

Đối với dữ liệu ảnh, ước lượng nồng độ cùng tồn tại và hệ số phân bố K = c_dense/c_dilute khi có hiệu chuẩn. Nếu chỉ có intensity, báo tỷ số intensity đã hiệu chỉnh nền và kiểm tra bão hòa detector. Xem xét hai giải thích cho sự tăng kích thước trung bình. Theo dõi khi hai giọt tiếp xúc rồi hợp nhất, hoặc giọt nhỏ co lại khi giọt lớn tăng kích thước. Cần thông tin theo thời gian để phân biệt. Mô hình trường không có thủy động lực chỉ mô tả những quá trình nằm trong phương trình của nó. [Ví dụ số Cahn–Hilliard](https://docs.fenicsproject.org/dolfinx/main/python/demos/demo_cahn-hilliard.html)

### 5.3. Biogenesis và hóa sinh tế bào

Câu hỏi trọng tâm là **sự hình thành hạch nhân liên hệ thế nào với phiên mã rRNA và sinh tổng hợp ribosome?** Dùng [Berry và cộng sự](https://doi.org/10.1073/pnas.1509317112) cho động học lắp ráp và [Feric và cộng sự](https://doi.org/10.1016/j.cell.2016.04.047) cho tổ chức đa pha. Ghi đúng loài, giai đoạn, loại mẫu, dấu ấn và phương pháp mỗi công trình. Khi dữ liệu cho phép, đo diện tích hạch nhân, kích thước theo thời gian, tỷ số phân bố dấu ấn và độ chồng lấp xuyên tâm giữa các lớp. So sánh mô hình bảo toàn thụ động với mô hình có nguồn cục bộ đại diện cho phiên mã. Kiểm tra cân bằng khối lượng kể cả nguồn và dòng ra. Kiểm tra nếu hai mô hình đều giải thích được ảnh. Số ribosome sinh ra trong một đơn vị thời gian đòi hỏi phép đo thông lượng riêng.

Bản đồ hóa sinh nối protein–RNA, multivalency, vùng mất trật tự nội tại (IDR), hydrat hóa, tương tác điện tích, pH, post-translational modifications, ATP và chaperone với **tín hiệu cụ thể** của từng nghiên cứu. Dùng nucleolus, stress granules hoặc condensate phiên mã như các hệ sinh học riêng. Với các nghiên cứu về protein bệnh lý, nội dung thực hành tập trung vào phân tích dữ liệu lưu trữ, hình ảnh và cấu trúc công bố. Dùng hệ polymer hoặc tracer trơ cho bài toán tham số mô phỏng tổng quát.

### 5.4. Động học, quang học và cấu trúc

- **FRAP.** Đánh dấu vùng tẩy, vùng tham chiếu, nền, pre-bleach, post-bleach và độ trễ khung hình. Với Fpre, F0 và F∞ trên cùng thang đã hiệu chỉnh, phần linh động M = (F∞−F0)/(Fpre−F0). t½ là thời gian đạt nửa biên độ phục hồi. Mô hình mũ đơn là baseline mô tả. Muốn suy D cần mô hình hình học vết tẩy, biên giọt, khuếch tán và trao đổi thích hợp. Nếu M ra ngoài khoảng vật lý, giữ giá trị và cờ kiểm tra nền, nhiễu hoặc thiếu plateau. [Taylor và cộng sự](https://doi.org/10.1016/j.bpj.2019.08.030)
- **Tạo ảnh và kiểm chứng phân đoạn.** Tạo phantom giọt có bán kính biết trước. Mô phỏng pixel hóa, PSF, photon Poisson và nhiễu đọc. So với mặt nạ chuẩn bằng Dice/IoU, sai lệch bán kính, tỷ lệ gộp/tách nhầm theo kích thước và SNR. Với ảnh thật, ghi kích thước pixel, z-step, thời gian, bão hòa và nền. Đánh dấu giọt cắt bởi mép ảnh. Tách đường đo thành phần 2D với suy luận kích thước 3D.
- **Chỉ báo cấu dạng.** Với smFRET, đối chiếu E = 1/[1+(r/R₀)^6] theo giả định một cặp nhãn với R₀ xác định. Hiển thị phân bố và nêu ảnh hưởng của linkers, hướng lưỡng cực, bleed-through và trung bình phi tuyến. Với FCS, ghi thể tích hội tụ, mô hình tương quan và hiệu chuẩn. Với thuốc nhuộm thioflavin và rotor, tách sự thay đổi lượng chất, mức gắn và môi trường đầu dò. Với dữ liệu thích hợp, thử fit mô tả thời gian trễ, độ dốc, plateau và bất định. Đường sigmoid có thể phù hợp với nhiều cơ chế.
- **Cấu trúc cryo-EM.** Mở [PDB 8AWT](https://www.rcsb.org/structure/8AWT), [EMD-15696](https://www.ebi.ac.uk/emdb/EMD-15696) và [bài gốc Wilkinson](https://doi.org/10.1016/j.cell.2023.11.025). Mapping trên trang phải giữ đúng polymorph, thời điểm, chain, residue, độ phân giải và vùng chưa dựng. Chọn một khoảng cách hoặc kích thước hình học được định nghĩa rõ và tính bằng trình đọc mmCIF độc lập. Giá trị đó là phép đo lại trên mô hình tinh chỉnh. Chọn lớp bản đồ mật độ/contour nếu dữ liệu và trình xem hỗ trợ. Với hoạt ảnh giữa cấu trúc ở các thời điểm, chỉ hiển thị đổi mẫu hoặc phép nội suy có ghi nhãn. Dùng preview nhỏ và liên kết dữ liệu EM kích thước lớn.

### 5.5. DFT và ý nghĩa của chữ “mật độ”

Trong giao diện, đặt cạnh nhau ba đại lượng với đơn vị và phép chuẩn hóa. **p(r,t)** là mật độ xác suất vị trí tracer, tích phân bằng 1. **φ(r,t)** là phần thể tích cục bộ của một thành phần. **n(r)** trong *Kohn–Sham density functional theory* là mật độ electron ở hình học hạt nhân đã cho, tích phân bằng số electron. Ở mỗi đồ thị ghi rõ trục nào là thời gian và trục nào là tọa độ. Nếu bổ sung DFT cổ điển của chất lưu, giải thích đó là một mô hình riêng dùng trường mật độ hạt.

Tạo một ví dụ hóa lượng tử nhỏ chạy CPU bằng [PySCF](https://pyscf.org/user/dft.html). Dùng phân tử nước trung hòa, singlet, hình học ghi rõ bằng Å. Chạy RKS/PBE, một bộ cơ sở xác định như def2-SVP và hai mức lưới. Xuất năng lượng tổng, trạng thái hội tụ SCF, ước lượng ∫n(r)d³r bằng quadrature, sai khác so với 10 electron, ảnh mặt cắt mật độ hoặc lưới thể tích nhỏ. Nếu hiển thị isosurface, ghi mức isovalue và đơn vị electron/bohr³. Lưu input, phiên bản, basis, charge, spin theo quy ước của phần mềm và giá trị hội tụ. Với file cube bị cắt miền, báo sai số tích phân riêng so với quadrature toàn miền. Trình duyệt có thể mở kết quả đã tính sẵn và lệnh tái chạy trên CPU.

Phần mở rộng hóa sinh là minh họa tương tác với nước qua một dimer có hình học và chuẩn tham chiếu công khai. Nếu báo năng lượng tương tác, định nghĩa ΔE = E_AB−E_A−E_B ở cùng hình học monomer và nêu ảnh hưởng basis set superposition error, phân tán và dung môi. Dữ liệu này minh họa tương tác mức phân tử. Biên pha, độ nhớt, pH, phổ đầu dò và động học của giọt đều cần mô hình trung gian cùng dữ liệu hiệu chuẩn riêng. Mọi liên kết giữa thang electron và ảnh µm phải nêu biến nào được truyền, lấy từ đâu và kiểm tra trên hệ độc lập nào.

### 5.6. Bản đồ vi môi trường và cơ học giọt

Chọn từng phép đo theo dữ liệu hiệu chuẩn thực sự có sẵn, rồi chỉ rõ tham số nào nhận dạng được từ mỗi đồ thị.

| Phép đo | Cách phân tích và kiểm tra |
|---|---|
| Phasor quang phổ hoặc lifetime | Với phổ nền đã trừ và Iⱼ ≥ 0, tính g = ΣIⱼ cosθⱼ/ΣIⱼ và s = ΣIⱼ sinθⱼ/ΣIⱼ, θⱼ theo trục phổ đã khai báo. Với FLIM dùng trục thời gian, tần số điều biến và hiệu chỉnh đáp ứng thiết bị riêng. Kiểm tra hỗn hợp của hai phổ chuẩn nằm trên đoạn nối hai phasor khi dùng trọng số cường độ tích phân. Lập bản đồ pixel và thống kê theo giọt. Đổi sang độ phân cực hay hằng số điện môi cần đường chuẩn của đúng đầu dò. [Ref. 69 trong danh mục](LLPS_155_References.csv) |
| pH và thành phần theo bán kính | Vẽ tỷ số hai kênh sau khi trừ nền, chỉ chuyển sang pH trong miền chuẩn với đúng điều kiện đầu dò. Với mỗi giọt, lấy trung vị theo vành đồng tâm r/R và kiểm tra ảnh hưởng của PSF gần biên. Trả lại tỷ số quan sát khi ngoại suy. Đối chiếu refs. 147–149. |
| Đàn nhớt và sức căng bề mặt | Nếu có dữ liệu đáp ứng theo tần số, đối chiếu G′(ω) và G″(ω) với mô hình Maxwell một thời gian thư giãn. Ở điểm giao của mô hình, ωτ = 1, với ω tính bằng rad/s. Kiểm chứng khâu fit trên dữ liệu tổng hợp có τ biết trước rồi áp dụng cho dữ liệu lưu trữ. Động học hồi tròn sau hợp giọt có thể ràng buộc tỷ số độ nhớt/sức căng khi chấp nhận mô hình hình học đã nêu. Định lượng hai giá trị riêng biệt cần phép đo hay chuẩn bổ sung. Đối chiếu refs. 140–146. |
| Tầm bao phủ của đầu dò | So cùng một trường nhìn ở hai kênh, một chuẩn nền và một đối chứng hoán đổi kênh khi dữ liệu cho phép. Báo độ nhạy của kết luận khi thay ROI, cách trừ nền và ngưỡng bão hòa. Xuất bảng theo giọt hoặc tế bào để người dùng thấy số đơn vị độc lập. |

## 6. Tích hợp với code thật trong repo

Mốc đối chiếu ban đầu là `55ec68491b503701fb83249bad67d8b7794dfcf2`. Đọc `AGENTS.md`, `.aiignore`, `docs/ARCHITECTURE.md` và commit hiện tại. Kiểm tra symbol/export thực tế trước khi sửa. Dùng các điểm nối sau.

| Thành phần có sẵn | Việc triển khai |
|---|---|
| `studio/transport-engine.js`, `transport-workbench.js`, `test-transport.cjs` | Tận dụng Brown 3D, nhiễu camera, phân bố độ dời, MSD và FRAP ảo. Viết bộ chuyển đổi cho dữ liệu thật và test cách hiển thị đơn vị khi đổi 2D/3D. |
| `studio/structure.html`, `linked.html`, `mol3d-engine.js`, `molecular.html` | Dùng trình xem thích hợp theo loại dữ liệu. Kiểm tra hỗ trợ nguyên tử/chuỗi và thể tích thực tế. Ảnh cường độ, bản đồ cryo-EM và mật độ electron cần nhãn và đơn vị tương ứng. |
| `studio/evidence-records.js`, `workspace.html` | Gói hiện có nhận `kind=measured` hoặc `simulated`, một giá trị số hữu hạn và `details`. Lưu DOI, panel, loại đầu vào, mức suy luận, model, seed, checksum và `comparisonKey` vào `details` phù hợp. Đối với kết quả fit/digitized, hiển thị nguồn dẫn xuất ngay cạnh giá trị. Một kết quả fit phải định danh là ước lượng từ phép đo. Giữ thẻ định tính hoặc dữ liệu bị chặn trong danh mục nghiên cứu, tránh tạo giá trị 0 thay thế. Không lưu volume hay ảnh lớn vào localStorage. |
| `studio/studio-manifest.json`, `studio-nav.js`, `studio-ui.*`, `studio-prefs.*`, `methods.html` | Nối điểm vào từ trang chính và Transport. Mỗi biểu đồ có đường về dữ liệu, phương pháp và trạng thái chứng cứ. Hỗ trợ bàn phím, reduced motion, bảng số có thể đọc bằng trình đọc màn hình và nhãn ngoài màu sắc. |
| `scripts/build_site.py`, `evidence/`, `.github/workflows/deploy-pages.yml` | Giữ app tĩnh và mở được trong gói offline theo quy ước repo. Tính toán nặng chạy offline qua Python. Kiểm tra asset mới thực sự có trong thư mục build và ZIP, đường dẫn hoạt động từ GitHub Pages có tiền tố repo. |

Đề xuất một trang `studio/condensates.html` làm điểm vào nếu repo hiện tại chưa có chức năng tương đương. Trên màn hình đầu cho chọn nghiên cứu, panel và chế độ dữ liệu. Song song hiển thị dữ liệu quan sát với mô hình phù hợp. Bên dưới có bảng số, residual, giả định và hành động “Save evidence” / “Export CSV”. Trong gói evidence, đối chiếu chéo đo–mô phỏng tại trang phân tích. Khi so hai run trong Workspace, giữ quy tắc tương thích cũ và dùng khóa so sánh bao gồm hình học, thứ nguyên, đơn vị, xử lý và đại lượng. Có thể triển khai quy trình FRAP trước mà vẫn dùng cùng giao diện cho các mô hình tiếp theo.

## 7. Thứ tự bàn giao và nghiệm thu

| Mốc | Điều kiện bàn giao |
|---|---|
| A · Danh mục | 155/155 mã gốc duy nhất, mỗi tiểu mục và panel có trạng thái, mỗi dữ liệu ngoài danh mục có nhãn mở rộng, quyền sử dụng và phiên bản. Báo số lượng theo từng trạng thái. |
| B · Một kết quả thực nghiệm | Từ Fig. 2b của Kanaan hoặc một trường hợp có dữ liệu rõ ràng, truy được từ DOI → file/sheet → parser → bảng → đồ thị → export. So giá trị UI/export với phép tính độc lập. Lưu sai khác, đơn vị, mức làm tròn và giới hạn của dữ liệu. |
| C · Brown, xác suất, FRAP và phase field | Ít nhất một bài kiểm tra độc lập cho từng mô hình. Với Brown tự do có thể dùng 4.096 hạt độc lập, seed cố định, một thời điểm cuối và số chiều d. Sai số chuẩn tương đối giải tích của ensemble MSD là √[2/(dN)]. Đặt trước dung sai theo sai số lấy mẫu, ví dụ 4 lần sai số chuẩn. Tắt nhiễu và blur cho bài kiểm tra này. Với FRAP dùng fixture có Fpre=1, F0=0,2 và F∞=0,8 để đối chiếu M=0,75. Với Cahn–Hilliard kiểm tra khối lượng, năng lượng và tinh lưới. |
| D · Biogenesis, ảnh và DFT | Có ít nhất một phép đo hoặc so sánh lấy từ bài gốc về hạch nhân, một phép đo cấu trúc được kiểm tra độc lập và một phép tính DFT đã chạy. Nếu DFT đang chờ, ghi lý do và để hạng mục đó mở. Kết quả mô hình điện tử phải đạt kiểm tra chuẩn hóa, SCF và độ nhạy theo lưới. Ghi rõ từng phần đạt. |
| E · Chất lượng phần mềm | Theo các lệnh kiểm thử trong `AGENTS.md`. Thêm regression cho dữ liệu thiếu, track 2D, hình không có scale, ROI tẩy lỗi, chuỗi thiếu plateau, record cũ và round-trip CSV. Build bằng `python scripts/build_site.py --out _site`. Chạy `node scripts/verify_live_chrome.cjs --studio-dir _site` và kiểm tra luồng chọn → vẽ → lưu → xuất trên trang mới. Báo chính xác lệnh và kết quả. |

Với phép fit, ghi hàm mục tiêu, trọng số, giả định nhiễu, residual và tính nhận dạng. Chia dữ liệu theo thí nghiệm/tế bào độc lập khi kiểm định. Bootstrap theo cấp thực nghiệm thích hợp nếu đủ số mẫu. ML chỉ thêm khi có mục tiêu định lượng, baseline có thể vượt qua và tập kiểm tra giữ lại theo nghiên cứu hoặc batch. Đừng dùng các khung hình liên tiếp của cùng video làm cả train lẫn test.

Trả về commit, đường dẫn trang, danh mục nguồn, dữ liệu mẫu có thể phân phối, lệnh tái chạy, báo cáo so với bản gốc và danh sách mục còn thiếu. Bảng cuối có các cột “nghiên cứu/panel”, “đã đo hoặc tính gì”, “tệp và lệnh”, “kết quả tham chiếu”, “sai khác và đơn vị”, “độ chắc chắn”, “bước còn lại”. Nếu một kho nguồn tạm thời không truy cập được, ghi blocker cho đúng panel và tiếp tục phần độc lập. Chỉ đánh dấu module hoàn tất theo các kết quả thật đạt được.
