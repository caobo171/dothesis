"use client";

import { useState } from "react";

import { useT } from "@/app/lib/i18n/LocaleProvider";
import type { MessageKey } from "@/app/lib/i18n/messages/en";


const _LANGUAGES: { code: string; labelKey: MessageKey }[] = [
  { code: "en", labelKey: "edx.tm.lang.en" },
  { code: "vi", labelKey: "edx.tm.lang.vi" },
  { code: "fr", labelKey: "edx.tm.lang.fr" },
  { code: "es", labelKey: "edx.tm.lang.es" },
  { code: "de", labelKey: "edx.tm.lang.de" },
  { code: "zh", labelKey: "edx.tm.lang.zh" },
  { code: "ja", labelKey: "edx.tm.lang.ja" },
  { code: "ko", labelKey: "edx.tm.lang.ko" },
];


type Props = {
  defaultLang: string;
  onConfirm: (targetLang: string) => void;
  onClose: () => void;
};


// Small popover with target-language picker. Default value is whatever the
// project's m1_topic.language is.
export function TranslateMenu({ defaultLang, onConfirm, onClose }: Props) {
  const t = useT();
  const [lang, setLang] = useState(defaultLang || "en");

  return (
    <div role="dialog" aria-label={t("edx.tm.dialog")} className="bg-white border border-primary-500 rounded-md shadow-lg p-3 w-56 z-50">
      <label className="text-xs text-gray-600 mb-1 block">{t("edx.tm.target")}</label>
      <select value={lang} onChange={e => setLang(e.target.value)}
              className="w-full text-sm px-2 py-1 border border-gray-200 rounded mb-2">
        {_LANGUAGES.map(l => <option key={l.code} value={l.code}>{t(l.labelKey)}</option>)}
      </select>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose}
                className="text-xs px-3 py-1 text-gray-600 hover:bg-gray-100 rounded">
          {t("edx.tm.cancel")}
        </button>
        <button type="button" onClick={() => { onConfirm(lang); onClose(); }}
                className="text-xs px-3 py-1 bg-primary-600 text-white rounded hover:bg-primary-700">
          {t("edx.translate")}
        </button>
      </div>
    </div>
  );
}
