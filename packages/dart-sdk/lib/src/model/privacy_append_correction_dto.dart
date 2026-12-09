//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/privacy_correction_propagation_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_append_correction_dto.g.dart';

/// PrivacyAppendCorrectionDto
///
/// Properties:
/// * [intentId]
/// * [factDomain]
/// * [supersededFactRef] - The superseded fact; it stays unchanged
/// * [newFactRef] - The new correcting fact written by its own domain transition
/// * [reason]
/// * [propagation]
@BuiltValue()
abstract class PrivacyAppendCorrectionDto
    implements
        Built<PrivacyAppendCorrectionDto, PrivacyAppendCorrectionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'fact_domain')
  PrivacyAppendCorrectionDtoFactDomainEnum get factDomain;
  // enum factDomainEnum {  MONEY,  ACADEMIC,  IDENTITY,  CONTACT,  ENROLMENT,  OTHER,  };

  /// The superseded fact; it stays unchanged
  @BuiltValueField(wireName: r'superseded_fact_ref')
  String get supersededFactRef;

  /// The new correcting fact written by its own domain transition
  @BuiltValueField(wireName: r'new_fact_ref')
  String get newFactRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'propagation')
  BuiltList<PrivacyCorrectionPropagationDto>? get propagation;

  PrivacyAppendCorrectionDto._();

  factory PrivacyAppendCorrectionDto([
    void updates(PrivacyAppendCorrectionDtoBuilder b),
  ]) = _$PrivacyAppendCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyAppendCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyAppendCorrectionDto> get serializer =>
      _$PrivacyAppendCorrectionDtoSerializer();
}

class _$PrivacyAppendCorrectionDtoSerializer
    implements PrimitiveSerializer<PrivacyAppendCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyAppendCorrectionDto,
    _$PrivacyAppendCorrectionDto,
  ];

  @override
  final String wireName = r'PrivacyAppendCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyAppendCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'fact_domain';
    yield serializers.serialize(
      object.factDomain,
      specifiedType: const FullType(PrivacyAppendCorrectionDtoFactDomainEnum),
    );
    yield r'superseded_fact_ref';
    yield serializers.serialize(
      object.supersededFactRef,
      specifiedType: const FullType(String),
    );
    yield r'new_fact_ref';
    yield serializers.serialize(
      object.newFactRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.propagation != null) {
      yield r'propagation';
      yield serializers.serialize(
        object.propagation,
        specifiedType: const FullType(BuiltList, [
          FullType(PrivacyCorrectionPropagationDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyAppendCorrectionDto object, {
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
    required PrivacyAppendCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'fact_domain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyAppendCorrectionDtoFactDomainEnum,
                    ),
                  )
                  as PrivacyAppendCorrectionDtoFactDomainEnum;
          result.factDomain = valueDes;
          break;
        case r'superseded_fact_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersededFactRef = valueDes;
          break;
        case r'new_fact_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newFactRef = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'propagation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyCorrectionPropagationDto),
                    ]),
                  )
                  as BuiltList<PrivacyCorrectionPropagationDto>;
          result.propagation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyAppendCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyAppendCorrectionDtoBuilder();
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

class PrivacyAppendCorrectionDtoFactDomainEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MONEY')
  static const PrivacyAppendCorrectionDtoFactDomainEnum MONEY =
      _$privacyAppendCorrectionDtoFactDomainEnum_MONEY;
  @BuiltValueEnumConst(wireName: r'ACADEMIC')
  static const PrivacyAppendCorrectionDtoFactDomainEnum ACADEMIC =
      _$privacyAppendCorrectionDtoFactDomainEnum_ACADEMIC;
  @BuiltValueEnumConst(wireName: r'IDENTITY')
  static const PrivacyAppendCorrectionDtoFactDomainEnum IDENTITY =
      _$privacyAppendCorrectionDtoFactDomainEnum_IDENTITY;
  @BuiltValueEnumConst(wireName: r'CONTACT')
  static const PrivacyAppendCorrectionDtoFactDomainEnum CONTACT =
      _$privacyAppendCorrectionDtoFactDomainEnum_CONTACT;
  @BuiltValueEnumConst(wireName: r'ENROLMENT')
  static const PrivacyAppendCorrectionDtoFactDomainEnum ENROLMENT =
      _$privacyAppendCorrectionDtoFactDomainEnum_ENROLMENT;
  @BuiltValueEnumConst(wireName: r'OTHER')
  static const PrivacyAppendCorrectionDtoFactDomainEnum OTHER =
      _$privacyAppendCorrectionDtoFactDomainEnum_OTHER;

  static Serializer<PrivacyAppendCorrectionDtoFactDomainEnum> get serializer =>
      _$privacyAppendCorrectionDtoFactDomainEnumSerializer;

  const PrivacyAppendCorrectionDtoFactDomainEnum._(String name) : super(name);

  static BuiltSet<PrivacyAppendCorrectionDtoFactDomainEnum> get values =>
      _$privacyAppendCorrectionDtoFactDomainEnumValues;
  static PrivacyAppendCorrectionDtoFactDomainEnum valueOf(String name) =>
      _$privacyAppendCorrectionDtoFactDomainEnumValueOf(name);
}
