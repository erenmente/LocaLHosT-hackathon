// ggwave (emscripten, WASM gömülü tek dosya) için asgari tip tanımı.
// Paket kendi tiplerini getirmiyor; kökte kurulu da değil, bu yüzden ambient modül olarak tanımlanır.
// Yalnızca shared/yanki/wave.ts'nin kullandığı kısım yazıldı.

declare module "ggwave" {
  /** emscripten enum değeri (ör. ProtocolId.GGWAVE_PROTOCOL_AUDIBLE_FAST) */
  export type GGWaveEnumValue = { readonly value: number };

  export type GGWaveParameters = {
    payloadLength: number;
    sampleRateInp: number;
    sampleRateOut: number;
    sampleRate: number;
    samplesPerFrame: number;
    soundMarkerThreshold: number;
    sampleFormatInp: GGWaveEnumValue;
    sampleFormatOut: GGWaveEnumValue;
    operatingMode: number;
  };

  export type GGWaveModule = {
    getDefaultParameters(): GGWaveParameters;
    /** Hata olursa -1 döner (en fazla 4 örnek açık olabilir). */
    init(parameters: GGWaveParameters): number;
    free(instance: number): void;
    /** Dönen dizi WASM belleğine bakar: bir sonraki çağrıdan önce kopyalanmalı. */
    encode(instance: number, payload: string, protocolId: GGWaveEnumValue, volume: number): Int8Array;
    /** Çözülen bayt yoksa boş dizi. Dönen dizi WASM belleğine bakar. */
    decode(instance: number, waveform: Int8Array | Uint8Array): Int8Array;
    disableLog(): void;
    enableLog(): void;
    rxToggleProtocol(protocolId: GGWaveEnumValue, state: number): void;
    txToggleProtocol(protocolId: GGWaveEnumValue, state: number): void;
    SampleFormat: Record<
      | "GGWAVE_SAMPLE_FORMAT_UNDEFINED"
      | "GGWAVE_SAMPLE_FORMAT_U8"
      | "GGWAVE_SAMPLE_FORMAT_I8"
      | "GGWAVE_SAMPLE_FORMAT_U16"
      | "GGWAVE_SAMPLE_FORMAT_I16"
      | "GGWAVE_SAMPLE_FORMAT_F32",
      GGWaveEnumValue
    >;
    ProtocolId: Record<string, GGWaveEnumValue> & {
      GGWAVE_PROTOCOL_AUDIBLE_NORMAL: GGWaveEnumValue;
      GGWAVE_PROTOCOL_AUDIBLE_FAST: GGWaveEnumValue;
      GGWAVE_PROTOCOL_AUDIBLE_FASTEST: GGWaveEnumValue;
    };
    GGWAVE_OPERATING_MODE_RX: number;
    GGWAVE_OPERATING_MODE_TX: number;
    GGWAVE_OPERATING_MODE_RX_AND_TX: number;
  };

  /** emscripten Module ayarları (ör. konsola yazmayı kapatmak için print). */
  export type GGWaveModuleOverrides = {
    print?: (text: string) => void;
    printErr?: (text: string) => void;
  };

  const factory: (overrides?: GGWaveModuleOverrides) => Promise<GGWaveModule>;
  export default factory;
}
