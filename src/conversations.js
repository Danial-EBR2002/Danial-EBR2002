// Authored dialogue based on the owner's supplied introduction and biography.
// This is a local game conversation, not AI inference or live messaging.
export const DANIAL_TOPICS = Object.freeze([
  Object.freeze({
    id: "about", tag: "INTRODUCTION", question: "Tell me about yourself.", panel: "player-profile",
    answer: "Hey, I’m Danial, the Chief Software & Information Officer (CSIO) at Jupiter. I’m a software engineer and a technology enthusiast. I believe almost any complicated problem can be solved with the right combination of logic, creativity and determination. Nice to meet you.",
    linkLabel: "Read my background",
    fa: Object.freeze({
      tag: "آشنایی", question: "از خودت می‌گی؟",
      answer: "سلام، من دانیالم؛ مدیر ارشد نرم‌افزار و اطلاعات در Jupiter. مهندس نرم‌افزارم و به فناوری علاقه دارم. باور دارم بیشتر مسئله‌های پیچیده، با ترکیب درستی از منطق، خلاقیت و پشتکار حل می‌شن. خوشحالم که می‌بینمت.",
      linkLabel: "بیشتر دربارهٔ پیشینه‌ام بخون",
    }),
  }),
  Object.freeze({
    id: "personality", tag: "PERSONALITY", question: "What kind of person are you?",
    answer: "A mix of logic and emotion, honestly. I like deep conversations, philosophy, psychology and understanding how people think. I’m ambitious and loyal, and sometimes a perfectionist.\n\nHonesty matters to me. So do meaningful relationships and people who keep their word. I can be serious when something matters, but I also have a sarcastic sense of humor. Being thoughtful doesn’t mean you have to forget how to laugh.",
    fa: Object.freeze({
      tag: "شخصیت", question: "چه جور آدمی هستی؟",
      answer: "راستش ترکیبی از منطق و احساسم. گفت‌وگوهای عمیق، فلسفه، روان‌شناسی و فهمیدن طرز فکر آدم‌ها رو دوست دارم. بلندپرواز و وفادارم، و گاهی هم زیادی کمال‌گرا.\n\nصداقت برام مهمه؛ همین‌طور رابطه‌های معنادار و آدم‌هایی که پای حرفشون می‌ایستن. وقتی چیزی جدیه، جدی می‌گیرمش. ولی شوخ‌طبعی طعنه‌آمیز هم دارم. اهل فکر بودن که قرار نیست آدم رو از خندیدن محروم کنه.",
    }),
  }),
  Object.freeze({
    id: "interests", tag: "OFF THE CLOCK", question: "What do you enjoy outside work?",
    answer: "Reading Dostoevsky, listening to jazz, hip-hop and R&B, and playing story-driven video games. I like exploring ideas, too—especially the ones that make me think about people, their choices and how they see the world.\n\nA good story or a meaningful conversation can keep my attention just as much as a difficult engineering problem.",
    fa: Object.freeze({
      tag: "بیرون از کار", question: "بیرون از کار به چی علاقه داری؟",
      answer: "داستایفسکی می‌خونم، جز و هیپ‌هاپ و R&B گوش می‌دم و بازی‌های داستان‌محور رو دوست دارم. کشف ایده‌های تازه هم برام جذابه؛ مخصوصاً ایده‌هایی که آدم رو به فکر دربارهٔ انسان‌ها، انتخاب‌هاشون و نگاهشون به دنیا می‌ندازن.\n\nیک داستان خوب یا گفت‌وگوی معنادار، می‌تونه به اندازهٔ یک مسئلهٔ مهندسی سخت توجهم رو نگه داره.",
    }),
  }),
  Object.freeze({
    id: "work", tag: "Jupiter / CSIO", question: "What do you want to build at Jupiter?", panel: "command-center",
    answer: "As CSIO, I focus on software architecture, IT strategy and systems that help businesses work more intelligently and efficiently. I’m especially interested in backend engineering, enterprise software, AI agents, intelligent automation and complex interconnected systems. My tools include Python, FastAPI, ASP.NET Core, databases and modern web frameworks.\n\nWhat excites me isn’t just writing code. It’s designing something from scratch, solving difficult engineering problems and watching an idea grow into a real, scalable product. I want technology to do more than automate tasks. I want it to change how organizations operate.",
    linkLabel: "Explore my work as CSIO",
    fa: Object.freeze({
      tag: "نقش من در Jupiter", question: "در Jupiter دقیقاً چی می‌سازی؟",
      answer: "در نقش CSIO، تمرکزم روی معماری نرم‌افزار، راهبرد فناوری اطلاعات و ساخت سیستم‌هاییه که به کسب‌وکارها کمک کنن هوشمندتر و کارآمدتر کار کنن. به مهندسی بک‌اند، نرم‌افزارهای سازمانی، عامل‌های هوش مصنوعی، خودکارسازی هوشمند و سیستم‌های پیچیده و به‌هم‌پیوسته علاقهٔ ویژه‌ای دارم. با Python، FastAPI، ASP.NET Core، پایگاه‌های داده و چارچوب‌های مدرن وب کار می‌کنم.\n\nچیزی که هیجان‌زده‌ام می‌کنه فقط کد نوشتن نیست؛ طراحی از صفر، حل مسئله‌های سخت و دیدن تبدیل یک ایده به محصولی واقعی و مقیاس‌پذیره. می‌خوام فناوری فراتر از خودکار کردن کارها بره و شیوهٔ کار سازمان‌ها رو تغییر بده.",
      linkLabel: "بیشتر دربارهٔ کارم در نقش CSIO",
    }),
  }),
  Object.freeze({
    id: "goals", tag: "THE LONG ROAD", question: "Where do you want to go from here?", panel: "research-lab", focus: "nlp",
    answer: "One of my biggest ambitions is to become the CEO of a major international technology company—one that brings together AI, software, networking and hardware. I’m studying Computer Engineering while working professionally in software and IT. I’m also interested in academic research, particularly NLP and intelligent networks, including SDN. The details of my SDN research remain confidential.\n\nI want to build something meaningful from the ground up: create technologies, lead talented people and build a company that leaves a lasting impact. I know it’s a long road. But I’ve never been interested in small dreams.",
    linkLabel: "Read about my research",
    fa: Object.freeze({
      tag: "مسیر پیش رو", question: "می‌خوای در آینده به کجا برسی؟",
      answer: "یکی از بزرگ‌ترین بلندپروازی‌هام اینه که مدیرعامل یک شرکت بزرگ بین‌المللی فناوری بشم؛ شرکتی که هوش مصنوعی، نرم‌افزار، شبکه و سخت‌افزار رو کنار هم بیاره. هم‌زمان با کار حرفه‌ای در نرم‌افزار و فناوری اطلاعات، مهندسی کامپیوتر می‌خونم. به پژوهش دانشگاهی هم علاقه دارم؛ مخصوصاً پردازش زبان طبیعی و شبکه‌های هوشمند، از جمله SDN. جزئیات پژوهش SDN هنوز محرمانه‌ست.\n\nمی‌خوام چیزی معنادار رو از پایه بسازم؛ فناوری خلق کنم، کنار آدم‌های توانمند کار و رهبری کنم و شرکتی بسازم که اثر ماندگاری بذاره. می‌دونم مسیر طولانیه. ولی هیچ‌وقت اهل رؤیاهای کوچک نبودم.",
      linkLabel: "دربارهٔ پژوهش‌هام بخون",
    }),
  }),
]);

const PERSIAN_TOPICS = Object.freeze(DANIAL_TOPICS.map(({ fa, ...topic }) => Object.freeze({ ...topic, ...fa })));

// English source strings are the UI keys. Unknown keys/locales fall back to
// readable English. Only the conversation is localized, never the whole site.
const PERSIAN_UI = Object.freeze({
  "Talk to Danial": "گفت‌وگو با دانیال",
  "IN-WORLD CONVERSATION / AUTHORED PORTFOLIO DIALOGUE": "گفت‌وگوی درون بازی / روایت نوشته‌شدهٔ دانیال",
  "IN PERSON / LOCAL SESSION": "گفت‌وگوی حضوری",
  "Danial Ebrazeh": "دانیال",
  "Around the district": "در حال گشت‌وگذار",
  "Scripted portfolio dialogue. No message is sent.": "این گفت‌وگو از پیش نوشته شده و پیامی ارسال نمی‌شه.",
  "CHOOSE YOUR RESPONSE": "پاسخت رو انتخاب کن",
  "Ask Danial about himself": "از دانیال دربارهٔ خودش بپرس",
  "Conversation language": "زبان گفت‌وگو",
  "YOU": "شما",
  "Leave conversation": "پایان گفت‌وگو",
  "1–5 CHOOSE · ↑↓ SELECT · ENTER REPLY": "انتخاب: ۱–۵ · جابه‌جایی: ↑↓ · پاسخ: Enter",
  "Talking to Danial. Choose a topic, or close the conversation to keep exploring.": "در حال گفت‌وگو با دانیال. موضوعی انتخاب کن یا برای ادامهٔ گشت‌وگذار گفت‌وگو رو ببند.",
  "What would you like to know?": "دوست داری دربارهٔ چی حرف بزنیم؟",
  "CLOSE": "بستن",
  "Close conversation": "بستن گفت‌وگو",
  "TERMINAL SESSION": "گفت‌وگوی حضوری",
});

export function translateDialogue(locale, source) {
  return locale === "fa" ? PERSIAN_UI[source] ?? source : source;
}

export function getDanialTopics(locale = "en") {
  return locale === "fa" ? PERSIAN_TOPICS : DANIAL_TOPICS;
}

export function getDanialGreeting(_danial, locale = "en") {
  return `${getDanialTopics(locale)[0].answer}\n\n${translateDialogue(locale, "What would you like to know?")}`;
}

const PERSIAN_ACTIVITIES = Object.freeze({
  "CSIO / planning": "برنامه‌ریزی و مدیریت فناوری", "Coding": "برنامه‌نویسی",
  "Checking servers": "بررسی سرورها", "Reading research": "مطالعهٔ پژوهش",
  "Reviewing projects": "مرور پروژه‌ها", "Coffee break": "استراحت و قهوه",
});

export function getDanialActivityLabel(danial, locale = "en") {
  const source = danial?.activity?.label ?? "Around the district";
  const label = locale === "fa" ? PERSIAN_ACTIVITIES[source] ?? translateDialogue(locale, source) : source;
  if (danial?.arrived !== false) return label;
  return locale === "fa" ? `در راهِ ${label}` : `On my way: ${label.toLowerCase()}`;
}
