// Shared presets catalog for ProCut Studio (used by main process & renderer)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PROCUT_PRESETS = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const IR_LIBRARY = [
    {
      id: 'mosque_grand_dome',
      file: 'mosque_grand_dome.wav',
      nameAr: 'قبة المسجد الكبير (حرم)',
      category: 'قرآن وتلاوة',
      rt60: '3.8s',
      desc: 'صدى واسع دافئ ونقي يبرز خشوع التلاوة بدون تشويش معدني'
    },
    {
      id: 'quran_sacred_hall',
      file: 'quran_sacred_hall.wav',
      nameAr: 'قاعة التلاوة المقدسة',
      category: 'قرآن وتلاوة',
      rt60: '2.7s',
      desc: 'توازن مثالي بين وضوح مخارج الحروف وعمق القاعة'
    },
    {
      id: 'cathedral_church',
      file: 'cathedral_church.wav',
      nameAr: 'صدى الكنيسة / الكاتدرائية',
      category: 'إنشاد وترانيم',
      rt60: '4.4s',
      desc: 'فضاء حجري مهيب وذيل مخملي طويل للإنشاد والابتهالات والترانيم'
    },
    {
      id: 'inshad_warm_hall',
      file: 'inshad_warm_hall.wav',
      nameAr: 'قاعة الإنشاد الدافئة',
      category: 'إنشاد وترانيم',
      rt60: '3.2s',
      desc: 'ستيريو عريض دافئ يناسب الإنشاد الجماعي والمديح'
    },
    {
      id: 'studio_plate_gold',
      file: 'studio_plate_gold.wav',
      nameAr: 'بليت استوديو ذهبي (EMT)',
      category: 'استوديو احترافي',
      rt60: '1.9s',
      desc: 'ريفيرب استوديو حريري كثيف لإعطاء الصوت لمعاناً إذاعياً'
    },
    {
      id: 'vocal_chamber',
      file: 'vocal_chamber.wav',
      nameAr: 'غرفة صوتية نقية',
      category: 'استوديو احترافي',
      rt60: '1.4s',
      desc: 'قريب وطبيعي للتعليق الصوتي والخواطر والشعر'
    },
    {
      id: 'studio_room_tight',
      file: 'studio_room_tight.wav',
      nameAr: 'استوديو تسجيل طبيعي',
      category: 'شروحات وبودكاست',
      rt60: '0.7s',
      desc: 'لمسة مكانية خفيفة جداً تكسر الجفاف بدون صدى واضح'
    },
    {
      id: 'deep_sanctuary',
      file: 'deep_sanctuary.wav',
      nameAr: 'محراب عميق (أتموسفير)',
      category: 'مؤثرات خاشعة',
      rt60: '5.1s',
      desc: 'صدى روحي عميق وناعم للمقدمات والابتهالات المؤثرة'
    }
  ];

  const DEFAULT_AUDIO = {
    presetId: 'dry',
    volume: 1.0,
    fadeIn: 0,
    fadeOut: 0,
    // Noise reduction
    useRNNoise: false,
    denoiseStrength: 0,       // 0..100 (FFmpeg afftdn)
    useNLMeans: false,
    gateEnabled: false,
    gateThresholdDb: -42,
    highPassHz: 0,            // 0 = off, typical 80-120
    lowPassHz: 20000,
    // De-esser & EQ
    deEssAmount: 0,           // 0..100
    eq80: 0,                  // dB -12..+12
    eq250: 0,
    eq1000: 0,
    eq3500: 0,
    eq10000: 0,
    // Dynamics
    compEnabled: false,
    compThresholdDb: -18,
    compRatio: 3.0,
    compMakeupDb: 2.0,
    limiterEnabled: true,
    loudnormTarget: 0,        // 0 = off, -14 YouTube/Reels, -16 Podcast
    // Convolution Reverb
    reverbEnabled: false,
    irId: 'mosque_grand_dome',
    customIrPath: '',
    reverbMix: 30,            // 0..100 (%)
    reverbPreDelayMs: 32,
    // Stereo Delay / Echo
    delayEnabled: false,
    delayMs: 320,
    delayFeedback: 25,        // 0..75 (%)
    delayMix: 14              // 0..60 (%)
  };

  const AUDIO_PRESETS = [
    {
      id: 'dry',
      nameAr: 'الأصلي (بدون تأثير)',
      icon: '•',
      desc: 'إبقاء الصوت كما هو بدون أي معالجة',
      params: { ...DEFAULT_AUDIO, presetId: 'dry', limiterEnabled: false }
    },
    {
      id: 'quran_mosque',
      nameAr: 'قرآن كريم — قبة المسجد الكبير',
      icon: '🕌',
      desc: 'دفء ووضوح مخارج الحروف مع ريفيرب قبة الحرم النقي',
      params: {
        ...DEFAULT_AUDIO,
        presetId: 'quran_mosque',
        useRNNoise: false,
        denoiseStrength: 18,
        gateEnabled: true,
        gateThresholdDb: -46,
        highPassHz: 85,
        lowPassHz: 16500,
        deEssAmount: 35,
        eq80: -2,
        eq250: 2.5,
        eq1000: -1,
        eq3500: 2.8,
        eq10000: 2.0,
        compEnabled: true,
        compThresholdDb: -20,
        compRatio: 2.6,
        compMakeupDb: 2.5,
        limiterEnabled: true,
        loudnormTarget: -14,
        reverbEnabled: true,
        irId: 'mosque_grand_dome',
        reverbMix: 20,
        reverbPreDelayMs: 55,
        delayEnabled: false
      }
    },
    {
      id: 'quran_hall',
      nameAr: 'تلاوة خاشعة — قاعة نقية',
      icon: '📖',
      desc: 'تلاوة متزنة قريبة مع ذيل صدى هادئ ومريح للأذن',
      params: {
        ...DEFAULT_AUDIO,
        presetId: 'quran_hall',
        useRNNoise: false,
        denoiseStrength: 15,
        gateEnabled: true,
        gateThresholdDb: -48,
        highPassHz: 80,
        lowPassHz: 17000,
        deEssAmount: 30,
        eq80: -1.5,
        eq250: 2.0,
        eq1000: 0,
        eq3500: 2.2,
        eq10000: 1.5,
        compEnabled: true,
        compThresholdDb: -19,
        compRatio: 2.4,
        compMakeupDb: 2.0,
        limiterEnabled: true,
        loudnormTarget: -14,
        reverbEnabled: true,
        irId: 'quran_sacred_hall',
        reverbMix: 16,
        reverbPreDelayMs: 42,
        delayEnabled: false
      }
    },
    {
      id: 'inshad_cathedral',
      nameAr: 'إنشاد وابتهال — صدى كنيسة فخم',
      icon: '🎙️',
      desc: 'صدى كنيسة عميق ونقي مع لمسة ديلاي ستيريو مخملية',
      params: {
        ...DEFAULT_AUDIO,
        presetId: 'inshad_cathedral',
        useRNNoise: false,
        denoiseStrength: 16,
        gateEnabled: true,
        gateThresholdDb: -45,
        highPassHz: 90,
        lowPassHz: 16000,
        deEssAmount: 40,
        eq80: -2,
        eq250: 2.8,
        eq1000: -1.2,
        eq3500: 3.0,
        eq10000: 2.5,
        compEnabled: true,
        compThresholdDb: -21,
        compRatio: 3.0,
        compMakeupDb: 3.0,
        limiterEnabled: true,
        loudnormTarget: -14,
        reverbEnabled: true,
        irId: 'cathedral_church',
        reverbMix: 24,
        reverbPreDelayMs: 60,
        delayEnabled: true,
        delayMs: 360,
        delayFeedback: 20,
        delayMix: 8
      }
    },
    {
      id: 'inshad_warm',
      nameAr: 'إنشاد دافئ — قاعة حفلات',
      icon: '✨',
      desc: 'ريفيرب قاعة إنشاد عريض ومثالي للمديح والأنشودة',
      params: {
        ...DEFAULT_AUDIO,
        presetId: 'inshad_warm',
        useRNNoise: false,
        denoiseStrength: 16,
        gateEnabled: true,
        gateThresholdDb: -44,
        highPassHz: 85,
        lowPassHz: 17500,
        deEssAmount: 32,
        eq80: -1.5,
        eq250: 2.2,
        eq1000: 0,
        eq3500: 2.5,
        eq10000: 2.2,
        compEnabled: true,
        compThresholdDb: -18,
        compRatio: 2.8,
        compMakeupDb: 2.2,
        limiterEnabled: true,
        loudnormTarget: -14,
        reverbEnabled: true,
        irId: 'inshad_warm_hall',
        reverbMix: 20,
        reverbPreDelayMs: 45,
        delayEnabled: true,
        delayMs: 300,
        delayFeedback: 18,
        delayMix: 7
      }
    },
    {
      id: 'tutorial_denoise',
      nameAr: 'فيديو شرح — عزل ضوضاء احترافي',
      icon: '🔇',
      desc: 'إزالة المراوح والتشويش مع Noise Gate وضغط إذاعي واضح',
      params: {
        ...DEFAULT_AUDIO,
        presetId: 'tutorial_denoise',
        useRNNoise: true,
        denoiseStrength: 68,
        gateEnabled: true,
        gateThresholdDb: -38,
        highPassHz: 95,
        lowPassHz: 15000,
        deEssAmount: 35,
        eq80: -4,
        eq250: 1.0,
        eq1000: 0.5,
        eq3500: 3.5,
        eq10000: 1.5,
        compEnabled: true,
        compThresholdDb: -18,
        compRatio: 4.0,
        compMakeupDb: 3.5,
        limiterEnabled: true,
        loudnormTarget: -14,
        reverbEnabled: false,
        delayEnabled: false
      }
    },
    {
      id: 'podcast_pro',
      nameAr: 'بودكاست استوديو — صوت إذاعي',
      icon: '🎧',
      desc: 'دفء إذاعي متماسك مع غرفة صوتية خفيفة جداً',
      params: {
        ...DEFAULT_AUDIO,
        presetId: 'podcast_pro',
        useRNNoise: true,
        denoiseStrength: 45,
        gateEnabled: true,
        gateThresholdDb: -40,
        highPassHz: 85,
        lowPassHz: 16000,
        deEssAmount: 42,
        eq80: -2,
        eq250: 3.0,
        eq1000: -1.0,
        eq3500: 2.8,
        eq10000: 1.8,
        compEnabled: true,
        compThresholdDb: -20,
        compRatio: 3.8,
        compMakeupDb: 3.2,
        limiterEnabled: true,
        loudnormTarget: -16,
        reverbEnabled: true,
        irId: 'studio_room_tight',
        reverbMix: 10,
        reverbPreDelayMs: 8,
        delayEnabled: false
      }
    },
    {
      id: 'deep_atmosphere',
      nameAr: 'محراب عميق — روحاني مؤثر',
      icon: '🌙',
      desc: 'فضاء واسع عميق للمقدمات والخواطر الدينية',
      params: {
        ...DEFAULT_AUDIO,
        presetId: 'deep_atmosphere',
        useRNNoise: false,
        denoiseStrength: 16,
        gateEnabled: true,
        gateThresholdDb: -47,
        highPassHz: 95,
        lowPassHz: 14500,
        deEssAmount: 40,
        eq80: -2.5,
        eq250: 2.0,
        eq1000: -1.5,
        eq3500: 2.2,
        eq10000: 1.2,
        compEnabled: true,
        compThresholdDb: -21,
        compRatio: 2.5,
        compMakeupDb: 2.5,
        limiterEnabled: true,
        loudnormTarget: -14,
        reverbEnabled: true,
        irId: 'deep_sanctuary',
        reverbMix: 30,
        reverbPreDelayMs: 65,
        delayEnabled: true,
        delayMs: 420,
        delayFeedback: 22,
        delayMix: 9
      }
    }
  ];

  const COLOR_LOOKS = [
    { id: 'natural', nameAr: 'طبيعي', brightness: 0, contrast: 1, saturation: 1, gamma: 1, warmth: 0, vignette: 0, sharpen: 0 },
    { id: 'cinematic_warm', nameAr: 'سينمائي دافئ', brightness: -0.02, contrast: 1.15, saturation: 1.08, gamma: 0.96, warmth: 0.14, vignette: 0.28, sharpen: 0.25 },
    { id: 'emerald_gold', nameAr: 'زمردي ذهبي (إسلامي)', brightness: 0.01, contrast: 1.12, saturation: 1.16, gamma: 1.0, warmth: 0.10, vignette: 0.22, sharpen: 0.2 },
    { id: 'night_blue', nameAr: 'ليلي سينمائي', brightness: -0.04, contrast: 1.18, saturation: 0.92, gamma: 0.94, warmth: -0.18, vignette: 0.35, sharpen: 0.2 },
    { id: 'vivid_reels', nameAr: 'ريلز حيوي', brightness: 0.03, contrast: 1.14, saturation: 1.28, gamma: 1.02, warmth: 0.04, vignette: 0.08, sharpen: 0.35 },
    { id: 'bw_luxury', nameAr: 'أبيض وأسود فاخر', brightness: 0.0, contrast: 1.24, saturation: 0.0, gamma: 0.98, warmth: 0.0, vignette: 0.32, sharpen: 0.3 },
    { id: 'vintage_film', nameAr: 'فيلم كلاسيك', brightness: 0.02, contrast: 0.95, saturation: 0.78, gamma: 1.05, warmth: 0.16, vignette: 0.38, sharpen: 0.0 },
    { id: 'beauty_natural', nameAr: 'تنعيم بشرة طبيعي (بورتريه)', brightness: 0.02, contrast: 1.05, saturation: 1.04, gamma: 1.04, warmth: 0.06, vignette: 0.08, sharpen: 0.12, skinSmooth: 0.55 },
    { id: 'beauty_warm_quran', nameAr: 'بشرة ناعمة + إضاءة دافئة (قرآن)', brightness: 0.02, contrast: 1.08, saturation: 1.06, gamma: 1.03, warmth: 0.10, vignette: 0.14, sharpen: 0.15, skinSmooth: 0.65 }
  ];

  const TRANSITIONS = [
    { id: 'none', nameAr: 'بدون انتقال' },
    { id: 'fade', nameAr: 'تلاشي ناعم (Fade)' },
    { id: 'dissolve', nameAr: 'ذوبان (Dissolve)' },
    { id: 'wipeleft', nameAr: 'مسح لليسار' },
    { id: 'wiperight', nameAr: 'مسح لليمين' },
    { id: 'slideleft', nameAr: 'انزلاق لليسار' },
    { id: 'slideright', nameAr: 'انزلاق لليمين' },
    { id: 'circleopen', nameAr: 'فتح دائري' },
    { id: 'radial', nameAr: 'مسح دائري' },
    { id: 'smoothup', nameAr: 'انزلاق ناعم للأعلى' },
    { id: 'smoothdown', nameAr: 'انزلاق ناعم للأسفل' },
    { id: 'pixelize', nameAr: 'تكسير بكسلات' }
  ];

  const ASPECT_RATIOS = [
    { id: '16:9', nameAr: '16:9 يوتيوب / أفقي', width: 1920, height: 1080 },
    { id: '9:16', nameAr: '9:16 ريلز / تيك توك', width: 1080, height: 1920 },
    { id: '1:1', nameAr: '1:1 مربع انستجرام', width: 1080, height: 1080 },
    { id: '4:5', nameAr: '4:5 بوست طولي', width: 1080, height: 1350 }
  ];

  
  const SFX_LIBRARY = [
    { id: 'whoosh', file: 'whoosh.wav', nameAr: 'هواء سريع (Whoosh)', category: 'انتقالات' },
    { id: 'swoosh_soft', file: 'swoosh_soft.wav', nameAr: 'سويتش ناعم (Swoosh)', category: 'انتقالات' },
    { id: 'pop', file: 'pop.wav', nameAr: 'بوب لطيف (Pop)', category: 'شروحات' },
    { id: 'click', file: 'click.wav', nameAr: 'كليك ماوس (Click)', category: 'شروحات' },
    { id: 'ding', file: 'ding.wav', nameAr: 'رنة تنبيه (Ding)', category: 'تنبيه' },
    { id: 'chime_warm', file: 'chime_warm.wav', nameAr: 'جرس دافئ (Chime)', category: 'روحاني' },
    { id: 'notification', file: 'notification.wav', nameAr: 'إشعار (Notification)', category: 'شروحات' },
    { id: 'sub_hit', file: 'sub_hit.wav', nameAr: 'ضربة سينمائية (Sub Hit)', category: 'سينمائي' },
    { id: 'shutter', file: 'shutter.wav', nameAr: 'صوت كاميرا (Shutter)', category: 'مؤثرات' },
    { id: 'rise_intro', file: 'rise_intro.wav', nameAr: 'تصاعد مقدمة (Riser)', category: 'سينمائي' }
  ];

  const STICKER_LIBRARY = [
    { id: 'arrow_right', file: 'arrow_right.png', nameAr: 'سهم يمين أحمر' },
    { id: 'arrow_left', file: 'arrow_left.png', nameAr: 'سهم يسار أحمر' },
    { id: 'arrow_down', file: 'arrow_down.png', nameAr: 'سهم لأسفل ذهبي' },
    { id: 'circle_focus', file: 'circle_focus.png', nameAr: 'دائرة تركيز' },
    { id: 'check_mark', file: 'check_mark.png', nameAr: 'علامة صح خضراء' },
    { id: 'cross_mark', file: 'cross_mark.png', nameAr: 'علامة خطأ حمراء' },
    { id: 'warning_badge', file: 'warning_badge.png', nameAr: 'تنبيه / مهم' },
    { id: 'subscribe_badge', file: 'subscribe_badge.png', nameAr: 'زر اشتراك (SUBSCRIBE)' },
    { id: 'like_badge', file: 'like_badge.png', nameAr: 'إعجاب (LIKE)' },
    { id: 'bell_badge', file: 'bell_badge.png', nameAr: 'جرس (BELL)' }
  ];

  return { IR_LIBRARY, DEFAULT_AUDIO, AUDIO_PRESETS, COLOR_LOOKS, TRANSITIONS, ASPECT_RATIOS, SFX_LIBRARY, STICKER_LIBRARY };
});
