//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'consent_scope_check_result_dto.g.dart';

/// ConsentScopeCheckResultDto
///
/// Properties:
/// * [valid]
/// * [code]
@BuiltValue()
abstract class ConsentScopeCheckResultDto
    implements
        Built<ConsentScopeCheckResultDto, ConsentScopeCheckResultDtoBuilder> {
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  @BuiltValueField(wireName: r'code')
  ConsentScopeCheckResultDtoCodeEnum? get code;
  // enum codeEnum {  CONSENT.GRANT.ABSENT,  CONSENT.GRANT.WITHDRAWN,  CONSENT.PURPOSE.MISMATCH,  CONSENT.FIELD.OUT_OF_SCOPE,  CONSENT.AUDIENCE.MISMATCH,  CONSENT.NOTICE.STALE,  CONSENT.AUTHORITY.INVALID,  CONSENT.AGE_BASIS.UNKNOWN,  CONSENT.GRANT.FUTURE,  };

  ConsentScopeCheckResultDto._();

  factory ConsentScopeCheckResultDto([
    void updates(ConsentScopeCheckResultDtoBuilder b),
  ]) = _$ConsentScopeCheckResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConsentScopeCheckResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConsentScopeCheckResultDto> get serializer =>
      _$ConsentScopeCheckResultDtoSerializer();
}

class _$ConsentScopeCheckResultDtoSerializer
    implements PrimitiveSerializer<ConsentScopeCheckResultDto> {
  @override
  final Iterable<Type> types = const [
    ConsentScopeCheckResultDto,
    _$ConsentScopeCheckResultDto,
  ];

  @override
  final String wireName = r'ConsentScopeCheckResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConsentScopeCheckResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    yield r'code';
    yield object.code == null
        ? null
        : serializers.serialize(
            object.code,
            specifiedType: const FullType.nullable(
              ConsentScopeCheckResultDtoCodeEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConsentScopeCheckResultDto object, {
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
    required ConsentScopeCheckResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ConsentScopeCheckResultDtoCodeEnum,
                    ),
                  )
                  as ConsentScopeCheckResultDtoCodeEnum?;
          if (valueDes == null) continue;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConsentScopeCheckResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConsentScopeCheckResultDtoBuilder();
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

class ConsentScopeCheckResultDtoCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONSENT.GRANT.ABSENT')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodGRANTPeriodABSENT =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodGRANTPeriodABSENT;
  @BuiltValueEnumConst(wireName: r'CONSENT.GRANT.WITHDRAWN')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodGRANTPeriodWITHDRAWN =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodGRANTPeriodWITHDRAWN;
  @BuiltValueEnumConst(wireName: r'CONSENT.PURPOSE.MISMATCH')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodPURPOSEPeriodMISMATCH =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodPURPOSEPeriodMISMATCH;
  @BuiltValueEnumConst(wireName: r'CONSENT.FIELD.OUT_OF_SCOPE')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodFIELDPeriodOUTOFSCOPE =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodFIELDPeriodOUTOFSCOPE;
  @BuiltValueEnumConst(wireName: r'CONSENT.AUDIENCE.MISMATCH')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodAUDIENCEPeriodMISMATCH =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodAUDIENCEPeriodMISMATCH;
  @BuiltValueEnumConst(wireName: r'CONSENT.NOTICE.STALE')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodNOTICEPeriodSTALE =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodNOTICEPeriodSTALE;
  @BuiltValueEnumConst(wireName: r'CONSENT.AUTHORITY.INVALID')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodAUTHORITYPeriodINVALID =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodAUTHORITYPeriodINVALID;
  @BuiltValueEnumConst(wireName: r'CONSENT.AGE_BASIS.UNKNOWN')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodAGEBASISPeriodUNKNOWN =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodAGEBASISPeriodUNKNOWN;
  @BuiltValueEnumConst(wireName: r'CONSENT.GRANT.FUTURE')
  static const ConsentScopeCheckResultDtoCodeEnum
  cONSENTPeriodGRANTPeriodFUTURE =
      _$consentScopeCheckResultDtoCodeEnum_cONSENTPeriodGRANTPeriodFUTURE;

  static Serializer<ConsentScopeCheckResultDtoCodeEnum> get serializer =>
      _$consentScopeCheckResultDtoCodeEnumSerializer;

  const ConsentScopeCheckResultDtoCodeEnum._(String name) : super(name);

  static BuiltSet<ConsentScopeCheckResultDtoCodeEnum> get values =>
      _$consentScopeCheckResultDtoCodeEnumValues;
  static ConsentScopeCheckResultDtoCodeEnum valueOf(String name) =>
      _$consentScopeCheckResultDtoCodeEnumValueOf(name);
}
