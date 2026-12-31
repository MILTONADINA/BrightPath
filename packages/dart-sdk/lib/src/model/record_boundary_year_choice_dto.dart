//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/record_boundary_published_calendar_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_year_choice_dto.g.dart';

/// RecordBoundaryYearChoiceDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [startDate]
/// * [endDate]
/// * [publishedCalendar]
@BuiltValue()
abstract class RecordBoundaryYearChoiceDto
    implements
        Built<RecordBoundaryYearChoiceDto, RecordBoundaryYearChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'start_date')
  Date get startDate;

  @BuiltValueField(wireName: r'end_date')
  Date get endDate;

  @BuiltValueField(wireName: r'published_calendar')
  RecordBoundaryPublishedCalendarDto? get publishedCalendar;

  RecordBoundaryYearChoiceDto._();

  factory RecordBoundaryYearChoiceDto(
          [void updates(RecordBoundaryYearChoiceDtoBuilder b)]) =
      _$RecordBoundaryYearChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryYearChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryYearChoiceDto> get serializer =>
      _$RecordBoundaryYearChoiceDtoSerializer();
}

class _$RecordBoundaryYearChoiceDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryYearChoiceDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryYearChoiceDto,
    _$RecordBoundaryYearChoiceDto
  ];

  @override
  final String wireName = r'RecordBoundaryYearChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryYearChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(Date),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(Date),
    );
    yield r'published_calendar';
    yield object.publishedCalendar == null
        ? null
        : serializers.serialize(
            object.publishedCalendar,
            specifiedType:
                const FullType.nullable(RecordBoundaryPublishedCalendarDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryYearChoiceDto object, {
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
    required RecordBoundaryYearChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'start_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.endDate = valueDes;
          break;
        case r'published_calendar':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(RecordBoundaryPublishedCalendarDto),
          ) as RecordBoundaryPublishedCalendarDto?;
          if (valueDes == null) continue;
          result.publishedCalendar.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryYearChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryYearChoiceDtoBuilder();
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
