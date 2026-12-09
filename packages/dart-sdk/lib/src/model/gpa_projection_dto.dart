//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gpa_projection_dto.g.dart';

/// GpaProjectionDto
///
/// Properties:
/// * [intentId] - Client idempotency key. A retry returns the same projection version.
@BuiltValue()
abstract class GpaProjectionDto
    implements Built<GpaProjectionDto, GpaProjectionDtoBuilder> {
  /// Client idempotency key. A retry returns the same projection version.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  GpaProjectionDto._();

  factory GpaProjectionDto([void updates(GpaProjectionDtoBuilder b)]) =
      _$GpaProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GpaProjectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GpaProjectionDto> get serializer =>
      _$GpaProjectionDtoSerializer();
}

class _$GpaProjectionDtoSerializer
    implements PrimitiveSerializer<GpaProjectionDto> {
  @override
  final Iterable<Type> types = const [GpaProjectionDto, _$GpaProjectionDto];

  @override
  final String wireName = r'GpaProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GpaProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GpaProjectionDto object, {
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
    required GpaProjectionDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GpaProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GpaProjectionDtoBuilder();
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
