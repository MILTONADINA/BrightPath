//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_clinical_referral_dto.g.dart';

/// IssueClinicalReferralDto
///
/// Properties:
/// * [learnerId] - Learner UUID
/// * [intentId] - Client intent id for replay
/// * [recipientRef] - Recipient reference (registry)
/// * [purposeCode] - Referral purpose code
/// * [minimumSummary] - Minimum data for the recipient
@BuiltValue()
abstract class IssueClinicalReferralDto
    implements
        Built<IssueClinicalReferralDto, IssueClinicalReferralDtoBuilder> {
  /// Learner UUID
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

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

  IssueClinicalReferralDto._();

  factory IssueClinicalReferralDto([
    void updates(IssueClinicalReferralDtoBuilder b),
  ]) = _$IssueClinicalReferralDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueClinicalReferralDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueClinicalReferralDto> get serializer =>
      _$IssueClinicalReferralDtoSerializer();
}

class _$IssueClinicalReferralDtoSerializer
    implements PrimitiveSerializer<IssueClinicalReferralDto> {
  @override
  final Iterable<Type> types = const [
    IssueClinicalReferralDto,
    _$IssueClinicalReferralDto,
  ];

  @override
  final String wireName = r'IssueClinicalReferralDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueClinicalReferralDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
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
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueClinicalReferralDto object, {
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
    required IssueClinicalReferralDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssueClinicalReferralDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueClinicalReferralDtoBuilder();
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
