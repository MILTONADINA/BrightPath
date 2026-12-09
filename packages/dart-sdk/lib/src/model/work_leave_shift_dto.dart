//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_shift_dto.g.dart';

/// WorkLeaveShiftDto
///
/// Properties:
/// * [dayOfWeek] - ISO weekday, 1 = Monday
/// * [startsLocal]
/// * [endsLocal]
@BuiltValue()
abstract class WorkLeaveShiftDto
    implements Built<WorkLeaveShiftDto, WorkLeaveShiftDtoBuilder> {
  /// ISO weekday, 1 = Monday
  @BuiltValueField(wireName: r'day_of_week')
  num get dayOfWeek;

  @BuiltValueField(wireName: r'starts_local')
  String get startsLocal;

  @BuiltValueField(wireName: r'ends_local')
  String get endsLocal;

  WorkLeaveShiftDto._();

  factory WorkLeaveShiftDto([void updates(WorkLeaveShiftDtoBuilder b)]) =
      _$WorkLeaveShiftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveShiftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveShiftDto> get serializer =>
      _$WorkLeaveShiftDtoSerializer();
}

class _$WorkLeaveShiftDtoSerializer
    implements PrimitiveSerializer<WorkLeaveShiftDto> {
  @override
  final Iterable<Type> types = const [WorkLeaveShiftDto, _$WorkLeaveShiftDto];

  @override
  final String wireName = r'WorkLeaveShiftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveShiftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'day_of_week';
    yield serializers.serialize(
      object.dayOfWeek,
      specifiedType: const FullType(num),
    );
    yield r'starts_local';
    yield serializers.serialize(
      object.startsLocal,
      specifiedType: const FullType(String),
    );
    yield r'ends_local';
    yield serializers.serialize(
      object.endsLocal,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveShiftDto object, {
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
    required WorkLeaveShiftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'day_of_week':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.dayOfWeek = valueDes;
          break;
        case r'starts_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startsLocal = valueDes;
          break;
        case r'ends_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endsLocal = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveShiftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveShiftDtoBuilder();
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
