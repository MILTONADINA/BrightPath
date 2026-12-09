//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_review_correction_dto.g.dart';

/// CreateReviewCorrectionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this correction or appeal
/// * [kind] - Correction resubmits required changes; appeal contests the decision. Neither replaces the original decision.
/// * [reasons] - Reasons for the correction or appeal (at least one)
@BuiltValue()
abstract class CreateReviewCorrectionDto
    implements
        Built<CreateReviewCorrectionDto, CreateReviewCorrectionDtoBuilder> {
  /// Idempotency key for this correction or appeal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Correction resubmits required changes; appeal contests the decision. Neither replaces the original decision.
  @BuiltValueField(wireName: r'kind')
  CreateReviewCorrectionDtoKindEnum get kind;
  // enum kindEnum {  correction,  appeal,  };

  /// Reasons for the correction or appeal (at least one)
  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  CreateReviewCorrectionDto._();

  factory CreateReviewCorrectionDto([
    void updates(CreateReviewCorrectionDtoBuilder b),
  ]) = _$CreateReviewCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateReviewCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateReviewCorrectionDto> get serializer =>
      _$CreateReviewCorrectionDtoSerializer();
}

class _$CreateReviewCorrectionDtoSerializer
    implements PrimitiveSerializer<CreateReviewCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    CreateReviewCorrectionDto,
    _$CreateReviewCorrectionDto,
  ];

  @override
  final String wireName = r'CreateReviewCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateReviewCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CreateReviewCorrectionDtoKindEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateReviewCorrectionDto object, {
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
    required CreateReviewCorrectionDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateReviewCorrectionDtoKindEnum,
                    ),
                  )
                  as CreateReviewCorrectionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateReviewCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateReviewCorrectionDtoBuilder();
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

class CreateReviewCorrectionDtoKindEnum extends EnumClass {
  /// Correction resubmits required changes; appeal contests the decision. Neither replaces the original decision.
  @BuiltValueEnumConst(wireName: r'correction')
  static const CreateReviewCorrectionDtoKindEnum correction =
      _$createReviewCorrectionDtoKindEnum_correction;

  /// Correction resubmits required changes; appeal contests the decision. Neither replaces the original decision.
  @BuiltValueEnumConst(wireName: r'appeal')
  static const CreateReviewCorrectionDtoKindEnum appeal =
      _$createReviewCorrectionDtoKindEnum_appeal;

  static Serializer<CreateReviewCorrectionDtoKindEnum> get serializer =>
      _$createReviewCorrectionDtoKindEnumSerializer;

  const CreateReviewCorrectionDtoKindEnum._(String name) : super(name);

  static BuiltSet<CreateReviewCorrectionDtoKindEnum> get values =>
      _$createReviewCorrectionDtoKindEnumValues;
  static CreateReviewCorrectionDtoKindEnum valueOf(String name) =>
      _$createReviewCorrectionDtoKindEnumValueOf(name);
}
