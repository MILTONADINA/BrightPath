//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_calendar_settings_dto.g.dart';

/// UpdateCalendarSettingsDto
///
/// Properties:
/// * [weekendDays] - Weekend day indices (0=Sunday … 6=Saturday)
/// * [workWeekStart] - First day of the work week (0=Sunday … 6=Saturday)
/// * [academicYearStartMonth] - Month the academic year starts (1=January … 12=December)
@BuiltValue()
abstract class UpdateCalendarSettingsDto
    implements
        Built<UpdateCalendarSettingsDto, UpdateCalendarSettingsDtoBuilder> {
  /// Weekend day indices (0=Sunday … 6=Saturday)
  @BuiltValueField(wireName: r'weekend_days')
  BuiltList<num> get weekendDays;

  /// First day of the work week (0=Sunday … 6=Saturday)
  @BuiltValueField(wireName: r'work_week_start')
  num get workWeekStart;

  /// Month the academic year starts (1=January … 12=December)
  @BuiltValueField(wireName: r'academic_year_start_month')
  num get academicYearStartMonth;

  UpdateCalendarSettingsDto._();

  factory UpdateCalendarSettingsDto([
    void updates(UpdateCalendarSettingsDtoBuilder b),
  ]) = _$UpdateCalendarSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCalendarSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCalendarSettingsDto> get serializer =>
      _$UpdateCalendarSettingsDtoSerializer();
}

class _$UpdateCalendarSettingsDtoSerializer
    implements PrimitiveSerializer<UpdateCalendarSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpdateCalendarSettingsDto,
    _$UpdateCalendarSettingsDto,
  ];

  @override
  final String wireName = r'UpdateCalendarSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCalendarSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'weekend_days';
    yield serializers.serialize(
      object.weekendDays,
      specifiedType: const FullType(BuiltList, [FullType(num)]),
    );
    yield r'work_week_start';
    yield serializers.serialize(
      object.workWeekStart,
      specifiedType: const FullType(num),
    );
    yield r'academic_year_start_month';
    yield serializers.serialize(
      object.academicYearStartMonth,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCalendarSettingsDto object, {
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
    required UpdateCalendarSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'weekend_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [FullType(num)]),
                  )
                  as BuiltList<num>;
          result.weekendDays.replace(valueDes);
          break;
        case r'work_week_start':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.workWeekStart = valueDes;
          break;
        case r'academic_year_start_month':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.academicYearStartMonth = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCalendarSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCalendarSettingsDtoBuilder();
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
