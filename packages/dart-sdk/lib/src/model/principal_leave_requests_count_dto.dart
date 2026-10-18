//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_leave_requests_count_dto.g.dart';

/// PrincipalLeaveRequestsCountDto
///
/// Properties:
/// * [count]
@BuiltValue()
abstract class PrincipalLeaveRequestsCountDto
    implements
        Built<
          PrincipalLeaveRequestsCountDto,
          PrincipalLeaveRequestsCountDtoBuilder
        > {
  @BuiltValueField(wireName: r'count')
  num get count;

  PrincipalLeaveRequestsCountDto._();

  factory PrincipalLeaveRequestsCountDto([
    void updates(PrincipalLeaveRequestsCountDtoBuilder b),
  ]) = _$PrincipalLeaveRequestsCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalLeaveRequestsCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalLeaveRequestsCountDto> get serializer =>
      _$PrincipalLeaveRequestsCountDtoSerializer();
}

class _$PrincipalLeaveRequestsCountDtoSerializer
    implements PrimitiveSerializer<PrincipalLeaveRequestsCountDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalLeaveRequestsCountDto,
    _$PrincipalLeaveRequestsCountDto,
  ];

  @override
  final String wireName = r'PrincipalLeaveRequestsCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalLeaveRequestsCountDto object, {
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
    PrincipalLeaveRequestsCountDto object, {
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
    required PrincipalLeaveRequestsCountDtoBuilder result,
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
  PrincipalLeaveRequestsCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalLeaveRequestsCountDtoBuilder();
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
