//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_override_cursor_response_dto.g.dart';

/// LmsUnlockingOverrideCursorResponseDto
///
/// Properties:
/// * [afterCreatedAt]
/// * [afterId]
@BuiltValue()
abstract class LmsUnlockingOverrideCursorResponseDto
    implements
        Built<
          LmsUnlockingOverrideCursorResponseDto,
          LmsUnlockingOverrideCursorResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'after_created_at')
  DateTime get afterCreatedAt;

  @BuiltValueField(wireName: r'after_id')
  String get afterId;

  LmsUnlockingOverrideCursorResponseDto._();

  factory LmsUnlockingOverrideCursorResponseDto([
    void updates(LmsUnlockingOverrideCursorResponseDtoBuilder b),
  ]) = _$LmsUnlockingOverrideCursorResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingOverrideCursorResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingOverrideCursorResponseDto> get serializer =>
      _$LmsUnlockingOverrideCursorResponseDtoSerializer();
}

class _$LmsUnlockingOverrideCursorResponseDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingOverrideCursorResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingOverrideCursorResponseDto,
    _$LmsUnlockingOverrideCursorResponseDto,
  ];

  @override
  final String wireName = r'LmsUnlockingOverrideCursorResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingOverrideCursorResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'after_created_at';
    yield serializers.serialize(
      object.afterCreatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'after_id';
    yield serializers.serialize(
      object.afterId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingOverrideCursorResponseDto object, {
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
    required LmsUnlockingOverrideCursorResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'after_created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.afterCreatedAt = valueDes;
          break;
        case r'after_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.afterId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingOverrideCursorResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingOverrideCursorResponseDtoBuilder();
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
