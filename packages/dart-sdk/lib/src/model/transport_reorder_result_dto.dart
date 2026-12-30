//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_reorder_result_dto.g.dart';

/// TransportReorderResultDto
///
/// Properties:
/// * [count] - Stops re-ordered
@BuiltValue()
abstract class TransportReorderResultDto
    implements
        Built<TransportReorderResultDto, TransportReorderResultDtoBuilder> {
  /// Stops re-ordered
  @BuiltValueField(wireName: r'count')
  num get count;

  TransportReorderResultDto._();

  factory TransportReorderResultDto(
          [void updates(TransportReorderResultDtoBuilder b)]) =
      _$TransportReorderResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportReorderResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportReorderResultDto> get serializer =>
      _$TransportReorderResultDtoSerializer();
}

class _$TransportReorderResultDtoSerializer
    implements PrimitiveSerializer<TransportReorderResultDto> {
  @override
  final Iterable<Type> types = const [
    TransportReorderResultDto,
    _$TransportReorderResultDto
  ];

  @override
  final String wireName = r'TransportReorderResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportReorderResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportReorderResultDto object, {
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
    required TransportReorderResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportReorderResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportReorderResultDtoBuilder();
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
