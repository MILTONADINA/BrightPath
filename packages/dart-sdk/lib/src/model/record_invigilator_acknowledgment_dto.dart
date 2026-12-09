//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_invigilator_acknowledgment_dto.g.dart';

/// RecordInvigilatorAcknowledgmentDto
///
/// Properties:
/// * [tertiaryExamTimetableId] - Timetable slot
/// * [staffId] - Acknowledging staff member
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordInvigilatorAcknowledgmentDto
    implements
        Built<
          RecordInvigilatorAcknowledgmentDto,
          RecordInvigilatorAcknowledgmentDtoBuilder
        > {
  /// Timetable slot
  @BuiltValueField(wireName: r'tertiary_exam_timetable_id')
  String get tertiaryExamTimetableId;

  /// Acknowledging staff member
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordInvigilatorAcknowledgmentDto._();

  factory RecordInvigilatorAcknowledgmentDto([
    void updates(RecordInvigilatorAcknowledgmentDtoBuilder b),
  ]) = _$RecordInvigilatorAcknowledgmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordInvigilatorAcknowledgmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordInvigilatorAcknowledgmentDto> get serializer =>
      _$RecordInvigilatorAcknowledgmentDtoSerializer();
}

class _$RecordInvigilatorAcknowledgmentDtoSerializer
    implements PrimitiveSerializer<RecordInvigilatorAcknowledgmentDto> {
  @override
  final Iterable<Type> types = const [
    RecordInvigilatorAcknowledgmentDto,
    _$RecordInvigilatorAcknowledgmentDto,
  ];

  @override
  final String wireName = r'RecordInvigilatorAcknowledgmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordInvigilatorAcknowledgmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tertiary_exam_timetable_id';
    yield serializers.serialize(
      object.tertiaryExamTimetableId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordInvigilatorAcknowledgmentDto object, {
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
    required RecordInvigilatorAcknowledgmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tertiary_exam_timetable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tertiaryExamTimetableId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordInvigilatorAcknowledgmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordInvigilatorAcknowledgmentDtoBuilder();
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
