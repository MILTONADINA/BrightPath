//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_accommodation_decision_view.g.dart';

/// UniversityExamAccommodationDecisionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [registrationId]
/// * [decisionVersion]
/// * [decisionStatus]
/// * [operationalAdjustments]
/// * [reason]
/// * [recordedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamAccommodationDecisionView
    implements
        Built<
          UniversityExamAccommodationDecisionView,
          UniversityExamAccommodationDecisionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'decision_version')
  int get decisionVersion;

  @BuiltValueField(wireName: r'decision_status')
  String get decisionStatus;

  @BuiltValueField(wireName: r'operational_adjustments')
  BuiltList<String> get operationalAdjustments;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamAccommodationDecisionView._();

  factory UniversityExamAccommodationDecisionView([
    void updates(UniversityExamAccommodationDecisionViewBuilder b),
  ]) = _$UniversityExamAccommodationDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamAccommodationDecisionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamAccommodationDecisionView> get serializer =>
      _$UniversityExamAccommodationDecisionViewSerializer();
}

class _$UniversityExamAccommodationDecisionViewSerializer
    implements PrimitiveSerializer<UniversityExamAccommodationDecisionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamAccommodationDecisionView,
    _$UniversityExamAccommodationDecisionView,
  ];

  @override
  final String wireName = r'UniversityExamAccommodationDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamAccommodationDecisionView object, {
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
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'decision_version';
    yield serializers.serialize(
      object.decisionVersion,
      specifiedType: const FullType(int),
    );
    yield r'decision_status';
    yield serializers.serialize(
      object.decisionStatus,
      specifiedType: const FullType(String),
    );
    yield r'operational_adjustments';
    yield serializers.serialize(
      object.operationalAdjustments,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    UniversityExamAccommodationDecisionView object, {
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
    required UniversityExamAccommodationDecisionViewBuilder result,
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
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'decision_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.decisionVersion = valueDes;
          break;
        case r'decision_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionStatus = valueDes;
          break;
        case r'operational_adjustments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operationalAdjustments.replace(valueDes);
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
  UniversityExamAccommodationDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamAccommodationDecisionViewBuilder();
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
