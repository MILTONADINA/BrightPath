//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_arrangement_request_view.g.dart';

/// UniversityExamArrangementRequestView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [registrationId]
/// * [requestedBy]
/// * [reason]
/// * [intentId]
/// * [localTime]
/// * [clockTimezone]
/// * [requestedInstant]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamArrangementRequestView
    implements
        Built<
          UniversityExamArrangementRequestView,
          UniversityExamArrangementRequestViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'local_time')
  DateTime get localTime;

  @BuiltValueField(wireName: r'clock_timezone')
  String get clockTimezone;

  @BuiltValueField(wireName: r'requested_instant')
  DateTime get requestedInstant;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamArrangementRequestView._();

  factory UniversityExamArrangementRequestView([
    void updates(UniversityExamArrangementRequestViewBuilder b),
  ]) = _$UniversityExamArrangementRequestView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamArrangementRequestViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamArrangementRequestView> get serializer =>
      _$UniversityExamArrangementRequestViewSerializer();
}

class _$UniversityExamArrangementRequestViewSerializer
    implements PrimitiveSerializer<UniversityExamArrangementRequestView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamArrangementRequestView,
    _$UniversityExamArrangementRequestView,
  ];

  @override
  final String wireName = r'UniversityExamArrangementRequestView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamArrangementRequestView object, {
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
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    yield r'requested_instant';
    yield serializers.serialize(
      object.requestedInstant,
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
    UniversityExamArrangementRequestView object, {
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
    required UniversityExamArrangementRequestViewBuilder result,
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
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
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
        case r'requested_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.requestedInstant = valueDes;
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
  UniversityExamArrangementRequestView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamArrangementRequestViewBuilder();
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
