//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timesheet_correction_entry_dto.g.dart';

/// TimesheetCorrectionEntryDto
///
/// Properties:
/// * [date] - Day being corrected
/// * [approvedMinutes] - Minutes approved for the day
@BuiltValue()
abstract class TimesheetCorrectionEntryDto
    implements
        Built<TimesheetCorrectionEntryDto, TimesheetCorrectionEntryDtoBuilder> {
  /// Day being corrected
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Minutes approved for the day
  @BuiltValueField(wireName: r'approved_minutes')
  num get approvedMinutes;

  TimesheetCorrectionEntryDto._();

  factory TimesheetCorrectionEntryDto([
    void updates(TimesheetCorrectionEntryDtoBuilder b),
  ]) = _$TimesheetCorrectionEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimesheetCorrectionEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimesheetCorrectionEntryDto> get serializer =>
      _$TimesheetCorrectionEntryDtoSerializer();
}

class _$TimesheetCorrectionEntryDtoSerializer
    implements PrimitiveSerializer<TimesheetCorrectionEntryDto> {
  @override
  final Iterable<Type> types = const [
    TimesheetCorrectionEntryDto,
    _$TimesheetCorrectionEntryDto,
  ];

  @override
  final String wireName = r'TimesheetCorrectionEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimesheetCorrectionEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    yield r'approved_minutes';
    yield serializers.serialize(
      object.approvedMinutes,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimesheetCorrectionEntryDto object, {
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
    required TimesheetCorrectionEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.date = valueDes;
          break;
        case r'approved_minutes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.approvedMinutes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimesheetCorrectionEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimesheetCorrectionEntryDtoBuilder();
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
