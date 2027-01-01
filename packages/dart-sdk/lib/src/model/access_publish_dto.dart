//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'access_publish_dto.g.dart';

/// AccessPublishDto
///
/// Properties:
/// * [intentId]
/// * [draftId]
@BuiltValue()
abstract class AccessPublishDto
    implements Built<AccessPublishDto, AccessPublishDtoBuilder> {
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'draftId')
  String get draftId;

  AccessPublishDto._();

  factory AccessPublishDto([void updates(AccessPublishDtoBuilder b)]) =
      _$AccessPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AccessPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AccessPublishDto> get serializer =>
      _$AccessPublishDtoSerializer();
}

class _$AccessPublishDtoSerializer
    implements PrimitiveSerializer<AccessPublishDto> {
  @override
  final Iterable<Type> types = const [AccessPublishDto, _$AccessPublishDto];

  @override
  final String wireName = r'AccessPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AccessPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'draftId';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AccessPublishDto object, {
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
    required AccessPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'draftId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AccessPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AccessPublishDtoBuilder();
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
