//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_invigilator_view.g.dart';

/// UniversityExamInvigilatorView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [tertiaryExamTimetableId]
/// * [staffId]
/// * [examVenueId]
/// * [lifecycleStatus]
/// * [lifecycleVersion]
/// * [replacesInvigilatorId]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class UniversityExamInvigilatorView
    implements
        Built<
          UniversityExamInvigilatorView,
          UniversityExamInvigilatorViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tertiary_exam_timetable_id')
  String? get tertiaryExamTimetableId;

  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'exam_venue_id')
  String? get examVenueId;

  @BuiltValueField(wireName: r'lifecycle_status')
  String get lifecycleStatus;

  @BuiltValueField(wireName: r'lifecycle_version')
  int get lifecycleVersion;

  @BuiltValueField(wireName: r'replaces_invigilator_id')
  String? get replacesInvigilatorId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  UniversityExamInvigilatorView._();

  factory UniversityExamInvigilatorView([
    void updates(UniversityExamInvigilatorViewBuilder b),
  ]) = _$UniversityExamInvigilatorView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamInvigilatorViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamInvigilatorView> get serializer =>
      _$UniversityExamInvigilatorViewSerializer();
}

class _$UniversityExamInvigilatorViewSerializer
    implements PrimitiveSerializer<UniversityExamInvigilatorView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamInvigilatorView,
    _$UniversityExamInvigilatorView,
  ];

  @override
  final String wireName = r'UniversityExamInvigilatorView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamInvigilatorView object, {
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
    yield object.tertiaryExamTimetableId == null
        ? null
        : serializers.serialize(
            object.tertiaryExamTimetableId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'staff_id';
    yield object.staffId == null
        ? null
        : serializers.serialize(
            object.staffId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'exam_venue_id';
    yield object.examVenueId == null
        ? null
        : serializers.serialize(
            object.examVenueId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'lifecycle_status';
    yield serializers.serialize(
      object.lifecycleStatus,
      specifiedType: const FullType(String),
    );
    yield r'lifecycle_version';
    yield serializers.serialize(
      object.lifecycleVersion,
      specifiedType: const FullType(int),
    );
    yield r'replaces_invigilator_id';
    yield object.replacesInvigilatorId == null
        ? null
        : serializers.serialize(
            object.replacesInvigilatorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamInvigilatorView object, {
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
    required UniversityExamInvigilatorViewBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tertiaryExamTimetableId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.staffId = valueDes;
          break;
        case r'exam_venue_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.examVenueId = valueDes;
          break;
        case r'lifecycle_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lifecycleStatus = valueDes;
          break;
        case r'lifecycle_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.lifecycleVersion = valueDes;
          break;
        case r'replaces_invigilator_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.replacesInvigilatorId = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamInvigilatorView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamInvigilatorViewBuilder();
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
