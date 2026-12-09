//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_integrity_incident_view.g.dart';

/// UniversityExamIntegrityIncidentView
///
/// Properties:
/// * [id]
/// * [timetableId]
/// * [registrationId]
/// * [incidentKind]
/// * [incidentStatus]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamIntegrityIncidentView
    implements
        Built<
          UniversityExamIntegrityIncidentView,
          UniversityExamIntegrityIncidentViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'timetable_id')
  String get timetableId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'incident_kind')
  String get incidentKind;

  @BuiltValueField(wireName: r'incident_status')
  String get incidentStatus;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamIntegrityIncidentView._();

  factory UniversityExamIntegrityIncidentView([
    void updates(UniversityExamIntegrityIncidentViewBuilder b),
  ]) = _$UniversityExamIntegrityIncidentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamIntegrityIncidentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamIntegrityIncidentView> get serializer =>
      _$UniversityExamIntegrityIncidentViewSerializer();
}

class _$UniversityExamIntegrityIncidentViewSerializer
    implements PrimitiveSerializer<UniversityExamIntegrityIncidentView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamIntegrityIncidentView,
    _$UniversityExamIntegrityIncidentView,
  ];

  @override
  final String wireName = r'UniversityExamIntegrityIncidentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamIntegrityIncidentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'timetable_id';
    yield serializers.serialize(
      object.timetableId,
      specifiedType: const FullType(String),
    );
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'incident_kind';
    yield serializers.serialize(
      object.incidentKind,
      specifiedType: const FullType(String),
    );
    yield r'incident_status';
    yield serializers.serialize(
      object.incidentStatus,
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
    UniversityExamIntegrityIncidentView object, {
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
    required UniversityExamIntegrityIncidentViewBuilder result,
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
        case r'timetable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timetableId = valueDes;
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
        case r'incident_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentKind = valueDes;
          break;
        case r'incident_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentStatus = valueDes;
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
  UniversityExamIntegrityIncidentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamIntegrityIncidentViewBuilder();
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
