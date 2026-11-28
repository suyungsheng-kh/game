import { MissionDefinition } from '../types/game';

export const MISSIONS_L01: MissionDefinition[] = [
  /* ==========================================================================
   * M01 虛擬邊界與保密誓約 (1-1, p.138-139)
   * ========================================================================== */
  {
    id: 'M01',
    type: 'MAIN',
    chapter: 'L01',
    sectionCode: '1-1',
    title: '虛擬邊界與保密誓約',
    subtitle: '區辨內在倫理自律與外在 TANet 規範他律，並守護校務系統個資機密！',
    bookPages: '課本 p.138–139',
    estimatedMinutes: 10,
    panelMode: 'COURTROOM',
    briefing: [
      {
        speakerId: 'commander_lin',
        speakerName: '林嵐 總指揮官',
        speakerTitle: '資安特勤局局長',
        expression: 'serious',
        text: '歡迎加入資安特勤局！資訊世界跨國界、跨文化又跨世代，光靠技術不夠，還必須仰賴「內在倫理自律」與「外在具體規範」。',
      },
      {
        speakerId: 'admin_chen',
        speakerName: '陳老師',
        speakerTitle: '學校系統管理員',
        expression: 'nervous',
        text: '長官！剛才有位同學跑來資訊室，拜託我幫他偷看十班王小美的期末考成績……請探員協助我依據職業倫理做出處置！',
      },
    ],
    steps: [
      {
        kind: 'matrix-sort',
        title: 'Step 1：內在倫理自律 vs 外在資訊倫理規範（他律）',
        instruction: '請將下列 6 張行為與制度卡，精準分流至「內在倫理（自律）」或「資訊倫理規範（外在他律）」！',
        handbookTab: 'ethics',
        categories: [
          {
            id: 'inner_ethic',
            title: '🌱 倫理（內在自律良知）',
            subtitle: '受長輩教導與文化薰陶內化的是非善惡價值觀',
            accent: 'emerald',
          },
          {
            id: 'outer_rule',
            title: '📜 資訊倫理規範（外在他律規則）',
            subtitle: '主管機關或網站訂定之具體使用規則與限制',
            accent: 'cyan',
          },
        ],
        cards: [
          {
            id: 'c1',
            label: '教育部制訂《臺灣學術網路（TANet）管理規範》',
            correctCategoryId: 'outer_rule',
          },
          {
            id: 'c2',
            label: '沒有人看見時，仍憑良知不偷看同學未鎖定的訊息',
            correctCategoryId: 'inner_ethic',
          },
          {
            id: 'c3',
            label: '入口網站明訂違規洗版者將予以警告或停權限制',
            correctCategoryId: 'outer_rule',
          },
          {
            id: 'c4',
            label: '從小養成尊重他人創作、不願抄襲欺騙師長的道德感',
            correctCategoryId: 'inner_ethic',
          },
          {
            id: 'c5',
            label: '學校系統管理員簽署之《個資保密切結書》條款',
            correctCategoryId: 'outer_rule',
          },
          {
            id: 'c6',
            label: '發自內心體諒網友感受、不願惡言傷人的善惡準則',
            correctCategoryId: 'inner_ethic',
          },
        ],
        wrongTag: '自律倫理與他律規範混淆',
        hint: '「倫理」是內化在心中的是非價值觀（自律）；而 TANet 管理規範、網站停權規定與切結書條款屬於具體明訂的「外在規範（他律）」。',
      },
      {
        kind: 'court-verdict',
        title: 'Step 2：搜查庭裁決 — 王小美期末成績查詢事件',
        instruction: '面對學生要求查閱他人成績，請點選問題證言並從證物袋出示正確的「職業倫理規範」駁回請求！',
        handbookTab: 'ethics',
        cases: [
          {
            id: 'm01_case1',
            caseTitle: '校務系統管理室調閱請求案',
            suspectId: 'student_boy',
            suspectName: '阿凱同學',
            suspectRole: '八年級學生',
            initialExpression: 'confident',
            sceneSummary: '下課時間，阿凱走進資訊組辦公室向具備全校資料庫權限的陳老師提出請求（課本 p.139 圖 1-2）。',
            requireStatementPick: true,
            statements: [
              { id: 's1', text: '老師您好，剛剛資訊課的電腦滑鼠有點卡卡的，我已經登記報修了。' },
              {
                id: 's2',
                text: '對了老師，您有系統管理員權限，可以順便幫我查一下十班「王小美」的期末成績嗎？我保證不跟別人說！',
                isContradiction: true,
              },
              { id: 's3', text: '謝謝老師，那我先回教室準備下一節課囉！' },
            ],
            promptQuestion: '請出示資訊從業人員應遵守的準則駁回此請求：',
            evidenceOptions: [
              {
                id: 'ev_prof',
                code: '職業倫理 p.139',
                title: '資訊從業人員個資保密責任與保密切結書',
                summary: '系統管理員雖有權限存取全校師生個資，但負有保密責任並簽署切結書，不得公開他人成績，應請他自行詢問本人。',
                badge: '課本核心準則',
              },
              {
                id: 'ev_share',
                code: '錯誤作法 A',
                title: '口頭約定不外傳即可私下顯示螢幕',
                summary: '只要學生保證不說出去，管理員給他看一眼不算公開。',
              },
              {
                id: 'ev_tanet',
                code: '錯誤作法 B',
                title: '僅公布王小美的全校排名不給看分數',
                summary: '折衷提供排名資料即不違反職業倫理。',
              },
              {
                id: 'ev_fee',
                code: '錯誤作法 C',
                title: '請班長簽名同意即可代查別班成績',
                summary: '透過學生幹部授權即可突破系統管理員保密義務。',
              },
            ],
            correctEvidenceId: 'ev_prof',
            stampLabel: '依法保密・駁回請求',
            stampTone: 'emerald',
            wrongTag: '資訊從業人員職業倫理保密義務',
            hint: '課本 p.139：學校系統管理員權限較大，負有保護全校師生個資的職業倫理責任（甚至簽署保密切結書），絕不可私下透露王小美成績！',
            rebuttalQuote: '陳老師堅定回應：「抱歉，這些資料是不能公開的！你認識她的話就去問問本人，看她要不要告訴你囉！」',
          },
        ],
      },
    ],
    review: {
      bookPages: '課本 p.138–139',
      coreTitle: '倫理（自律）、資訊倫理規範（他律）與職業倫理',
      bulletPoints: [
        '倫理（ethic）：內在自律的是非善惡價值觀；資訊倫理規範：外在他律規則（如教育部 TANet《臺灣學術網路管理規範》）。',
        '資訊從業人員（如學校系統管理員）擁有較大系統權限，因此負有更重的「職業／專業倫理」個資保密責任，常須簽署保密切結書。',
      ],
      keyTermHighlight: '維繫資訊社會秩序，必須兼具「內在自律的良知」與「外在他律的規範」！',
    },
  },

  /* ==========================================================================
   * M02 群組風暴調解員 (1-2, p.140-141)
   * ========================================================================== */
  {
    id: 'M02',
    type: 'MAIN',
    chapter: 'L01',
    sectionCode: '1-2',
    title: '群組風暴調解員',
    subtitle: '運用網路禮儀（Netiquette）三大原則化解專題群組衝突，並完成正式電子郵件署名！',
    bookPages: '課本 p.140–141',
    estimatedMinutes: 10,
    panelMode: 'COURTROOM',
    briefing: [
      {
        speakerId: 'commander_lin',
        speakerName: '林嵐 總指揮官',
        speakerTitle: '資安特勤局局長',
        expression: 'serious',
        text: '網路禮儀（Netiquette = net + etiquette）是數位公民最重要的日常準則。群組如同公共場所，發言與轉傳都必須謹慎！',
      },
      {
        speakerId: 'liru',
        speakerName: '麗茹',
        speakerTitle: '專題小組成員',
        expression: 'nervous',
        text: '糟了……剛剛在《資訊專題報告群組》裡我跟大智吵起來，還有人亂貼私訊截圖跟奇怪連結，請探員幫我們調解！',
      },
    ],
    steps: [
      {
        kind: 'chat-inspector',
        title: 'Step 1：模擬群組稽核 — 揪出 3 處違反網路禮儀的訊息',
        instruction: '請在《資訊專題報告群組》中圈選 3 則違規發言並指定正確修正作法（注意：切勿誤標正常的友善訊息）！',
        roomTitle: '資訊專題報告群組 (4)',
        messages: [
          {
            id: 'msg1',
            sender: '麗茹',
            avatarId: 'liru',
            time: '上午 09:48',
            content: '我的部分完成了！大智到現在還沒傳檔案，該不會還在打電動？真是傻眼！',
            isViolation: true,
            fixOptions: [
              { id: 'f1_ok', text: '群組如公共場所應保持禮貌，改以「私訊」溫和詢問大智進度、理性溝通' },
              { id: 'f1_bad', text: '直接在群組標註全班同學一起公審催交' },
            ],
            correctFixId: 'f1_ok',
          },
          {
            id: 'msg2',
            sender: '大智',
            avatarId: 'dazhi',
            time: '上午 09:49',
            content: '胡說什麼！我直接把妳昨天私下抱怨組長的私人聊天截圖貼到公開群組給大家看！',
            isViolation: true,
            fixOptions: [
              { id: 'f2_bad', text: '把對方的手機號碼跟身分證照片也一起貼出來反擊' },
              { id: 'f2_ok', text: '不隨意截圖或公開私人對話訊息，保護當事人隱私並理性道歉' },
            ],
            correctFixId: 'f2_ok',
          },
          {
            id: 'msg3',
            sender: '曉玲',
            avatarId: 'xiaohua',
            time: '上午 11:40',
            content: '大家先冷靜一下～中午討論完要不要一起去「義大利麵食坊」吃午餐？我查好 Google 地圖路線囉！',
            isViolation: false,
          },
          {
            id: 'msg4',
            sender: '阿凱',
            avatarId: 'student_boy',
            time: '上午 11:42',
            content: '剛收到陌生人傳來的「點擊領取免費遊戲點數 http://free-vip-gift.xyz」圖片連結，沒查證先轉發給全群組試試！',
            isViolation: true,
            fixOptions: [
              { id: 'f4_ok', text: '遇到不明或未經求證的圖片、訊息與連結，絕不任意轉發或公開散布' },
              { id: 'f4_bad', text: '先轉發到十個班級群組測試看看會不會中毒' },
            ],
            correctFixId: 'f4_ok',
          },
        ],
        wrongTag: '網路禮儀三大原則（私訊溝通／不公開私訊截圖／不轉發不明連結）',
        hint: '課本 p.140–141：麗茹公開嗆聲、大智公開私人截圖、阿凱轉發不明連結皆屬違規；曉玲禮貌邀約午餐則是正常互動（請勿圈選）！',
      },
      {
        kind: 'email-composer',
        title: 'Step 2：正式電子郵件組裝器 — 補齊明確主旨與署名',
        instruction: '專題小組和好後要寄正式郵件向資訊老師說明報告補交進度，請組裝符合課本 p.141 書信禮儀的完整郵件！',
        scenarioContext: '八年一班第三組組長麗茹代表小組寄信給陳老師報告專題檔案更新事宜。',
        recipientDisplay: 'chen.it@school.edu.tw（資訊科 陳老師）',
        subjectOptions: [
          { id: 'sub1', text: '嗨老師快看！！！', isCorrect: false },
          { id: 'sub2', text: '【801班第3組】資訊專題報告修正版檔案繳交說明', isCorrect: true },
          { id: 'sub3', text: '（無主旨）', isCorrect: false },
        ],
        bodyOptions: [
          {
            id: 'body1',
            text: '陳老師您好：我們是 801 班第 3 組，已完成資訊倫理專題簡報整合並上傳至作業區，敬請老師查收指教，謝謝老師！',
            isCorrect: true,
          },
          {
            id: 'body2',
            text: '檔案傳上去囉881～～你自己去雲端找一下ㄅXD',
            isCorrect: false,
          },
        ],
        signatureOptions: [
          { id: 'sig1', text: '（不署名直接寄出）', isCorrect: false },
          { id: 'sig2', text: '猜猜我是誰 敬上', isCorrect: false },
          { id: 'sig3', text: '801 班第 3 組組長 王麗茹 敬上', isCorrect: true },
        ],
        requirePreSendCheck: true,
        wrongTag: '正式電子郵件主旨與署名規範',
        hint: '課本 p.141：正式書信往返「主旨及內容要明確，且務必署名」，按下傳送鍵前一定要再次檢查！',
      },
    ],
    review: {
      bookPages: '課本 p.140–141',
      coreTitle: '網路禮儀（Netiquette）三大原則',
      bulletPoints: [
        '1. 建立友善與尊重的環境：群組如同公共場所，有不禮貌處盡量以「私訊」提醒、理性對話。',
        '2. 維護系統安全與個人隱私：不暴露私密照／身分證／機票／護照，不公開私人訊息截圖，不轉發未求證連結。',
        '3. 人際互動正確、簡潔與清楚表達：正式郵件主旨與內容要明確且「務必署名」，按下傳送鍵前務必檢查。',
      ],
      keyTermHighlight: 'Netiquette = net（網路）+ etiquette（禮儀）！',
    },
  },

  /* ==========================================================================
   * M03 PAPA 四大倫理審判 (1-3, p.142-145)
   * ========================================================================== */
  {
    id: 'M03',
    type: 'MAIN',
    chapter: 'L01',
    sectionCode: '1-3',
    title: 'PAPA 四大倫理審判',
    subtitle: '運用梅森（Mason）提出的 P-A-P-A 四大資訊倫理議題審理校園與生活真實案例！',
    bookPages: '課本 p.142–145',
    estimatedMinutes: 10,
    panelMode: 'COURTROOM',
    briefing: [
      {
        speakerId: 'commander_lin',
        speakerName: '林嵐 總指揮官',
        speakerTitle: '資安特勤局局長',
        expression: 'confident',
        text: '1986 年學者梅森（Mason）提出著名的「PAPA 理論」：隱私權（Privacy）、正確性（Accuracy）、所有權（Property）與資訊近用權（Accessibility）。',
      },
      {
        speakerId: 'judge_ai',
        speakerName: '智核 Judge-Core',
        speakerTitle: '特勤法規輔助 AI',
        expression: 'serious',
        text: '今日法庭共有四宗生活關鍵卷宗待審，請探員先完成 PAPA 四維度配對，再針對著作合理使用與隱私保護蓋章裁決！',
      },
    ],
    steps: [
      {
        kind: 'matrix-sort',
        title: 'Step 1：PAPA 四大資訊倫理維度精準歸納',
        instruction: '請將課本 p.142–145 的四宗代表案例與核心定義，歸入對應的 P / A / P / A 倫理閘門！',
        handbookTab: 'ethics',
        categories: [
          {
            id: 'privacy',
            title: 'P 隱私權（Privacy）',
            subtitle: '個人有權決定哪些資料保密或公開',
            accent: 'cyan',
          },
          {
            id: 'accuracy',
            title: 'A 正確性（Accuracy）',
            subtitle: '維護資訊精確真實，不散播未查證訊息',
            accent: 'amber',
          },
          {
            id: 'property',
            title: 'P 所有權（Property）',
            subtitle: '尊重著作權、專利權與營業秘密',
            accent: 'emerald',
          },
          {
            id: 'accessibility',
            title: 'A 資訊近用權（Accessibility）',
            subtitle: '人人皆有接近使用電腦與網路的權利',
            accent: 'violet',
          },
        ],
        cards: [
          {
            id: 'p1',
            label: '疫情指揮中心公布確診用「案＋數字」而不公布姓名地址',
            correctCategoryId: 'privacy',
          },
          {
            id: 'a1',
            label: '買口罩 App 因民眾輸錯手機號碼，導致單日七千多筆無法完成購買',
            correctCategoryId: 'accuracy',
          },
          {
            id: 'p2',
            label: '下載畫家作品時須確認創用 CC 授權範圍，避免侵害智慧財產',
            correctCategoryId: 'property',
          },
          {
            id: 'a2',
            label: '政府於全臺偏鄉設置一百多個「數位機會中心（DOC）」提供電腦與網路',
            correctCategoryId: 'accessibility',
          },
          {
            id: 'p3',
            label: '不在公共討論區指名道姓討論他人私事或偷看路人手機螢幕',
            correctCategoryId: 'privacy',
          },
          {
            id: 'a3',
            label: '切勿寄發或轉寄不實、可疑或未經查證的電子郵件與貼文',
            correctCategoryId: 'accuracy',
          },
        ],
        wrongTag: 'PAPA四大資訊倫理議題配對',
        hint: '記住口訣：疫情案號保護「P 隱私權」、口罩輸錯資料關乎「A 正確性」、畫作授權關乎「P 所有權」、偏鄉 DOC 電腦站實踐「A 資訊近用權」！',
      },
      {
        kind: 'court-verdict',
        title: 'Step 2：搜查庭連審 — 美術課畫作「合理使用 vs 非法轉傳」',
        instruction: '同樣是下載臺灣前輩畫家的畫作，以下兩種行為在著作權與所有權（Property）上的判定截然不同！',
        handbookTab: 'ethics',
        cases: [
          {
            id: 'm03_c1',
            caseTitle: '案件一：小華下載畫作存於家中電腦與家人欣賞',
            suspectId: 'xiaohua',
            suspectName: '小華',
            suspectRole: '八年級學生',
            initialExpression: 'nervous',
            sceneSummary: '上美術課介紹臺灣前輩畫家作品後，小華上網搜尋畫家其他畫作，下載儲存在自己電腦中與家人共同欣賞（課本 p.144）。',
            statements: [
              {
                id: 'st1',
                text: '我只是把畫作下載到自己家裡的電腦跟爸媽一起欣賞，沒有公開上傳也沒有拿去賣錢，這樣算違法嗎？',
              },
            ],
            promptQuestion: '請依據課本 p.144《P 所有權》案例做出判定：',
            evidenceOptions: [
              {
                id: 'ev_fair',
                code: '合理使用 p.144',
                title: '純供個人與家庭欣賞，屬於「合理使用」範圍',
                summary: '儲存在自己電腦中與家人欣賞並未侵害著作財產權，屬於合法的合理使用。',
                badge: '合法行為',
              },
              {
                id: 'ev_illegal',
                code: '錯誤判定',
                title: '只要下載圖片到電腦硬碟就構成刑事犯罪',
                summary: '不論用途一律違法。',
              },
            ],
            correctEvidenceId: 'ev_fair',
            stampLabel: '合理使用・合法',
            stampTone: 'emerald',
            wrongTag: '著作權個人家庭合理使用判斷',
            hint: '課本 p.144 明確指出：儲存在自己電腦中與家人欣賞，屬於「合理使用」範圍！',
            rebuttalQuote: '審判確認：僅供個人與家庭成員欣賞屬於《著作權法》合理使用，不構成侵權！',
          },
          {
            id: 'm03_c2',
            caseTitle: '案件二：未確認創用 CC 授權直接將畫作轉傳給多位同學',
            suspectId: 'dazhi',
            suspectName: '大智',
            suspectRole: '八年級學生',
            initialExpression: 'confident',
            sceneSummary: '大智覺得這些畫作很漂亮，在未確認該作品是否有適切「創用 CC」授權標示的情況下，直接把圖檔轉傳給全班同學分享（課本 p.144）。',
            statements: [
              {
                id: 'st2',
                text: '好東西就是要跟好朋友分享啊！雖然網站沒標創用 CC 授權，但我免費轉傳給同學又沒收錢，應該沒關係吧？',
              },
            ],
            promptQuestion: '請判定大智「無授權轉傳他人」之行為性質：',
            evidenceOptions: [
              {
                id: 'ev_prop_violate',
                code: 'P 所有權 p.144',
                title: '超出合理使用範圍，屬「非法利用」侵害所有權',
                summary: '若無適切「創用 CC」授權，擅自轉傳他人畫作已超出個人欣賞範圍，屬於非法利用行為！',
                badge: '侵權違規',
              },
              {
                id: 'ev_acc_ok',
                code: '錯誤判定',
                title: '只要沒有收費營利就可以無限轉傳任何受保護畫作',
                summary: '誤以為非營利就完全不受著作權限制。',
              },
            ],
            correctEvidenceId: 'ev_prop_violate',
            stampLabel: '侵害所有權・違規',
            stampTone: 'crimson',
            wrongTag: '無創用CC授權轉傳屬非法利用',
            hint: '課本 p.144：如無適切「創用 CC」授權，轉傳給他人即屬於非法利用行為！',
            rebuttalQuote: '舉證成立！未獲授權或創用 CC 許可而任意轉傳散布，已跨越合理使用紅線，違反 PAPA 中的「所有權（Property）」！',
          },
        ],
      },
    ],
    review: {
      bookPages: '課本 p.142–145',
      coreTitle: 'PAPA 資訊倫理四大議題（Mason, 1986）',
      bulletPoints: [
        'P 隱私權（Privacy）：個人決定資料公開與否（如確診公布「案＋數字」保護個資）。',
        'A 正確性（Accuracy）：維護資料精確與不轉傳假訊息（如買口罩 App 輸錯資料導致購買失敗）。',
        'P 所有權（Property）：尊重智財權（下載畫作家中欣賞屬合理使用；無創用 CC 授權轉傳他人屬非法利用）。',
        'A 資訊近用權（Accessibility）：縮短落差讓全民皆可使用資訊設備（如偏鄉設置數位機會中心 DOC）。',
      ],
      keyTermHighlight: '要維持資訊社會的和諧，倫理重於法律！',
    },
  },

  /* ==========================================================================
   * M04 數位包容與無障礙體驗 (1-4, p.146-150)
   * ========================================================================== */
  {
    id: 'M04',
    type: 'MAIN',
    chapter: 'L01',
    sectionCode: '1-4',
    title: '數位包容與無障礙體驗',
    subtitle: '掌握 SMART TAIWAN 2030 三大政策，並為不同障礙族群配置作業系統協助工具！',
    bookPages: '課本 p.146–150',
    estimatedMinutes: 10,
    panelMode: 'COURTROOM',
    briefing: [
      {
        speakerId: 'commander_lin',
        speakerName: '林嵐 總指揮官',
        speakerTitle: '資安特勤局局長',
        expression: 'confident',
        text: '過去縮短「數位落差（Digital Divide）」偏重募集二手電腦與拉網路線；現在網路普及後，已升級為「數位包容（Digital Inclusion）」——重視培養軟體應用素養！',
      },
      {
        speakerId: 'admin_chen',
        speakerName: '陳老師',
        speakerTitle: '數位平權推廣員',
        expression: 'happy',
        text: '行政院「智慧國家推動小組（SMART TAIWAN 2030）」規劃了三大數位包容政策，同時作業系統也提供無障礙「協助工具」，請探員協助完成資源配置！',
      },
    ],
    steps: [
      {
        kind: 'matrix-sort',
        title: 'Step 1：SMART TAIWAN 2030「數位包容」三大政策分流',
        instruction: '請依照課本 p.148–149，將具體政府推動措施歸入對應的三大政策目標！',
        handbookTab: 'inclusion',
        categories: [
          {
            id: 'eq',
            title: '① 普及數位平權',
            subtitle: '防詐資安素養、中高齡生活應用、偏鄉 5G 醫療',
            accent: 'cyan',
          },
          {
            id: 'talent',
            title: '② 培育數位人才',
            subtitle: '數位教育與資安師資、跨領域產業數位人才',
            accent: 'amber',
          },
          {
            id: 'env',
            title: '③ 精進數位學習環境',
            subtitle: '校園 5G 網路建構、師生遠距教學科技互動',
            accent: 'emerald',
          },
        ],
        cards: [
          { id: 'sm1', label: '運用 5G 網路通訊進行偏鄉「遠端看診」，強化醫療品質', correctCategoryId: 'eq' },
          { id: 'sm2', label: '推廣中高齡人口學習手機與網路報稅等科技生活應用', correctCategoryId: 'eq' },
          { id: 'sm3', label: '媒體宣導防範網路詐騙、預防信用卡盜刷以提升資安意識', correctCategoryId: 'eq' },
          { id: 'sm4', label: '培育數位教育師資與資安專業人才，調節產業跨領域人力', correctCategoryId: 'talent' },
          { id: 'sm5', label: '建構校園 5G 網路並運用新興科技進行師生「遠距教學」互動', correctCategoryId: 'env' },
        ],
        wrongTag: 'SMART_TAIWAN_2030數位包容三大政策分類',
        hint: '特別注意課本 p.148–149 圖例：「5G 遠端看診（醫療）」屬於【普及數位平權】；「5G 遠距教學（校園）」屬於【精進數位學習環境】！',
      },
      {
        kind: 'matrix-sort',
        title: 'Step 2：障礙者資訊近用 — 協助工具與輔助科技精準配對',
        instruction: '請為「視覺障礙者」、「聽覺障礙者」與「行動障礙者」配置課本 p.150 對應的輔助科技！',
        handbookTab: 'inclusion',
        categories: [
          {
            id: 'vis',
            title: '👁️ 視覺障礙者輔助',
            subtitle: '克服看不見或低視能閱讀困難',
            accent: 'cyan',
          },
          {
            id: 'hear',
            title: '👂 聽覺障礙者輔助',
            subtitle: '將聲音與音樂轉化為視覺或觸覺體驗',
            accent: 'amber',
          },
          {
            id: 'motor',
            title: '🦾 行動障礙者輔助',
            subtitle: '免用手部滑鼠鍵盤即可操作電腦介面',
            accent: 'emerald',
          },
        ],
        cards: [
          { id: 'ac1', label: '提供「特殊的閱讀器」搭配系統內建螢幕語音朗讀與文字放大', correctCategoryId: 'vis' },
          { id: 'ac2', label: '提供輔具呈現「代替文字（即時字幕）」傳達語音訊息', correctCategoryId: 'hear' },
          { id: 'ac3', label: '「音樂觸覺」技術：透過震動觸覺感受音樂節奏與律動', correctCategoryId: 'hear' },
          { id: 'ac4', label: '提供特殊「操作介面輔具」取代一般滑鼠按鍵', correctCategoryId: 'motor' },
          { id: 'ac5', label: '「眼動追蹤」系統：透過眼球注視點與 3D 運算控制電腦游標', correctCategoryId: 'motor' },
        ],
        wrongTag: '無障礙協助工具與眼動追蹤音樂觸覺配對',
        hint: '課本 p.150：視障用「特殊閱讀器」、聽障用「代替文字輔具」與「音樂觸覺」、行動障礙用「操作介面輔具」與「眼動追蹤」！',
      },
    ],
    review: {
      bookPages: '課本 p.146–150',
      coreTitle: '從數位落差升級為「數位包容」與無障礙近用科技',
      bulletPoints: [
        '過去「數位落差」著重募集電腦與網路建設；現在升級為「數位包容」，強調善用硬體與培養軟體應用素養（如網路報稅、數位學習）。',
        'SMART TAIWAN 2030 數位包容三政策：① 普及數位平權（含 5G 遠端看診、防詐、中高齡應用）、② 培育數位人才、③ 精進數位學習環境（含校園 5G 遠距教學）。',
        '無障礙近用改善包含無障礙網站、作業系統「協助工具」（內建朗讀及文字放大），以及眼動追蹤、音樂觸覺等輔助功能。',
      ],
      keyTermHighlight: '完成 M04 後，已同步解鎖選修榮譽支線【⭐ S01 AI 探照燈：神經網路與眼動解密】！',
    },
  },

  /* ==========================================================================
   * ⭐ S01 AI 探照燈：神經網路與眼動解密 (p.150-153, unlockAfter M04)
   * ========================================================================== */
  {
    id: 'S01',
    type: 'SIDE',
    chapter: 'L01',
    sectionCode: 'AI探照燈1',
    title: 'AI 探照燈：神經網路與眼動解密',
    subtitle: '挑戰眼動追蹤 5 步驟光學演算排序、ANN/ML/NLP 核心技術配對與生成式 AI 年齡規範！',
    bookPages: '課本 p.150、p.152–153',
    estimatedMinutes: 10,
    unlockAfterMainId: 'M04',
    panelMode: 'COURTROOM',
    briefing: [
      {
        speakerId: 'judge_ai',
        speakerName: '智核 Judge-Core',
        speakerTitle: '特勤局大型語言模型核心',
        expression: 'happy',
        text: '歡迎挑戰第一章榮譽支線！我是基於大型語言模型（LLM）運作的特勤 AI。本關將深度檢驗你對「眼動追蹤光學原理」與「AI 三大核心技術及使用年齡規範」的掌握度！',
      },
    ],
    steps: [
      {
        kind: 'sequence-order',
        title: 'Step 1：排列課本圖 1-9「眼動追蹤」5 大運作步驟',
        instruction: '請使用上下箭頭，將眼動追蹤從「發送光束」到「計算操作動作」排成正確的 1～5 順序！',
        contextBanner: '眼動追蹤利用眼睛注視點的位置和眼球相對頭部運動進行無障礙操作（課本 p.150 圖 1-9）。',
        items: [
          { id: 'eye3', correctOrder: 3, label: '透過相機捕捉光束的圖形' },
          { id: 'eye1', correctOrder: 1, label: '儀器發送光束' },
          { id: 'eye5', correctOrder: 5, label: '透過 3D 運算眼睛的位置及注視點等細節，計算出操作的動作' },
          { id: 'eye2', correctOrder: 2, label: '光束反射至鏡頭' },
          { id: 'eye4', correctOrder: 4, label: '再經過演算法計算使用者眼球觀看的位置' },
        ],
        followUpQuiz: {
          question: '生成式 AI（如 ChatGPT）利用大量資料預先訓練並透過問答互動修正，其背後最重要的核心技術縮寫為何？',
          options: [
            { id: 'llm', text: 'LLM（Large Language Model，大型語言模型）' },
            { id: 'doc', text: 'DOC（Digital Opportunity Center，數位機會中心）' },
          ],
          correctId: 'llm',
        },
        wrongTag: '眼動追蹤五步驟順序與LLM概念',
        hint: '光學物理順序：先「發送光束」➔「反射至鏡頭」➔「相機捕捉圖形」➔「演算法算觀看位置」➔「3D 運算注視點細節算出操作動作」！',
      },
      {
        kind: 'matrix-sort',
        title: 'Step 2：AI 三大核心技術（ANN ／ ML ／ NLP）精準配對',
        instruction: '請將課本 p.152 的技術原理與應用特徵，分流至對應的 AI 三大核心技術！',
        handbookTab: 'inclusion',
        categories: [
          {
            id: 'ann',
            title: '🧠 類神經網路（ANN）',
            subtitle: 'Artificial Neural Network',
            accent: 'violet',
          },
          {
            id: 'ml',
            title: '📊 機器學習（ML）',
            subtitle: 'Machine Learning',
            accent: 'cyan',
          },
          {
            id: 'nlp',
            title: '💬 自然語言處理（NLP）',
            subtitle: 'Natural Language Processing',
            accent: 'amber',
          },
        ],
        cards: [
          { id: 'ai1', label: '模仿生物神經元運作，設計數學模型模擬動物神經網絡的結構與功能', correctCategoryId: 'ann' },
          { id: 'ai2', label: '藉由大量閱讀與儲存資料，透過規則的學習建立分辨能力，自我進步', correctCategoryId: 'ml' },
          { id: 'ai3', label: '讓機器「理解」人類語言（聽懂人話），並用自然的語言回應使用者', correctCategoryId: 'nlp' },
        ],
        wrongTag: 'AI三大核心技術ANN_ML_NLP辨析',
        hint: '模擬神經元數學模型＝ANN；大量讀資料學規則建立分辨力＝ML；聽懂人話並用自然語言回應＝NLP！',
      },
      {
        kind: 'court-verdict',
        title: 'Step 3：生成式 AI 課堂與青少年使用年齡審查庭',
        instruction: '請依據聯合國教科文組織（UNESCO）與我國教育部指引（課本 p.152），審核八年級學生使用生成式 AI 的規範！',
        handbookTab: 'inclusion',
        cases: [
          {
            id: 's01_c1',
            caseTitle: '青少年課堂使用 ChatGPT 年齡與監督規範審查',
            suspectId: 'student_boy',
            suspectName: '小宇（14 歲國中生）與弟弟（11 歲國小生）',
            suspectRole: '學生申請人',
            initialExpression: 'confident',
            sceneSummary: '14 歲的小宇與 11 歲的國小弟弟想在課業與生活中使用生成式 AI 工具（課本 p.152）。',
            statements: [
              {
                id: 'st_ai',
                text: '生成式 AI 可以幫我們設計生日卡片範本，不過學校說不同年齡層有明確的使用保護規範！',
              },
            ],
            promptQuestion: '請選出完全符合課本 p.152「UNESCO 與我國教育部」年齡規範的正確條款：',
            evidenceOptions: [
              {
                id: 'ev_age_ok',
                code: '課本 p.152 指引',
                title: 'UNESCO 建議課堂最低 13 歲；教育部訂有分齡指導與監督規範',
                summary: '13 歲以下需在教師指導下選用依教育目的設計的工具；13～18 歲學生則需教師與家長適當監督與保護，且須查核 AI 可能產生的錯誤資訊。',
                badge: '完全正確',
              },
              {
                id: 'ev_age_18',
                code: '錯誤規範 A',
                title: '全球統一規定未滿 18 歲禁止接觸任何生成式 AI',
                summary: '國中與高中階段全面禁用。',
              },
              {
                id: 'ev_age_free',
                code: '錯誤規範 B',
                title: '國小一年級起皆可無須師長指導自由註冊一般商用 AI 並完全採信其答案',
                summary: '無年齡建議亦無須查證。',
              },
            ],
            correctEvidenceId: 'ev_age_ok',
            stampLabel: '合規核准・分齡保護',
            stampTone: 'emerald',
            wrongTag: 'UNESCO_13歲與教育部生成式AI年齡規範',
            hint: '課本 p.152：聯合國教科文組織建議課堂最低年齡限制為「13 歲」；我國教育部規定 13 歲以下需教師指導選用教育目的工具，13～18 歲需教師與家長適當監督保護！',
            rebuttalQuote: '審查通過！善用生成式 AI 互動修正想法的同時，別忘了「ChatGPT 可能會發生錯誤，請務必查核重要資訊」！',
          },
        ],
      },
    ],
    review: {
      bookPages: '課本 p.150、p.152–153',
      coreTitle: '眼動追蹤光學流程與人工智慧（ANN / ML / NLP / LLM）',
      bulletPoints: [
        '眼動追蹤 5 步驟：① 發送光束 ➔ ② 反射至鏡頭 ➔ ③ 相機捕捉光束圖形 ➔ ④ 演算法計算眼球觀看位置 ➔ ⑤ 3D 運算位置與注視點算出操作動作。',
        'AI 三大核心技術：類神經網路（ANN）、機器學習（ML）、自然語言處理（NLP）；生成式 AI 問答互動核心為大型語言模型（LLM）。',
        '年齡規範：UNESCO 建議課堂使用最低 13 歲；教育部規定未滿 13 歲需教師指導選用教育目的工具，13～18 歲需師長適當監督保護。',
      ],
      keyTermHighlight: '生成式 AI 產出內容可能包含錯誤，重要資訊務必再次查證！',
    },
  },
];
