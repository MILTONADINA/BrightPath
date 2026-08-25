//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_broadcast_dto.g.dart';

/// UpdateBroadcastDto
///
/// Properties:
/// * [sentCount]
/// * [deliveredCount]
/// * [failedCount]
@BuiltValue()
abstract class UpdateBroadcastDto
    implements Built<UpdateBroadcastDto, UpdateBroadcastDtoBuilder> {
  @BuiltValueField(wireName: r'sentCount')
  num? get sentCount;

  @BuiltValueField(wireName: r'deliveredCount')
  num? get deliveredCount;

  @BuiltValueField(wireName: r'failedCount')
  num? get failedCount;

  UpdateBroadcastDto._();

  factory UpdateBroadcastDto([void updates(UpdateBroadcastDtoBuilder b)]) =
      _$UpdateBroadcastDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateBroadcastDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateBroadcastDto> get serializer =>
      _$UpdateBroadcastDtoSerializer();
}

class _$UpdateBroadcastDtoSerializer
    implements PrimitiveSerializer<UpdateBroadcastDto> {
  @override
  final Iterable<Type> types = const [UpdateBroadcastDto, _$UpdateBroadcastDto];

  @override
  final String wireName = r'UpdateBroadcastDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateBroadcastDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.sentCount != null) {
      yield r'sentCount';
      yield serializers.serialize(
        object.sentCount,
        specifiedType: const FullType(num),
      );
    }
    if (object.deliveredCount != null) {
      yield r'deliveredCount';
      yield serializers.serialize(
        object.deliveredCount,
        specifiedType: const FullType(num),
      );
    }
    if (object.failedCount != null) {
      yield r'failedCount';
      yield serializers.serialize(
        object.failedCount,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateBroadcastDto object, {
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
    required UpdateBroadcastDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sentCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sentCount = valueDes;
          break;
        case r'deliveredCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.deliveredCount = valueDes;
          break;
        case r'failedCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.failedCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateBroadcastDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateBroadcastDtoBuilder();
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
