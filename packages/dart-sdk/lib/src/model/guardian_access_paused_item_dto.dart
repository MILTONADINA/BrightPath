//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_access_paused_item_dto.g.dart';

/// GuardianAccessPausedItemDto
///
/// Properties:
/// * [learner]
@BuiltValue()
abstract class GuardianAccessPausedItemDto
    implements
        Built<GuardianAccessPausedItemDto, GuardianAccessPausedItemDtoBuilder> {
  @BuiltValueField(wireName: r'learner')
  String get learner;

  GuardianAccessPausedItemDto._();

  factory GuardianAccessPausedItemDto(
          [void updates(GuardianAccessPausedItemDtoBuilder b)]) =
      _$GuardianAccessPausedItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianAccessPausedItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianAccessPausedItemDto> get serializer =>
      _$GuardianAccessPausedItemDtoSerializer();
}

class _$GuardianAccessPausedItemDtoSerializer
    implements PrimitiveSerializer<GuardianAccessPausedItemDto> {
  @override
  final Iterable<Type> types = const [
    GuardianAccessPausedItemDto,
    _$GuardianAccessPausedItemDto
  ];

  @override
  final String wireName = r'GuardianAccessPausedItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianAccessPausedItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner';
    yield serializers.serialize(
      object.learner,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianAccessPausedItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required GuardianAccessPausedItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learner = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianAccessPausedItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianAccessPausedItemDtoBuilder();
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
