//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_verify_evidence_item_dto.g.dart';

/// AdmissionsVerifyEvidenceItemDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [verificationState]
@BuiltValue()
abstract class AdmissionsVerifyEvidenceItemDto
    implements
        Built<
          AdmissionsVerifyEvidenceItemDto,
          AdmissionsVerifyEvidenceItemDtoBuilder
        > {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'verification_state')
  AdmissionsVerifyEvidenceItemDtoVerificationStateEnum get verificationState;
  // enum verificationStateEnum {  VERIFIED,  NOT_VERIFIED,  };

  AdmissionsVerifyEvidenceItemDto._();

  factory AdmissionsVerifyEvidenceItemDto([
    void updates(AdmissionsVerifyEvidenceItemDtoBuilder b),
  ]) = _$AdmissionsVerifyEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsVerifyEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsVerifyEvidenceItemDto> get serializer =>
      _$AdmissionsVerifyEvidenceItemDtoSerializer();
}

class _$AdmissionsVerifyEvidenceItemDtoSerializer
    implements PrimitiveSerializer<AdmissionsVerifyEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsVerifyEvidenceItemDto,
    _$AdmissionsVerifyEvidenceItemDto,
  ];

  @override
  final String wireName = r'AdmissionsVerifyEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsVerifyEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'verification_state';
    yield serializers.serialize(
      object.verificationState,
      specifiedType: const FullType(
        AdmissionsVerifyEvidenceItemDtoVerificationStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsVerifyEvidenceItemDto object, {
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
    required AdmissionsVerifyEvidenceItemDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'verification_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsVerifyEvidenceItemDtoVerificationStateEnum,
                    ),
                  )
                  as AdmissionsVerifyEvidenceItemDtoVerificationStateEnum;
          result.verificationState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsVerifyEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsVerifyEvidenceItemDtoBuilder();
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

class AdmissionsVerifyEvidenceItemDtoVerificationStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const AdmissionsVerifyEvidenceItemDtoVerificationStateEnum VERIFIED =
      _$admissionsVerifyEvidenceItemDtoVerificationStateEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'NOT_VERIFIED')
  static const AdmissionsVerifyEvidenceItemDtoVerificationStateEnum
  NOT_VERIFIED =
      _$admissionsVerifyEvidenceItemDtoVerificationStateEnum_NOT_VERIFIED;

  static Serializer<AdmissionsVerifyEvidenceItemDtoVerificationStateEnum>
  get serializer =>
      _$admissionsVerifyEvidenceItemDtoVerificationStateEnumSerializer;

  const AdmissionsVerifyEvidenceItemDtoVerificationStateEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsVerifyEvidenceItemDtoVerificationStateEnum>
  get values => _$admissionsVerifyEvidenceItemDtoVerificationStateEnumValues;
  static AdmissionsVerifyEvidenceItemDtoVerificationStateEnum valueOf(
    String name,
  ) => _$admissionsVerifyEvidenceItemDtoVerificationStateEnumValueOf(name);
}
