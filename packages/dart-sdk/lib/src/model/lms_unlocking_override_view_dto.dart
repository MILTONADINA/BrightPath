//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_override_view_dto.g.dart';

/// LmsUnlockingOverrideViewDto
///
/// Properties:
/// * [overrideId]
/// * [supersedesId]
@BuiltValue()
abstract class LmsUnlockingOverrideViewDto
    implements
        Built<LmsUnlockingOverrideViewDto, LmsUnlockingOverrideViewDtoBuilder> {
  @BuiltValueField(wireName: r'override_id')
  String get overrideId;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  LmsUnlockingOverrideViewDto._();

  factory LmsUnlockingOverrideViewDto([
    void updates(LmsUnlockingOverrideViewDtoBuilder b),
  ]) = _$LmsUnlockingOverrideViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingOverrideViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingOverrideViewDto> get serializer =>
      _$LmsUnlockingOverrideViewDtoSerializer();
}

class _$LmsUnlockingOverrideViewDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingOverrideViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingOverrideViewDto,
    _$LmsUnlockingOverrideViewDto,
  ];

  @override
  final String wireName = r'LmsUnlockingOverrideViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingOverrideViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'override_id';
    yield serializers.serialize(
      object.overrideId,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingOverrideViewDto object, {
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
    required LmsUnlockingOverrideViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'override_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.overrideId = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingOverrideViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingOverrideViewDtoBuilder();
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
