//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'calendar_term_dto.g.dart';

/// CalendarTermDto
///
/// Properties:
/// * [termNo] - Term number within the calendar
/// * [label] - Term label
/// * [startsOn] - Local start date (YYYY-MM-DD)
/// * [endsOn] - Local end date (YYYY-MM-DD)
@BuiltValue()
abstract class CalendarTermDto
    implements Built<CalendarTermDto, CalendarTermDtoBuilder> {
  /// Term number within the calendar
  @BuiltValueField(wireName: r'term_no')
  num get termNo;

  /// Term label
  @BuiltValueField(wireName: r'label')
  String get label;

  /// Local start date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'starts_on')
  String get startsOn;

  /// Local end date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'ends_on')
  String get endsOn;

  CalendarTermDto._();

  factory CalendarTermDto([void updates(CalendarTermDtoBuilder b)]) =
      _$CalendarTermDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CalendarTermDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CalendarTermDto> get serializer =>
      _$CalendarTermDtoSerializer();
}

class _$CalendarTermDtoSerializer
    implements PrimitiveSerializer<CalendarTermDto> {
  @override
  final Iterable<Type> types = const [CalendarTermDto, _$CalendarTermDto];

  @override
  final String wireName = r'CalendarTermDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CalendarTermDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'term_no';
    yield serializers.serialize(
      object.termNo,
      specifiedType: const FullType(num),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'starts_on';
    yield serializers.serialize(
      object.startsOn,
      specifiedType: const FullType(String),
    );
    yield r'ends_on';
    yield serializers.serialize(
      object.endsOn,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CalendarTermDto object, {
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
    required CalendarTermDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'term_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.termNo = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        case r'starts_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.startsOn = valueDes;
          break;
        case r'ends_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.endsOn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CalendarTermDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CalendarTermDtoBuilder();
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
