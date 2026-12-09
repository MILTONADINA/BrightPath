//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_result_version_view.g.dart';

/// UniversityExamResultVersionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [registrationId]
/// * [resultVersion]
/// * [markId]
/// * [supersedesId]
/// * [correctionReason]
/// * [transcriptSourceRef]
/// * [gpaSourceRef]
/// * [publishedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamResultVersionView
    implements
        Built<
          UniversityExamResultVersionView,
          UniversityExamResultVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'result_version')
  int get resultVersion;

  @BuiltValueField(wireName: r'mark_id')
  String get markId;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'correction_reason')
  String? get correctionReason;

  @BuiltValueField(wireName: r'transcript_source_ref')
  String? get transcriptSourceRef;

  @BuiltValueField(wireName: r'gpa_source_ref')
  String? get gpaSourceRef;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamResultVersionView._();

  factory UniversityExamResultVersionView([
    void updates(UniversityExamResultVersionViewBuilder b),
  ]) = _$UniversityExamResultVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamResultVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamResultVersionView> get serializer =>
      _$UniversityExamResultVersionViewSerializer();
}

class _$UniversityExamResultVersionViewSerializer
    implements PrimitiveSerializer<UniversityExamResultVersionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamResultVersionView,
    _$UniversityExamResultVersionView,
  ];

  @override
  final String wireName = r'UniversityExamResultVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamResultVersionView object, {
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
    yield r'result_version';
    yield serializers.serialize(
      object.resultVersion,
      specifiedType: const FullType(int),
    );
    yield r'mark_id';
    yield serializers.serialize(
      object.markId,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'correction_reason';
    yield object.correctionReason == null
        ? null
        : serializers.serialize(
            object.correctionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'transcript_source_ref';
    yield object.transcriptSourceRef == null
        ? null
        : serializers.serialize(
            object.transcriptSourceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'gpa_source_ref';
    yield object.gpaSourceRef == null
        ? null
        : serializers.serialize(
            object.gpaSourceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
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
    UniversityExamResultVersionView object, {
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
    required UniversityExamResultVersionViewBuilder result,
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
        case r'result_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resultVersion = valueDes;
          break;
        case r'mark_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.markId = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'correction_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionReason = valueDes;
          break;
        case r'transcript_source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.transcriptSourceRef = valueDes;
          break;
        case r'gpa_source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.gpaSourceRef = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedBy = valueDes;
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
  UniversityExamResultVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamResultVersionViewBuilder();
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
