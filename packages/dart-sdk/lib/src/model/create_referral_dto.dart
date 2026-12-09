//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_referral_dto.g.dart';

/// CreateReferralDto
///
/// Properties:
/// * [learnerId] - Learner in the caller school
/// * [categoryCode]
/// * [reasonShort]
/// * [intentId] - Referral intent; one referral per intent
@BuiltValue()
abstract class CreateReferralDto
    implements Built<CreateReferralDto, CreateReferralDtoBuilder> {
  /// Learner in the caller school
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'category_code')
  String get categoryCode;

  @BuiltValueField(wireName: r'reason_short')
  String? get reasonShort;

  /// Referral intent; one referral per intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CreateReferralDto._();

  factory CreateReferralDto([void updates(CreateReferralDtoBuilder b)]) =
      _$CreateReferralDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateReferralDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateReferralDto> get serializer =>
      _$CreateReferralDtoSerializer();
}

class _$CreateReferralDtoSerializer
    implements PrimitiveSerializer<CreateReferralDto> {
  @override
  final Iterable<Type> types = const [CreateReferralDto, _$CreateReferralDto];

  @override
  final String wireName = r'CreateReferralDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateReferralDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'category_code';
    yield serializers.serialize(
      object.categoryCode,
      specifiedType: const FullType(String),
    );
    if (object.reasonShort != null) {
      yield r'reason_short';
      yield serializers.serialize(
        object.reasonShort,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateReferralDto object, {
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
    required CreateReferralDtoBuilder result,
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
        case r'category_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.categoryCode = valueDes;
          break;
        case r'reason_short':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonShort = valueDes;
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
  CreateReferralDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateReferralDtoBuilder();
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
