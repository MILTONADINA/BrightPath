//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_work_leave_day_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_days_response_dto.g.dart';

/// StaffWorkLeaveDaysResponseDto
///
/// Properties:
/// * [staffId]
/// * [days]
@BuiltValue()
abstract class StaffWorkLeaveDaysResponseDto
    implements
        Built<
          StaffWorkLeaveDaysResponseDto,
          StaffWorkLeaveDaysResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'days')
  BuiltList<StaffWorkLeaveDayDto> get days;

  StaffWorkLeaveDaysResponseDto._();

  factory StaffWorkLeaveDaysResponseDto([
    void updates(StaffWorkLeaveDaysResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveDaysResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveDaysResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveDaysResponseDto> get serializer =>
      _$StaffWorkLeaveDaysResponseDtoSerializer();
}

class _$StaffWorkLeaveDaysResponseDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveDaysResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveDaysResponseDto,
    _$StaffWorkLeaveDaysResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveDaysResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveDaysResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'days';
    yield serializers.serialize(
      object.days,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffWorkLeaveDayDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveDaysResponseDto object, {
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
    required StaffWorkLeaveDaysResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveDayDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveDayDto>;
          result.days.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveDaysResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveDaysResponseDtoBuilder();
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
