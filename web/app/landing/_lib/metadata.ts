import type { Metadata } from "next";

import { SITE_ORIGIN } from "../../blog/_lib/site";
import { HREFLANG, PAGE_LOCALES, type PageLocale } from "../../lib/i18n/language-names";

const url = (locale: PageLocale) => `${SITE_ORIGIN}/${locale === "en" ? "" : locale}`;

const OG_LOCALE: Record<PageLocale, string> = {
  en: "en_US", vi: "vi_VN", zh: "zh_CN", id: "id_ID", th: "th_TH",
};

const TEXT: Record<PageLocale, { title: string; description: string }> = {
  en: {
    title: "DoThesis — Draft with conviction",
    description:
      "From a topic idea to a submitted thesis. One thread, sources it looked up, every citation checked against your reference list — an AI thesis agent across five modules.",
  },
  vi: {
    title: "DoThesis — AI làm luận văn, trích dẫn có nguồn thật",
    description:
      "Từ ý tưởng đề tài đến luận văn hoàn chỉnh. Agent AI tìm tài liệu thật, đối chiếu từng trích dẫn với danh mục tham khảo và cùng bạn viết qua năm phần.",
  },
  zh: {
    title: "DoThesis — AI 论文写作助手，引用均有真实来源",
    description:
      "从选题想法到完整论文。AI 助手检索真实文献，将每条引用与参考文献列表核对，并陪你完成五个写作模块。工具界面支持英文和越南文。",
  },
  id: {
    title: "DoThesis — AI untuk skripsi dan tesis, dengan sumber nyata",
    description:
      "Dari ide topik hingga tesis lengkap. Agen AI mencari makalah nyata, mencocokkan setiap sitasi dengan daftar pustaka, dan menulis bersama Anda dalam lima modul. Antarmuka dalam bahasa Inggris dan Vietnam.",
  },
  th: {
    title: "DoThesis — AI ช่วยทำวิทยานิพนธ์ อ้างอิงจากแหล่งข้อมูลจริง",
    description:
      "จากไอเดียหัวข้อสู่วิทยานิพนธ์ฉบับสมบูรณ์ เอเจนต์ AI ค้นหาบทความวิจัยจริง ตรวจทุกการอ้างอิงกับรายการอ้างอิง และเขียนไปกับคุณในห้าโมดูล ตัวเครื่องมือใช้ภาษาอังกฤษและเวียดนาม",
  },
};

export function landingMetadata(locale: PageLocale): Metadata {
  const { title, description } = TEXT[locale];
  return {
    title,
    description,
    alternates: {
      canonical: url(locale),
      languages: {
        ...Object.fromEntries(PAGE_LOCALES.map((l) => [HREFLANG[l], url(l)])),
        "x-default": url("en"),
      },
    },
    openGraph: {
      type: "website",
      siteName: "DoThesis",
      title,
      description,
      url: url(locale),
      locale: OG_LOCALE[locale],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
