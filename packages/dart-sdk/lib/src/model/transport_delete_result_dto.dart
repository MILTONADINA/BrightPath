//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_delete_result_dto.g.dart';

/// TransportDeleteResultDto
///
/// Properties:
/// * [count] - Rows deleted
@BuiltValue()
abstract class TransportDeleteResultDto
    implements
        Built<TransportDeleteResultDto, TransportDeleteResultDtoBuilder> {
  /// Rows deleted
  @BuiltValueField(wireName: r'count')
  num get count;

  TransportDeleteResultDto._();

  factory TransportDeleteResultDto(
          [void updates(TransportDeleteResultDtoBuilder b)]) =
      _$TransportDeleteResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportDeleteResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportDeleteResultDto> get serializer =>
      _$TransportDeleteResultDtoSerializer();
}

class _$TransportDeleteResultDtoSerializer
    implements PrimitiveSerializer<TransportDeleteResultDto> {
  @override
  final Iterable<Type> types = const [
    TransportDeleteResultDto,
    _$TransportDeleteResultDto
  ];

  @override
  final String wireName = r'TransportDeleteResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportDeleteResultDto object, {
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
    TransportDeleteResultDto object, {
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
    required TransportDeleteResultDtoBuilder result,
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
  TransportDeleteResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportDeleteResultDtoBuilder();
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
