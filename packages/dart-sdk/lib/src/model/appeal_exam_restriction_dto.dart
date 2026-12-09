//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'appeal_exam_restriction_dto.g.dart';

/// AppealExamRestrictionDto
///
/// Properties:
/// * [appealReason] - Grounds of the appeal
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class AppealExamRestrictionDto
    implements
        Built<AppealExamRestrictionDto, AppealExamRestrictionDtoBuilder> {
  /// Grounds of the appeal
  @BuiltValueField(wireName: r'appeal_reason')
  String get appealReason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AppealExamRestrictionDto._();

  factory AppealExamRestrictionDto([
    void updates(AppealExamRestrictionDtoBuilder b),
  ]) = _$AppealExamRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AppealExamRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AppealExamRestrictionDto> get serializer =>
      _$AppealExamRestrictionDtoSerializer();
}

class _$AppealExamRestrictionDtoSerializer
    implements PrimitiveSerializer<AppealExamRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    AppealExamRestrictionDto,
    _$AppealExamRestrictionDto,
  ];

  @override
  final String wireName = r'AppealExamRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AppealExamRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'appeal_reason';
    yield serializers.serialize(
      object.appealReason,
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
    AppealExamRestrictionDto object, {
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
    required AppealExamRestrictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'appeal_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealReason = valueDes;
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
  AppealExamRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AppealExamRestrictionDtoBuilder();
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
