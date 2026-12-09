//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_locale_checks_dto.g.dart';

/// CohortProfilesLocaleChecksDto
///
/// Properties:
/// * [rtl]
/// * [scriptGlyph]
/// * [longName]
/// * [textScale]
/// * [keyboard]
/// * [switchAccess]
/// * [screenReader]
/// * [target48dp] - Native only: 48dp targets
@BuiltValue()
abstract class CohortProfilesLocaleChecksDto
    implements
        Built<
          CohortProfilesLocaleChecksDto,
          CohortProfilesLocaleChecksDtoBuilder
        > {
  @BuiltValueField(wireName: r'rtl')
  CohortProfilesLocaleChecksDtoRtlEnum? get rtl;
  // enum rtlEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'script_glyph')
  CohortProfilesLocaleChecksDtoScriptGlyphEnum? get scriptGlyph;
  // enum scriptGlyphEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'long_name')
  CohortProfilesLocaleChecksDtoLongNameEnum? get longName;
  // enum longNameEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'text_scale')
  CohortProfilesLocaleChecksDtoTextScaleEnum? get textScale;
  // enum textScaleEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'keyboard')
  CohortProfilesLocaleChecksDtoKeyboardEnum? get keyboard;
  // enum keyboardEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'switch_access')
  CohortProfilesLocaleChecksDtoSwitchAccessEnum? get switchAccess;
  // enum switchAccessEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'screen_reader')
  CohortProfilesLocaleChecksDtoScreenReaderEnum? get screenReader;
  // enum screenReaderEnum {  PASS,  FAIL,  };

  /// Native only: 48dp targets
  @BuiltValueField(wireName: r'target_48dp')
  CohortProfilesLocaleChecksDtoTarget48dpEnum? get target48dp;
  // enum target48dpEnum {  PASS,  FAIL,  };

  CohortProfilesLocaleChecksDto._();

  factory CohortProfilesLocaleChecksDto([
    void updates(CohortProfilesLocaleChecksDtoBuilder b),
  ]) = _$CohortProfilesLocaleChecksDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesLocaleChecksDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesLocaleChecksDto> get serializer =>
      _$CohortProfilesLocaleChecksDtoSerializer();
}

class _$CohortProfilesLocaleChecksDtoSerializer
    implements PrimitiveSerializer<CohortProfilesLocaleChecksDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesLocaleChecksDto,
    _$CohortProfilesLocaleChecksDto,
  ];

  @override
  final String wireName = r'CohortProfilesLocaleChecksDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesLocaleChecksDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.rtl != null) {
      yield r'rtl';
      yield serializers.serialize(
        object.rtl,
        specifiedType: const FullType(CohortProfilesLocaleChecksDtoRtlEnum),
      );
    }
    if (object.scriptGlyph != null) {
      yield r'script_glyph';
      yield serializers.serialize(
        object.scriptGlyph,
        specifiedType: const FullType(
          CohortProfilesLocaleChecksDtoScriptGlyphEnum,
        ),
      );
    }
    if (object.longName != null) {
      yield r'long_name';
      yield serializers.serialize(
        object.longName,
        specifiedType: const FullType(
          CohortProfilesLocaleChecksDtoLongNameEnum,
        ),
      );
    }
    if (object.textScale != null) {
      yield r'text_scale';
      yield serializers.serialize(
        object.textScale,
        specifiedType: const FullType(
          CohortProfilesLocaleChecksDtoTextScaleEnum,
        ),
      );
    }
    if (object.keyboard != null) {
      yield r'keyboard';
      yield serializers.serialize(
        object.keyboard,
        specifiedType: const FullType(
          CohortProfilesLocaleChecksDtoKeyboardEnum,
        ),
      );
    }
    if (object.switchAccess != null) {
      yield r'switch_access';
      yield serializers.serialize(
        object.switchAccess,
        specifiedType: const FullType(
          CohortProfilesLocaleChecksDtoSwitchAccessEnum,
        ),
      );
    }
    if (object.screenReader != null) {
      yield r'screen_reader';
      yield serializers.serialize(
        object.screenReader,
        specifiedType: const FullType(
          CohortProfilesLocaleChecksDtoScreenReaderEnum,
        ),
      );
    }
    if (object.target48dp != null) {
      yield r'target_48dp';
      yield serializers.serialize(
        object.target48dp,
        specifiedType: const FullType(
          CohortProfilesLocaleChecksDtoTarget48dpEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesLocaleChecksDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CohortProfilesLocaleChecksDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'rtl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoRtlEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoRtlEnum;
          result.rtl = valueDes;
          break;
        case r'script_glyph':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoScriptGlyphEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoScriptGlyphEnum;
          result.scriptGlyph = valueDes;
          break;
        case r'long_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoLongNameEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoLongNameEnum;
          result.longName = valueDes;
          break;
        case r'text_scale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoTextScaleEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoTextScaleEnum;
          result.textScale = valueDes;
          break;
        case r'keyboard':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoKeyboardEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoKeyboardEnum;
          result.keyboard = valueDes;
          break;
        case r'switch_access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoSwitchAccessEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoSwitchAccessEnum;
          result.switchAccess = valueDes;
          break;
        case r'screen_reader':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoScreenReaderEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoScreenReaderEnum;
          result.screenReader = valueDes;
          break;
        case r'target_48dp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDtoTarget48dpEnum,
                    ),
                  )
                  as CohortProfilesLocaleChecksDtoTarget48dpEnum;
          result.target48dp = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesLocaleChecksDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesLocaleChecksDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class CohortProfilesLocaleChecksDtoRtlEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoRtlEnum PASS =
      _$cohortProfilesLocaleChecksDtoRtlEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoRtlEnum FAIL =
      _$cohortProfilesLocaleChecksDtoRtlEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoRtlEnum> get serializer =>
      _$cohortProfilesLocaleChecksDtoRtlEnumSerializer;

  const CohortProfilesLocaleChecksDtoRtlEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoRtlEnum> get values =>
      _$cohortProfilesLocaleChecksDtoRtlEnumValues;
  static CohortProfilesLocaleChecksDtoRtlEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoRtlEnumValueOf(name);
}

class CohortProfilesLocaleChecksDtoScriptGlyphEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoScriptGlyphEnum PASS =
      _$cohortProfilesLocaleChecksDtoScriptGlyphEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoScriptGlyphEnum FAIL =
      _$cohortProfilesLocaleChecksDtoScriptGlyphEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoScriptGlyphEnum>
  get serializer => _$cohortProfilesLocaleChecksDtoScriptGlyphEnumSerializer;

  const CohortProfilesLocaleChecksDtoScriptGlyphEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoScriptGlyphEnum> get values =>
      _$cohortProfilesLocaleChecksDtoScriptGlyphEnumValues;
  static CohortProfilesLocaleChecksDtoScriptGlyphEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoScriptGlyphEnumValueOf(name);
}

class CohortProfilesLocaleChecksDtoLongNameEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoLongNameEnum PASS =
      _$cohortProfilesLocaleChecksDtoLongNameEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoLongNameEnum FAIL =
      _$cohortProfilesLocaleChecksDtoLongNameEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoLongNameEnum> get serializer =>
      _$cohortProfilesLocaleChecksDtoLongNameEnumSerializer;

  const CohortProfilesLocaleChecksDtoLongNameEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoLongNameEnum> get values =>
      _$cohortProfilesLocaleChecksDtoLongNameEnumValues;
  static CohortProfilesLocaleChecksDtoLongNameEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoLongNameEnumValueOf(name);
}

class CohortProfilesLocaleChecksDtoTextScaleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoTextScaleEnum PASS =
      _$cohortProfilesLocaleChecksDtoTextScaleEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoTextScaleEnum FAIL =
      _$cohortProfilesLocaleChecksDtoTextScaleEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoTextScaleEnum>
  get serializer => _$cohortProfilesLocaleChecksDtoTextScaleEnumSerializer;

  const CohortProfilesLocaleChecksDtoTextScaleEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoTextScaleEnum> get values =>
      _$cohortProfilesLocaleChecksDtoTextScaleEnumValues;
  static CohortProfilesLocaleChecksDtoTextScaleEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoTextScaleEnumValueOf(name);
}

class CohortProfilesLocaleChecksDtoKeyboardEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoKeyboardEnum PASS =
      _$cohortProfilesLocaleChecksDtoKeyboardEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoKeyboardEnum FAIL =
      _$cohortProfilesLocaleChecksDtoKeyboardEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoKeyboardEnum> get serializer =>
      _$cohortProfilesLocaleChecksDtoKeyboardEnumSerializer;

  const CohortProfilesLocaleChecksDtoKeyboardEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoKeyboardEnum> get values =>
      _$cohortProfilesLocaleChecksDtoKeyboardEnumValues;
  static CohortProfilesLocaleChecksDtoKeyboardEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoKeyboardEnumValueOf(name);
}

class CohortProfilesLocaleChecksDtoSwitchAccessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoSwitchAccessEnum PASS =
      _$cohortProfilesLocaleChecksDtoSwitchAccessEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoSwitchAccessEnum FAIL =
      _$cohortProfilesLocaleChecksDtoSwitchAccessEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoSwitchAccessEnum>
  get serializer => _$cohortProfilesLocaleChecksDtoSwitchAccessEnumSerializer;

  const CohortProfilesLocaleChecksDtoSwitchAccessEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoSwitchAccessEnum> get values =>
      _$cohortProfilesLocaleChecksDtoSwitchAccessEnumValues;
  static CohortProfilesLocaleChecksDtoSwitchAccessEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoSwitchAccessEnumValueOf(name);
}

class CohortProfilesLocaleChecksDtoScreenReaderEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoScreenReaderEnum PASS =
      _$cohortProfilesLocaleChecksDtoScreenReaderEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoScreenReaderEnum FAIL =
      _$cohortProfilesLocaleChecksDtoScreenReaderEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoScreenReaderEnum>
  get serializer => _$cohortProfilesLocaleChecksDtoScreenReaderEnumSerializer;

  const CohortProfilesLocaleChecksDtoScreenReaderEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoScreenReaderEnum> get values =>
      _$cohortProfilesLocaleChecksDtoScreenReaderEnumValues;
  static CohortProfilesLocaleChecksDtoScreenReaderEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoScreenReaderEnumValueOf(name);
}

class CohortProfilesLocaleChecksDtoTarget48dpEnum extends EnumClass {
  /// Native only: 48dp targets
  @BuiltValueEnumConst(wireName: r'PASS')
  static const CohortProfilesLocaleChecksDtoTarget48dpEnum PASS =
      _$cohortProfilesLocaleChecksDtoTarget48dpEnum_PASS;

  /// Native only: 48dp targets
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const CohortProfilesLocaleChecksDtoTarget48dpEnum FAIL =
      _$cohortProfilesLocaleChecksDtoTarget48dpEnum_FAIL;

  static Serializer<CohortProfilesLocaleChecksDtoTarget48dpEnum>
  get serializer => _$cohortProfilesLocaleChecksDtoTarget48dpEnumSerializer;

  const CohortProfilesLocaleChecksDtoTarget48dpEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleChecksDtoTarget48dpEnum> get values =>
      _$cohortProfilesLocaleChecksDtoTarget48dpEnumValues;
  static CohortProfilesLocaleChecksDtoTarget48dpEnum valueOf(String name) =>
      _$cohortProfilesLocaleChecksDtoTarget48dpEnumValueOf(name);
}
