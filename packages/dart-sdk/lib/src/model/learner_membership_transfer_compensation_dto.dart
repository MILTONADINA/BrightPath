//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_compensation_dto.g.dart';

/// LearnerMembershipTransferCompensationDto
///
/// Properties:
/// * [reasonClass]
/// * [evidenceRef] - Opaque reference to the compensation evidence
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipTransferCompensationDto
    implements
        Built<
          LearnerMembershipTransferCompensationDto,
          LearnerMembershipTransferCompensationDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason_class')
  LearnerMembershipTransferCompensationDtoReasonClassEnum get reasonClass;
  // enum reasonClassEnum {  destination_failed,  authority_revoked,  consent_revoked,  cancelled,  };

  /// Opaque reference to the compensation evidence
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipTransferCompensationDto._();

  factory LearnerMembershipTransferCompensationDto([
    void updates(LearnerMembershipTransferCompensationDtoBuilder b),
  ]) = _$LearnerMembershipTransferCompensationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferCompensationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferCompensationDto> get serializer =>
      _$LearnerMembershipTransferCompensationDtoSerializer();
}

class _$LearnerMembershipTransferCompensationDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferCompensationDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferCompensationDto,
    _$LearnerMembershipTransferCompensationDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferCompensationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferCompensationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason_class';
    yield serializers.serialize(
      object.reasonClass,
      specifiedType: const FullType(
        LearnerMembershipTransferCompensationDtoReasonClassEnum,
      ),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferCompensationDto object, {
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
    required LearnerMembershipTransferCompensationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferCompensationDtoReasonClassEnum,
                    ),
                  )
                  as LearnerMembershipTransferCompensationDtoReasonClassEnum;
          result.reasonClass = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipTransferCompensationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferCompensationDtoBuilder();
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

class LearnerMembershipTransferCompensationDtoReasonClassEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipTransferCompensationDtoReasonClassEnum
  destinationFailed =
      _$learnerMembershipTransferCompensationDtoReasonClassEnum_destinationFailed;
  @BuiltValueEnumConst(wireName: r'authority_revoked')
  static const LearnerMembershipTransferCompensationDtoReasonClassEnum
  authorityRevoked =
      _$learnerMembershipTransferCompensationDtoReasonClassEnum_authorityRevoked;
  @BuiltValueEnumConst(wireName: r'consent_revoked')
  static const LearnerMembershipTransferCompensationDtoReasonClassEnum
  consentRevoked =
      _$learnerMembershipTransferCompensationDtoReasonClassEnum_consentRevoked;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const LearnerMembershipTransferCompensationDtoReasonClassEnum
  cancelled =
      _$learnerMembershipTransferCompensationDtoReasonClassEnum_cancelled;

  static Serializer<LearnerMembershipTransferCompensationDtoReasonClassEnum>
  get serializer =>
      _$learnerMembershipTransferCompensationDtoReasonClassEnumSerializer;

  const LearnerMembershipTransferCompensationDtoReasonClassEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferCompensationDtoReasonClassEnum>
  get values => _$learnerMembershipTransferCompensationDtoReasonClassEnumValues;
  static LearnerMembershipTransferCompensationDtoReasonClassEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferCompensationDtoReasonClassEnumValueOf(name);
}
