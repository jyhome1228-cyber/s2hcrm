// Source-level regression tests. No Firebase access or production data.
// Run: node scripts/workflow-review.test.cjs
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const util = (file) => read(file).replace(/^export /gm, "");
const app = read("app.js").replace(/^import .*\n/gm, "").replace(/start\(\);\s*$/, "");
const nodes = new Map();
function node(selector) {
 if (nodes.has(selector)) return nodes.get(selector);
 const classes = new Set(selector === "#modal" || selector === "#seller-detail-modal" ? ["hidden"] : []);
 const el = {
  dataset: {}, scrollTop: 0, scrollLeft: 0, value: "", isConnected: true, disabled: false,
  classList: { add(...names) { names.forEach(n=>classes.add(n)); }, remove(...names) { names.forEach(n=>classes.delete(n)); }, contains(n) { return classes.has(n); }, toggle(n, force) { if (force ?? !classes.has(n)) classes.add(n); else classes.delete(n); } },
  addEventListener() {}, setAttribute() {}, removeAttribute() {}, remove() {}, reset() {}, focus() {},
  querySelector(s) { return node(selector + " " + s); }, querySelectorAll() { return []; },
  getClientRects() { return [{}]; },
  set innerHTML(value) { this._html = value; this.firstElementChild = {}; }, get innerHTML() { return this._html || ""; },
 };
 nodes.set(selector, el); return el;
}
const document = { querySelector: node, querySelectorAll: () => [], getElementById: id => node("#"+id), addEventListener() {}, body: node("body"), activeElement: node("active") };
const sandbox = { console, process, assert, document, window: { addEventListener() {}, location: { hash: "" }, confirm: () => true },
 Intl, Date, Map, Set, URL, setInterval() {}, setTimeout() {}, clearTimeout() {}, requestAnimationFrame: f => f() };
vm.createContext(sandbox);
const checks = `
(async()=>{
 const today=todayLocal(),future=datePlus(today,1),past=datePlus(today,-4),month=today.slice(0,7);
 state.user={uid:"qa",email:"heecheol87@s2hcorp.com"};state.staff={name:"QA",role:"admin"};
 state.sellers=[{id:"s1",name:"테스트 셀러",instagramId:"sample.shop",contact:"010-1234-5678",cycleDays:30}];
 state.products=[{id:"p1",standardName:"테스트 상품",active:true}];
 const common={sellerId:"s1",sellerName:"테스트 셀러",product:"테스트 상품",productId:"p1"};
 const buy={...common,id:"b1",startDate:today,endDate:datePlus(today,3),status:"진행중",event:"테스트 이벤트"};
 const upcoming={...common,id:"b2",startDate:future,endDate:datePlus(future,3),status:"예정"};
 const canceled={...common,id:"b3",startDate:today,endDate:future,status:"취소",event:"취소한 이벤트"};
 const completed={...common,id:"b4",startDate:past,endDate:datePlus(past,2),status:"완료"};
 state.buys=[buy,upcoming,canceled,completed];
 state.selectedMonth=month;state.calendarSelectedDate=today;state.dashboardPanelMode="date";
 assert(searchMatches("테스트셀러",["테스트 셀러"]));
 assert(searchMatches("01012345678",["010-1234-5678"]));
 assert(searchMatches("@sample.shop",["sample.shop"]));
 assert(searchMatches("테스트 상품",["테스트","상품"]));
 assert(!searchMatches("없는 셀러",["테스트 셀러","010-1234-5678"]));
 assert(calendarRegistrationDate()===today);
 let html=dashboard();
 assert(html.includes('data-calendar-date="'+today+'"')&&html.includes('data-calendar-add="'+today+'"'));
 assert(html.includes('data-event-complete="b1"')&&!html.includes('data-event-complete="b3"'));
 let write;
 globalThis.serverTimestamp=()=>null;
 auditedWrite=async (...args)=>{write=args;};
 render=()=>{};
 await completeEventNotice("b1",{});
 assert(write[0]==="groupbuys"&&write[1]==="b1"&&write[4]==="이벤트 공지 완료");
 assert(!("event" in write[2])&&!("status" in write[2])&&!("deleted" in write[2]));
 assert(!isEventNoticeOpen(state.buys[0]));
 html=dashboard();
 assert(!html.includes('data-event-complete="b1"')&&html.includes('data-event-reopen="b1"'));
 assert(html.includes("완료한 공지 1건"));
 assert(isEventNoticeOpen({...state.buys[0],event:"수정된 이벤트"}));
 await completeEventNotice("b1",{},true);
 assert(write[4]==="이벤트 공지 재표시"&&write[2].eventNoticeCompletedKey===null);
 assert(isEventNoticeOpen(state.buys[0])&&state.buys[0].event===buy.event);
 auditedWrite=async()=>{throw new Error("permission denied");};
 await completeEventNotice("b1",{});
 assert(isEventNoticeOpen(state.buys[0])&&!pendingEventCompletions.has("b1"));
 assert(document.querySelector("#toast").textContent.includes("실패"));
 state.page="schedule";state.scheduleView="calendar";state.scheduleStatusFilter="all";
 html=schedulePage();
 assert(html.includes('data-calendar-date="'+today+'"')&&html.includes('cal-date-register'));
 assert(html.includes('schedule-day-panel')&&html.includes('data-id="b1"'));
 state.scheduleStatusFilter="canceled";
 html=schedulePage();
 assert(html.includes('data-id="b3"')&&!html.includes('data-id="b1"'));
 state.scheduleStatusFilter="all";state.scheduleView="list";
 assert(schedulePage().includes("간편 목록"));
 state.scheduleView="detail";assert(schedulePage().includes("상세 대장"));
 state.page="dashboard";state.calendarMode="week";state.weekStart=weekStartFor(today);
 assert(calendarSelection()===today);state.calendarMode="month";
 state.selectedSellerId="s1";
 html=sellerDetailPage();
 assert(html.includes("전체 공구")&&html.includes("4건")&&html.includes("취소")&&html.includes("기간 기준 집계"));
 assert(html.includes("등록 상태"));
 state.auditLogs=Array.from({length:81},(_,i)=>({auditKind:i===0?"sellers":"groupbuys",auditTarget:"QA "+i,actorName:"QA",auditAction:"수정",memo:"test"}));
 state.auditKind="all";state.auditSearch="";
 html=auditPage();assert(html.includes("1 / 3")&&html.includes("변경 이력 · 81건"));
 state.auditKind="sellers";html=auditPage();assert(html.includes("조회 1 / 81건"));
 state.user={uid:"ordinary",email:"other@example.com"};assert(auditPage().includes("접근 제한"));
 state.user={uid:"qa",email:"heecheol87@s2hcorp.com"};
 // Nested normal modal → child → parent, plus temporary hide without popping.
 openModal("부모","<p>부모</p>",async()=>{});
 modalChild(()=>openModal("자식","<p>자식</p>",async()=>{}),()=>openModal("부모","<p>부모</p>",async()=>{}));
 assert(modalBackStack.length===1&&document.querySelector("#modal-title").textContent==="자식");
 closeModal(false,false);assert(modalBackStack.length===1);
 openModal("자식","<p>자식</p>",async()=>{});closeModal();
 assert(modalBackStack.length===0&&document.querySelector("#modal-title").textContent==="부모");
 closeModal();
 let returned=0;
 openSellerPopup("s1",()=>returned++);
 openSellerChild(()=>openModal("연락 기록","<p>연락 기록</p>",async()=>{}));
 assert(currentSellerPopupId===null&&modalBackStack.length===1);
 closeModal();
 assert(currentSellerPopupId==="s1"&&modalBackStack.length===0);
 closeSellerPopup();
 assert(returned===1);
 // Smoke render remaining workspace HTML with mock data.
 state.productView="list";assert(productWorkspacePage().includes("브랜드 목록"));
 state.productView="insights";assert(productWorkspacePage().includes("상품별 공구 현황"));
 state.productView="audit";assert(productWorkspacePage().includes("유사 상품 검토"));
 assert(sellersPage().includes("셀러 목록"));
 assert(reminderPage().includes("미처리 알림"));
 const originalReminders=reminders;
 reminders=()=>Array.from({length:81},(_,i)=>({seller:{id:"r"+i,name:"연락 테스트 "+i},buy:{product:"상품",endDate:past},due:i===0?today:past,overdue:i===0?0:4}));
 state.reminderSearch="";state.reminderFilter="all";state.reminderPage=1;
 html=reminderPage();assert(html.includes("1 / 3")&&html.includes("1–40 / 81건"));
 state.reminderFilter="today";html=reminderPage();assert(html.includes("1–1 / 1건"));
 state.reminderFilter="all";state.reminderSearch="연락 테스트 80";html=reminderPage();assert(html.includes("1–1 / 1건"));
 reminders=originalReminders;
 assert(activityPage().includes("활동 기록"));
 assert(importerPage().includes("백업"));
 console.log("PASS: search, calendar and filters, event completion/reopening/error handling, seller count and nested navigation, audit permission/filter/pagination, workspace render smoke.");
})().catch(error=>{console.error(error);process.exitCode=1});
`;
vm.runInContext(util("normalization.js")+"\n"+util("preflight-utils.js")+"\n"+app+"\n"+checks,sandbox,{filename:"crm-workflow-test"});
