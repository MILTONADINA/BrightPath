//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_calendar_term_dto.g.dart';

/// RecordBoundaryCalendarTermDto
///
/// Properties:
/// * [termNo]
/// * [label]
/// * [startsOn] - School-local calendar day
/// * [endsOn] - School-local calendar day
@BuiltValue()
abstract class RecordBoundaryCalendarTermDto
    implements
        Built<
          RecordBoundaryCalendarTermDto,
          RecordBoundaryCalendarTermDtoBuilder
        > {
  @BuiltValueField(wireName: r'term_no')
  num get termNo;

  @BuiltValueField(wireName: r'label')
  String get label;

  /// School-local calendar day
  @BuiltValueField(wireName: r'starts_on')
  String get startsOn;

  /// School-local calendar day
  @BuiltValueField(wireName: r'ends_on')
  String get endsOn;

  RecordBoundaryCalendarTermDto._();

  factory RecordBoundaryCalendarTermDto([
    void updates(RecordBoundaryCalendarTermDtoBuilder b),
  ]) = _$RecordBoundaryCalendarTermDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCalendarTermDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCalendarTermDto> get serializer =>
      _$RecordBoundaryCalendarTermDtoSerializer();
}

class _$RecordBoundaryCalendarTermDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCalendarTermDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCalendarTermDto,
    _$RecordBoundaryCalendarTermDto,
  ];

  @override
  final String wireName = r'RecordBoundaryCalendarTermDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCalendarTermDto object, {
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
    RecordBoundaryCalendarTermDto object, {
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
    required RecordBoundaryCalendarTermDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'term_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.termNo = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'starts_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startsOn = valueDes;
          break;
        case r'ends_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  RecordBoundaryCalendarTermDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCalendarTermDtoBuilder();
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
