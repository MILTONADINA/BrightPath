//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_invigilator_acknowledgment_view.g.dart';

/// UniversityExamInvigilatorAcknowledgmentView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [tertiaryExamTimetableId]
/// * [staffId]
/// * [acknowledgedBy]
/// * [intentId]
/// * [localTime]
/// * [clockTimezone]
/// * [acknowledgedInstant]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamInvigilatorAcknowledgmentView
    implements
        Built<
          UniversityExamInvigilatorAcknowledgmentView,
          UniversityExamInvigilatorAcknowledgmentViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tertiary_exam_timetable_id')
  String get tertiaryExamTimetableId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'acknowledged_by')
  String get acknowledgedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'local_time')
  DateTime get localTime;

  @BuiltValueField(wireName: r'clock_timezone')
  String get clockTimezone;

  @BuiltValueField(wireName: r'acknowledged_instant')
  DateTime get acknowledgedInstant;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamInvigilatorAcknowledgmentView._();

  factory UniversityExamInvigilatorAcknowledgmentView([
    void updates(UniversityExamInvigilatorAcknowledgmentViewBuilder b),
  ]) = _$UniversityExamInvigilatorAcknowledgmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamInvigilatorAcknowledgmentViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamInvigilatorAcknowledgmentView>
  get serializer => _$UniversityExamInvigilatorAcknowledgmentViewSerializer();
}

class _$UniversityExamInvigilatorAcknowledgmentViewSerializer
    implements
        PrimitiveSerializer<UniversityExamInvigilatorAcknowledgmentView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamInvigilatorAcknowledgmentView,
    _$UniversityExamInvigilatorAcknowledgmentView,
  ];

  @override
  final String wireName = r'UniversityExamInvigilatorAcknowledgmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamInvigilatorAcknowledgmentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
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
    yield r'acknowledged_by';
    yield serializers.serialize(
      object.acknowledgedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'local_time';
    yield serializers.serialize(
      object.localTime,
      specifiedType: const FullType(DateTime),
    );
    yield r'clock_timezone';
    yield serializers.serialize(
      object.clockTimezone,
      specifiedType: const FullType(String),
    );
    yield r'acknowledged_instant';
    yield serializers.serialize(
      object.acknowledgedInstant,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamInvigilatorAcknowledgmentView object, {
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
    required UniversityExamInvigilatorAcknowledgmentViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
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
        case r'acknowledged_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.acknowledgedBy = valueDes;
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
        case r'local_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.localTime = valueDes;
          break;
        case r'clock_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clockTimezone = valueDes;
          break;
        case r'acknowledged_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.acknowledgedInstant = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamInvigilatorAcknowledgmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamInvigilatorAcknowledgmentViewBuilder();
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
