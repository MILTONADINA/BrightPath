//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_custody_gap_view.g.dart';

/// UniversityExamCustodyGapView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [timetableId]
/// * [handoverKind]
/// * [gapFromActor]
/// * [gapToActor]
/// * [gapReason]
/// * [recordedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamCustodyGapView
    implements
        Built<
          UniversityExamCustodyGapView,
          UniversityExamCustodyGapViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'timetable_id')
  String get timetableId;

  @BuiltValueField(wireName: r'handover_kind')
  String get handoverKind;

  @BuiltValueField(wireName: r'gap_from_actor')
  String get gapFromActor;

  @BuiltValueField(wireName: r'gap_to_actor')
  String get gapToActor;

  @BuiltValueField(wireName: r'gap_reason')
  String get gapReason;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamCustodyGapView._();

  factory UniversityExamCustodyGapView([
    void updates(UniversityExamCustodyGapViewBuilder b),
  ]) = _$UniversityExamCustodyGapView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamCustodyGapViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamCustodyGapView> get serializer =>
      _$UniversityExamCustodyGapViewSerializer();
}

class _$UniversityExamCustodyGapViewSerializer
    implements PrimitiveSerializer<UniversityExamCustodyGapView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamCustodyGapView,
    _$UniversityExamCustodyGapView,
  ];

  @override
  final String wireName = r'UniversityExamCustodyGapView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamCustodyGapView object, {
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
    yield r'timetable_id';
    yield serializers.serialize(
      object.timetableId,
      specifiedType: const FullType(String),
    );
    yield r'handover_kind';
    yield serializers.serialize(
      object.handoverKind,
      specifiedType: const FullType(String),
    );
    yield r'gap_from_actor';
    yield serializers.serialize(
      object.gapFromActor,
      specifiedType: const FullType(String),
    );
    yield r'gap_to_actor';
    yield serializers.serialize(
      object.gapToActor,
      specifiedType: const FullType(String),
    );
    yield r'gap_reason';
    yield serializers.serialize(
      object.gapReason,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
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
    UniversityExamCustodyGapView object, {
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
    required UniversityExamCustodyGapViewBuilder result,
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
        case r'timetable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timetableId = valueDes;
          break;
        case r'handover_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handoverKind = valueDes;
          break;
        case r'gap_from_actor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gapFromActor = valueDes;
          break;
        case r'gap_to_actor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gapToActor = valueDes;
          break;
        case r'gap_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gapReason = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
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
  UniversityExamCustodyGapView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamCustodyGapViewBuilder();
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
