//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_register_discard_response_dto.g.dart';

/// AttendanceRegisterDiscardResponseDto
///
/// Properties:
/// * [count]
@BuiltValue()
abstract class AttendanceRegisterDiscardResponseDto
    implements
        Built<
          AttendanceRegisterDiscardResponseDto,
          AttendanceRegisterDiscardResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'count')
  num get count;

  AttendanceRegisterDiscardResponseDto._();

  factory AttendanceRegisterDiscardResponseDto([
    void updates(AttendanceRegisterDiscardResponseDtoBuilder b),
  ]) = _$AttendanceRegisterDiscardResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceRegisterDiscardResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceRegisterDiscardResponseDto> get serializer =>
      _$AttendanceRegisterDiscardResponseDtoSerializer();
}

class _$AttendanceRegisterDiscardResponseDtoSerializer
    implements PrimitiveSerializer<AttendanceRegisterDiscardResponseDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceRegisterDiscardResponseDto,
    _$AttendanceRegisterDiscardResponseDto,
  ];

  @override
  final String wireName = r'AttendanceRegisterDiscardResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceRegisterDiscardResponseDto object, {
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
    AttendanceRegisterDiscardResponseDto object, {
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
    required AttendanceRegisterDiscardResponseDtoBuilder result,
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
  AttendanceRegisterDiscardResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceRegisterDiscardResponseDtoBuilder();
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
