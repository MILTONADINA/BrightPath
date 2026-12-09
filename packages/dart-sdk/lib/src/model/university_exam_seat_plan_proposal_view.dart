//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_exam_seat_plan_draft_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_seat_plan_proposal_view.g.dart';

/// UniversityExamSeatPlanProposalView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [timetableId]
/// * [planVersion]
/// * [status]
/// * [inputDigest]
/// * [capacity]
/// * [invigilatorsRequired]
/// * [intentId]
/// * [proposedBy]
/// * [publishIntentId]
/// * [publishedBy]
/// * [publishedAt]
/// * [createdAt]
/// * [items] - Present on the first proposal; a replay returns the stored plan row only
@BuiltValue()
abstract class UniversityExamSeatPlanProposalView
    implements
        Built<
          UniversityExamSeatPlanProposalView,
          UniversityExamSeatPlanProposalViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'timetable_id')
  String get timetableId;

  @BuiltValueField(wireName: r'plan_version')
  int get planVersion;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'input_digest')
  String get inputDigest;

  @BuiltValueField(wireName: r'capacity')
  int get capacity;

  @BuiltValueField(wireName: r'invigilators_required')
  int get invigilatorsRequired;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'proposed_by')
  String get proposedBy;

  @BuiltValueField(wireName: r'publish_intent_id')
  String? get publishIntentId;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Present on the first proposal; a replay returns the stored plan row only
  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityExamSeatPlanDraftItemView>? get items;

  UniversityExamSeatPlanProposalView._();

  factory UniversityExamSeatPlanProposalView([
    void updates(UniversityExamSeatPlanProposalViewBuilder b),
  ]) = _$UniversityExamSeatPlanProposalView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamSeatPlanProposalViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamSeatPlanProposalView> get serializer =>
      _$UniversityExamSeatPlanProposalViewSerializer();
}

class _$UniversityExamSeatPlanProposalViewSerializer
    implements PrimitiveSerializer<UniversityExamSeatPlanProposalView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamSeatPlanProposalView,
    _$UniversityExamSeatPlanProposalView,
  ];

  @override
  final String wireName = r'UniversityExamSeatPlanProposalView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamSeatPlanProposalView object, {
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
    yield r'plan_version';
    yield serializers.serialize(
      object.planVersion,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'input_digest';
    yield serializers.serialize(
      object.inputDigest,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(int),
    );
    yield r'invigilators_required';
    yield serializers.serialize(
      object.invigilatorsRequired,
      specifiedType: const FullType(int),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'proposed_by';
    yield serializers.serialize(
      object.proposedBy,
      specifiedType: const FullType(String),
    );
    yield r'publish_intent_id';
    yield object.publishIntentId == null
        ? null
        : serializers.serialize(
            object.publishIntentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_by';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.items != null) {
      yield r'items';
      yield serializers.serialize(
        object.items,
        specifiedType: const FullType(BuiltList, [
          FullType(UniversityExamSeatPlanDraftItemView),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamSeatPlanProposalView object, {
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
    required UniversityExamSeatPlanProposalViewBuilder result,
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
        case r'plan_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.planVersion = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'input_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inputDigest = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.capacity = valueDes;
          break;
        case r'invigilators_required':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.invigilatorsRequired = valueDes;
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
        case r'proposed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proposedBy = valueDes;
          break;
        case r'publish_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishIntentId = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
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
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityExamSeatPlanDraftItemView),
                    ]),
                  )
                  as BuiltList<UniversityExamSeatPlanDraftItemView>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamSeatPlanProposalView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamSeatPlanProposalViewBuilder();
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
