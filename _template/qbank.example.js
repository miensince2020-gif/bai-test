// STEPS: mã bước -> tên bước hiện trong kết quả "Bước nên ôn lại"
const STEPS={b1:"Bước 1 – ...",b2:"Bước 2 – ..."};
// Q: ngân hàng câu hỏi. Quy ước:
//  mc  (trắc nghiệm)      : o[0] LUÔN là đáp án đúng (máy tự xáo khi hiện)
//  sc  (tình huống)       : như mc + slip:{nhãn:giá trị} hiện như phiếu đơn
//  ord (sắp xếp thứ tự)   : o viết ĐÚNG thứ tự, máy tự xáo
//  img (nhìn ảnh chọn số) : img:"img/<key>.jpg" (ảnh có số 1-4), a = chỉ số đáp án (0 = số 1)
//  s = mã bước; e = giải thích hiện sau khi nộp
const Q=[
{id:"k1",t:"mc",s:"b1",q:"...?",o:["Đúng","Sai 1","Sai 2","Sai 3"],e:"..."},
{id:"s1",t:"sc",s:"b2",slip:{"Mã đơn":"mien-18001","Tình huống":"..."},q:"...?",o:["Đúng","Sai","Sai","Sai"],e:"..."},
{id:"o1",t:"ord",s:"b1",q:"Sắp xếp đúng thứ tự ...:",o:["Bước A","Bước B","Bước C"],e:"..."},
{id:"i1",t:"img",s:"b1",img:"img/order.jpg",q:"Bấm số mấy để ...?",a:1,e:"..."}
];
