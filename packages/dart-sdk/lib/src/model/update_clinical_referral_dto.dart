//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_clinical_referral_dto.g.dart';

/// UpdateClinicalReferralDto
///
/// Properties:
/// * [intentId] - Client intent id for replay
/// * [recipientRef] - Recipient reference (registry)
/// * [purposeCode] - Referral purpose code
/// * [minimumSummary] - Minimum data for the recipient
/// * [baseVersionNo] - Version the update is based on
@BuiltValue()
abstract class UpdateClinicalReferralDto
    implements
        Built<UpdateClinicalReferralDto, UpdateClinicalReferralDtoBuilder> {
  /// Client intent id for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Recipient reference (registry)
  @BuiltValueField(wireName: r'recipient_ref')
  String get recipientRef;

  /// Referral purpose code
  @BuiltValueField(wireName: r'purpose_code')
  String get purposeCode;

  /// Minimum data for the recipient
  @BuiltValueField(wireName: r'minimum_summary')
  String get minimumSummary;

  /// Version the update is based on
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  UpdateClinicalReferralDto._();

  factory UpdateClinicalReferralDto([
    void updates(UpdateClinicalReferralDtoBuilder b),
  ]) = _$UpdateClinicalReferralDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateClinicalReferralDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateClinicalReferralDto> get serializer =>
      _$UpdateClinicalReferralDtoSerializer();
}

class _$UpdateClinicalReferralDtoSerializer
    implements PrimitiveSerializer<UpdateClinicalReferralDto> {
  @override
  final Iterable<Type> types = const [
    UpdateClinicalReferralDto,
    _$UpdateClinicalReferralDto,
  ];

  @override
  final String wireName = r'UpdateClinicalReferralDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateClinicalReferralDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_ref';
    yield serializers.serialize(
      object.recipientRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose_code';
    yield serializers.serialize(
      object.purposeCode,
      specifiedType: const FullType(String),
    );
    yield r'minimum_summary';
    yield serializers.serialize(
      object.minimumSummary,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateClinicalReferralDto object, {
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
    required UpdateClinicalReferralDtoBuilder result,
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
        case r'recipient_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRef = valueDes;
          break;
        case r'purpose_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeCode = valueDes;
          break;
        case r'minimum_summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.minimumSummary = valueDes;
          break;
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateClinicalReferralDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateClinicalReferralDtoBuilder();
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
