//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_route_list_count_dto.g.dart';

/// TransportRouteListCountDto
///
/// Properties:
/// * [transportAssignments] - Active enrolments of non-deleted students
@BuiltValue()
abstract class TransportRouteListCountDto
    implements
        Built<TransportRouteListCountDto, TransportRouteListCountDtoBuilder> {
  /// Active enrolments of non-deleted students
  @BuiltValueField(wireName: r'transport_assignments')
  num get transportAssignments;

  TransportRouteListCountDto._();

  factory TransportRouteListCountDto(
          [void updates(TransportRouteListCountDtoBuilder b)]) =
      _$TransportRouteListCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportRouteListCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportRouteListCountDto> get serializer =>
      _$TransportRouteListCountDtoSerializer();
}

class _$TransportRouteListCountDtoSerializer
    implements PrimitiveSerializer<TransportRouteListCountDto> {
  @override
  final Iterable<Type> types = const [
    TransportRouteListCountDto,
    _$TransportRouteListCountDto
  ];

  @override
  final String wireName = r'TransportRouteListCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportRouteListCountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transport_assignments';
    yield serializers.serialize(
      object.transportAssignments,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportRouteListCountDto object, {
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
    required TransportRouteListCountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transport_assignments':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.transportAssignments = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportRouteListCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportRouteListCountDtoBuilder();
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
